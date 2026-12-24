import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing } from '../theme';
import { MediaItem } from '../types';
import { useShrinkStore } from '../store/useShrinkStore';
import { estimateSavedBytes, formatBytes } from '../utils/format';

interface CompressionModalProps {
  visible: boolean;
  items: MediaItem[];
  onClose: () => void;
  onStart: () => void;
}

export function CompressionModal({
  visible,
  items,
  onClose,
  onStart,
}: CompressionModalProps) {
  const {
    activePreset,
    customOptions,
    deleteOriginal,
    setDeleteOriginal,
    isCompressing,
    queue,
    currentQueueIndex,
  } = useShrinkStore();

  const totalBytes = items.reduce((s, i) => s + i.fileSizeBytes, 0);
  const estSaved = items.reduce(
    (s, i) => s + estimateSavedBytes(i, activePreset, customOptions),
    0
  );
  const hasLivePhotos = items.some((i) => i.isLivePhoto);
  const hasPortrait = items.some((i) => i.isPortrait);

  const currentItem = queue[currentQueueIndex];
  const progressPct = currentItem ? Math.round(currentItem.progress * 100) : 0;
  const doneCount = queue.filter((q) => q.status === 'done' || q.status === 'optimal').length;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!isCompressing) onClose();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {isCompressing ? (
            <View style={styles.progressBox}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.title}>Mengompresi di Perangkat...</Text>
              <Text style={styles.progressSub}>
                {doneCount + 1 > queue.length ? queue.length : doneCount + 1} dari {queue.length} file
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${progressPct}%` }]} />
              </View>
              <Text style={styles.filenameText} numberOfLines={1}>
                {currentItem?.filename ?? ''} ({progressPct}%)
              </Text>
              <View style={styles.warningBox}>
                <Ionicons name="sunny-outline" size={16} color={Colors.warning} />
                <Text style={styles.warningText}>
                  Biarkan aplikasi tetap terbuka selama proses berlangsung agar iOS tidak menjeda kompresi.
                </Text>
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.title}>
                Kompres {items.length} Item Terpilih?
              </Text>
              <Text style={styles.subtitle}>
                Total ukuran {formatBytes(totalBytes)} • Est. hemat{' '}
                <Text style={{ color: Colors.primary, fontWeight: '700' }}>
                  {formatBytes(estSaved)}
                </Text>
              </Text>

              {hasLivePhotos && (
                <View style={styles.infoBanner}>
                  <Ionicons name="information-circle" size={18} color={Colors.chartLive} />
                  <Text style={styles.infoBannerText}>
                    Salinan <Text style={{ fontWeight: '700' }}>Live Photos</Text> hanya menyimpan foto diamnya dan tidak menyertakan gerakan dan suara.
                  </Text>
                </View>
              )}

              {hasPortrait && (
                <View style={styles.warningBox}>
                  <Ionicons name="alert-circle" size={16} color={Colors.warning} />
                  <Text style={styles.warningText}>
                    Salinan foto efek Potret tidak menyertakan data kedalaman yang bisa diedit ulang.
                  </Text>
                </View>
              )}

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, paddingRight: Spacing.md }}>
                  <Text style={styles.toggleTitle}>Hapus file asli setelah selesai</Text>
                  <Text style={styles.toggleDesc}>
                    Pindahkan file asli ke album Baru Dihapus (30 hari) untuk mencegah duplikasi memori.
                  </Text>
                </View>
                <Switch
                  value={deleteOriginal}
                  onValueChange={setDeleteOriginal}
                  trackColor={{ false: Colors.border, true: Colors.primary }}
                  thumbColor={Colors.white}
                />
              </View>

              <View style={styles.buttonRow}>
                <Pressable style={styles.cancelBtn} onPress={onClose}>
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </Pressable>
                <Pressable style={styles.confirmBtn} onPress={onStart}>
                  <Text style={styles.confirmBtnText}>Mulai Kompres</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.xl,
    paddingBottom: 34,
    gap: Spacing.md,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  infoBanner: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: '#F3E8FF',
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: 'flex-start',
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#5B21B6',
    lineHeight: 17,
  },
  warningBox: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.warningSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: 'flex-start',
    width: '100%',
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  toggleDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  confirmBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.white,
  },
  progressBox: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  progressSub: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  barTrack: {
    width: '100%',
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.surfaceAlt,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: Colors.primary,
  },
  filenameText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
});
