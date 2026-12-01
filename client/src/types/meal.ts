// AI-generated with GPT-6, 2026-10-19, reviewed by Seoyeon Heo
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 추천 연결에서 재료 id 제거
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: 입력 없는 첫 단계 식사 초안 저장 및 복원 방지
// AI-generated with GPT-6, 2026-11-13, reviewed by Haechan Jung
// Changed: 음식 편집 중 추천 연결 초안 분리

// AI-generated with GPT-6, 2026-11-19, reviewed by Haechan Jung
// Changed: 식사 조리법을 고정 ID로 정의

// AI-generated with GPT-6, 2026-11-17, reviewed by Haechan Jung
// Changed: 식사 장소 미응답과 초기 유형 보존
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 서버 저장·중복 응답 결과 구분과 체크인 기기 저장

import type { CookingMethod } from './recordValues';

export const mealTypes = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export const mealSettings = ['home', 'restaurant', 'school', 'others'] as const;
export type FoodItem = {
  id: string;
  name: string;
  ingredients: string[];
  preparation: CookingMethod | '';
  servingNote: string;
  source: 'ai' | 'parent';
  confirmed: boolean;
  acceptance?: number | null;
};
export type MealPhoto = { id: string; uri: string; mimeType: string };
export type PhotoSource = 'camera' | 'gallery' | 'files';
export type MealSuggestionLink = {
  suggestionId: string;
  foodId: string;
  title: string;
  description: string;
  servingTip?: string;
};
export type Meal = {
  id: string;
  childId: string;
  mealDate: string;
  mealType: (typeof mealTypes)[number];
  setting: (typeof mealSettings)[number] | null;
  photo: MealPhoto | null;
  foods: FoodItem[];
  suggestionLinks?: MealSuggestionLink[];
  savedAt: string;
  pendingUpload?: boolean;
};

export type ServerMealSaveResult =
  | { kind: 'saved'; meal: Meal }
  | { kind: 'duplicate'; meal: Meal };

export type MealSaveResult = ServerMealSaveResult | { kind: 'device'; meal: Meal };

export const mealSteps = [
  'details',
  'photo',
  'preview',
  'method',
  'analyzing',
  'analysis-error',
  'foods',
  'complete',
] as const;
export type MealStep = (typeof mealSteps)[number];
export type MealDraft = Omit<Meal, 'mealType' | 'setting' | 'savedAt'> & {
  initialMealDate?: string;
  initialMealType?: Meal['mealType'];
  mealType: Meal['mealType'] | null;
  setting: Meal['setting'] | null;
  step: MealStep;
  editingFood: FoodItem | null;
  editingSuggestionLink?: MealSuggestionLink | null;
  savedMealId: string | null;
};
