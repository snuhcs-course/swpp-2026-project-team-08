// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo
// Changed: Preserve ingredient difficulty drafts across food edits and removal
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: Eaten 대상의 어려움·추천 제외 및 빈 단계 건너뛰기
// AI-generated with GPT-6, 2026-11-09, reviewed by Haechan Jung
// Changed: 저장 완료 상태에 자동 반영한 어려움 사유 동기화
// AI-generated with GPT-6, GPT-6.2 Astra, 2026-11-22, reviewed by Haechan Jung
// Changed: 서버·로컬 저장 분리, 초안 재개와 단일 사진 확인 단계의 뒤로가기
// AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo
// Changed: 기타 사유 연속 입력
// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: 식후 리뷰 시작·단계·사유·저장·저장 실패 Telemetry 기록
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 캐시 리뷰 복원·기기 저장과 음식 변경 연결 오류 안내 분리

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useMeal, useMealDetail, useUpdateMealFoods } from '../../../data/queries/mealQueries';
import { afterMealKeys, useSaveAfterMealReview } from '../../../data/queries/afterMealReviewQueries';
import { isConnectionError } from '../../../data/network/apiClient';
import { pickMealPhoto, PhotoError } from '../../../data/device/mealPhotoPicker';
import {
  clearTelemetryFlow,
  logTelemetryEvent,
  setTelemetryFlow,
  trackTelemetryExit,
} from '../../../data/device/telemetry';
import { readAfterMealDraft, saveAfterMealDraft } from '../../../data/storage/afterMealReviewStorage';
import { DeviceSaveError } from '../../../data/storage/deviceSaveError';
import { newFood } from '../../../rules/foodDraft';
import {
  elapsedSeconds, hasIngredientResults, hoursSince, reviewTelemetrySummary,
} from '../../../rules/telemetry';
import type { AfterMealReviewDraft, DifficultyCategory, Outcome, ReviewStep } from '../../../types/afterMealReview';
import type { FoodItem, PhotoSource } from '../../../types/meal';
import type { ChildProfile } from '../../../types/profile';
import { difficultyTargets, addDifficulty, allOutcomesConfirmed, clearOutcomeSuggestions, canAddDifficulty, newReviewDraft, normalizeReviewStep, reconcileDifficultyEntries, reconcileOutcomes, reviewDraftFromServer, reviewFromDraft, setOutcome, toggleIngredient } from '../rules';

type SaveStatus = 'saving' | 'saved' | 'error';
const stepOrder: ReviewStep[] = ['photo', 'preview', 'outcomes', 'difficulties', 'complete'];

export function useAfterMealReview(profile: ChildProfile | null, mealId: string) {
  const childId = profile?.id ?? '';
  const mealQuery = useMeal(childId, mealId);
  const detailQuery = useMealDetail(childId, mealId);
  const client = useQueryClient();
  const saveMutation = useSaveAfterMealReview();
  const updateMealMutation = useUpdateMealFoods();
  const [draft, setDraft] = useState<AfterMealReviewDraft | null>(null);
  const current = useRef<AfterMealReviewDraft | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadVersion, setLoadVersion] = useState(0);
  const [finalSaveState, setFinalSaveState] = useState<'idle' | 'saving' | 'error'>('idle');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [pickError, setPickError] = useState<'permission' | 'image' | null>(null);
  const [unreadablePhotoId, setUnreadablePhotoId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [editingFood, setEditingFood] = useState<FoodItem | null>(null);
  const [ingredient, setIngredient] = useState('');
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const saveVersion = useRef(0);
  const skipFirstSave = useRef(true);
  const finishing = useRef(false);
  const resumedWithoutProgress = useRef(false);
  const pickBusy = useRef(false);
  const pickVersion = useRef(0);
  const editorBusy = useRef(false);
  const mounted = useRef(true);
  const telemetryStartedAt = useRef<number | null>(null);
  const telemetryFlags = useRef<{ resumed: 0 | 1; is_edit: 0 | 1 }>({ resumed: 0, is_edit: 0 });
  const key = `${childId}:${mealId}`;
  const meal = mealQuery.data ?? null;
  const detail = detailQuery.data ?? null;
  const ready = loadedKey === key && draft !== null && meal !== null && detail !== null;
  const afterPhotoUnreadable = !!draft?.afterPhoto && draft.afterPhoto.id === unreadablePhotoId;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!meal || !detail || !profile || loadedKey === key) return;
    let active = true;
    readAfterMealDraft(childId, mealId).then(
      (stored) => {
        if (!active) return;
        setFinalSaveState('idle');
        setPickError(null);
        setUnreadablePhotoId(null);
        const base = detail.review ? reviewDraftFromServer(meal, detail)
          : stored?.step === 'complete' ? newReviewDraft(meal) : stored ?? newReviewDraft(meal);
        const next: AfterMealReviewDraft = {
          ...base,
          step: normalizeReviewStep(base.step, base.afterPhoto),
          outcomes: clearOutcomeSuggestions(reconcileOutcomes(base.outcomes, meal.foods)),
          comparisonMethod: 'manual',
        };
        if (next.step === 'difficulties' && !difficultyTargets(meal.foods, next.outcomes).length) next.step = 'outcomes';
        skipFirstSave.current = true;
        resumedWithoutProgress.current = !!stored && stored.step !== 'complete' && !detail.review;
        current.current = next;
        setDraft(next);
        setLoadedKey(key);
        setLoadError(false);
        telemetryStartedAt.current = Date.now();
        telemetryFlags.current = {
          resumed: resumedWithoutProgress.current ? 1 : 0,
          is_edit: detail.review ? 1 : 0,
        };
        logTelemetryEvent('review_start', {
          ...telemetryFlags.current,
          hours_since_checkin: hoursSince(meal.savedAt, Date.now()),
        });
      },
      () => { if (active) { setLoadError(true); setLoadedKey(key); } },
    );
    return () => { active = false; };
    // Reload only for a different Meal or an explicit retry; food edits reconcile in saveFood.
  }, [key, loadVersion, meal, detail, mealId, profile, childId, loadedKey]);

  const telemetryStep = ready ? draft?.step : undefined;
  useEffect(() => {
    if (!telemetryStep) return;
    setTelemetryFlow({
      flow: 'review',
      step: telemetryStep,
      stepIndex: stepOrder.indexOf(telemetryStep) + 1,
      stepCount: stepOrder.length,
      unsaved: telemetryStep !== 'complete',
    });
  }, [telemetryStep]);
  useEffect(() => () => {
    const value = current.current;
    if (value && value.step !== 'complete' && telemetryStartedAt.current !== null) {
      trackTelemetryExit('closed');
    }
    clearTelemetryFlow('review');
  }, []);

  const persist = useCallback((value: AfterMealReviewDraft) => {
    const version = ++saveVersion.current;
    setSaveStatus('saving');
    saveChain.current = saveChain.current.catch(() => undefined).then(async () => {
      await saveAfterMealDraft(value);
      client.setQueryData(afterMealKeys.draft(value.childId, value.mealId), value);
    });
    saveChain.current.then(
      () => { if (mounted.current && version === saveVersion.current) setSaveStatus('saved'); },
      () => { if (mounted.current && version === saveVersion.current) setSaveStatus('error'); },
    );
    return saveChain.current;
  }, [client]);

  useEffect(() => {
    if (!ready || !draft || draft.step === 'complete' || finishing.current) return;
    if (skipFirstSave.current) { skipFirstSave.current = false; return; }
    void Promise.resolve().then(() => {
      if (!finishing.current && current.current?.step !== 'complete') return persist(draft);
    }).catch(() => undefined);
  }, [draft, ready, persist]);

  const update = (patch: Partial<AfterMealReviewDraft>) => {
    const value = current.current;
    if (!value) return;
    if (patch.step && stepOrder.indexOf(patch.step) > stepOrder.indexOf(value.step)) {
      resumedWithoutProgress.current = false;
    }
    const next = { ...value, ...patch };
    current.current = next;
    setDraft(next);
  };
  const cancelPhotoPick = () => {
    ++pickVersion.current;
    pickBusy.current = false;
    setPicking(false);
  };
  const go = (step: ReviewStep) => {
    cancelPhotoPick();
    setPickError(null);
    update({ step: normalizeReviewStep(step, current.current?.afterPhoto ?? null) });
  };
  const back = (): boolean => {
    const step = current.current?.step;
    if (!step || step === 'photo' || step === 'complete') return false;
    if (resumedWithoutProgress.current) {
      cancelPhotoPick();
      return false;
    }
    const previous: Partial<Record<ReviewStep, ReviewStep>> = {
      preview: 'photo', outcomes: current.current?.afterPhoto?.uri ? 'preview' : 'photo',
      difficulties: 'outcomes',
    };
    const target = previous[step];
    if (!target) return false;
    trackTelemetryExit('back');
    go(target);
    return true;
  };

  const pick = async (source: PhotoSource) => {
    if (pickBusy.current) return;
    pickBusy.current = true;
    const request = ++pickVersion.current;
    setPicking(true);
    setPickError(null);
    try {
      const photo = await pickMealPhoto(source);
      if (!mounted.current || request !== pickVersion.current || !photo) return;
      const value = current.current;
      if (!value) return;
      setUnreadablePhotoId(null);
      update({ afterPhoto: photo, step: 'preview', outcomes: clearOutcomeSuggestions(value.outcomes) });
    } catch (error) {
      if (mounted.current && request === pickVersion.current) setPickError(error instanceof PhotoError ? error.code : 'image');
    } finally {
      if (request === pickVersion.current) {
        pickBusy.current = false;
        if (mounted.current) setPicking(false);
      }
    }
  };
  const removePhoto = () => {
    cancelPhotoPick();
    const value = current.current;
    if (!value) return;
    setPickError(null);
    setUnreadablePhotoId(null);
    update({ afterPhoto: null, step: 'photo', outcomes: clearOutcomeSuggestions(value.outcomes) });
  };

  const manual = () => {
    cancelPhotoPick();
    const value = current.current;
    if (!value) return;
    setPickError(null);
    update({
      afterPhoto: value.step === 'photo' ? null : value.afterPhoto,
      outcomes: clearOutcomeSuggestions(value.outcomes), comparisonMethod: 'manual', step: 'outcomes',
    });
  };
  const chooseOutcome = (foodId: string, outcome: Outcome, ingredientKey?: string) => {
    const value = current.current;
    if (value) update({ outcomes: setOutcome(value.outcomes, foodId, outcome, ingredientKey) });
  };

  const setDifficultyInput = (targetId: string, patch: Partial<{ category: DifficultyCategory | null; value: string; note: string; subcategory?: string }>) => {
    const value = current.current;
    if (!value) return;
    const old = value.difficultyInputs[targetId] ?? { category: null, value: '', note: '' };
    update({ difficultyInputs: { ...value.difficultyInputs, [targetId]: { ...old, ...patch } } });
  };
  const addDifficultyTag = (targetId: string) => {
    const value = current.current;
    const input = value?.difficultyInputs[targetId];
    if (!value || !input || !canAddDifficulty(input.category, input.value, input.note, input.subcategory)) return;
    const currentTags = value.difficulties[targetId] ?? [];
    logTelemetryEvent('reason_add', { category: input.category! });
    update({
      difficulties: { ...value.difficulties, [targetId]: addDifficulty(currentTags, input.category!, input.value, input.note, input.subcategory) },
      difficultyInputs: { ...value.difficultyInputs, [targetId]: { category: input.category, value: input.category === 'other' ? 'other' : '', note: '', subcategory: '' } },
    });
  };
  const removeDifficultyTag = (targetId: string, tagId: string) => {
    const value = current.current;
    if (!value) return;
    update({ difficulties: { ...value.difficulties, [targetId]: (value.difficulties[targetId] ?? []).filter((tag) => tag.id !== tagId) } });
  };
  const editFood = (food?: FoodItem) => {
    const item = food ?? newFood();
    setEditingFood({ ...item, ingredients: [...item.ingredients] });
    setIngredient('');
  };
  const changeFood = (patch: Partial<FoodItem>) => setEditingFood((old) => old ? { ...old, ...patch } : null);
  const saveFood = async () => {
    if (!editingFood?.name.trim() || !meal || !profile || editorBusy.current) return;
    editorBusy.current = true;
    const item: FoodItem = { ...editingFood, name: editingFood.name.trim(), confirmed: true };
    const foods = meal.foods.some((food) => food.id === item.id)
      ? meal.foods.map((food) => food.id === item.id ? item : food)
      : [...meal.foods, item];
    try {
      const saved = await updateMealMutation.mutateAsync({ childId: profile.id, mealId, foods });
      const savedMeal = saved.meal;
      const value = current.current;
      if (value) {
        const outcomes = reconcileOutcomes(value.outcomes.map(outcome => ({
          ...outcome, foodId: saved.foodIdMap.get(outcome.foodId) ?? outcome.foodId,
        })), savedMeal.foods);
        update({ outcomes,
          difficulties: reconcileDifficultyEntries(value.difficulties, outcomes),
          difficultyInputs: reconcileDifficultyEntries(value.difficultyInputs, outcomes),
        });
      }
      setEditingFood(null);
    } catch (error) { if (!isConnectionError(error)) setSaveStatus('error'); }
    finally { editorBusy.current = false; }
  };
  const removeFood = async (foodId: string) => {
    if (!meal || !profile || meal.foods.length <= 1 || editorBusy.current) return;
    editorBusy.current = true;
    try {
      const savedMeal = (await updateMealMutation.mutateAsync({ childId: profile.id, mealId, foods: meal.foods.filter((food) => food.id !== foodId) })).meal;
      const value = current.current;
      if (value) {
        const outcomes = reconcileOutcomes(value.outcomes, savedMeal.foods);
        update({ outcomes,
          difficulties: reconcileDifficultyEntries(value.difficulties, outcomes),
          difficultyInputs: reconcileDifficultyEntries(value.difficultyInputs, outcomes),
        });
      }
    } catch (error) { if (!isConnectionError(error)) setSaveStatus('error'); }
    finally { editorBusy.current = false; }
  };
  const addIngredient = () => {
    const value = ingredient.trim();
    if (value && editingFood && !editingFood.ingredients.includes(value)) changeFood({ ingredients: [...editingFood.ingredients, value] });
    setIngredient('');
  };

  const finish = async (): Promise<boolean> => {
    const value = current.current;
    if (!value || !meal || !detail || finishing.current || !allOutcomesConfirmed(value.outcomes)) return false;
    finishing.current = true;
    setFinalSaveState('saving');
    try {
      const review = reviewFromDraft(value, meal);
      const result = await saveMutation.mutateAsync({ review, detail });
      if (result.kind === 'saved') {
        const summary = reviewTelemetrySummary(review.outcomes, review.difficulties);
        if (summary.reason_count === 0 && difficultyTargets(meal.foods, review.outcomes).length > 0) {
          logTelemetryEvent('reason_skip', {});
        }
        logTelemetryEvent('review_save', {
          duration_sec: elapsedSeconds(telemetryStartedAt.current, Date.now()),
          ...summary,
          has_photo: review.afterPhoto ? 1 : 0,
          has_ingredient_results: hasIngredientResults(review.outcomes),
          ...telemetryFlags.current,
        });
        telemetryStartedAt.current = null;
      }
      if (mounted.current && current.current?.mealId === value.mealId) {
        if (result.kind === 'saved') update({ step: 'complete', difficulties: review.difficulties, difficultyInputs: {} });
        setSaveStatus('saved');
        setFinalSaveState('idle');
      }
      return true;
    } catch {
      logTelemetryEvent('review_save_fail', {});
      if (mounted.current && current.current?.mealId === value.mealId) setFinalSaveState('error');
      return false;
    }
    finally { finishing.current = false; }
  };

  return {
    meal, draft: ready ? draft : null,
    loading: !!mealId && (mealQuery.isPending || detailQuery.isPending || (!!meal && !ready && !loadError)),
    missingMeal: !mealId || (mealQuery.isSuccess && !meal),
    loadError: (!meal && mealQuery.isError) || (!detail && detailQuery.isError) || loadError,
    connectionFailed: (!meal && isConnectionError(mealQuery.error))
      || (!detail && isConnectionError(detailQuery.error)),
    retryLoad: () => { void detailQuery.refetch(); setLoadError(false); setLoadedKey(null); setLoadVersion((value) => value + 1); },
    saveStatus, finalSaveState, photoError: pickError ?? (afterPhotoUnreadable ? 'image' : null), picking, afterPhotoUnreadable,
    deviceSaveError: saveMutation.error instanceof DeviceSaveError,
    markImageError: () => {
      const id = draft?.afterPhoto?.id;
      if (id && current.current?.afterPhoto?.id === id) setUnreadablePhotoId(id);
    },
    saving: finalSaveState === 'saving',
    editingFood, ingredient, editorSaving: updateMealMutation.isPending,
    canContinueOutcomes: !!draft && allOutcomesConfirmed(draft.outcomes),
    toggleIngredient: (foodId: string, ingredientId: string) => { if (current.current) update({ outcomes: toggleIngredient(current.current.outcomes, foodId, ingredientId) }); },
    update, go, back, pick, removePhoto, manual, chooseOutcome,
    setDifficultyInput, addDifficultyTag, removeDifficultyTag,
    finish, retrySave: () => current.current ? persist(current.current) : Promise.resolve(),
    editFood, removeFood, changeFood, saveFood, cancelFoodEdit: () => { setEditingFood(null); },
    setIngredient, addIngredient,
    removeIngredient: (name: string) => editingFood && changeFood({ ingredients: editingFood.ingredients.filter((item) => item !== name) }),
  };
}
