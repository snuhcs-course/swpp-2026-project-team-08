// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 음식 단위 추천 대상과 새 거절 사유 키 적용
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: Eaten 대상의 어려움·추천 제외 및 빈 단계 건너뛰기

// AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo
// Changed: Keep target chooser available with existing selections and cards

// AI-generated with GPT-6, 2026-11-13, reviewed by Haechan Jung
// Changed: 추가 추천 선택 화면 연결 및 Skip 버튼 제거
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 홈 추천의 결정·재생성·체크인 연결과 시도한 카드의 되돌리기 숨김
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 재생성 일일 한도 제거, 거절 화면에 추천 음식 이름 표시
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 추천 생성 연결 실패에 공통 안내 표시
// AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
// Changed: 추천 세 장 스택의 카드별 결정·재생성과 Use now 후 카드 복귀
// AI-generated with GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
// Changed: Combine batch suggestions with offline request handling

import { Redirect, router, useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../../components/AppHeader';
import { ConnectionErrorView } from '../../../components/ConnectionErrorView';
import { UiAssetIcon } from '../../../components/UiAssetIcon';
import { useAuth } from '../../../providers/AuthProvider';
import { useProfile } from '../../../providers/ProfileProvider';
import type { DismissReason } from '../../../types/suggestionRecord';
import { suggestionCopyFor } from '../../../util/strings';
import { DecidedSuggestionCard } from '../components/DecidedSuggestionCard';
import { DismissReasonsCard } from '../components/DismissReasonsCard';
import { RecommendationCard } from '../components/RecommendationCard';
import { RecommendationStateCard } from '../components/RecommendationStateCard';
import { SuggestionCardStack } from '../components/SuggestionCardStack';
import { useRecommendationFlow } from '../hooks/useRecommendationFlow';
import { suggestionStyles as s } from './suggestionStyles';

function RecommendationContent({ userId }: { userId: string }) {
  const { language } = useProfile();
  const c = suggestionCopyFor(language);
  const model = useRecommendationFlow(userId);
  const { slots, ready, trackShown } = model;
  const [front, setFront] = useState(0);
  // 자리별로 고르는 중인 제외 이유. null 이면 그 자리는 이유를 고르는 중이 아니다.
  const [reasons, setReasons] = useState<(DismissReason[] | null)[]>(() => slots.map(() => null));
  const setSlotReasons = (slot: number, value: DismissReason[] | null) =>
    setReasons(current => current.map((item, index) => index === slot ? value : item));
  const frontSlot = slots[front];
  const frontCard = frontSlot.card;
  const frontReasons = reasons[front];
  useEffect(() => { if (ready) trackShown(front); }, [ready, front, trackShown]);

  // Use now 로 저장하고 체크인을 연 카드. 이 추천을 시도한 식사를 저장하지 않고 돌아오면
  // 저장을 되돌려 완료 면이 아닌 같은 카드로 돌아온다. 그동안 그 카드는 결정 전 면을 유지한다.
  const [usedNowId, setUsedNowId] = useState<string | null>(null);
  const usedNowSlot = usedNowId === null ? -1
    : slots.findIndex(slot => slot.card?.id === usedNowId && slot.card.status === 'saved');
  const awaitingReturn = usedNowSlot >= 0;
  const focused = useIsFocused();
  const leftForCheckin = useRef(false);
  const restoreCard = useEffectEvent(() => {
    model.changeDecision(usedNowSlot, 'pending', [], undefined, () => setUsedNowId(null));
  });
  useEffect(() => {
    if (!focused) {
      if (awaitingReturn) leftForCheckin.current = true;
      return;
    }
    if (!leftForCheckin.current) return;
    leftForCheckin.current = false;
    if (awaitingReturn) restoreCard();
  }, [focused, awaitingReturn]);
  const undecided = (slot: number) => slots[slot].card?.status === 'pending' || slot === usedNowSlot;
  const choosing = undecided(front) && !frontReasons;
  const frontLocked = frontSlot.deciding || front === usedNowSlot;

  const saveAndOpenCheckin = () => model.changeDecision(front, 'saved', [], savedSuggestion => {
    setUsedNowId(savedSuggestion.id);
    router.push({ pathname: '/meal-checkin', params: { tryingSuggestionId: savedSuggestion.id } });
  });
  const back = useCallback(() => {
    if (model.deciding) return;
    if (frontCard?.status === 'pending' && frontReasons) {
      setReasons(current => current.map((item, index) => index === front ? null : item));
    } else router.dismissTo('/home');
  }, [model.deciding, frontCard?.status, frontReasons, front]);
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => listener.remove();
  }, [back]));

  const renderCard = (slot: number, isFront: boolean) => {
    const { card, deciding, decisionFailed, regenerating, regenerationFailed } = slots[slot];
    if (!card) return null;
    const position = c.count(slot + 1, slots.length);
    const slotReasons = reasons[slot];
    if (!undecided(slot)) return <DecidedSuggestionCard item={card} language={language}
      position={position} deciding={deciding} decisionFailed={decisionFailed}
      regenerating={regenerating} regenerationFailed={regenerationFailed}
      onRegenerate={() => { setSlotReasons(slot, null); model.regenerate(slot); }}
      onUndo={() => { setSlotReasons(slot, null); model.changeDecision(slot, 'pending'); }} />;
    if (slotReasons) return <DismissReasonsCard item={card} language={language} reasons={slotReasons}
      disabled={deciding} failed={decisionFailed}
      onChange={value => setSlotReasons(slot, value)}
      onSkip={() => model.changeDecision(slot, 'dismissed', [])}
      onDone={() => model.changeDecision(slot, 'dismissed', slotReasons)} />;
    return <RecommendationCard key={card.id} item={card} language={language} position={position}
      disabled={!isFront || deciding || slot === usedNowSlot} />;
  };

  return <SafeAreaView style={s.root} edges={['top', 'bottom']}>
    <AppHeader title={c.title} backLabel={frontReasons ? c.back : c.backHome} onBack={back} disabled={model.deciding} />
    <ScrollView contentContainerStyle={s.recommendationContent}>
      {ready
        ? <SuggestionCardStack count={slots.length} front={front} onFrontChange={setFront}
          renderCard={renderCard} cardLabel={index => c.showCard(index + 1, slots.length)} />
        : model.connectionFailed
          ? <ConnectionErrorView language={language} onRetry={model.request} />
          : <RecommendationStateCard language={language} failed={model.generationFailed} onRetry={model.request} />}
    </ScrollView>
    {/* 결정된 카드와 이유를 고르는 카드에서는 버튼을 숨기되 자리는 남겨 스택 높이가 변하지 않게 한다. */}
    {ready && <View style={[s.recommendationFooter, !choosing && s.hiddenFooter]}
      pointerEvents={choosing ? 'auto' : 'none'}
      aria-hidden={!choosing}
      accessibilityElementsHidden={!choosing}
      importantForAccessibility={choosing ? 'auto' : 'no-hide-descendants'}>
      {choosing && frontSlot.decisionFailed && <Text accessibilityRole="alert" style={s.error}>{c.saveFailed}</Text>}
      <View style={s.recommendationActions}>
        <Pressable accessibilityRole="button" accessibilityLabel={c.dismiss} disabled={!choosing || frontLocked}
          style={[s.labeledAction, frontLocked && s.disabled]} onPress={() => setSlotReasons(front, [])}>
          <View style={[s.actionCircle, s.dismissAction]}><UiAssetIcon name="suggestion-dismiss" /></View>
          <Text style={s.actionCaption}>{c.dismissCaption}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={c.useNow} disabled={!choosing || frontLocked}
          style={[s.useNowAction, frontLocked && s.disabled]} onPress={saveAndOpenCheckin}>
          <Text style={s.useNowLabel}>{c.useNow}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={c.save} disabled={!choosing || frontLocked}
          style={[s.labeledAction, frontLocked && s.disabled]} onPress={() => model.changeDecision(front, 'saved')}>
          <View style={[s.actionCircle, s.saveAction]}><UiAssetIcon name="suggestion-save" /></View>
          <Text style={[s.actionCaption, s.saveCaption]}>{c.saveCaption}</Text>
        </Pressable>
      </View>
    </View>}
  </SafeAreaView>;
}

export function RecommendationScreen() {
  const profile = useProfile();
  const auth = useAuth();
  if (profile.status === 'loading' || auth.status === 'loading') return <View style={s.root} />;
  if (!profile.profile || !auth.session) return <Redirect href="/" />;
  return <RecommendationContent key={auth.session.user.id} userId={auth.session.user.id} />;
}
