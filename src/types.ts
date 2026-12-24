export type MediaCategory = 'video' | 'photo' | 'livePhoto' | 'skipped';

export type PresetId = 'max' | 'balanced' | 'keep4k' | 'custom';

export type SortOrder = 'largest' | 'newest' | 'oldest';

export interface PhotoPresetConfig {
  id: Exclude<PresetId, 'custom'>;
  label: string;
  shortLabel: string;
  description: string;
  maxEdge: number;
  quality: number;
  badge?: string;
}

export interface VideoPresetConfig {
  id: PresetId;
  label: string;
  shortLabel: string;
  description: string;
  maxSize?: number; // short edge or max dimension
  fps: 24 | 30 | 60 | null; // null = keep original
  codec: 'hevc' | 'h264';
  estimatedSavingsRatio: number; // e.g. 0.68 means ~68% smaller
  badge?: string;
}

export interface CustomPresetOptions {
  maxResolution: 720 | 1080 | 2160 | 0; // 0 = original
  fps: 24 | 30 | 60;
  codec: 'hevc' | 'h264';
}

export interface MediaItem {
  id: string;
  filename: string;
  uri: string;
  mediaType: 'video' | 'photo';
  isLivePhoto: boolean;
  isPortrait: boolean;
  category: MediaCategory;
  skipReason?: 'already_compressed' | 'too_small' | 'optimal' | 'unsupported';
  width: number;
  height: number;
  duration: number; // seconds (0 for photo)
  creationTime: number; // ms epoch
  fileSizeBytes: number;
  isSizeEstimated: boolean; // true if iCloud asset size not yet downloaded
}

export interface CompressionRecord {
  id: number;
  assetId: string;
  newAssetId: string | null;
  filename: string;
  category: 'video' | 'photo' | 'livePhoto';
  presetId: PresetId;
  originalBytes: number;
  compressedBytes: number;
  savedBytes: number;
  deletedOriginal: boolean;
  status: 'completed' | 'optimal' | 'failed';
  createdAt: number;
}

export interface QueueItemState {
  assetId: string;
  filename: string;
  status: 'pending' | 'processing' | 'done' | 'optimal' | 'error';
  progress: number; // 0..1
  errorMessage?: string;
}

export interface CategorySummary {
  category: MediaCategory;
  count: number;
  totalBytes: number;
  estimatedSavedBytes: number;
}

export const VIDEO_PRESETS: Record<Exclude<PresetId, 'custom'>, VideoPresetConfig> = {
  max: {
    id: 'max',
    label: 'Maks.',
    shortLabel: 'Maks.',
    description: 'Max 720p, bitrate adaptif, H.264 — hemat ruang maksimal.',
    maxSize: 1280,
    fps: 30,
    codec: 'h264',
    estimatedSavingsRatio: 0.78,
  },
  balanced: {
    id: 'balanced',
    label: 'Seimbang',
    shortLabel: 'Seimbang',
    description: 'Max 1080p, bitrate adaptif, H.264 — kualitas tajam & hemat.',
    maxSize: 1920,
    fps: 30,
    codec: 'h264',
    estimatedSavingsRatio: 0.62,
    badge: 'Disarankan',
  },
  keep4k: {
    id: 'keep4k',
    label: 'Tetap 4K',
    shortLabel: '4K',
    description: 'Max 4K, bitrate adaptif, H.264 — pertahankan resolusi tinggi.',
    maxSize: 3840,
    fps: null,
    codec: 'h264',
    estimatedSavingsRatio: 0.48,
  },
};

export const PHOTO_PRESETS: Record<Exclude<PresetId, 'custom'>, PhotoPresetConfig> = {
  max: {
    id: 'max',
    label: 'Maks.',
    shortLabel: 'Maks.',
    description: 'Maks. 1600 px, kualitas JPEG 62% — hemat ruang maksimal.',
    maxEdge: 1600,
    quality: 0.62,
  },
  balanced: {
    id: 'balanced',
    label: 'Seimbang',
    shortLabel: 'Seimbang',
    description: 'Maks. 2048 px, kualitas JPEG 72% — tetap tajam & ringan.',
    maxEdge: 2048,
    quality: 0.72,
    badge: 'Disarankan',
  },
  keep4k: {
    id: 'keep4k',
    label: 'Tajam',
    shortLabel: 'Tajam',
    description: 'Maks. 3072 px, kualitas JPEG 80% — detail tinggi.',
    maxEdge: 3072,
    quality: 0.8,
  },
};
