// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-11-03, reviewed by Haechan Jung
// Changed: MyPage 언어 전환 연결 및 미사용 언어 코드 정리
// AI-generated with Grok 4.6, 2026-11-13, reviewed by Doyeon Kim
// Changed: 음식 편집에서 저장 추천 연결
// AI-generated with GPT-6.2 Astra, 2026-11-22, reviewed by Haechan Jung
// Changed: 초안 저장 표시용 사용자 입력 여부 전달
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 체크인 기기 저장 실패와 추천 목록 연결 실패 상태 전달

import type { FoodItem, MealDraft, MealStep, PhotoSource } from '../../../types/meal';
import type { Language } from '../../../types/profile';
import type { MealSuggestionLinking, MealSuggestionOption } from '../types';

type DateInput = {
  parts: [number, number, number];
  open: boolean;
  field: 0 | 1 | 2 | null;
  onToggle: () => void;
  onFieldChange: (field: 0 | 1 | 2 | null) => void;
  onNumberSelect: (number: number) => void;
  onDateChange: (date: Date) => void;
  onConfirm: (date?: Date) => void;
};

type FoodInput = {
  ingredient: string;
  canAddIngredient: boolean;
  onIngredientChange: (value: string) => void;
  onAddIngredient: () => boolean;
  onRemoveIngredient: (value: string) => void;
};

export type MealCheckinViewProps = {
  draft: MealDraft;
  childName: string;
  onConfirmFood: (id: string) => void;
  removedName?: string;
  onUndoRemove: () => void;
  suggestions: MealSuggestionOption[];
  suggestionLinking: MealSuggestionLinking;
  suggestionsLoading: boolean;
  suggestionsError: boolean;
  suggestionsConnectionFailed?: boolean;
  onRetrySuggestions: () => void;
  tryingSuggestion?: { checked: boolean; onToggle: () => void };
  language: Language;
  saveStatus: 'saving' | 'saved' | 'error';
  hasDraftInput: boolean;
  error: 'permission' | 'image' | 'save' | 'device-save' | 'suggestion' | null;
  picking: boolean;
  saving: boolean;
  sheet: 'privacy' | null;
  dateInput: DateInput;
  foodInput: FoodInput;
  onUpdate: (value: Partial<MealDraft>) => void;
  onGo: (step: MealStep) => void;
  onBack: () => void;
  onSaveExit: () => void;
  onPick: (source: PhotoSource) => void;
  onFullPhoto: () => void;
  onEdit: (food?: FoodItem) => void;
  onCancelFood: () => void;
  onRemove: (id: string) => void;
  onRemovePhoto: () => void;
  onChangeFood: (value: Partial<FoodItem>) => void;
  onSaveFood: () => void;
  onConfirm: () => void;
  onAfterMeal: () => void;
  onHome: () => void;
  onSheet: (sheet: 'privacy' | null) => void;
  onRetryDraft: () => void;
};
