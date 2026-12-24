import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { Colors } from '../theme';
import { formatBytes } from '../utils/format';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  totalBytes: number;
  estimatedSavedBytes: number;
  size?: number;
  strokeWidth?: number;
}

export function DonutChart({
  segments,
  totalBytes,
  estimatedSavedBytes,
  size = 188,
  strokeWidth = 18,
}: DonutChartProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const savingsPct =
    totalBytes > 0 ? Math.round((estimatedSavedBytes / totalBytes) * 100) : 0;

  let cumulativeOffset = 0;
  const safeTotal = Math.max(
    1,
    segments.reduce((sum, s) => sum + Math.max(0, s.value), 0)
  );

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${center}, ${center}`}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={Colors.surfaceAlt}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {segments.map((seg) => {
            if (seg.value <= 0) return null;
            const fraction = seg.value / safeTotal;
            const strokeDasharray = `${fraction * circumference} ${circumference}`;
            const strokeDashoffset = -cumulativeOffset * circumference;
            cumulativeOffset += fraction;
            return (
              <Circle
                key={seg.label}
                cx={center}
                cy={center}
                r={radius}
                stroke={seg.color}
                strokeWidth={strokeWidth}
                fill="none"
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="butt"
              />
            );
          })}
        </G>
      </Svg>
      <View style={styles.centerText}>
        <Text style={styles.pct}>{savingsPct}%</Text>
        <Text style={styles.subLabel}>Est. Hemat</Text>
        <Text style={styles.savedText}>{formatBytes(estimatedSavedBytes)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pct: {
    fontSize: 32,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: -0.5,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  savedText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    marginTop: 2,
  },
});
