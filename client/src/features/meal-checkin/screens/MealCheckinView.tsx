// AI-generated with GPT-6, 2026-11-03, reviewed by Seoyeon Heo
// Changed: 식사 정보·재료 입력·하단 UI 조정 및 현재 단계별 진행 표시; 사진 확인 후 입력 단계 안내; 공통 진행 바 사용
// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-10-19, reviewed by Haechan Jung
// Changed: 클라이언트 모델, DTO, DB Schema 통합 및 일관화
// AI-generated with GPT-6, 2026-11-03, reviewed by Haechan Jung
// Changed: MyPage 언어 전환 연결 및 미사용 언어 코드 정리
// AI-generated with Grok 4.6, 2026-11-13, reviewed by Doyeon Kim
// Changed: 음식 편집에서 저장 추천 연결 및 Record a Try 미리 채움
// AI-generated with GPT-6, 2026-11-13, reviewed by Haechan Jung
// Changed: 편집 중인 추천 연결 초안 표시
// AI-generated with Grok 4.7, 2026-11-14, reviewed by Doyeon Kim
// Changed: 식전 저장 화면에 사진 라벨과 저장 배경 적용

// AI-generated with GPT-6, GPT-6.2 Astra, 2026-11-22, reviewed by Haechan Jung
// Changed: 장소 없이 사진 단계 진행 및 식사 기본 정보 자동 저장 상태 표시
// AI-generated with GPT-6, Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 체크인 기기 저장·추천 연결 실패 안내·오류 문구 선택 정리와 재시도 버튼 배치

import { ProgressBar } from '../../../components/ProgressBar';
import { AppHeader } from '../../../components/AppHeader';
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppButton } from "../../../components/AppButton";
import { MealFlowFooter } from "../../../components/MealFlowFooter";
import { MealFlowButton } from "../../../components/MealFlowButton";
import { MealTextButton } from "../../../components/MealTextButton";
import { UiAssetIcon } from "../../../components/UiAssetIcon";
import { MealFoodEditorDialog } from "../../../components/MealFoodEditorDialog";
import { MealSavedSuggestionPicker } from "../components/MealSavedSuggestionPicker";
import { formStyles as ui } from "../../../components/formStyles";
import { abcCopyFor, copyFor, suggestionCopyFor } from "../../../util/strings";
import { colors } from "../../../util/colors";
import { MealCompleteStepView } from "./MealCompleteStepView";
import { MealDetailsStepView } from "./MealDetailsStepView";
import { MealFoodsStepView } from "./MealFoodsStepView";
import { MealSaveStatusView } from "../../../components/MealSaveStatusView";
import { Dialog } from "../../../components/Dialog";
import { MealPrivacySheetView } from "./MealPrivacySheetView";
import { MealPhotoStepsView } from "./MealPhotoStepsView";
import type { MealCheckinViewProps } from "./mealCheckinViewTypes";
import { styles } from "./mealCheckinStyles";

export function MealCheckinView(p: MealCheckinViewProps) {
  const d = p.draft;
  const s = copyFor(p.language);
  const m = s.mealCheckin;
  const [savePanelHidden, setSavePanelHidden] = useState(false);
  const [replaceConfirm, setReplaceConfirm] = useState(false);
  const a = abcCopyFor(p.language);
  const errorMessage = (error: MealCheckinViewProps['error']) => {
    switch (error) {
      case 'device-save': return m.deviceSaveFailed;
      case 'save': return m.saveFailed;
      case 'permission': return m.permission;
      case 'image': return m.imageError;
      default: return null;
    }
  };
  const [replace, setReplace] = useState(false);
  const [imageError, setImageError] = useState(false);
  const message = errorMessage(p.error) ?? (imageError ? m.imageError : null);
  const review = d.step === "foods";
  const linking = p.suggestionLinking;
  const editingLink = d.editingSuggestionLink;
  const editingLinkTitle = (p.suggestions ?? []).find((item) => item.id === editingLink?.suggestionId)?.title
    || editingLink?.title
    || null;
  const photoStep = [
    "photo",
    "preview",
  ].includes(d.step);
  const segment = {
    details: 0,
    photo: 1,
    preview: 2,
    method: 3,
    analyzing: 3,
    "analysis-error": 3,
    foods: 3,
    complete: 4,
  }[d.step];

  if (!savePanelHidden && d.step !== 'complete' && (p.saving || p.error === 'save' || p.error === 'device-save')) return <MealSaveStatusView
    status={p.saving ? 'saving' : 'error'} language={p.language}
    errorMessage={p.error === 'device-save' ? m.deviceSaveFailed : undefined}
    photos={d.photo ? [{ uri: d.photo.uri, label: m.beforeMealBadge }] : []}
    mealDate={d.mealDate} mealType={d.mealType} foods={d.foods} onRetry={p.onConfirm} onSaveExit={p.onSaveExit}
    onReturn={() => setSavePanelHidden(true)} />;

  return (
    <SafeAreaView
      style={[
        styles.root,
        d.step === "photo" && styles.photoRoot,
        review && styles.reviewRoot,
        d.step === 'complete' && { backgroundColor: colors.saveSavedBackground },
      ]}
      edges={["top", "bottom"]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <AppHeader title={d.step === 'complete' ? a.mealCheckinHeader : m.titles[d.step]} backLabel={s.common.back} onBack={p.onBack} disabled={p.saving}
          style={d.step === 'complete' ? { backgroundColor: colors.saveSavedBackground } : undefined} />
        <View style={{ flex: 1 }} pointerEvents={p.saving ? "none" : "auto"}>
          <ScrollView
            contentContainerStyle={[
              styles.content,
              d.step === "photo" && styles.photoContent,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {d.step === 'preview' && <Text style={styles.headerNote}>{m.draftLabel}</Text>}
            {p.tryingSuggestion && d.step !== 'complete' && <Pressable
              accessibilityRole="checkbox" accessibilityState={{ checked: p.tryingSuggestion.checked }}
              disabled={p.saving} onPress={p.tryingSuggestion.onToggle} style={styles.header}>
              <Text style={ui.text}>{p.tryingSuggestion.checked ? '☑' : '☐'} {suggestionCopyFor(p.language).trying}</Text>
            </Pressable>}
            {d.step === 'details' && (p.saveStatus !== 'saved' || p.hasDraftInput) && (
              <View style={styles.header}>
                <Text accessibilityLiveRegion="polite" accessibilityRole={p.saveStatus === 'error' ? 'alert' : undefined}
                  style={[ui.muted, p.saveStatus === 'error' && { color: colors.error }]}>
                  {p.saveStatus === 'saving' ? s.common.saving : p.saveStatus === 'error' ? s.common.saveFailed : s.common.saved}
                </Text>
                {p.saveStatus === 'error' && (
                  <AppButton secondary label={s.common.retry} onPress={p.onRetryDraft} />
                )}
              </View>
            )}
            <ProgressBar current={segment + 1} total={5} style={styles.progress}
              trackStyle={[styles.segment, d.step === 'photo' && styles.photoSegment]}
              fillStyle={styles.activeSegment} />
            {d.step === "details" && (
              <View style={styles.mealDetailViewColumn}>
                <MealDetailsStepView
                  p={{
                    draft: d,
                    language: p.language,
                    dateInput: p.dateInput,
                    onUpdate: p.onUpdate,
                  }}
                />
                <AppButton
                  variant="meal"
                  label={m.toPhoto}
                  icon={<UiAssetIcon name="meal-arrow-right" />}
                  disabled={!d.mealType}
                  onPress={() => p.onGo("photo")}
                />
              </View>
            )}
            {photoStep && (
              <MealPhotoStepsView
                p={{
                  draft: d,
                  language: p.language,
                  picking: p.picking,
                  onFullPhoto: p.onFullPhoto,
                  onGo: p.onGo,
                  onSheet: p.onSheet,
                  onSaveExit: p.onSaveExit,
                }}
                replace={replace}
                imageError={imageError}
                onCloseReplace={() => setReplace(false)}
                onReplace={() => {
                  if (d.photo && (d.foods.length || d.suggestionLinks?.length))
                    setReplaceConfirm(true);
                  else setReplace((value) => !value);
                }}
                onImageError={() => setImageError(true)}
                onPick={(source) => {
                  setImageError(false);
                  setReplace(false);
                  p.onPick(source);
                }}
                onRemovePhoto={() => {
                  setImageError(false);
                  p.onRemovePhoto();
                }}
              />
            )}
            {review && (
              <MealFoodsStepView
                p={{
                  draft: d,
                  childName: p.childName,
                  language: p.language,
                  onEdit: p.onEdit,
                  onRemove: p.onRemove,
                  onFullPhoto: p.onFullPhoto,
                  removedName: p.removedName,
                  onUndoRemove: p.onUndoRemove,
                  suggestionLinking: linking,
                }}
              />
            )}
            {d.step === "complete" && (
              <MealCompleteStepView
                p={{
                  draft: d,
                  language: p.language,
                  onAfterMeal: p.onAfterMeal,
                  onHome: p.onHome,
                }}
              />
            )}
            {(p.error === 'suggestion' || (review && p.suggestionsError && !p.suggestions.length)) && (
              <View style={styles.header}>
                <Text accessibilityRole="alert" style={[ui.error, styles.noticeText]}>
                  {p.suggestionsConnectionFailed ? a.suggestionsConnectionFailed : a.suggestionsFailed}
                </Text>
                <AppButton secondary label={s.common.retry} onPress={p.onRetrySuggestions}
                  disabled={p.suggestionsLoading} />
              </View>
            )}
            {message && (
              <Text accessibilityRole="alert" style={ui.error}>
                {message}
              </Text>
            )}
          </ScrollView>
        </View>
        {(["photo", "preview", "foods"] as string[]).includes(d.step) && (
          <MealFlowFooter>
            {d.step === "preview" && (
              <AppButton
                variant="meal"
                label={p.language === 'ko' ? m.manual : m.addFood}
                icon={<UiAssetIcon name="meal-check" />}
                disabled={!d.photo || imageError || p.picking}
                onPress={() => p.onGo("foods")}
              />
            )}
            {d.step === "foods" && (
              <>
                <MealFlowButton
                  label={
                    p.saving
                      ? a.savingMeal
                      : p.error === "save" || p.error === 'device-save'
                        ? s.common.retry
                        : m.confirmFoods
                  }
                  labelStyle={{ fontSize: 16 }}
                  disabled={!d.foods.length || p.saving}
                  onPress={() => { setSavePanelHidden(false); p.onConfirm(); }}
                />
                {p.saving && (
                  <Text style={styles.confirmHint}>{a.draftKept}</Text>
                )}
                <MealTextButton label={a.saveExit} onPress={p.onSaveExit} />
              </>
            )}
            {d.step === "photo" && (
              <Text style={styles.draftNote}>{m.draftSaved}</Text>
            )}
            {p.saveStatus === "error" && (
              <AppButton
                label={s.common.retry}
                secondary
                onPress={p.onRetryDraft}
              />
            )}
          </MealFlowFooter>
        )}
        {d.editingFood && linking?.pickerOpen && (
          <MealSavedSuggestionPicker
            language={p.language}
            suggestions={p.suggestions}
            selectedId={linking.selectedSuggestionId}
            onSelect={linking.onSelectSuggestion}
            onLink={() => {
              if (d.editingFood) linking.onLink(d.editingFood.id);
            }}
            onClose={linking.onClosePicker}
          />
        )}
        {d.editingFood && !linking?.pickerOpen && (
          <MealFoodEditorDialog
            key={d.editingFood.id}
            food={d.editingFood}
            mode={d.foods.some((item) => item.id === d.editingFood?.id) ? 'edit' : 'add'}
            meal={m}
            common={s.common}
            {...p.foodInput}
            onChange={p.onChangeFood}
            onSave={p.onSaveFood}
            onCancel={p.onCancelFood}
            labels={a}
            suggestion={linking ? {
              title: editingLinkTitle,
              canOpen: linking.canOpenPicker,
              onOpen: linking.onOpenPicker,
              onUnlink: () => {
                if (editingLink) linking.onUnlink(editingLink.suggestionId);
              },
            } : undefined}
          />
        )}
        {replaceConfirm && (
          <Dialog compact title={a.replaceTitle} closeLabel={s.common.close} onClose={() => setReplaceConfirm(false)} footer={<>
            <AppButton
              style={{ minHeight: 50 }}
              variant="meal"
              label={m.replace}
              labelStyle={styles.replaceButtonLabel}
              onPress={() => {
                setReplaceConfirm(false);
                setReplace(true);
              }}
            />
            <AppButton
              secondary
              style={{ minHeight: 50 }}
              variant="meal"
              label={m.cancel}
              labelStyle={styles.replaceCancelLabel}
              onPress={() => setReplaceConfirm(false)}
            />
          </>}>
            <Text style={styles.replaceBody}>{a.replaceBody}</Text>
            <Text style={styles.replaceHint}>{a.replaceHint}</Text>
          </Dialog>
        )}
        <MealPrivacySheetView
          p={{
            language: p.language,
            sheet: p.sheet,
            onSheet: p.onSheet,
          }}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
