import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors, Radius, Spacing } from '../../src/theme';
import { useShrinkStore } from '../../src/store/useShrinkStore';
import { CompressionModal } from '../../src/components/CompressionModal';
import { MediaItem } from '../../src/types';
import {
  estimateSavedBytes,
  formatBytes,
  formatDuration,
  getCategoryLabel,
} from '../../src/utils/format';

const FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'video', label: 'Video' },
  { key: 'photo', label: 'Foto' },
  { key: 'livePhoto', label: 'Live Photos' },
] as const;

const SORT_OPTIONS = [
  { key: 'largest', label: 'Terbesar', icon: 'bar-chart-outline' as const },
  { key: 'newest', label: 'Terbaru', icon: 'arrow-down-outline' as const },
  { key: 'oldest', label: 'Terlama', icon: 'arrow-up-outline' as const },
] as const;

export default function ListScreen() {
  const router = useRouter();
  const {
    items,
    listFilter,
    setListFilter,
    listSort,
    setListSort,
    selectedIds,
    toggleSelectId,
    clearSelection,
    selectAllFiltered,
    activePreset,
    customOptions,
    runBatchCompression,
  } = useShrinkStore();

  const [modalVisible, setModalVisible] = useState(false);

  const filteredItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (item.category === 'skipped') return false;
      if (listFilter === 'all') return true;
      return item.category === listFilter;
    });
    const sorted = [...filtered];
    if (listSort === 'largest') {
      sorted.sort((a, b) => b.fileSizeBytes - a.fileSizeBytes);
    } else if (listSort === 'newest') {
      sorted.sort((a, b) => b.creationTime - a.creationTime);
    } else {
      sorted.sort((a, b) => a.creationTime - b.creationTime);
    }
    return sorted;
  }, [items, listFilter, listSort]);

  const selectedItems = useMemo(
    () => items.filter((i) => selectedIds.includes(i.id)),
    [items, selectedIds]
  );

  const renderItem = ({ item }: { item: MediaItem }) => {
    const isSelected = selectedIds.includes(item.id);
    const estSaved = estimateSavedBytes(item, activePreset, customOptions);

    return (
      <Pressable
        style={[styles.row, isSelected && styles.rowSelected]}
        onPress={() => router.push(`/item/${encodeURIComponent(item.id)}`)}
      >
        <Pressable
          onPress={() => toggleSelectId(item.id)}
          hitSlop={10}
          style={[styles.checkbox, isSelected && styles.checkboxActive]}
        >
          {isSelected && <Ionicons name="checkmark" size={14} color={Colors.white} />}
        </Pressable>

        <Image source={{ uri: item.uri }} style={styles.thumb} contentFit="cover" />

        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.filename} numberOfLines={1}>
            {item.filename}
          </Text>
          <Text style={styles.meta}>
            {getCategoryLabel(item.category)}
            {item.duration > 0 ? ` • ${formatDuration(item.duration)}` : ''}
          </Text>
          <Text style={styles.sizeText}>
            {item.isSizeEstimated ? 'sekitar ' : ''}
            {formatBytes(item.fileSizeBytes)}{' '}
            <Text style={styles.saveHighlight}>(-{formatBytes(estSaved)})</Text>
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.filterBar}>
        {FILTERS.map((f) => {
          const active = listFilter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setListFilter(f.key)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.sortBar}>
        <Text style={styles.sortLabel}>Urutkan:</Text>
        {SORT_OPTIONS.map((opt) => {
          const active = listSort === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => setListSort(opt.key)}
              style={[styles.sortChip, active && styles.sortChipActive]}
            >
              <Ionicons
                name={opt.icon}
                size={12}
                color={active ? Colors.primary : Colors.textSecondary}
              />
              <Text style={[styles.sortText, active && styles.sortTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {filteredItems.length > 0 && (
        <View style={styles.subHeader}>
          <Text style={styles.countText}>{filteredItems.length} media</Text>
          <Pressable
            onPress={() => {
              if (selectedIds.length === filteredItems.length) {
                clearSelection();
              } else {
                selectAllFiltered(filteredItems.map((i) => i.id));
              }
            }}
          >
            <Text style={styles.selectAllText}>
              {selectedIds.length === filteredItems.length ? 'Batal Pilih' : 'Pilih Semua'}
            </Text>
          </Pressable>
        </View>
      )}

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="albums-outline" size={34} color={Colors.textMuted} />
            <Text style={styles.emptyText}>
              Belum ada media di kategori ini. Lakukan pemindaian di tab Laporan.
            </Text>
          </View>
        }
      />

      {selectedItems.length > 0 && (
        <View style={styles.batchBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.batchTitle}>{selectedItems.length} dipilih</Text>
            <Text style={styles.batchSub}>
              Est. hemat{' '}
              {formatBytes(
                selectedItems.reduce(
                  (s, i) => s + estimateSavedBytes(i, activePreset, customOptions),
                  0
                )
              )}
            </Text>
          </View>
          <Pressable style={styles.batchBtn} onPress={() => setModalVisible(true)}>
            <Text style={styles.batchBtnText}>Kompres Massal</Text>
          </Pressable>
        </View>
      )}

      <CompressionModal
        visible={modalVisible}
        items={selectedItems}
        onClose={() => setModalVisible(false)}
        onStart={async () => {
          const summary = await runBatchCompression(selectedItems.map((i) => i.id));
          setModalVisible(false);
          const parts: string[] = [];
          if (summary.completed > 0) {
            parts.push(`${summary.completed} berhasil (hemat ${formatBytes(summary.savedBytes)})`);
          }
          if (summary.optimal > 0) {
            parts.push(`${summary.optimal} sudah optimal`);
          }
          if (summary.failed > 0) {
            parts.push(`${summary.failed} gagal`);
          }
          const extra =
            summary.lastError && summary.failed > 0
              ? `\n\nError terakhir: ${summary.lastError}`
              : summary.deleteWarning
                ? `\n\nCatatan: ${summary.deleteWarning}`
                : '';
          Alert.alert(
            summary.failed > 0 && summary.completed === 0
              ? 'Kompresi Gagal'
              : 'Kompresi Selesai',
            `${parts.join(' • ') || 'Tidak ada perubahan.'}${extra}`
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  filterTextActive: {
    color: Colors.white,
  },
  sortBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: 6,
  },
  sortLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
    marginRight: 2,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  sortChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySoft,
  },
  sortText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  sortTextActive: {
    color: Colors.primary,
  },
  subHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  countText: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  selectAllText: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 96,
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  rowSelected: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  checkboxActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceAlt,
  },
  filename: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  meta: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  sizeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  saveHighlight: {
    color: Colors.primary,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  batchBar: {
    position: 'absolute',
    bottom: 12,
    left: Spacing.lg,
    right: Spacing.lg,
    backgroundColor: Colors.text,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  batchTitle: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  batchSub: {
    color: '#CBD5E1',
    fontSize: 12,
  },
  batchBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  batchBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
});
