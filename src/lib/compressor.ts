import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Image as ImageCompressor, Video as VideoCompressor } from 'react-native-compressor';
import { CustomPresetOptions, MediaItem, PHOTO_PRESETS, PresetId, VIDEO_PRESETS } from '../types';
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
  deleteWarning?: string;
  errorMessage?: string;
}

function normalizeFileUri(uri: string): string {
  if (!uri) return uri;
  if (uri.startsWith('file://') || uri.startsWith('ph://')) {
    return uri;
  }
  if (uri.startsWith('/')) {
    return `file://${uri}`;
  }
  return uri;
}

export async function getFileSizeBytes(uri: string): Promise<number> {
  try {
    const normalized = normalizeFileUri(uri);
    const info = await FileSystem.getInfoAsync(normalized);
    if (info.exists && typeof (info as { size?: number }).size === 'number') {
      return (info as { size: number }).size;
    }
  } catch {
    // ignore and return 0
  }
  return 0;
}

async function cleanupTempFile(uri: string | null | undefined): Promise<void> {
  if (!uri) return;
  try {
    const normalized = normalizeFileUri(uri);
    // Never delete the original PhotoKit library asset
    if (!normalized.includes('/tmp/') && !normalized.includes('/Caches/') && !normalized.includes('/Cache/')) {
      return;
    }
    const info = await FileSystem.getInfoAsync(normalized);
    if (info.exists) {
      await FileSystem.deleteAsync(normalized, { idempotent: true });
    }
  } catch {
    // Best-effort cache cleanup
  }
}

export async function getActualAssetSizeBytes(
  assetId: string,
  options?: { shouldDownloadFromNetwork?: boolean }
): Promise<{ totalBytes: number; stillBytes: number; pairedVideoBytes: number; localUri?: string }> {
  const info = await MediaLibrary.getAssetInfoAsync(assetId, {
    shouldDownloadFromNetwork: options?.shouldDownloadFromNetwork ?? false,
  });
  const localUri = info.localUri || info.uri;
  const stillBytes = localUri ? await getFileSizeBytes(localUri) : 0;
  let pairedVideoBytes = 0;

  if (info.pairedVideoAsset?.uri) {
    pairedVideoBytes = await getFileSizeBytes(info.pairedVideoAsset.uri);
    // Clean up temporary paired video written by expo-media-library into tmp dir
    await cleanupTempFile(info.pairedVideoAsset.uri);
  }

  return {
    totalBytes: stillBytes + pairedVideoBytes,
    stillBytes,
    pairedVideoBytes,
    localUri: info.localUri,
  };
}

function getVideoLongEdgeMaxSize(
  presetId: PresetId,
  customOptions?: CustomPresetOptions
): number | undefined {
  if (presetId === 'custom') {
    const res = customOptions?.maxResolution ?? 1080;
    if (res === 720) return 1280;
    if (res === 1080) return 1920;
    if (res === 2160) return 3840;
    return undefined;
  }
  return VIDEO_PRESETS[presetId].maxSize;
}

function getImageCompressParams(presetId: PresetId): { maxEdge: number; quality: number } {
  const key: Exclude<PresetId, 'custom'> =
    presetId === 'custom' ? 'balanced' : presetId;
  const preset = PHOTO_PRESETS[key];
  return { maxEdge: preset.maxEdge, quality: preset.quality };
}

export async function compressMediaItem(options: CompressOptions): Promise<CompressResult> {
  const { item, presetId, customOptions, deleteOriginal, onProgress } = options;
  let outputUri: string | null = null;
  let pairedVideoTempUri: string | null = null;

  try {
    onProgress?.(0.05);

    // Ensure full read/write permission before attempting compression + save
    const perm = await MediaLibrary.getPermissionsAsync();
    if (!perm.granted) {
      throw new Error(
        'Izin akses Apple Photos belum diberikan. Buka Pengaturan iPhone → SpaceBack → Foto → Pilih "Akses Penuh".'
      );
    }

    // Fetch localUri so iCloud assets are downloaded and actual byte size is known
    const assetInfo = await MediaLibrary.getAssetInfoAsync(item.id, {
      shouldDownloadFromNetwork: true,
    });
    const rawSourceUri = assetInfo.localUri || assetInfo.uri || item.uri;
    if (!rawSourceUri) {
      throw new Error('File lokal tidak ditemukan (mungkin gagal diunduh dari iCloud).');
    }
    const sourceUri = normalizeFileUri(rawSourceUri);

    const stillOriginalBytes = await getFileSizeBytes(sourceUri);
    let pairedVideoBytes = 0;
    if (assetInfo.pairedVideoAsset?.uri) {
      pairedVideoTempUri = assetInfo.pairedVideoAsset.uri;
      pairedVideoBytes = await getFileSizeBytes(pairedVideoTempUri);
    }
    const actualOriginalBytes =
      stillOriginalBytes + pairedVideoBytes || item.fileSizeBytes;

    onProgress?.(0.15);

    if (item.category === 'video') {
      const maxSize = getVideoLongEdgeMaxSize(presetId, customOptions);
      const isMax = presetId === 'max';
      const compressOptions = {
        compressionMethod: (isMax ? 'auto' : 'manual') as 'auto' | 'manual',
        maxSize,
        progressDivider: 1,
        minimumFileSizeForCompress: 0,
      };
      const progressCb = (progress: number) => {
        onProgress?.(0.15 + Math.max(0, Math.min(1, progress)) * 0.7);
      };

      // On iOS, passing ph://<localIdentifier> forces VideoMain.swift to export
      // via PHImageManager (works for DCIM sandbox, iCloud, and Slow-Mo videos)
      // instead of failing with "Invalid video URL, no track found".
      const phUri = item.uri.startsWith('ph://') ? item.uri : `ph://${item.id}`;
      try {
        outputUri = await VideoCompressor.compress(phUri, compressOptions, progressCb);
      } catch (phErr) {
        // Fallback: copy localUri into app cacheDirectory and retry from readable local file
        const ext = (item.filename.split('.').pop() || 'mp4').toLowerCase();
        const tempCopyUri = `${FileSystem.cacheDirectory}sb_in_${Date.now()}.${ext}`;
        try {
          await FileSystem.copyAsync({ from: sourceUri, to: tempCopyUri });
          outputUri = await VideoCompressor.compress(
            normalizeFileUri(tempCopyUri),
            compressOptions,
            progressCb
          );
          await cleanupTempFile(tempCopyUri);
        } catch {
          await cleanupTempFile(tempCopyUri);
          throw phErr;
        }
      }
    } else {
      // Static Photo or Live Photo (extracts still JPEG -> drops paired MOV clip)
      const { maxEdge, quality } = getImageCompressParams(presetId);

      outputUri = await ImageCompressor.compress(sourceUri, {
        compressionMethod: 'manual',
        maxWidth: maxEdge,
        maxHeight: maxEdge,
        quality,
        output: 'jpg',
      });
      onProgress?.(0.85);
    }

    if (!outputUri) {
      throw new Error('Engine kompresi tidak menghasilkan file keluaran.');
    }

    const normalizedOutputUri = normalizeFileUri(outputUri);
    const compressedBytes = await getFileSizeBytes(normalizedOutputUri);

    if (compressedBytes === 0) {
      throw new Error(
        `File hasil kompresi tidak dapat dibaca (${normalizedOutputUri}).`
      );
    }

    // Safety check: if compressed result is >= 95% of original, cancel & mark optimal
    if (compressedBytes >= actualOriginalBytes * SAFETY_CHECK_RATIO) {
      await cleanupTempFile(normalizedOutputUri);
      await cleanupTempFile(pairedVideoTempUri);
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
    const savedAsset = await MediaLibrary.createAssetAsync(normalizedOutputUri);
    let didDeleteOriginal = false;
    let deleteWarning: string | undefined;

    if (deleteOriginal) {
      try {
        const deleted = await MediaLibrary.deleteAssetsAsync([item.id]);
        didDeleteOriginal = Boolean(deleted);
        if (!deleted) {
          deleteWarning =
            'Hasil kompresi sudah disimpan, namun file asli belum terhapus (dibatalkan atau izin terbatas).';
        }
      } catch (delErr) {
        didDeleteOriginal = false;
        deleteWarning =
          delErr instanceof Error
            ? `Hasil kompresi tersimpan, namun gagal menghapus asli: ${delErr.message}`
            : 'Hasil kompresi tersimpan, namun gagal menghapus file asli.';
      }
    }

    // Always clean temporary cache files after each item
    await cleanupTempFile(normalizedOutputUri);
    await cleanupTempFile(pairedVideoTempUri);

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
      deleteWarning,
    };
  } catch (err) {
    await cleanupTempFile(outputUri);
    await cleanupTempFile(pairedVideoTempUri);
    const errorMessage = err instanceof Error ? err.message : 'Kompresi gagal';
    try {
      await insertCompressionRecord({
        assetId: item.id,
        newAssetId: null,
        filename: item.filename,
        category: item.category === 'skipped' ? 'photo' : item.category,
        presetId,
        originalBytes: item.fileSizeBytes,
        compressedBytes: item.fileSizeBytes,
        savedBytes: 0,
        deletedOriginal: false,
        status: 'failed',
      });
    } catch {
      // ignore db log error
    }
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
