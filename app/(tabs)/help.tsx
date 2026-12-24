import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing } from '../../src/theme';

const STEPS = [
  'Buka aplikasi Foto (Apple Photos) di iPhone kamu.',
  'Masuk ke tab Album, lalu gulir ke bawah ke Utilitas → Baru Dihapus (Recently Deleted).',
  'Verifikasi dengan Face ID / Passcode.',
  'Ketuk Pilih → Hapus Semua untuk langsung membebaskan ruang penyimpanan iPhone.',
];

const FAQS = [
  {
    q: 'Apakah foto & video saya diunggah ke internet?',
    a: 'Tidak sama sekali. Seluruh pemindaian dan kompresi berjalan 100% di dalam perangkat (on-device) menggunakan hardware encoder bawaan iOS.',
  },
  {
    q: 'Kenapa ukuran file di Laporan tertulis "sekitar..."?',
    a: 'Untuk aset yang disimpan di iCloud Photos dan belum diunduh penuh ke perangkat, iOS tidak langsung memberi ukuran byte akurat. SpaceBack menghitung ukuran aktual begitu file diunduh saat dikompres.',
  },
  {
    q: 'Apa yang terjadi pada Live Photos saat dikompres?',
    a: 'SpaceBack menyimpan foto diamnya saja dan membuang klip video pendeknya. Ini merupakan sumber penghematan memori terbesar (hingga 80–85%).',
  },
  {
    q: 'Bagaimana jika hasil kompresi ternyata hampir sama besarnya?',
    a: 'Fitur Safety Check akan otomatis membatalkan penyimpanan jika hasil kompresi ≥ 95% dari ukuran asli, lalu menandai file sebagai Sudah Optimal.',
  },
];

export default function HelpScreen() {
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.guideCard}>
        <View style={styles.guideHeader}>
          <Ionicons name="trash-bin-outline" size={20} color={Colors.primary} />
          <Text style={styles.guideTitle}>Cara Mengosongkan Baru Dihapus</Text>
        </View>
        <Text style={styles.guideDesc}>
          Saat kamu mengaktifkan opsi hapus file asli, iOS memindahkannya ke album Baru Dihapus selama 30 hari. Untuk langsung merasakan ruang lega:
        </Text>
        <View style={styles.stepList}>
          {STEPS.map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={styles.sectionTitle}>Pertanyaan Umum (FAQ)</Text>

      <View style={styles.faqList}>
        {FAQS.map((item, i) => (
          <View key={i} style={styles.faqCard}>
            <Text style={styles.faqQ}>{item.q}</Text>
            <Text style={styles.faqA}>{item.a}</Text>
          </View>
        ))}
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
  guideCard: {
    backgroundColor: Colors.primarySoft,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  guideTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  guideDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
  },
  stepList: {
    gap: Spacing.sm,
    marginTop: 4,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '800',
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
    lineHeight: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  faqList: {
    gap: Spacing.sm,
  },
  faqCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  faqQ: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  faqA: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
});
