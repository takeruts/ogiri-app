import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { borderRadius, colors, spacing, typography } from '../constants/theme';
import type { ScoreResult } from '../services/geminiService';

type AnswerOriginProps = {
  aiAssisted: boolean;
  onChange: (next: boolean) => void;
};

const practiceLabel = '生成AIが作った回答で練習する';
const practiceHelp = '自己申告制です。練習の得点は半分になり、ランキングと履歴には残りません。';

export const AnswerOrigin = ({ aiAssisted = false, onChange }: AnswerOriginProps) => (
  <Pressable
    accessibilityRole="checkbox"
    accessibilityState={{ checked: aiAssisted }}
    accessibilityLabel={`${practiceLabel}。${practiceHelp}`}
    onPress={() => onChange(!aiAssisted)}
    style={({ pressed }) => [
      styles.panel,
      styles.origin,
      aiAssisted && styles.practice,
      pressed && styles.pressed,
    ]}
  >
    <View style={[styles.box, aiAssisted && styles.checked]}>
      {aiAssisted && <Text style={styles.tick}>✓</Text>}
    </View>
    <View style={styles.originText}>
      <Text style={styles.label}>{practiceLabel}</Text>
      <Text style={styles.note}>{practiceHelp}</Text>
    </View>
  </Pressable>
);

const criteria = [
  ['observation', '日常の観察', 40],
  ['empathy', '本音への共感', 25],
  ['twist', '笑いのひねり', 20],
  ['fit', 'お題との相性', 15],
] as const;

export const ScoreBreakdown = ({ result }: { result: ScoreResult }) => {
  const { breakdown, baseScore, timeBonus, aiAssisted, limitReason, saveFailed } = result;
  const beforePractice = Math.min(100, baseScore + timeBonus);

  return (
    <View style={styles.panel}>
      <Text style={styles.label} accessibilityRole="header">採点の内訳</Text>
      {criteria.map(([key, label, max]) => (
        <View key={key} style={styles.row}>
          <Text style={styles.item}>{label}</Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(breakdown[key] / max) * 100}%` }]} />
          </View>
          <Text style={styles.points}>
            <Text style={styles.earned}>{breakdown[key]}</Text> / {max}点
          </Text>
        </View>
      ))}
      {!!limitReason && <Text style={styles.note}>{limitReason}</Text>}
      {timeBonus > 0 && (
        <Text style={styles.note}>瞬発力ボーナス　+{timeBonus}点（上限100点）</Text>
      )}
      {aiAssisted && (
        <View style={styles.practiceNote}>
          <Text style={styles.label}>生成AIで練習　{beforePractice}点の半分</Text>
          <Text style={styles.note}>
            {beforePractice % 2 === 1 ? '小数点以下は切り捨てます。' : ''}
            ランキングと履歴には残りません。
          </Text>
        </View>
      )}
      {saveFailed && (
        <Text accessibilityRole="alert" style={[styles.note, styles.warning]}>
          今回の結果を保存できませんでした。
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    alignSelf: 'stretch',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  origin: { flexDirection: 'row', alignItems: 'flex-start' },
  originText: { flex: 1, gap: spacing.xs },
  practice: { borderColor: colors.primaryDark, backgroundColor: colors.primarySoft },
  pressed: { backgroundColor: colors.surfaceHover },
  box: {
    width: 21,
    height: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.primaryDark,
    borderWidth: 1.5,
    borderRadius: 5,
  },
  checked: { backgroundColor: colors.primaryDark },
  tick: { fontSize: 16, lineHeight: 18, fontWeight: '700', color: colors.textInverse },
  label: { ...typography.bodySmall, color: colors.text, fontWeight: '700' },
  note: { ...typography.bodySmall, color: colors.text, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  item: { ...typography.bodySmall, color: colors.text, width: 90 },
  track: {
    flex: 1,
    height: 6,
    backgroundColor: colors.surfaceHover,
    borderRadius: borderRadius.round,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.primary, borderRadius: borderRadius.round },
  points: {
    ...typography.bodySmall,
    color: colors.text,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
    minWidth: 70,
  },
  earned: { color: colors.primaryDark, fontWeight: '700', fontSize: 16 },
  practiceNote: { padding: spacing.sm, backgroundColor: colors.primarySoft, borderRadius: borderRadius.sm },
  warning: { padding: spacing.sm, backgroundColor: colors.errorSoft, borderRadius: borderRadius.sm },
});
