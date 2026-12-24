import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing } from '../theme';
import { CustomPresetOptions, PresetId, VIDEO_PRESETS } from '../types';

interface PresetSelectorProps {
  activePreset: PresetId;
  customOptions: CustomPresetOptions;
  onSelectPreset: (preset: PresetId) => void;
  onUpdateCustom: (opts: Partial<CustomPresetOptions>) => void;
  compact?: boolean;
}

const PRESET_ORDER: PresetId[] = ['max', 'balanced', 'keep4k', 'custom'];

export function PresetSelector({
  activePreset,
  customOptions,
  onSelectPreset,
  onUpdateCustom,
  compact = false,
}: PresetSelectorProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.pillRow}>
        {PRESET_ORDER.map((id) => {
          const isActive = activePreset === id;
          const label = id === 'custom' ? 'Khusus' : VIDEO_PRESETS[id].shortLabel;
          const badge = id !== 'custom' ? VIDEO_PRESETS[id].badge : undefined;
          return (
            <Pressable
              key={id}
              onPress={() => onSelectPreset(id)}
              style={[styles.pill, isActive && styles.pillActive]}
            >
              <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                {label}
              </Text>
              {!compact && badge && (
                <Text style={[styles.badgeText, isActive && styles.badgeTextActive]}>
                  {badge}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {!compact && (
        <Text style={styles.description}>
          {activePreset === 'custom'
            ? `Custom: ${customOptions.maxResolution === 0 ? 'Resolusi Asli' : `${customOptions.maxResolution}p`} • ${customOptions.fps} fps • ${customOptions.codec.toUpperCase()}`
            : VIDEO_PRESETS[activePreset].description}
        </Text>
      )}

      {activePreset === 'custom' && (
        <View style={styles.customPanel}>
          <Text style={styles.customLabel}>Resolusi Maksimum</Text>
          <View style={styles.optionRow}>
            {([720, 1080, 2160, 0] as const).map((res) => (
              <Pressable
                key={res}
                onPress={() => onUpdateCustom({ maxResolution: res })}
                style={[
                  styles.optionChip,
                  customOptions.maxResolution === res && styles.optionChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.optionChipText,
                    customOptions.maxResolution === res && styles.optionChipTextActive,
                  ]}
                >
                  {res === 0 ? 'Asli' : `${res}p`}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.customLabel, { marginTop: Spacing.md }]}>Frame Rate & Codec</Text>
          <View style={styles.optionRow}>
            {([24, 30, 60] as const).map((fps) => (
              <Pressable
                key={fps}
                onPress={() => onUpdateCustom({ fps })}
                style={[
                  styles.optionChip,
                  customOptions.fps === fps && styles.optionChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.optionChipText,
                    customOptions.fps === fps && styles.optionChipTextActive,
                  ]}
                >
                  {fps} fps
                </Text>
              </Pressable>
            ))}
            {(['hevc', 'h264'] as const).map((codec) => (
              <Pressable
                key={codec}
                onPress={() => onUpdateCustom({ codec })}
                style={[
                  styles.optionChip,
                  customOptions.codec === codec && styles.optionChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.optionChipText,
                    customOptions.codec === codec && styles.optionChipTextActive,
                  ]}
                >
                  {codec.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.sm,
  },
  pillRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
  },
  pill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: Radius.sm,
  },
  pillActive: {
    backgroundColor: Colors.primary,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  pillTextActive: {
    color: Colors.white,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '600',
    color: Colors.primary,
    marginTop: 1,
  },
  badgeTextActive: {
    color: '#DBEAFE',
  },
  description: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 17,
    paddingHorizontal: 2,
  },
  customPanel: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  customLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 6,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  optionChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  optionChipActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  optionChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  optionChipTextActive: {
    color: Colors.primary,
  },
});
