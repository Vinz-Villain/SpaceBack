import React from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing } from '../../src/theme';
import { useShrinkStore } from '../../src/store/useShrinkStore';
import { formatBytes, formatDate } from '../../src/utils/format';

export default function HistoryScreen() {
  const { history, totalSavedBytes, resetHistory } = useShrinkStore();

  const handleClear = () => {
    Alert.alert(
      'Hapus Riwayat?',
      'Semua catatan riwayat kompresi di perangkat ini akan dihapus.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: resetHistory },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Total Ruang Dihemat</Text>
        <Text style={styles.summaryValue}>{formatBytes(totalSavedBytes)}</Text>
        <Text style={styles.summarySub}>
          {history.filter((h) => h.status === 'completed').length} file berhasil dikompresi
        </Text>
      </View>

      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Log Kompresi</Text>
        {history.length > 0 && (
          <Pressable onPress={handleClear}>
            <Text style={styles.clearText}>Bersihkan</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={history}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const pct =
            item.originalBytes > 0
              ? Math.round((item.savedBytes / item.originalBytes) * 100)
              : 0;
          return (
            <View style={styles.row}>
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor:
                      item.status === 'completed'
                        ? Colors.successSoft
                        : item.status === 'optimal'
                          ? Colors.primarySoft
                          : Colors.dangerSoft,
                  },
                ]}
              >
                <Ionicons
                  name={
                    item.status === 'completed'
                      ? 'checkmark'
                      : item.status === 'optimal'
                        ? 'sparkles'
                        : 'close'
                  }
                  size={16}
                  color={
                    item.status === 'completed'
                      ? Colors.success
                      : item.status === 'optimal'
                        ? Colors.primary
                        : Colors.danger
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.filename} numberOfLines={1}>
                  {item.filename}
                </Text>
                <Text style={styles.meta}>
                  {formatBytes(item.originalBytes)} → {formatBytes(item.compressedBytes)} •{' '}
                  {formatDate(item.createdAt)}
                </Text>
              </View>
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor:
                      item.status === 'completed'
                        ? Colors.successSoft
                        : item.status === 'optimal'
                          ? Colors.primarySoft
                          : Colors.dangerSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    {
                      color:
                        item.status === 'completed'
                          ? Colors.success
                          : item.status === 'optimal'
                            ? Colors.primary
                            : Colors.danger,
                    },
                  ]}
                >
                  {item.status === 'optimal'
                    ? 'Optimal'
                    : item.status === 'failed'
                      ? 'Gagal'
                      : `-${pct}%`}
                </Text>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="time-outline" size={34} color={Colors.textMuted} />
            <Text style={styles.emptyText}>
              Belum ada riwayat kompresi. Mulai kompres media dari tab Laporan, Geser, atau Daftar.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  summaryCard: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 4,
    marginBottom: Spacing.lg,
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#DBEAFE',
  },
  summaryValue: {
    fontSize: 36,
    fontWeight: '800',
    color: Colors.white,
    letterSpacing: -0.5,
  },
  summarySub: {
    fontSize: 12,
    color: '#DBEAFE',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  clearText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.danger,
  },
  list: {
    gap: Spacing.sm,
    paddingBottom: 32,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filename: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  meta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 56,
    gap: Spacing.sm,
  },
  emptyText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
});
