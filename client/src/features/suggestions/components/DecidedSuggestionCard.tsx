// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 저장·제외한 카드가 스택에 남아 재생성·되돌리기를 제공하는 카드 면

import { Image } from 'expo-image';
import { ScrollView, Text, View } from 'react-native';
import { AppButton } from '../../../components/AppButton';
import type { Language } from '../../../types/profile';
import type { Suggestion } from '../../../types/suggestionRecord';
import { suggestionCopyFor } from '../../../util/strings';
import { suggestionStyles as s } from '../screens/suggestionStyles';

/**
 * 결정을 마친 카드 한 장. 이 카드만 새 추천으로 바꾸거나(Regenerate) 결정을 되돌린다(Undo).
 * 식사에 연결해 시도한 추천은 되돌릴 수 없다.
 */
export function DecidedSuggestionCard({
  item, language, position, deciding, decisionFailed, regenerating, regenerationFailed, onRegenerate, onUndo,
}: {
  item: Suggestion;
  language: Language;
  position: string;
  deciding: boolean;
  decisionFailed: boolean;
  regenerating: boolean;
  regenerationFailed: boolean;
  onRegenerate: () => void;
  onUndo: () => void;
}) {
  const c = suggestionCopyFor(language);
  const saved = item.status === 'saved' || item.status === 'tried';
  const busy = deciding || regenerating;
  return (
    <View style={[s.stackFace, saved ? s.savedBackground : s.dismissedBackground]}>
      <Text style={s.cardPosition}>{position}</Text>
      <ScrollView contentContainerStyle={s.decidedContent}>
        <Image source={saved ? require('../../../../assets/ui/suggestion-saved-badge.svg')
          : require('../../../../assets/ui/suggestion-dismissed-badge.svg')}
          style={saved ? s.decidedSavedBadge : s.decidedDismissedBadge} contentFit="contain" />
        <Text style={s.completionTitle}>{saved ? c.savedNotice : c.dismissedNotice}</Text>
        <Text style={s.decidedFood}>{item.whatToTry}</Text>
        {saved && <Text style={s.completionDetail}>{c.savedLocation}</Text>}
        {!saved && item.dismissReasons.length > 0 && <View style={s.completionReasons}>
          <Text style={s.reasonHeading}>{c.because}</Text>
          {item.dismissReasons.map(reason =>
            <Text key={reason} style={[s.text, s.centeredText]}>{c.reasons[reason]}</Text>)}
        </View>}
      </ScrollView>
      <View style={s.decidedActions}>
        {decisionFailed && <Text accessibilityRole="alert" style={s.error}>{c.saveFailed}</Text>}
        {regenerationFailed && <Text accessibilityRole="alert" style={s.error}>{c.generationTitle}</Text>}
        <Text style={[s.muted, s.centeredText]}>{c.regenerateHint}</Text>
        <AppButton variant="suggestion" disabled={busy}
          label={regenerating ? c.generating : regenerationFailed ? c.retry : c.regenerate}
          onPress={onRegenerate} />
        {item.status !== 'tried' && <AppButton variant="suggestion" secondary style={s.leaveButton}
          labelStyle={s.leaveLabel} disabled={busy} label={c.undoLast} onPress={onUndo} />}
      </View>
    </View>
  );
}
