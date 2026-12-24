import { create } from 'zustand';
import {
  CompressionRecord,
  CustomPresetOptions,
  MediaCategory,
  MediaItem,
  PresetId,
  QueueItemState,
  SortOrder,
} from '../types';
import { compressMediaItem } from '../lib/compressor';
import { requestGalleryPermission, scanApplePhotosLibrary } from '../lib/galleryScanner';
import {
  clearCompressionHistory,
  getCompressionHistory,
  getTotalSavedBytes,
} from '../lib/storage';

interface BatchSummary {
  completed: number;
  optimal: number;
  failed: number;
  savedBytes: number;
  lastError?: string;
  deleteWarning?: string;
}

interface ShrinkState {
  permissionGranted: boolean | null;
  accessPrivileges: 'all' | 'limited' | 'none' | null;
  items: MediaItem[];
  isScanning: boolean;
  scanProgress: { scanned: number; total: number };
  lastScannedAt: number | null;
  error: string | null;

  activePreset: PresetId;
  customOptions: CustomPresetOptions;
  deleteOriginal: boolean; // default OFF per spec

  selectedIds: string[];
  listFilter: 'all' | 'video' | 'photo' | 'livePhoto';
  listSort: SortOrder;

  // Sequential queue worker state
  queue: QueueItemState[];
  isCompressing: boolean;
  currentQueueIndex: number;

  // History
  history: CompressionRecord[];
  totalSavedBytes: number;

  // Actions
  setActivePreset: (preset: PresetId) => void;
  setCustomOptions: (opts: Partial<CustomPresetOptions>) => void;
  setDeleteOriginal: (val: boolean) => void;
  setListFilter: (filter: 'all' | 'video' | 'photo' | 'livePhoto') => void;
  setListSort: (sort: SortOrder) => void;
  toggleSelectId: (id: string) => void;
  clearSelection: () => void;
  selectAllFiltered: (ids: string[]) => void;

  requestAndScan: () => Promise<void>;
  refreshHistory: () => Promise<void>;
  resetHistory: () => Promise<void>;

  runBatchCompression: (
    assetIds: string[],
    deleteOriginalOverride?: boolean
  ) => Promise<BatchSummary>;
  skipItemInSession: (assetId: string) => void;
  removeItemFromList: (assetId: string) => void;
  updateItemActualSize: (assetId: string, bytes: number) => void;
}

export const useShrinkStore = create<ShrinkState>((set, get) => ({
  permissionGranted: null,
  accessPrivileges: null,
  items: [],
  isScanning: false,
  scanProgress: { scanned: 0, total: 0 },
  lastScannedAt: null,
  error: null,

  activePreset: 'balanced',
  customOptions: {
    maxResolution: 1080,
    fps: 30,
    codec: 'hevc',
  },
  deleteOriginal: false,

  selectedIds: [],
  listFilter: 'all',
  listSort: 'largest',

  queue: [],
  isCompressing: false,
  currentQueueIndex: 0,

  history: [],
  totalSavedBytes: 0,

  setActivePreset: (preset) => set({ activePreset: preset }),
  setCustomOptions: (opts) =>
    set((state) => ({ customOptions: { ...state.customOptions, ...opts } })),
  setDeleteOriginal: (val) => set({ deleteOriginal: val }),
  setListFilter: (filter) => set({ listFilter: filter }),
  setListSort: (sort) => set({ listSort: sort }),

  toggleSelectId: (id) =>
    set((state) => ({
      selectedIds: state.selectedIds.includes(id)
        ? state.selectedIds.filter((x) => x !== id)
        : [...state.selectedIds, id],
    })),

  clearSelection: () => set({ selectedIds: [] }),
  selectAllFiltered: (ids) => set({ selectedIds: ids }),

  requestAndScan: async () => {
    if (get().isScanning) return;
    set({ isScanning: true, error: null, scanProgress: { scanned: 0, total: 0 } });
    try {
      const perm = await requestGalleryPermission();
      set({
        permissionGranted: perm.granted,
        accessPrivileges: perm.accessPrivileges,
      });
      if (!perm.granted) {
        set({
          isScanning: false,
          error:
            'Izin akses Apple Photos belum diberikan. Buka Pengaturan iPhone → SpaceBack → Foto.',
        });
        return;
      }
      const items = await scanApplePhotosLibrary((p) => {
        set({ scanProgress: { scanned: p.scanned, total: p.total } });
      });
      set({ items, isScanning: false, lastScannedAt: Date.now() });
      await get().refreshHistory();
    } catch (err) {
      set({
        isScanning: false,
        error: err instanceof Error ? err.message : 'Gagal memindai galeri.',
      });
    }
  },

  refreshHistory: async () => {
    try {
      const [history, totalSavedBytes] = await Promise.all([
        getCompressionHistory(),
        getTotalSavedBytes(),
      ]);
      set({ history, totalSavedBytes });
    } catch {
      // Ignore SQLite read error on unsupported web preview
    }
  },

  resetHistory: async () => {
    await clearCompressionHistory();
    set({ history: [], totalSavedBytes: 0 });
  },

  skipItemInSession: (assetId) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === assetId
          ? { ...item, category: 'skipped' as MediaCategory, skipReason: 'already_compressed' }
          : item
      ),
    })),

  removeItemFromList: (assetId) =>
    set((state) => ({
      items: state.items.filter((item) => item.id !== assetId),
      selectedIds: state.selectedIds.filter((id) => id !== assetId),
    })),

  updateItemActualSize: (assetId, bytes) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === assetId
          ? { ...item, fileSizeBytes: bytes, isSizeEstimated: false }
          : item
      ),
    })),

  runBatchCompression: async (assetIds, deleteOriginalOverride) => {
    if (get().isCompressing || assetIds.length === 0) {
      return { completed: 0, optimal: 0, failed: 0, savedBytes: 0 };
    }

    const { items, activePreset, customOptions, deleteOriginal } = get();
    const shouldDelete = deleteOriginalOverride ?? deleteOriginal;
    const targets = assetIds
      .map((id) => items.find((i) => i.id === id))
      .filter((i): i is MediaItem => Boolean(i));

    if (targets.length === 0) {
      return { completed: 0, optimal: 0, failed: 0, savedBytes: 0 };
    }

    const initialQueue: QueueItemState[] = targets.map((t) => ({
      assetId: t.id,
      filename: t.filename,
      status: 'pending',
      progress: 0,
    }));

    set({
      isCompressing: true,
      queue: initialQueue,
      currentQueueIndex: 0,
    });

    let completed = 0;
    let optimal = 0;
    let failed = 0;
    let savedBytes = 0;
    let lastError: string | undefined;
    let deleteWarning: string | undefined;

    // Sequential processing: 1 file at a time for thermal & RAM safety
    for (let idx = 0; idx < targets.length; idx++) {
      const target = targets[idx];
      set((state) => ({
        currentQueueIndex: idx,
        queue: state.queue.map((q, i) =>
          i === idx ? { ...q, status: 'processing', progress: 0.02 } : q
        ),
      }));

      const result = await compressMediaItem({
        item: target,
        presetId: activePreset,
        customOptions,
        deleteOriginal: shouldDelete,
        onProgress: (progress) => {
          set((state) => ({
            queue: state.queue.map((q, i) => (i === idx ? { ...q, progress } : q)),
          }));
        },
      });

      if (result.status === 'completed') {
        completed += 1;
        savedBytes += result.savedBytes;
        if (result.deleteWarning) deleteWarning = result.deleteWarning;
      } else if (result.status === 'optimal') {
        optimal += 1;
      } else {
        failed += 1;
        lastError = result.errorMessage;
      }

      set((state) => ({
        queue: state.queue.map((q, i) =>
          i === idx
            ? {
                ...q,
                status:
                  result.status === 'completed'
                    ? 'done'
                    : result.status === 'optimal'
                      ? 'optimal'
                      : 'error',
                progress: 1,
                errorMessage: result.errorMessage,
              }
            : q
        ),
        items:
          result.status === 'completed' || result.status === 'optimal'
            ? state.items.map((item) =>
                item.id === target.id
                  ? {
                      ...item,
                      category: 'skipped' as MediaCategory,
                      skipReason:
                        result.status === 'optimal' ? 'optimal' : 'already_compressed',
                    }
                  : item
              )
            : state.items,
      }));
    }

    await get().refreshHistory();
    set({
      isCompressing: false,
      selectedIds: [],
    });

    return { completed, optimal, failed, savedBytes, lastError, deleteWarning };
  },
}));
