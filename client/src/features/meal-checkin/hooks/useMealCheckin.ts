// AI-generated with GPT-6, 2026-11-24, reviewed by Seoyeon Heo
// Changed: 식사 초안 삭제 및 실행 취소
// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 재료 단위 추천 연결 제거
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: 입력 없는 첫 단계 식사 초안 저장 및 복원 방지
// AI-generated with Grok 4.6, 2026-11-13, reviewed by Doyeon Kim
// Changed: 음식 편집에서 저장 추천 연결 및 Record a Try 미리 채움
// AI-generated with GPT-6, 2026-11-13, reviewed by Haechan Jung
// Changed: 편집 추천 연결 초안·취소 및 Record a Try 자동 연결과 해제

// AI-generated with GPT-6, 2026-11-21, reviewed by Haechan Jung
// Changed: 사진 교체·삭제 규칙 및 재개 후 진행 여부에 따른 Ongoing Meal 복귀
// AI-generated with GPT-6, 2026-11-24, reviewed by Seoyeon Heo
// Changed: 식전 사진 건너뛰기 시 초안 사진 초기화
// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: 식사 기록 시작·단계·음식 저장·기록 저장·저장 실패·추천 시도 Telemetry 기록
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 서버 저장 결과·추천 목록 부재 안내와 제출 실패 시 초안 보존
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: Try 진입·새 음식의 추천 연결 시 추천 음식을 식사 음식에 자동 추가

import { useDeleteMealDraft } from '../../../data/queries/useDeleteMealDraft';
import { hasMealDraftInput } from '../../../rules/mealDraft';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  mealKeys,
  useSaveMeal,
} from '../../../data/queries/mealQueries';
import {
  readMealDraft,
  saveMealDraft,
} from '../../../data/storage/mealStorage';
import { deleteMealPhoto, pickMealPhoto, PhotoError } from '../../../data/device/mealPhotoPicker';
import {
  clearTelemetryFlow,
  logTelemetryEvent,
  setTelemetryFlow,
  trackTelemetryExit,
} from '../../../data/device/telemetry';
import type {
  FoodItem,
  MealDraft,
  MealStep,
  PhotoSource,
} from '../../../types/meal';
import { newFood } from '../../../rules/foodDraft';
import { elapsedSeconds, foodDetailFlags } from '../../../rules/telemetry';
import type { MealSuggestionLinking, MealSuggestionOption } from '../types';
import {
  confirmFoods,
  foodFromSuggestion,
  mealFromDraft,
  newDraft,
} from '../rules';

const stepOrder: readonly MealStep[] = ['details', 'photo', 'preview', 'foods', 'complete'];

function snapshotLink(selected: MealSuggestionOption, foodId: string) {
  return {
    suggestionId: selected.id,
    foodId,
    title: selected.title,
    description: selected.description,
    servingTip: selected.servingTip,
  };
}

export function useMealCheckin(childId: string, startAfterMealId?: string, freshAfterComplete = false, suggestions: readonly MealSuggestionOption[] = [], initialSuggestionId = '', onStopTrying?: () => void) {
  const deletion = useDeleteMealDraft(childId);
  const [draft, setDraft] = useState<MealDraft | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSuggestionId, setPickerSuggestionId] = useState('');
  const [resumeRequired, setResumeRequired] = useState(false);
  const resumedWithoutProgress = useRef(false);
  const current = useRef<MealDraft | null>(null);
  const [removed, setRemoved] = useState<{ food: FoodItem; index: number; links: NonNullable<MealDraft['suggestionLinks']> } | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved' | 'error'>(
    'saved',
  );
  const [error, setError] = useState<'permission' | 'image' | 'save' | 'suggestion' | null>(
    null,
  );
  const [picking, setPicking] = useState(false);
  const [sheet, setSheet] = useState<'privacy' | null>(null);
  const client = useQueryClient();
  const saving = useSaveMeal();
  const busy = useRef(false);
  const pendingTryLink = useRef(false);
  const addedTrySuggestionId = useRef('');
  const pickBusy = useRef(false);
  const photoRequest = useRef(0);
  const version = useRef(0);
  const mounted = useRef(true);
  const telemetryStartedAt = useRef<number | null>(null);
  const telemetryResumed = useRef(false);
  const startTelemetry = (resumed: boolean) => {
    telemetryStartedAt.current = Date.now();
    telemetryResumed.current = resumed;
    logTelemetryEvent('checkin_start', { resumed: resumed ? 1 : 0 });
  };
  const load = async () => {
    setLoadError(false);
    try {
      const stored = await readMealDraft(childId);
      const value =
        stored?.step === 'complete' && (freshAfterComplete || stored.savedMealId === startAfterMealId)
          ? newDraft(childId)
          : (stored ?? newDraft(childId));
      if (mounted.current) {
        resumedWithoutProgress.current = false;
        current.current = value;
        setResumeRequired(!!stored && stored.step !== 'complete');
        setDraft(value);
        if (value !== stored) startTelemetry(false);
      }
    } catch {
      if (mounted.current) setLoadError(true);
    }
  };
  useEffect(() => {
    mounted.current = true;
    let active = true;
    readMealDraft(childId)
      .then((value) => {
        if (active) {
          resumedWithoutProgress.current = false;
          const restored =
            value?.step === 'complete' && (freshAfterComplete || value.savedMealId === startAfterMealId)
              ? newDraft(childId)
              : (value ?? newDraft(childId));
          current.current = restored;
          setResumeRequired(!!value && value.step !== 'complete');
          setDraft(restored);
          if (restored !== value) startTelemetry(false);
        }
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
      mounted.current = false;
    };
  }, [childId, startAfterMealId, freshAfterComplete]);
  const telemetryStep = resumeRequired ? undefined : draft?.step;
  const telemetryUnsaved = !!draft && draft.step !== 'complete' && hasMealDraftInput(draft);
  useEffect(() => {
    if (!telemetryStep) return;
    setTelemetryFlow({
      flow: 'checkin',
      step: telemetryStep,
      stepIndex: stepOrder.indexOf(telemetryStep) + 1,
      stepCount: stepOrder.length,
      unsaved: telemetryUnsaved,
    });
  }, [telemetryStep, telemetryUnsaved]);
  useEffect(() => () => {
    const value = current.current;
    if (value && value.step !== 'complete' && telemetryStartedAt.current !== null) {
      trackTelemetryExit('closed');
    }
    clearTelemetryFlow('checkin');
  }, []);
  const persist = useCallback(async (value: MealDraft) => {
    const revision = ++version.current;
    setSaveStatus('saving');
    try {
      await saveMealDraft(value);
      if (mounted.current && revision === version.current) {
        setSaveStatus('saved');
        client.setQueryData(mealKeys.draft(value.childId), hasMealDraftInput(value) ? value : null);
      }
      return true;
    } catch {
      if (mounted.current && revision === version.current)
        setSaveStatus('error');
      return false;
    }
  }, [client]);
  const update = useCallback((patch: Partial<MealDraft>) => {
    if (!current.current || busy.current) return;
    if (patch.step && stepOrder.indexOf(patch.step) > stepOrder.indexOf(current.current.step)) {
      resumedWithoutProgress.current = false;
    }
    const value = { ...current.current, ...patch };
    current.current = value;
    setDraft(value);
    void persist(value);
  }, [persist]);
  useEffect(() => {
    const value = current.current;
    const food = value?.editingFood;
    if (!pendingTryLink.current || !food || busy.current) return;
    if (value.foods.some((item) => item.id === food.id)) {
      pendingTryLink.current = false;
      return;
    }
    const selected = suggestions.find((item) => item.id === initialSuggestionId);
    if (!selected) return;
    pendingTryLink.current = false;
    const links = value.suggestionLinks ?? [];
    if (links.some((link) => link.suggestionId === selected.id)) return;
    update({ editingSuggestionLink: snapshotLink(selected, food.id) });
  }, [suggestions, initialSuggestionId, update]);
  // Try 로 들어오면 음식 목록 단계에서 추천 음식을 한 번만 추가하고 그 추천에 연결한다.
  // 보호자가 그 음식을 지우거나 연결을 풀어도 다시 추가하지 않는다.
  const tryStep = resumeRequired ? undefined : draft?.step;
  useEffect(() => {
    const value = current.current;
    if (!value || tryStep !== 'foods' || busy.current || !initialSuggestionId) return;
    if (addedTrySuggestionId.current === initialSuggestionId) return;
    const selected = suggestions.find((item) => item.id === initialSuggestionId);
    if (!selected) return;
    addedTrySuggestionId.current = initialSuggestionId;
    const links = value.suggestionLinks ?? [];
    if (links.some((link) => link.suggestionId === selected.id) ||
      value.editingSuggestionLink?.suggestionId === selected.id) return;
    const food = foodFromSuggestion(selected);
    update({ foods: [...value.foods, food], suggestionLinks: [...links, snapshotLink(selected, food.id)] });
  }, [tryStep, suggestions, initialSuggestionId, update]);
  const go = (step: MealStep) => {
    if (busy.current) return;
    photoRequest.current += 1;
    pickBusy.current = false;
    setPicking(false);
    if (step === 'foods' && current.current?.step === 'photo' && current.current.photo) {
      const photo = current.current.photo;
      const value = { ...current.current, photo: null, step };
      resumedWithoutProgress.current = false;
      current.current = value;
      setDraft(value);
      void persist(value).then((saved) => {
        if (saved) {
          try { deleteMealPhoto(photo); } catch { /* Draft no longer references the file. */ }
        }
      });
      return;
    }
    update({ step });
  };
  const back = () => {
    if (busy.current) return true;
    if (!current.current) return false;
    if (sheet) {
      setSheet(null);
      return true;
    }
    if (pickerOpen) {
      setPickerOpen(false);
      return true;
    }
    if (current.current.editingFood) {
      cancelEdit();
      return true;
    }
    const step = current.current.step;
    if (step === 'complete') return false;
    if (resumedWithoutProgress.current) {
      photoRequest.current += 1;
      pickBusy.current = false;
      setPicking(false);
      resumedWithoutProgress.current = false;
      setResumeRequired(true);
      return true;
    }
    if (step === 'details') return false;

    const previous: Partial<Record<MealStep, MealStep>> = {
      photo: 'details',
      preview: 'photo',
      foods: current.current.photo ? 'preview' : 'photo',
    };
    trackTelemetryExit('back');
    go(previous[step] ?? 'details');
    return true;
  };
  const pick = async (source: PhotoSource) => {
    if (busy.current || pickBusy.current) return;
    pickBusy.current = true;
    const request = ++photoRequest.current;
    const replacing = !!current.current?.photo;
    setPicking(true);
    setError(null);
    try {
      const photo = await pickMealPhoto(source);
      if (photo && mounted.current && request === photoRequest.current) {
        setRemoved(null);
        if (replacing) {
          pendingTryLink.current = false;
          setPickerOpen(false);
          setPickerSuggestionId('');
        }
        update({
          photo,
          step: 'preview',
          ...(replacing ? {
            foods: [],
            suggestionLinks: [],
            editingFood: null,
            editingSuggestionLink: null,
          } : {}),
        });
      }
    } catch (err) {
      if (mounted.current && request === photoRequest.current)
        setError(err instanceof PhotoError ? err.code : 'image');
    } finally {
      if (request === photoRequest.current) {
        pickBusy.current = false;
        if (mounted.current) setPicking(false);
      }
    }
  };
  const save = async (linkSuggestionId?: string) => {
    if (!current.current || busy.current) return null;
    let value = current.current;
    if (linkSuggestionId && !(value.suggestionLinks ?? []).some((link) => link.suggestionId === linkSuggestionId)) {
      const selected = suggestions.find((item) => item.id === linkSuggestionId);
      if (!selected) {
        setError('suggestion');
        return null;
      }
      if (value.foods.length === 1 && !(value.suggestionLinks ?? []).some((link) => link.foodId === value.foods[0].id)) {
        value = {
          ...value,
          suggestionLinks: [
            ...(value.suggestionLinks ?? []),
            { suggestionId: selected.id, foodId: value.foods[0].id,
              title: selected.title,
              description: selected.description, servingTip: selected.servingTip },
          ],
        };
      }
    }
    let meal;
    try {
      meal = mealFromDraft(value);
    } catch {
      return null;
    }
    current.current = value;
    setDraft(value);
    busy.current = true;
    setError(null);
    try {
      // Storage queues the final write after all preceding autosaves.
      const result = await saving.mutateAsync(meal);
      if (result.kind !== 'saved') return mounted.current ? result : null;
      logTelemetryEvent('checkin_save', {
        duration_sec: elapsedSeconds(telemetryStartedAt.current, Date.now()),
        food_count: result.meal.foods.length,
        has_photo: value.photo ? 1 : 0,
        resumed: telemetryResumed.current ? 1 : 0,
      });
      telemetryStartedAt.current = null;
      for (const link of result.meal.suggestionLinks ?? []) {
        logTelemetryEvent('try_confirm', {
          suggestion_id: link.suggestionId,
          entry: link.suggestionId === linkSuggestionId ? 'try' : 'linked',
        });
      }
      if (mounted.current) {
        const complete: MealDraft = {
          ...value,
          id: result.meal.id,
          foods: result.meal.foods,
          suggestionLinks: result.meal.suggestionLinks,
          step: 'complete',
          savedMealId: result.meal.id,
        };
        current.current = complete;
        resumedWithoutProgress.current = false;
        setDraft(complete);
        setSaveStatus('saved');
      }
      return mounted.current ? result : null;
    } catch {
      logTelemetryEvent('checkin_save_fail', { step: value.step });
      await persist(value);
      if (mounted.current) setError('save');
      return null;
    } finally {
      busy.current = false;
    }
  };
  const edit = (food?: FoodItem) => {
    if (!current.current || busy.current) return;
    if (food) {
      pendingTryLink.current = false;
      update({
        editingFood: {
          ...food,
          ingredients: [...food.ingredients],
        },
        editingSuggestionLink: current.current.suggestionLinks?.find((link) => link.foodId === food.id) ?? null,
      });
      return;
    }
    const next = newFood();
    const selected = suggestions.find((item) => item.id === initialSuggestionId);
    const links = current.current.suggestionLinks ?? [];
    if (selected && !links.some((link) => link.suggestionId === selected.id)) {
      pendingTryLink.current = false;
      update({ editingFood: next, editingSuggestionLink: snapshotLink(selected, next.id) });
      return;
    }
    pendingTryLink.current = !!initialSuggestionId && !selected;
    update({ editingFood: next, editingSuggestionLink: null });
  };
  const cancelEdit = () => {
    const value = current.current;
    if (!value?.editingFood || busy.current) return;
    pendingTryLink.current = false;
    setPickerOpen(false);
    update({
      editingFood: null,
      editingSuggestionLink: null,
    });
  };
  const changeFood = (patch: Partial<FoodItem>) => {
    if (current.current?.editingFood)
      update({ editingFood: { ...current.current.editingFood, ...patch } });
  };
  type SuggestionLink = NonNullable<MealDraft['suggestionLinks']>[number];
  // 편집 중인 음식을 주어진 추천 연결과 함께 음식 목록에 반영하고 편집창을 닫는다.
  const commitFood = (value: MealDraft, food: FoodItem, link: SuggestionLink | null) => {
    const waitingForTry = pendingTryLink.current;
    pendingTryLink.current = false;
    const item: FoodItem = {
      ...food,
      name: food.name.trim(),
      confirmed: true,
    };
    const foods = value.foods;
    logTelemetryEvent('food_save', {
      ...foodDetailFlags(item),
      is_edit: foods.some((old) => old.id === item.id) ? 1 : 0,
    });
    const links = (value.suggestionLinks ?? []).filter((old) =>
      old.foodId !== food.id && (!link || old.suggestionId !== link.suggestionId));
    const nextLinks = link ? [...links, link] : links;
    update({
      foods: foods.some((f) => f.id === item.id)
        ? foods.map((f) => (f.id === item.id ? item : f))
        : [...foods, item],
      editingFood: null,
      editingSuggestionLink: null,
      suggestionLinks: nextLinks,
    });
    // Only a saved edit cancels the try intent; Cancel must preserve it.
    if (initialSuggestionId && !waitingForTry &&
      (!foods.some((old) => old.id === food.id) || value.suggestionLinks?.some((old) =>
        old.foodId === food.id && old.suggestionId === initialSuggestionId)) &&
      !nextLinks.some((next) => next.suggestionId === initialSuggestionId)) {
      onStopTrying?.();
    }
  };
  const saveFood = () => {
    const value = current.current;
    const food = value?.editingFood;
    if (!value || !food?.name.trim() || busy.current) return;
    commitFood(value, food, value.editingSuggestionLink ?? null);
  };
  const clearTryingSuggestion = (id: string) => {
    const value = current.current;
    if (!value || busy.current || !id) return;
    pendingTryLink.current = false;
    setPickerSuggestionId((selected) => selected === id ? '' : selected);
    setRemoved((previous) => previous ? {
      ...previous, links: previous.links.filter((link) => link.suggestionId !== id),
    } : null);
    update({
      suggestionLinks: value.suggestionLinks?.filter((link) => link.suggestionId !== id),
      editingSuggestionLink: value.editingSuggestionLink?.suggestionId === id
        ? null : value.editingSuggestionLink,
    });
  };
  const suggestionMissing = !!initialSuggestionId
    && !suggestions.some(item => item.id === initialSuggestionId);
  return {
    draft,
    suggestionLinking: {
      pickerOpen,
      selectedSuggestionId: pickerSuggestionId,
      canOpenPicker: suggestions.length > 0,
      onOpenPicker: () => {
        if (!suggestions.length) return;
        const linked = current.current?.editingSuggestionLink;
        setPickerSuggestionId(linked?.suggestionId ?? '');
        setPickerOpen(true);
      },
      onClosePicker: () => setPickerOpen(false),
      onSelectSuggestion: setPickerSuggestionId,
      onLink: (foodId) => {
        const value = current.current;
        const selected = suggestions.find((item) => item.id === pickerSuggestionId);
        const food = value?.editingFood;
        if (!value || busy.current || !selected || food?.id !== foodId) return;
        setPickerOpen(false);
        if (!value.foods.some((item) => item.id === foodId)) {
          // 새 음식에 추천을 연결하면 추천 음식으로 바로 음식 목록에 추가한다.
          // 보호자가 이미 적은 이름·재료는 그대로 쓰고 비어 있는 값만 추천으로 채운다.
          const suggested = foodFromSuggestion(selected);
          commitFood(value, {
            ...food,
            name: food.name.trim() || suggested.name,
            ingredients: food.ingredients.length ? food.ingredients : suggested.ingredients,
          }, snapshotLink(selected, foodId));
          return;
        }
        pendingTryLink.current = false;
        update({ editingSuggestionLink: snapshotLink(selected, foodId) });
      },
      onUnlink: (id) => {
        const value = current.current;
        if (!value || busy.current) return;
        if (value.editingFood) {
          pendingTryLink.current = false;
          update({ editingSuggestionLink: null });
        } else if (id === initialSuggestionId) {
          clearTryingSuggestion(id);
          onStopTrying?.();
        } else {
          update({ suggestionLinks: value.suggestionLinks?.filter((link) => link.suggestionId !== id) });
        }
      },
    } satisfies MealSuggestionLinking,
    deletion,
    resumeRequired,
    continueDraft: () => {
      if (!resumeRequired) return;
      resumedWithoutProgress.current = true;
      setResumeRequired(false);
      startTelemetry(true);
    },
    loadError,
    removed,
    undoRemove: () => {
      const value = current.current;
      if (!value || !removed || busy.current) return;
      const foods = [...value.foods];
      foods.splice(Math.min(removed.index, foods.length), 0, removed.food);
      update({ foods, suggestionLinks: [...(value.suggestionLinks ?? []).filter((link) => !removed.links.some((old) => old.suggestionId === link.suggestionId)), ...removed.links] });
      setRemoved(null);
    },
    confirmFood: (id: string) => {
      if (current.current) update({ foods: current.current.foods.map((food) => food.id === id ? { ...food, confirmed: true } : food) });
    },
    reload: load,
    saveStatus,
    error: error === 'suggestion' && !suggestionMissing
      ? null : error,
    picking,
    saving: saving.isPending,
    sheet,
    setSheet,
    update,
    go,
    back,
    pick,
    save,
    edit,
    cancelEdit,
    changeFood,
    saveFood,
    clearTryingSuggestion,
    removeFood: (id: string) => {
      const value = current.current;
      const food = value?.foods.find((item) => item.id === id);
      if (!value || !food || busy.current) return;
      setRemoved({ food, index: value.foods.indexOf(food), links: (value.suggestionLinks ?? []).filter((link) => link.foodId === id) });
      update({
        suggestionLinks: (value.suggestionLinks ?? []).filter((link) => link.foodId !== id),
        foods: current.current?.foods.filter((f) => f.id !== id) ?? [],
      });
    },
    removePhoto: () => {
      const value = current.current;
      if (!value || busy.current) return;
      photoRequest.current += 1;
      pickBusy.current = false;
      setPicking(false);
      setError(null);
      update({
        photo: null,
        step: 'photo',
      });
    },
    confirm: () => {
      if (current.current?.foods.length)
        update({ foods: confirmFoods(current.current.foods), step: 'foods' });
    },
    flush: () =>
      !busy.current && current.current
        ? persist(current.current)
        : Promise.resolve(false),
  };
}
