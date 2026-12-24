import { CustomPresetOptions, MediaItem, PresetId, VIDEO_PRESETS } from '../types';

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : dm)} ${sizes[i]}`;
}

export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatDate(ms: number): string {
  if (!ms) return '-';
  const d = new Date(ms);
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getSavingsRatio(
  item: Pick<MediaItem, 'category'>,
  presetId: PresetId,
  customOptions?: CustomPresetOptions
): number {
  if (item.category === 'skipped') return 0;
  if (item.category === 'livePhoto') {
    return 0.82; // Stripping short video clip yields ~80-85% reduction
  }
  if (item.category === 'photo') {
    if (presetId === 'max') return 0.65;
    if (presetId === 'balanced') return 0.52;
    return 0.35;
  }
  // Video
  if (presetId !== 'custom') {
    return VIDEO_PRESETS[presetId].estimatedSavingsRatio;
  }
  if (!customOptions) return 0.6;
  let ratio = 0.55;
  if (customOptions.maxResolution === 720) ratio = 0.82;
  else if (customOptions.maxResolution === 1080) ratio = 0.66;
  else if (customOptions.maxResolution === 2160) ratio = 0.56;
  if (customOptions.fps === 24) ratio += 0.04;
  if (customOptions.codec === 'h264') ratio -= 0.08;
  return Math.max(0.2, Math.min(0.88, ratio));
}

export function estimateCompressedBytes(
  item: Pick<MediaItem, 'category' | 'fileSizeBytes'>,
  presetId: PresetId,
  customOptions?: CustomPresetOptions
): number {
  const ratio = getSavingsRatio(item, presetId, customOptions);
  return Math.round(item.fileSizeBytes * (1 - ratio));
}

export function estimateSavedBytes(
  item: Pick<MediaItem, 'category' | 'fileSizeBytes'>,
  presetId: PresetId,
  customOptions?: CustomPresetOptions
): number {
  const ratio = getSavingsRatio(item, presetId, customOptions);
  return Math.round(item.fileSizeBytes * ratio);
}

export function getCategoryLabel(category: MediaItem['category']): string {
  switch (category) {
    case 'video':
      return 'Video';
    case 'photo':
      return 'Foto Statis';
    case 'livePhoto':
      return 'Live Photos';
    case 'skipped':
      return 'Dilewati';
  }
}
