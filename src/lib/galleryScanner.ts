import * as MediaLibrary from 'expo-media-library/legacy';
import { MediaCategory, MediaItem } from '../types';
import { getProcessedAssetMap } from './storage';

const PAGE_SIZE = 200;
const MIN_PHOTO_BYTES = 1 * 1024 * 1024; // 1 MB threshold
const MIN_VIDEO_BYTES = 5 * 1024 * 1024; // 5 MB threshold

type LegacyAsset = Awaited<ReturnType<typeof MediaLibrary.getAssetsAsync>>['assets'][number];

function estimateFallbackBytes(asset: LegacyAsset, isLivePhoto: boolean): number {
  const pixels = Math.max(1, asset.width * asset.height);
  if (asset.mediaType === 'video') {
    const duration = Math.max(1, asset.duration || 10);
    // Rough bitrate heuristic: 4K ~ 40 Mbps, 1080p ~ 16 Mbps, lower ~ 8 Mbps
    const bps =
      Math.max(asset.width, asset.height) >= 3000
        ? 40_000_000
        : Math.max(asset.width, asset.height) >= 1800
          ? 16_000_000
          : 8_000_000;
    return Math.round((bps / 8) * duration);
  }
  if (isLivePhoto) {
    // Live Photo = HEIC still + ~3s short MOV clip
    return Math.round(pixels * 0.45 + 4.5 * 1024 * 1024);
  }
  // Static photo estimate
  return Math.round(Math.max(1.2 * 1024 * 1024, pixels * 0.25));
}

export interface ScanProgress {
  scanned: number;
  total: number;
  phase: 'scanning' | 'done';
}

export async function requestGalleryPermission(): Promise<boolean> {
  const current = await MediaLibrary.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await MediaLibrary.requestPermissionsAsync();
  return requested.granted;
}

export async function scanApplePhotosLibrary(
  onProgress?: (progress: ScanProgress) => void
): Promise<MediaItem[]> {
  const processedMap = await getProcessedAssetMap();
  const items: MediaItem[] = [];

  let after: string | undefined = undefined;
  let hasNextPage = true;
  let totalEstimate = 0;

  while (hasNextPage) {
    const page = await MediaLibrary.getAssetsAsync({
      first: PAGE_SIZE,
      after,
      mediaType: ['photo', 'video'],
      sortBy: [['creationTime', false]],
    });

    totalEstimate = page.totalCount || totalEstimate;

    for (const asset of page.assets) {
      const subtypes = (asset as unknown as { mediaSubtypes?: string[] }).mediaSubtypes ?? [];
      const isLivePhoto =
        asset.mediaType === 'photo' &&
        subtypes.includes('livePhoto');
      const isPortrait =
        asset.mediaType === 'photo' &&
        subtypes.includes('depthEffect');

      const estimatedBytes = estimateFallbackBytes(asset, isLivePhoto);
      const isSizeEstimated = true;

      let category: MediaCategory;
      let skipReason: MediaItem['skipReason'];

      const processedReason = processedMap[asset.id];
      if (processedReason) {
        category = 'skipped';
        skipReason = processedReason;
      } else if (asset.mediaType === 'video') {
        if (estimatedBytes < MIN_VIDEO_BYTES) {
          category = 'skipped';
          skipReason = 'too_small';
        } else {
          category = 'video';
        }
      } else if (isLivePhoto) {
        category = 'livePhoto';
      } else if (asset.mediaType === 'photo') {
        if (estimatedBytes < MIN_PHOTO_BYTES) {
          category = 'skipped';
          skipReason = 'too_small';
        } else {
          category = 'photo';
        }
      } else {
        category = 'skipped';
        skipReason = 'unsupported';
      }

      items.push({
        id: asset.id,
        filename: asset.filename || asset.id,
        uri: asset.uri,
        mediaType: asset.mediaType === 'video' ? 'video' : 'photo',
        isLivePhoto,
        isPortrait,
        category,
        skipReason,
        width: asset.width,
        height: asset.height,
        duration: asset.duration || 0,
        creationTime: asset.creationTime || 0,
        fileSizeBytes: estimatedBytes,
        isSizeEstimated,
      });
    }

    onProgress?.({
      scanned: items.length,
      total: Math.max(totalEstimate, items.length),
      phase: page.hasNextPage ? 'scanning' : 'done',
    });

    hasNextPage = page.hasNextPage;
    after = page.endCursor;

    // Yield briefly to keep UI responsive during large gallery scans
    if (hasNextPage) {
      await new Promise((resolve) => setTimeout(resolve, 16));
    }
  }

  // Sort largest first so List & Swipe modes prioritize biggest savings
  items.sort((a, b) => b.fileSizeBytes - a.fileSizeBytes);
  return items;
}
