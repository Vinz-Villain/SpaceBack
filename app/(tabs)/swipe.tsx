import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Colors, Radius, Spacing } from '../../src/theme';
import { useShrinkStore } from '../../src/store/useShrinkStore';
import { CompressionModal } from '../../src/components/CompressionModal';
import {
  estimateCompressedBytes,
  formatBytes,
  formatDuration,
  getCategoryLabel,
} from '../../src/utils/format';

export default function SwipeScreen() {
  const {
    items,
    activePreset,
    customOptions,
    skipItemInSession,
    removeItemFromList,
    runBatchCompression,
    requestAndScan,
  } = useShrinkStore();

  const [modalVisible, setModalVisible] = useState(false);

  const candidates = useMemo(
    () => items.filter((i) => i.category !== 'skipped'),
    [items]
  );

  const current = candidates[0];

  const handleDelete = () => {
    if (!current) return;
    Alert.alert(
      'Hapus Media?',
      `"${current.filename}" akan dipindahkan ke album Baru Dihapus di Apple Photos (tersimpan 30 hari).`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await MediaLibrary.deleteAssetsAsync([current.id]);
              removeItemFromList(current.id);
            } catch {
              // User cancelled system prompt
            }
          },
        },
      ]
    );
  };

  if (!current) {
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIcon}>
          <Ionicons name="checkmark-done-outline" size={36} color={Colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>Tidak ada antrean untuk digeser</Text>
        <Text style={styles.emptySubtitle}>
          Pindai galeri Apple Photos terlebih dahulu di tab Laporan untuk meninjau file terbesar satu per satu.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={requestAndScan}>
          <Text style={styles.primaryBtnText}>Pindai Galeri</Text>
        </Pressable>
      </View>
    );
  }

  const estAfter = estimateCompressedBytes(current, activePreset, customOptions);

  return (
    <View style={styles.container}>
      <Text style={styles.counterText}>
        {candidates.length} media tersisa • diurutkan dari ukuran terbesar
      </Text>

      <View style={styles.card}>
        <Image
          source={{ uri: current.uri }}
          style={styles.preview}
          contentFit="cover"
        />
        <View style={styles.badgeOverlay}>
          <View style={styles.typeBadge}>
            <Text style={styles.typeBadgeText}>
              {getCategoryLabel(current.category)}
              {current.duration > 0 ? ` • ${formatDuration(current.duration)}` : ''}
            </Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <Text style={styles.filename} numberOfLines={1}>
            {current.filename}
          </Text>
          <Text style={styles.metaText}>
            {current.width} × {current.height} • {current.isSizeEstimated ? 'sekitar ' : ''}
            {formatBytes(current.fileSizeBytes)} →{' '}
            <Text style={{ color: Colors.primary, fontWeight: '700' }}>
              {formatBytes(estAfter)}
            </Text>
          </Text>
          {current.isLivePhoto && (
            <Text style={styles.liveNote}>
              Live Photo: kompresi akan menyimpan foto diamnya saja.
            </Text>
          )}
        </View>
      </View>

      <View style={styles.actionRow}>
        <Pressable
          style={[styles.actionBtn, { backgroundColor: Colors.dangerSoft }]}
          onPress={handleDelete}
        >
          <Ionicons name="trash-outline" size={24} color={Colors.danger} />
          <Text style={[styles.actionLabel, { color: Colors.danger }]}>Hapus</Text>
        </Pressable>

        <Pressable
          style={[styles.actionBtn, { backgroundColor: Colors.surface }]}
          onPress={() => skipItemInSession(current.id)}
        >
          <Ionicons name="arrow-forward-outline" size={24} color={Colors.textSecondary} />
          <Text style={[styles.actionLabel, { color: Colors.textSecondary }]}>Simpan</Text>
        </Pressable>

        <Pressable
          style={[styles.actionBtn, { backgroundColor: Colors.primary }]}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="contract-outline" size={24} color={Colors.white} />
          <Text style={[styles.actionLabel, { color: Colors.white }]}>Kompres</Text>
        </Pressable>
      </View>

      <CompressionModal
        visible={modalVisible}
        items={[current]}
        onClose={() => setModalVisible(false)}
        onStart={async () => {
          await runBatchCompression([current.id]);
          setModalVisible(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: Spacing.lg,
    justifyContent: 'space-between',
    paddingBottom: 24,
  },
  counterText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  card: {
    flex: 1,
    marginVertical: Spacing.md,
    borderRadius: Radius.xl,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  preview: {
    flex: 1,
    width: '100%',
    backgroundColor: Colors.surfaceAlt,
  },
  badgeOverlay: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
  },
  typeBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  typeBadgeText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  cardBody: {
    padding: Spacing.lg,
    gap: 4,
    backgroundColor: Colors.white,
  },
  filename: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  metaText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  liveNote: {
    fontSize: 11,
    color: Colors.chartLive,
    fontWeight: '600',
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: Radius.lg,
    gap: 4,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxl,
    gap: Spacing.md,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 12,
    borderRadius: Radius.md,
    marginTop: Spacing.xs,
  },
  primaryBtnText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
});
