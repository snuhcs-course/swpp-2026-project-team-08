// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선

// AI-generated with GPT-6, 2026-11-02, reviewed by Seoyeon Heo
// Changed: Pass food and ingredient difficulty targets from Screen to Views
// AI-generated with GPT-6.2 Astra, 2026-11-22, reviewed by Haechan Jung
// Changed: 현재 식후 사진의 표시 오류와 교체 선택 오류 구분
// AI-generated with GPT-6, 2026-11-26, reviewed by Haechan Jung
// Changed: 식후 검토 완료 화면에서 저장한 추천 목록으로 이동
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 리뷰 기기 저장 실패 문구 전달

import type { AfterMealReviewDraft, DifficultyCategory, Outcome, ReviewStep } from '../../../types/afterMealReview';
import type { FoodItem, Meal, PhotoSource } from '../../../types/meal';
import type { Language } from '../../../types/profile';

export type ReviewViewProps = {
  meal: Meal;
  draft: AfterMealReviewDraft;
  childName: string;
  language: Language;
  finalSaveState?: 'idle' | 'saving' | 'error';
  deviceSaveError?: boolean;
  saveStatus: 'saving' | 'saved' | 'error';
  photoError: 'permission' | 'image' | null;
  afterPhotoUnreadable: boolean;
  picking: boolean;
  saving: boolean;
  canContinueOutcomes: boolean;
  editingFood: FoodItem | null;
  ingredient: string;
  onBack: () => void;
  onGo: (step: ReviewStep) => void;
  onPick: (source: PhotoSource) => void;
  onRemovePhoto: () => void;
  onFullPhoto: (side: 'before' | 'after') => void;
  onImageError: () => void;
  onManual: () => void;
  onSaveExit: () => void;
  onToggleIngredient: (foodId: string, ingredientId: string) => void;
  onSelectOutcome: (foodId: string, outcome: Outcome, ingredientId?: string) => void;
  onEditFood: (food?: FoodItem) => void;
  onRemoveFood: (foodId: string) => void;
  onChangeFood: (patch: Partial<FoodItem>) => void;
  onSaveFood: () => void;
  onCancelFoodEdit: () => void;
  onIngredientChange: (value: string) => void;
  onAddIngredient: () => void;
  onRemoveIngredient: (name: string) => void;
  onDifficultyInput: (targetId: string, patch: Partial<{ category: DifficultyCategory | null; value: string; note: string; subcategory?: string }>) => void;
  onAddDifficulty: (targetId: string) => void;
  onRemoveDifficulty: (targetId: string, tagId: string) => void;
  difficultyTargets: { id: string; name: string; parentName: string | null }[];
  difficultyForms: Record<string, { options: readonly string[]; canAdd: boolean; showNote: boolean }>;
  onSave: () => void;
  onRetrySave: () => void;
  onSavedSuggestions: () => void;
};
