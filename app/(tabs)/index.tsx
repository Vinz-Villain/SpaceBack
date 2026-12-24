import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library/legacy';
import { useRouter } from 'expo-router';
import { Colors, Radius, Spacing } from '../../src/theme';
import { useShrinkStore } from '../../src/store/useShrinkStore';
import { DonutChart } from '../../src/components/DonutChart';
import { PresetSelector } from '../../src/components/PresetSelector';
import { MediaCategory } from '../../src/types';
import { estimateSavedBytes, formatBytes, getCategoryLabel } from '../../src/utils/format';

const CATEGORY_COLORS: Record<MediaCategory, string> = {
  video: Colors.chartVideo,
  photo: Colors.chartPhoto,
  livePhoto: Colors.chartLive,
  skipped: Colors.chartSkipped,
};

export default function ReportScreen() {
  const router = useRouter();
  const {
    items,
    isScanning,
    scanProgress,
    error,
    accessPrivileges,
    activePreset,
    customOptions,
    setActivePreset,
    setCustomOptions,
    requestAndScan,
    totalSavedBytes,
  } = useShrinkStore();

  const summary = useMemo(() => {
    const map: Record<MediaCategory, { count: number; totalBytes: number; savedBytes: number }> = {
      video: { count: 0, totalBytes: 0, savedBytes: 0 },
      photo: { count: 0, totalBytes: 0, savedBytes: 0 },
      livePhoto: { count: 0, totalBytes: 0, savedBytes: 0 },
      skipped: { count: 0, totalBytes: 0, savedBytes: 0 },
    };

    for (const item of items) {
      map[item.category].count += 1;
      map[item.category].totalBytes += item.fileSizeBytes;
      map[item.category].savedBytes += estimateSavedBytes(item, activePreset, customOptions);
    }

    const totalBytes = Object.values(map).reduce((s, c) => s + c.totalBytes, 0);
    const estSaved = Object.values(map).reduce((s, c) => s + c.savedBytes, 0);
    return { map, totalBytes, estSaved };
  }, [items, activePreset, customOptions]);

  const segments = (['video', 'livePhoto', 'photo', 'skipped'] as MediaCategory[]).map((cat) => ({
    label: getCategoryLabel(cat),
    value: summary.map[cat].totalBytes,
    color: CATEGORY_COLORS[cat],
  }));

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heroCard}>
        <DonutChart
          segments={segments}
          totalBytes={summary.totalBytes}
          estimatedSavedBytes={summary.estSaved}
        />

        <Text style={styles.totalLabel}>
          {items.length > 0
            ? `Total sekitar ${formatBytes(summary.totalBytes)} (${items.length} media)`
            : 'Belum ada data pemindaian'}
        </Text>

        {totalSavedBytes > 0 && (
          <View style={styles.savedPill}>
            <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
            <Text style={styles.savedPillText}>
              Sudah hemat {formatBytes(totalSavedBytes)} sepanjang waktu
            </Text>
          </View>
        )}

        <Pressable
          style={[styles.scanButton, isScanning && { opacity: 0.7 }]}
          onPress={requestAndScan}
          disabled={isScanning}
        >
          {isScanning ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Ionicons name="scan-outline" size={18} color={Colors.white} />
          )}
          <Text style={styles.scanButtonText}>
            {isScanning
              ? `Memindai ${scanProgress.scanned}/${scanProgress.total || '...'}...`
              : items.length > 0
                ? 'Pindai Ulang Galeri'
                : 'Pindai Apple Photos'}
          </Text>
        </Pressable>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {accessPrivileges === 'limited' && (
          <View style={styles.limitedBanner}>
            <Ionicons name="warning-outline" size={18} color={Colors.warning} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.limitedText}>
                Izin galeri saat ini <Text style={{ fontWeight: '700' }}>Terbatas</Text>. SpaceBack mungkin tidak bisa menghapus atau melihat semua foto.
              </Text>
              <View style={styles.limitedActions}>
                <Pressable
                  style={styles.limitedBtn}
                  onPress={async () => {
                    try {
                      await MediaLibrary.presentPermissionsPickerAsync();
                    } catch {
                      // fallback to settings
                      Linking.openSettings();
                    }
                  }}
                >
                  <Text style={styles.limitedBtnText}>Pilih Foto</Text>
                </Pressable>
                <Pressable
                  style={[styles.limitedBtn, { backgroundColor: Colors.primary }]}
                  onPress={() => Linking.openSettings()}
                >
                  <Text style={[styles.limitedBtnText, { color: Colors.white }]}>
                    Izinkan Penuh
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preset Kompresi</Text>
        <PresetSelector
          activePreset={activePreset}
          customOptions={customOptions}
          onSelectPreset={setActivePreset}
          onUpdateCustom={setCustomOptions}
        />
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Ringkasan Kategori</Text>
          {items.length > 0 && (
            <Pressable onPress={() => router.push('/(tabs)/list')}>
              <Text style={styles.linkText}>Lihat Daftar</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.catList}>
          {(['video', 'livePhoto', 'photo', 'skipped'] as MediaCategory[]).map((cat) => {
            const data = summary.map[cat];
            return (
              <View key={cat} style={styles.catRow}>
                <View style={[styles.catDot, { backgroundColor: CATEGORY_COLORS[cat] }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.catName}>{getCategoryLabel(cat)}</Text>
                  <Text style={styles.catMeta}>
                    {data.count} item • sekitar {formatBytes(data.totalBytes)}
                  </Text>
                </View>
                {cat !== 'skipped' ? (
                  <View style={styles.catBadge}>
                    <Text style={styles.catBadgeText}>
                      -{formatBytes(data.savedBytes)}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.skippedTag}>Optimal</Text>
                )}
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.noteCard}>
        <Ionicons name="shield-checkmark-outline" size={18} color={Colors.primary} />
        <Text style={styles.noteText}>
          100% privasi terjaga. Semua pemindaian dan kompresi dilakukan langsung di perangkat (on-device). Ukuran file iCloud ditampilkan sebagai &quot;sekitar...&quot; hingga diunduh saat diproses.
        </Text>
      </View>
    </ScrollView>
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
  heroCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  totalLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  savedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.successSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  savedPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.success,
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.md,
    width: '100%',
  },
  scanButtonText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  errorText: {
    color: Colors.danger,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  limitedBanner: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.warningSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: 'flex-start',
    width: '100%',
  },
  limitedText: {
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
  },
  limitedActions: {
    flexDirection: 'row',
    gap: 8,
  },
  limitedBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    backgroundColor: Colors.white,
  },
  limitedBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
  },
  section: {
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  catList: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.md,
  },
  catDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  catName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  catMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  catBadge: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  catBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  skippedTag: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  noteCard: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.primarySoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: 'flex-start',
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    color: Colors.primaryDark,
    lineHeight: 17,
  },
});
