// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 리뷰 확인·수동 제출과 연속 제출 방지

import { useRef } from 'react';
import { useDeviceReviews, useSaveAfterMealReview } from '../../../data/queries/afterMealReviewQueries';
import { DeviceSaveError } from '../../../data/storage/deviceSaveError';

export function useDeviceReview(childId: string, mealId: string) {
  const local = useDeviceReviews(childId);
  const saving = useSaveAfterMealReview();
  const busy = useRef(false);
  const value = saving.data ?? local.data?.find(item => item.review.mealId === mealId);
  return {
    value, loading: local.isPending, loadError: local.isError, reload: local.refetch,
    submitted: saving.data?.kind === 'saved', saving: saving.isPending,
    saveError: saving.isError, deviceSaveError: saving.error instanceof DeviceSaveError,
    submit: async () => {
      if (!value || busy.current || saving.data?.kind === 'saved') return;
      busy.current = true;
      try { await saving.mutateAsync(value); }
      catch { /* The request Alert and saveError describe the failure. */ }
      finally { busy.current = false; }
    },
  };
}
