import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing } from '../theme';
import { CustomPresetOptions, PHOTO_PRESETS, PresetId, VIDEO_PRESETS } from '../types';

interface PresetSelectorProps {
  activePreset: PresetId;
  customOptions: CustomPresetOptions;
  onSelectPreset: (preset: PresetId) => void;
  onUpdateCustom: (opts: Partial<CustomPresetOptions>) => void;
  mediaType?: 'video' | 'photo' | 'livePhoto';
  compact?: boolean;
}

const VIDEO_PRESET_ORDER: PresetId[] = ['max', 'balanced', 'keep4k', 'custom'];
const PHOTO_PRESET_ORDER: Exclude<PresetId, 'custom'>[] = ['max', 'balanced', 'keep4k'];

export function PresetSelector({
  activePreset,
  customOptions,
  onSelectPreset,
  onUpdateCustom,
  mediaType = 'video',
  compact = false,
}: PresetSelectorProps) {
  const isPhotoMode = mediaType === 'photo' || mediaType === 'livePhoto';
  const effectivePreset: PresetId =
    isPhotoMode && activePreset === 'custom' ? 'balanced' : activePreset;
  const presetOrder = isPhotoMode ? PHOTO_PRESET_ORDER : VIDEO_PRESET_ORDER;

  return (
    <View style={styles.wrapper}>
      <View style={styles.pillRow}>
        {presetOrder.map((id) => {
          const isActive = effectivePreset === id;
          const label = isPhotoMode
            ? PHOTO_PRESETS[id as Exclude<PresetId, 'custom'>].shortLabel
            : id === 'custom'
              ? 'Khusus'
              : VIDEO_PRESETS[id].shortLabel;
          const badge =
            id !== 'custom'
              ? isPhotoMode
                ? PHOTO_PRESETS[id].badge
                : VIDEO_PRESETS[id].badge
              : undefined;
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
          {isPhotoMode
            ? `${PHOTO_PRESETS[effectivePreset as Exclude<PresetId, 'custom'>].description}${
                mediaType === 'livePhoto'
                  ? ' Klip gerak & suara Live Photo akan dihapus.'
                  : ''
              }`
            : effectivePreset === 'custom'
              ? `Custom: ${customOptions.maxResolution === 0 ? 'Resolusi Asli' : `${customOptions.maxResolution}p`} • ${customOptions.fps} fps • ${customOptions.codec.toUpperCase()}`
              : VIDEO_PRESETS[effectivePreset].description}
        </Text>
      )}

      {!isPhotoMode && effectivePreset === 'custom' && (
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
