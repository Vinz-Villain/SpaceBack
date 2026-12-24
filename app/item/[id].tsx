import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library/legacy';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors, Radius, Spacing } from '../../src/theme';
import { useShrinkStore } from '../../src/store/useShrinkStore';
import { getActualAssetSizeBytes } from '../../src/lib/compressor';
import { PresetSelector } from '../../src/components/PresetSelector';
import { CompressionModal } from '../../src/components/CompressionModal';
import {
  estimateCompressedBytes,
  formatBytes,
  formatDate,
  formatDuration,
  getCategoryLabel,
} from '../../src/utils/format';

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const decodedId = id ? decodeURIComponent(id) : '';

  const {
    items,
    activePreset,
    customOptions,
    setActivePreset,
    setCustomOptions,
    runBatchCompression,
    skipItemInSession,
    removeItemFromList,
    updateItemActualSize,
  } = useShrinkStore();

  const [modalVisible, setModalVisible] = useState(false);

  const item = useMemo(
    () => items.find((i) => i.id === decodedId),
    [items, decodedId]
  );

  // Fetch real local file size (still + paired video for Live Photos) when opening Detail screen
  useEffect(() => {
    if (!item || !item.isSizeEstimated) return;
    let active = true;
    (async () => {
      try {
        const result = await getActualAssetSizeBytes(item.id, {
          shouldDownloadFromNetwork: false,
        });
        if (active && result.totalBytes > 0) {
          updateItemActualSize(item.id, result.totalBytes);
        }
      } catch {
        // Keep estimated size if iCloud asset not yet downloaded
      }
    })();
    return () => {
      active = false;
    };
  }, [item?.id, item?.isSizeEstimated, updateItemActualSize]);

  if (!item) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Media tidak ditemukan.</Text>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  const estAfter = estimateCompressedBytes(item, activePreset, customOptions);

  const handleOpenInPhotos = async () => {
    try {
      await Linking.openURL('photos-redirect://');
    } catch {
      Alert.alert('Info', 'Tidak dapat membuka aplikasi Foto.');
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Hapus Media?',
      `"${item.filename}" akan dipindahkan ke album Baru Dihapus di Apple Photos (30 hari).`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const deleted = await MediaLibrary.deleteAssetsAsync([item.id]);
              if (deleted) {
                removeItemFromList(item.id);
                router.back();
              } else {
                Alert.alert(
                  'Tidak Terhapus',
                  'iOS tidak menghapus media ini. Pastikan izin Foto diatur ke "Akses Penuh" di Pengaturan iPhone.',
                  [
                    { text: 'Tutup', style: 'cancel' },
                    { text: 'Buka Pengaturan', onPress: () => Linking.openSettings() },
                  ]
                );
              }
            } catch (err) {
              Alert.alert(
                'Gagal Menghapus',
                err instanceof Error
                  ? err.message
                  : 'Penghapusan dibatalkan atau izin akses terbatas.'
              );
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.previewWrap}>
        <Image source={{ uri: item.uri }} style={styles.preview} contentFit="cover" />
        <View style={styles.previewBadge}>
          <Ionicons
            name={
              item.category === 'video'
                ? 'videocam'
                : item.isLivePhoto
                  ? 'radio-button-on'
                  : 'image'
            }
            size={13}
            color={Colors.white}
          />
          <Text style={styles.previewBadgeText}>
            {getCategoryLabel(item.category)}
            {item.duration > 0 ? ` • ${formatDuration(item.duration)}` : ''}
          </Text>
        </View>
      </View>

      <View style={styles.metaCard}>
        <View style={styles.titleRow}>
          <Text style={styles.filename} numberOfLines={2}>
            {item.filename}
          </Text>
          <Pressable style={styles.openBtn} onPress={handleOpenInPhotos}>
            <Ionicons name="open-outline" size={14} color={Colors.primary} />
            <Text style={styles.openBtnText}>Buka di Foto</Text>
          </Pressable>
        </View>

        <View style={styles.grid}>
          <MetaBox label="Kategori" value={getCategoryLabel(item.category)} />
          <MetaBox
            label="Ukuran"
            value={`${item.isSizeEstimated ? '~' : ''}${formatBytes(item.fileSizeBytes)}`}
          />
          <MetaBox label="Dimensi" value={`${item.width} × ${item.height}`} />
          <MetaBox
            label="Durasi"
            value={item.duration > 0 ? formatDuration(item.duration) : 'Foto'}
          />
          <MetaBox label="Tanggal" value={formatDate(item.creationTime)} />
          <MetaBox
            label="Est. Setelah"
            value={formatBytes(estAfter)}
            highlight
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {item.category === 'video'
            ? 'Preset Kompresi Video'
            : item.category === 'livePhoto'
              ? 'Preset Kompresi Live Photo'
              : 'Preset Kompresi Foto'}
        </Text>
        <PresetSelector
          activePreset={activePreset}
          customOptions={customOptions}
          onSelectPreset={setActivePreset}
          onUpdateCustom={setCustomOptions}
          mediaType={item.category === 'skipped' ? item.mediaType : item.category}
        />
      </View>

      <View style={styles.actionRow}>
        <Pressable
          style={[styles.actionBtn, { backgroundColor: Colors.dangerSoft }]}
          onPress={handleDelete}
        >
          <Ionicons name="trash-outline" size={20} color={Colors.danger} />
          <Text style={[styles.actionLabel, { color: Colors.danger }]}>Hapus</Text>
        </Pressable>

        <Pressable
          style={[styles.actionBtn, { backgroundColor: Colors.surface }]}
          onPress={() => {
            skipItemInSession(item.id);
            router.back();
          }}
        >
          <Ionicons name="bookmark-outline" size={20} color={Colors.textSecondary} />
          <Text style={[styles.actionLabel, { color: Colors.textSecondary }]}>Simpan</Text>
        </Pressable>

        <Pressable
          style={[styles.actionBtn, { flex: 1.6, backgroundColor: Colors.primary }]}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="contract-outline" size={20} color={Colors.white} />
          <Text style={[styles.actionLabel, { color: Colors.white }]}>Kompres</Text>
        </Pressable>
      </View>

      <CompressionModal
        visible={modalVisible}
        items={[item]}
        onClose={() => setModalVisible(false)}
        onStart={async () => {
          const summary = await runBatchCompression([item.id]);
          setModalVisible(false);
          if (summary.failed > 0) {
            Alert.alert(
              'Kompresi Gagal',
              summary.lastError || 'Terjadi kesalahan saat mengompresi media ini.'
            );
          } else if (summary.optimal > 0) {
            Alert.alert(
              'Sudah Optimal',
              'Ukuran hasil kompresi hampir sama dengan file asli (≥ 95%), jadi tidak ada file duplikat yang disimpan.'
            );
          } else if (summary.completed > 0) {
            const detail = summary.deleteWarning
              ? `Hemat ${formatBytes(summary.savedBytes)}.\n\nCatatan: ${summary.deleteWarning}`
              : `Hemat ${formatBytes(summary.savedBytes)}! File hasil kompresi sudah disimpan ke Apple Photos.`;
            Alert.alert('Kompresi Berhasil', detail, [
              { text: 'OK', onPress: () => router.back() },
            ]);
          }
        }}
      />
    </ScrollView>
  );
}

function MetaBox({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <View style={styles.metaBox}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={[styles.metaValue, highlight && { color: Colors.primary }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 32,
  },
  previewWrap: {
    position: 'relative',
    borderRadius: Radius.xl,
    overflow: 'hidden',
  },
  preview: {
    width: '100%',
    height: 280,
    backgroundColor: Colors.surfaceAlt,
  },
  previewBadge: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  previewBadgeText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  metaCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  filename: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primarySoft,
  },
  openBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaBox: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: Colors.white,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  metaLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 2,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: Radius.md,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.background,
  },
  notFoundText: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
  backBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  backBtnText: {
    color: Colors.white,
    fontWeight: '700',
  },
});
