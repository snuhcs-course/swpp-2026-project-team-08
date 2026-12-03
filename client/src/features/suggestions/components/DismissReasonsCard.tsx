// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 제외 이유를 고르는 카드 면 분리

import { Pressable, ScrollView, Text, View } from 'react-native';
import { AppButton } from '../../../components/AppButton';
import { UiAssetIcon } from '../../../components/UiAssetIcon';
import type { Language } from '../../../types/profile';
import type { DismissReason, Suggestion } from '../../../types/suggestionRecord';
import { suggestionCopyFor } from '../../../util/strings';
import { suggestionStyles as s } from '../screens/suggestionStyles';

/** 제외할 카드 한 장의 이유를 고른다. 이유 없이 건너뛰어도 제외한다. */
export function DismissReasonsCard({ item, language, reasons, disabled, failed, onChange, onSkip, onDone }: {
  item: Suggestion;
  language: Language;
  reasons: DismissReason[];
  disabled: boolean;
  failed: boolean;
  onChange: (reasons: DismissReason[]) => void;
  onSkip: () => void;
  onDone: () => void;
}) {
  const c = suggestionCopyFor(language);
  return (
    <View style={[s.stackFace, s.dismissCard]}>
      <Text style={s.muted}>{item.whatToTry}</Text>
      <Text style={s.heading}>{c.dismissTitle}</Text>
      {failed && <Text accessibilityRole="alert" style={s.error}>{c.saveFailed}</Text>}
      <ScrollView contentContainerStyle={s.reasonList}>
        {(Object.keys(c.reasons) as DismissReason[]).map((reason) => <Pressable
          key={reason} accessibilityRole="checkbox"
          accessibilityState={{ checked: reasons.includes(reason) }} disabled={disabled}
          style={s.reasonChoice}
          onPress={() => onChange(reasons.includes(reason)
            ? reasons.filter((value) => value !== reason) : [...reasons, reason])}>
          <View style={[s.checkbox, reasons.includes(reason) && s.checkboxChecked]}>
            {reasons.includes(reason) && <UiAssetIcon name="suggestion-checked" />}
          </View>
          <Text style={[s.text, s.grow]}>{c.reasons[reason]}</Text>
        </Pressable>)}
      </ScrollView>
      <View style={s.reasonActions}>
        <AppButton variant="suggestion" style={s.reasonButton} secondary label={c.skipReason}
          disabled={disabled} onPress={onSkip} />
        <AppButton variant="suggestion" style={s.reasonButton}
          disabled={disabled || !reasons.length} label={c.done} onPress={onDone} />
      </View>
    </View>
  );
}
