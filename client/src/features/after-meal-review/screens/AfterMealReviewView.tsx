// AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo
// Changed: 어려움 사유 입력 시 키보드 위로 스크롤
// AI-generated with GPT-6, 2026-11-03, reviewed by Seoyeon Heo
// Changed: 식후 결과 디자인·뒤로가기·재료별 어려움 및 3단계 진행 표시
// AI-generated with GPT-6, 2026-10-19, reviewed by Haechan Jung
// Changed: 클라이언트 모델, DTO, DB Schema 통합 및 일관화
// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// Changed: 식후 검토 글자·하단·버튼 조정 및 현재 단계별 진행 표시
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: Eaten 대상의 어려움·추천 제외 및 빈 단계 건너뛰기
// AI-generated with Grok 4.7, 2026-11-14, reviewed by Doyeon Kim
// Changed: 식후 저장 화면에 사진 라벨과 저장 배경 적용

// AI-generated with GPT-6, 2026-11-17, reviewed by Haechan Jung
// Changed: 선택하지 않은 식사 장소를 미입력으로 표시
// AI-generated with GPT-6.2 Astra, 2026-11-22, reviewed by Haechan Jung
// Changed: 단일 사진 확인 화면에서 수동 결과 입력·초안 저장으로 이동
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 식후 검토 완료 화면에서 저장한 추천 목록으로 이동
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 제출 실패 시 초안 보관 안내
// AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
// Changed: 결과 입력 화면에 사진 확대 연결

import { OutcomesHeader } from '../components/OutcomesHeader';
import { Ionicons } from '@expo/vector-icons';
import { topBarStyles } from '../../../components/AppHeader';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MealSaveStatusView } from "../../../components/MealSaveStatusView";
import { MealFlowButton } from "../../../components/MealFlowButton";
import { MealFlowFooter } from "../../../components/MealFlowFooter";
import { MealTextButton } from "../../../components/MealTextButton";
import { MealFoodEditorDialog } from "../../../components/MealFoodEditorDialog";
import { ReviewProgressHeader } from "../components/ReviewProgressHeader";
import { colors } from "../../../util/colors";
import { displayDate } from '../../../util/date';
import { fonts } from "../../../util/fonts";
import { abcCopyFor, copyFor } from "../../../util/strings";
import { AfterMealDifficultiesView } from "./AfterMealDifficultiesView";
import { AfterMealFollowUpView } from "./AfterMealFollowUpView";
import { AfterMealOutcomesView } from "./AfterMealOutcomesView";
import { AfterMealPhotoStepsView } from "./AfterMealPhotoStepsView";
import type { ReviewViewProps } from "./reviewViewTypes";

export function AfterMealReviewView(
  p: ReviewViewProps & { onHome: () => void },
) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const focusedInput = useRef<ComponentRef<typeof TextInput> | null>(null);
  const scrollOffset = useRef(0);
  const revealInput = useCallback(() => {
    scrollRef.current?.measureInWindow((_x, y, _width, height) => {
      focusedInput.current?.measureInWindow((_inputX, inputY, _inputWidth, inputHeight) => {
        const overlap = inputY + inputHeight - (y + height);
        if (overlap > 0) scrollRef.current?.scrollTo({ y: scrollOffset.current + overlap + 12, animated: true });
      });
    });
  }, []);
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', revealInput);
    return () => subscription.remove();
  }, [revealInput]);
  const onNoteFocus = (input: ComponentRef<typeof TextInput> | null) => {
    focusedInput.current = input;
    if (input && Keyboard.isVisible()) requestAnimationFrame(revealInput);
  };
  const s = copyFor(p.language);
  const m = s.afterMealReview;
  const a = abcCopyFor(p.language);
  const mealCaption = p.draft.step === 'preview' || p.draft.step === 'outcomes'
    ? `${p.childName} · ${displayDate(p.meal.mealDate, p.language)} · ${s.mealCheckin.types[p.meal.mealType]} · ${p.meal.setting ? s.mealCheckin.settings[p.meal.setting] : s.common.notEntered}`
    : '';
  const [savePanelHidden, setSavePanelHidden] = useState(false);
  const [showUnanswered, setShowUnanswered] = useState(false);
  const photoStep = p.draft.step === 'photo' || p.draft.step === 'preview';
  const phase = photoStep ? 0 : p.draft.step === 'outcomes' ? 1 : 2;
  const goAfterDifficulties = () => {
    if (p.saving || !p.canContinueOutcomes) return;
    setSavePanelHidden(false);
    p.onSave();
  };
  const saved = p.draft.step === 'complete';
  const savePhotos = [
    p.meal.photo ? { uri: p.meal.photo.uri, label: s.mealCheckin.beforeMealBadge } : null,
    p.draft.afterPhoto ? { uri: p.draft.afterPhoto.uri, label: s.mealCheckin.afterMealBadge } : null,
  ].filter((photo): photo is { uri: string; label: string } => photo !== null);
  if (!savePanelHidden && p.draft.step !== 'complete' && (p.saving || p.finalSaveState === 'error')) return <MealSaveStatusView review
    status={p.saving ? 'saving' : 'error'} language={p.language}
    errorMessage={p.saveStatus === 'saved' ? a.draftSavedAfterFailure : undefined}
    photos={savePhotos}
    mealDate={p.meal.mealDate} mealType={p.meal.mealType} foods={p.meal.foods}
    onRetry={p.onSave} onSaveExit={p.onSaveExit} onReturn={() => setSavePanelHidden(true)} />;

  return (
    <SafeAreaView style={[styles.root, p.draft.step === "outcomes" && styles.outcomesRoot, p.draft.step === "difficulties" && { backgroundColor: colors.difficultyBackground }, saved && { backgroundColor: colors.saveSavedBackground }]} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {p.draft.step === 'outcomes' ? <OutcomesHeader language={p.language} saveStatus={p.saveStatus} onBack={p.onBack} disabled={p.saving}
          caption={mealCaption} /> : <ReviewProgressHeader
          title={p.draft.step === "complete" ? a.reviewSavedHeader : m.titles[p.draft.step]}
          headerStyle={saved ? { backgroundColor: colors.saveSavedBackground } : undefined}
          stacked={["outcomes", "difficulties"].includes(p.draft.step)}
          caption={mealCaption || undefined}
          backLabel={s.common.back}
          progress={phase}
          onBack={p.onBack}
          disabled={p.saving}
          optional={p.draft.step === "difficulties" ? m.optional : undefined}
        />}
        {p.draft.step !== "outcomes" && p.saveStatus !== "saved" && <Text
          accessibilityLiveRegion="polite"
          style={[
            styles.status,
            p.saveStatus === "error" && styles.statusError,
          ]}
        >
          {p.saveStatus === "saving"
            ? s.common.saving
            : p.saveStatus === "error"
              ? m.saveFailed
              : s.common.saved}
        </Text>}
        {p.draft.step === "photo" && p.saveStatus === "error" && (
          <View style={styles.retry}>
            <MealTextButton
              label={s.common.retry}
              onPress={p.onRetrySave}
            />
          </View>
        )}
        <ScrollView
          ref={scrollRef}
          onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y; }}
          scrollEventThrottle={16}
          pointerEvents={p.saving ? "none" : "auto"}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, p.draft.step === "outcomes" && styles.outcomesContent, p.draft.step === "difficulties" && { paddingHorizontal: 24 }]}
        >
          {photoStep && (
            <AfterMealPhotoStepsView
              p={{
                draft: p.draft,
                language: p.language,
                picking: p.picking,
                photoError: p.photoError,
                onPick: p.onPick,
                onRemovePhoto: p.onRemovePhoto,
                onFullPhoto: p.onFullPhoto,
                onImageError: p.onImageError,
                onManual: p.onManual,
                onSaveExit: p.onSaveExit,
              }}
            />
          )}
          {p.draft.step === "outcomes" && (
            <AfterMealOutcomesView
              p={{
                meal: p.meal,
                draft: p.draft,
                language: p.language,
                childName: p.childName,
                onSelectOutcome: p.onSelectOutcome,
                onToggleIngredient: p.onToggleIngredient,
                onEditFood: p.onEditFood,
                onFullPhoto: p.onFullPhoto,
                canContinueOutcomes: p.canContinueOutcomes,
                showUnanswered,
              }}
            />
          )}
          {p.draft.step === "difficulties" && (
            <AfterMealDifficultiesView
              onNoteFocus={onNoteFocus}
              p={{
                meal: p.meal,
                draft: p.draft,
                language: p.language,
                difficultyTargets: p.difficultyTargets,
                difficultyForms: p.difficultyForms,
                onDifficultyInput: p.onDifficultyInput,
                onAddDifficulty: p.onAddDifficulty,
                onRemoveDifficulty: p.onRemoveDifficulty,
              }}
            />
          )}
          {p.draft.step === "complete" && (
            <AfterMealFollowUpView
              p={{
                meal: p.meal,
                draft: p.draft,
                language: p.language,
                onSavedSuggestions: p.onSavedSuggestions,
                onHome: p.onHome,
              }}
            />
          )}
        </ScrollView>
        {["preview", "outcomes", "difficulties"].includes(
          p.draft.step,
        ) && (
          <MealFlowFooter style={p.draft.step === "outcomes" ? styles.outcomesFooter : p.draft.step === "difficulties" ? { backgroundColor: colors.difficultyBackground } : undefined}>
            {p.draft.step === "preview" && (
              <MealFlowButton
                label={m.usePhoto}
                disabled={p.saving || p.picking || !p.draft.afterPhoto?.uri || p.afterPhotoUnreadable}
                onPress={p.onManual}
              />
            )}
            {p.draft.step === "outcomes" && (
              <MealFlowButton
                label={s.common.continue}
                icon={<Ionicons name="chevron-forward" size={16} color={colors.surface} />}
                style={styles.continueButton}
                labelStyle={styles.continueLabel}
                disabled={p.saving || !p.canContinueOutcomes}
                onPress={() =>
                  p.canContinueOutcomes
                    ? (p.difficultyTargets.length ? p.onGo("difficulties") : goAfterDifficulties())
                    : setShowUnanswered(true)
                }
              />
            )}
            {p.draft.step === "difficulties" && (
              <>
                <MealFlowButton
                  label={p.language === 'ko' ? m.finish : s.common.continue}
                  disabled={p.saving || !p.canContinueOutcomes}
                  onPress={goAfterDifficulties}
                />
                <MealTextButton
                  label={m.skip}
                  disabled={p.saving || !p.canContinueOutcomes}
                  onPress={goAfterDifficulties}
                />
              </>
            )}
            {["preview", "outcomes"].includes(p.draft.step) && (
              <MealTextButton label={p.draft.step === "outcomes" ? s.common.saveExit : a.saveExit} labelStyle={p.draft.step === "outcomes" ? styles.exitLabel : undefined} disabled={p.saving} onPress={p.onSaveExit} />
            )}
            {p.saveStatus !== "saved" && <Text accessibilityLiveRegion="polite" style={styles.status}>
              {p.saveStatus === "saving"
                ? s.common.saving
                : p.saveStatus === "error"
                  ? s.common.saveFailed
                  : s.common.saved}
            </Text>}
            {p.saveStatus === "error" && (
              <MealTextButton
                label={s.common.retry}
                onPress={p.onRetrySave}
              />
            )}
          </MealFlowFooter>
        )}
        {p.editingFood && (
          <MealFoodEditorDialog
            food={p.editingFood}
            mode={p.meal.foods.some((item) => item.id === p.editingFood?.id) ? 'edit' : 'add'}
            labels={a}
            meal={s.mealCheckin}
            common={s.common}
            ingredient={p.ingredient}
            onIngredientChange={p.onIngredientChange}
            onAddIngredient={p.onAddIngredient}
            onRemoveIngredient={p.onRemoveIngredient}
            onChange={p.onChangeFood}
            onSave={p.onSaveFood}
            onCancel={p.onCancelFoodEdit}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outcomesRoot: { backgroundColor: colors.reviewBackground },
  outcomesContent: { paddingHorizontal: 20, paddingBottom: 22 },
  outcomesFooter: { borderTopWidth: 1, borderTopColor: colors.homeBorder, paddingHorizontal: 20, paddingTop: 16, gap: 16, backgroundColor: colors.reviewBackground },
  continueButton: { flexDirection: 'row-reverse', minHeight: 44, borderRadius: 12 },
  continueLabel: { fontFamily: fonts.interBold, fontSize: 14 },
  exitLabel: { fontFamily: fonts.interBold, fontSize: 14 },
  root: { flex: 1, backgroundColor: colors.afterMealBackground },
  flex: { flex: 1 },
  content: {
    ...topBarStyles.content,
    paddingBottom: 26,
    flexGrow: 1,
  },
  status: {
    color: colors.mealReviewMuted,
    fontSize: 12,
    fontFamily: fonts.interRegular,
    textAlign: "center",
  },
  statusError: { color: colors.error },
  mealCaption: {
    color: colors.mealReviewMuted,
    paddingHorizontal: 24,
    paddingBottom: 4,
    fontSize: 14,
    fontFamily: fonts.interMedium,
  },
  retry: { paddingHorizontal: 24, paddingBottom: 5 },
});
