// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 저장 체크인 조회·수동 제출과 기기 저장 실패 구분

import { useRef } from 'react';
import { useMeals, useSaveMeal } from '../../../data/queries/mealQueries';
import { DeviceSaveError } from '../../../data/storage/deviceSaveError';

export function useDeviceMeal(childId: string, mealId: string) {
  const meals = useMeals(childId);
  const saving = useSaveMeal();
  const busy = useRef(false);
  const meal = saving.data?.meal ?? meals.data?.find(item => item.id === mealId && item.pendingUpload);
  return {
    meal,
    submitted: !!saving.data && saving.data.kind !== 'device',
    loading: meals.isPending,
    reload: meals.refetch,
    saving: saving.isPending,
    saveError: saving.isError,
    deviceSaveError: saving.error instanceof DeviceSaveError,
    submit: async () => {
      if (!meal?.pendingUpload || busy.current) return null;
      busy.current = true;
      try {
        return await saving.mutateAsync(meal);
      } catch {
        return null;
      } finally {
        busy.current = false;
      }
    },
  };
}
