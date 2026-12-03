// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 식사 기록의 음식 결과 필터 패널

import { Pressable, Text, View } from 'react-native';
import { outcomeValues } from '../../../types/afterMealReview';
import type { Language } from '../../../types/profile';
import type { Outcome } from '../../../types/reviewRecord';
import { copyFor } from '../../../util/strings';
import { styles } from '../screens/mealLogStyles';

/** 필터 버튼으로 펼치는 패널. 음식 결과를 여러 개 고르거나 한 번에 해제한다. */
export function OutcomeFilterPanel({ language, outcomes, onToggle, onClear }: {
  language: Language;
  outcomes: readonly Outcome[];
  onToggle: (outcome: Outcome) => void;
  onClear: () => void;
}) {
  const s = copyFor(language);
  const m = s.mealLog;
  return (
    <View accessibilityLabel={m.outcomeFilter} style={styles.outcomeFilterPanel}>
      <View style={styles.outcomeFilterHeading}>
        <Text style={styles.outcomeFilterTitle}>{m.outcomeFilterTitle}</Text>
        {outcomes.length ? (
          <Pressable accessibilityRole="button" accessibilityLabel={m.clearOutcomeFilter} onPress={onClear} hitSlop={8}>
            <Text style={styles.outcomeFilterClear}>{m.clear}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.outcomeFilterRow}>
        {outcomeValues.map((outcome) => {
          const selected = outcomes.includes(outcome);
          return (
            <Pressable
              key={outcome}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              onPress={() => onToggle(outcome)}
              hitSlop={4}
              style={[styles.outcomeFilterChip, selected && styles.outcomeFilterChipOn]}
            >
              <Text style={[styles.outcomeFilterChipText, selected && styles.outcomeFilterChipTextOn]}>
                {s.afterMealReview.outcomes[outcome]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
