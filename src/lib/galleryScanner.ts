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
    // Realistic iOS HEVC/H.264 bitrate heuristic: 4K ~ 28 Mbps, 1080p ~ 12 Mbps, lower ~ 6 Mbps
    const bps =
      Math.max(asset.width, asset.height) >= 3000
        ? 28_000_000
        : Math.max(asset.width, asset.height) >= 1800
          ? 12_000_000
          : 6_000_000;
    return Math.round((bps / 8) * duration);
  }
  if (isLivePhoto) {
    // Live Photo = HEIC still (~0.14 B/px) + short MOV clip (~2.5 MB)
    return Math.round(pixels * 0.14 + 2.5 * 1024 * 1024);
  }
  // Static HEIC photo estimate (~0.14 B/px => 12 MP ≈ 1.7 MB)
  return Math.round(Math.max(400 * 1024, pixels * 0.14));
}

export interface ScanProgress {
  scanned: number;
  total: number;
  phase: 'scanning' | 'done';
}

export interface GalleryPermissionResult {
  granted: boolean;
  accessPrivileges: 'all' | 'limited' | 'none';
}

export async function requestGalleryPermission(): Promise<GalleryPermissionResult> {
  const current = await MediaLibrary.getPermissionsAsync();
  if (current.granted && current.accessPrivileges === 'all') {
    return { granted: true, accessPrivileges: 'all' };
  }
  const requested = await MediaLibrary.requestPermissionsAsync();
  return {
    granted: requested.granted,
    accessPrivileges: requested.accessPrivileges ?? (requested.granted ? 'all' : 'none'),
  };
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
