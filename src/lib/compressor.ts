import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Image as ImageCompressor, Video as VideoCompressor } from 'react-native-compressor';
import { CustomPresetOptions, MediaItem, PresetId, VIDEO_PRESETS } from '../types';
import { insertCompressionRecord } from './storage';

const SAFETY_CHECK_RATIO = 0.95; // Cancel if compressed file is >= 95% of original

export interface CompressOptions {
  item: MediaItem;
  presetId: PresetId;
  customOptions?: CustomPresetOptions;
  deleteOriginal: boolean;
  onProgress?: (progress: number) => void;
}

export interface CompressResult {
  status: 'completed' | 'optimal' | 'failed';
  originalBytes: number;
  compressedBytes: number;
  savedBytes: number;
  newAssetId: string | null;
  deletedOriginal: boolean;
  errorMessage?: string;
}

async function getFileSizeBytes(uri: string): Promise<number> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists && typeof (info as { size?: number }).size === 'number') {
      return (info as { size: number }).size;
    }
  } catch {
    // ignore and return 0
  }
  return 0;
}

async function cleanupTempFile(uri: string | null): Promise<void> {
  if (!uri) return;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    }
  } catch {
    // Best-effort cache cleanup
  }
}

export async function compressMediaItem(options: CompressOptions): Promise<CompressResult> {
  const { item, presetId, customOptions, deleteOriginal, onProgress } = options;
  let outputUri: string | null = null;

  try {
    onProgress?.(0.05);

    // Fetch localUri so iCloud assets are downloaded and actual byte size is known
    const assetInfo = await MediaLibrary.getAssetInfoAsync(item.id);
    const sourceUri = assetInfo.localUri || assetInfo.uri || item.uri;
    const actualOriginalBytes =
      (await getFileSizeBytes(sourceUri)) || item.fileSizeBytes;

    onProgress?.(0.15);

    if (item.category === 'video') {
      const preset = presetId === 'custom' ? null : VIDEO_PRESETS[presetId];
      const maxSize =
        presetId === 'custom'
          ? customOptions?.maxResolution && customOptions.maxResolution > 0
            ? customOptions.maxResolution
            : undefined
          : preset?.maxSize;

      outputUri = await VideoCompressor.compress(
        sourceUri,
        {
          compressionMethod: 'manual',
          maxSize,
          bitrate:
            presetId === 'max'
              ? 1_800_000
              : presetId === 'keep4k'
                ? 10_000_000
                : 3_500_000,
        },
        (progress) => {
          onProgress?.(0.15 + progress * 0.7);
        }
      );
    } else {
      // Static Photo or Live Photo (still image extracted -> drops video clip for Live Photos)
      const shortEdge = Math.min(item.width, item.height);
      const targetMaxEdge = shortEdge > 2160 ? 2160 : undefined;
      const quality = presetId === 'max' ? 0.72 : presetId === 'keep4k' ? 0.85 : 0.8;

      outputUri = await ImageCompressor.compress(sourceUri, {
        compressionMethod: 'manual',
        maxWidth: targetMaxEdge,
        maxHeight: targetMaxEdge,
        quality,
      });
      onProgress?.(0.85);
    }

    const compressedBytes = await getFileSizeBytes(outputUri);

    // Safety check: if compressed result is >= 95% of original, cancel & mark optimal
    if (compressedBytes === 0 || compressedBytes >= actualOriginalBytes * SAFETY_CHECK_RATIO) {
      await cleanupTempFile(outputUri);
      await insertCompressionRecord({
        assetId: item.id,
        newAssetId: null,
        filename: item.filename,
        category: item.category === 'skipped' ? 'photo' : item.category,
        presetId,
        originalBytes: actualOriginalBytes,
        compressedBytes: actualOriginalBytes,
        savedBytes: 0,
        deletedOriginal: false,
        status: 'optimal',
      });
      onProgress?.(1);
      return {
        status: 'optimal',
        originalBytes: actualOriginalBytes,
        compressedBytes: actualOriginalBytes,
        savedBytes: 0,
        newAssetId: null,
        deletedOriginal: false,
      };
    }

    // Save compressed asset to Apple Photos
    const savedAsset = await MediaLibrary.createAssetAsync(outputUri);
    let didDeleteOriginal = false;

    if (deleteOriginal) {
      try {
        await MediaLibrary.deleteAssetsAsync([item.id]);
        didDeleteOriginal = true;
      } catch {
        // User may cancel the iOS system deletion confirmation dialog
        didDeleteOriginal = false;
      }
    }

    // Always clean temporary cache file after each item
    await cleanupTempFile(outputUri);

    const savedBytes = Math.max(0, actualOriginalBytes - compressedBytes);

    await insertCompressionRecord({
      assetId: item.id,
      newAssetId: savedAsset.id,
      filename: item.filename,
      category: item.category === 'skipped' ? 'photo' : item.category,
      presetId,
      originalBytes: actualOriginalBytes,
      compressedBytes,
      savedBytes,
      deletedOriginal: didDeleteOriginal,
      status: 'completed',
    });

    onProgress?.(1);

    return {
      status: 'completed',
      originalBytes: actualOriginalBytes,
      compressedBytes,
      savedBytes,
      newAssetId: savedAsset.id,
      deletedOriginal: didDeleteOriginal,
    };
  } catch (err) {
    await cleanupTempFile(outputUri);
    const errorMessage = err instanceof Error ? err.message : 'Kompresi gagal';
    return {
      status: 'failed',
      originalBytes: item.fileSizeBytes,
      compressedBytes: item.fileSizeBytes,
      savedBytes: 0,
      newAssetId: null,
      deletedOriginal: false,
      errorMessage,
    };
  }
}
