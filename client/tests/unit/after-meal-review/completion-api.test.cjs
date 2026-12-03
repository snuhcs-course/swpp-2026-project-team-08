// AI-generated with GPT-6, 2026-10-23, reviewed by Haechan Jung
// AI-generated with GPT-6, 2026-11-03, reviewed by Seoyeon Heo
// Changed: Ingredient difficulty API coverage and selection/note round trips
// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 음식·재료 안 리뷰 결과, 난이도 사유 문자열, 기존 음식 id 갱신 계약으로 수정
// AI-generated with Claude Sonnet 5.5, 2026-11-03, reviewed by Jaemin Kim
// Changed: 재료 난이도 저장·복원 테스트를 서버 난이도 사유 문자열 기준으로 수정
// AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
// Changed: 사유 코드 저장·메모 제외·폐기 분류 거부 검증
// AI-generated with GPT-6, 2026-11-22, reviewed by Haechan Jung
// Changed: 음식 편집 API와 리뷰 완료 API 검증을 행동별로 분리
// AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo
// Changed: 사용자 지정 사유 저장과 복원 검증
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 선택지에서 뺀 Firm 대신 Hard 로 어려움 선택 검증
const { test } = require("node:test");

const assert = require("node:assert/strict");

require("../../helpers/register.cjs");

const { reviewResponse } = require("../../fixtures/server-meal.cjs");

let request;

const { mockModules } = require("../../helpers/mock-modules.cjs");

const restoreMocks = mockModules((name) => {
  if (name.endsWith("/network/apiClient"))
    return { apiRequest: (...params) => request(...params) };
  return undefined;
});

const { toLegacyMeal } = require("../../../src/data/dto/mealLegacyDto.ts");

const { getMealDetail } = require("../../../src/data/api/mealReadApi.ts");

const {
  prepareReviewWrite,
  writeMealReview,
} = require("../../../src/data/api/mealReviewApi.ts");

restoreMocks();

const response = {
  id: "8",
  user_id: "1",
  meal_date: "2026-10-21",
  meal_type: "LUNCH",
  setting: "HOME",
  before_photo_uri: null,
  after_photo_uri: null,
  saved_at: "2026-10-21T00:00:00Z",
  foods: [
    {
      id: "2",
      meal_id: "8",
      name: "Potato",
      ingredients: [
        { id: "212", name: "Potato", outcome: null, difficulty_reasons: [] },
      ],
      cooking_method: null,
      serving_note: null,
      acceptance: null,
      outcome: null,
      difficulty_reasons: [],
      recommendation_tries: [],
    },
  ],
};

test("review meal loads by ID and maps server ingredient IDs into review request", async () => {
  request = async (path) => {
    assert.equal(path, "/api/v1/meals/8");
    return response;
  };
  const detail = await getMealDetail("8");
  assert.equal(detail.review, null);
  assert.equal(toLegacyMeal(detail).foods[0].ingredients[0], "Potato");
  const review = {
    mealId: "8",
    childId: "1",
    afterPhoto: null,
    comparisonMethod: "manual",
    savedAt: "2026-10-21T00:00:00Z",
    suggestionFeedback: {},
    difficulties: {
      2: [
        {
          id: "a",
          category: "texture",
          subcategory: "hardness",
          value: "hard",
        },
        { id: "b", category: "color", value: "other", note: "speckled" },
        { id: "c", category: "color", value: "other", note: "another note" },
      ],
    },
    outcomes: [
      {
        foodId: "2",
        decision: { confirmed: "eaten", suggested: null },
        ingredients: [
          {
            id: "2:potato",
            name: "Potato",
            selected: true,
            decision: { confirmed: "tasted", suggested: null },
          },
        ],
      },
    ],
  };
  assert.equal(
    prepareReviewWrite(review, detail).foodResults[0].ingredientOutcomes[0]
      .ingredientId,
    "212",
  );
  let wrote = false;
  request = async (path, init) => {
    assert.equal(path, "/api/v1/meals/8/review");
    assert.equal(init.method, "PUT");
    const [food] = JSON.parse(init.body).food_results;
    assert.equal(food.outcome, "EATEN");
    // 서로 다른 사용자 지정 사유는 각각 보존한다.
    assert.deepEqual(food.difficulty_reasons, [
      "TEXTURE.HARDNESS.HARD",
      'CUSTOM:["COLOR",null,"speckled"]',
      'CUSTOM:["COLOR",null,"another note"]',
    ]);
    assert.deepEqual(food.ingredient_outcomes, [
      { ingredient_id: "212", outcome: "TASTED", difficulty_reasons: [] },
    ]);
    wrote = true;
    return reviewResponse(response, JSON.parse(init.body));
  };
  const saved = await writeMealReview(review, detail);
  assert.equal(saved.review.foodResults[0].outcome, "eaten");
  assert.deepEqual(saved.review.foodResults[0].difficulties, [
    { category: "texture", subcategory: "hardness", value: "hard" },
    { category: "color", subcategory: null, value: "other", note: "speckled" },
    { category: "color", subcategory: null, value: "other", note: "another note" },
  ]);
  assert.deepEqual(saved.review.ingredientResults, [
    {
      mealId: "8",
      foodId: "2",
      ingredientId: "212",
      outcome: "tasted",
      difficulties: [],
    },
  ]);
  assert.equal(wrote, true);
});

test("ingredient difficulties survive API saving and restore to their own review targets", async () => {
  const {
    newReviewDraft,
    setOutcome,
    addDifficulty,
    reviewFromDraft,
    reviewDraftFromServer,
  } = require("../../../src/features/after-meal-review/rules.ts");
  const { toMealDetail } = require("../../../src/data/dto/mealDto.ts");
  const detail = toMealDetail(response);
  const meal = toLegacyMeal(detail);
  const draft = newReviewDraft(meal);
  const ingredientId = draft.outcomes[0].ingredients[0].id;
  draft.outcomes = setOutcome(draft.outcomes, "2", "tasted");
  draft.outcomes = setOutcome(draft.outcomes, "2", "untouched", ingredientId);
  draft.difficulties["2"] = addDifficulty([], "smell", "herb");
  draft.difficulties[ingredientId] = addDifficulty(
    [],
    "texture",
    "hard",
    "",
    "hardness",
  );
  const review = reviewFromDraft(draft, meal);
  request = async (_path, init) => {
    const body = JSON.parse(init.body);
    assert.deepEqual(body.food_results[0].difficulty_reasons, ["SMELL.HERB"]);
    assert.deepEqual(body.food_results[0].ingredient_outcomes, [
      {
        ingredient_id: "212",
        outcome: "UNTOUCHED",
        difficulty_reasons: ["TEXTURE.HARDNESS.HARD"],
      },
    ]);
    return reviewResponse(response, body);
  };
  const saved = await writeMealReview(review, detail);
  const restored = reviewDraftFromServer(meal, saved);
  assert.equal(restored.outcomes[0].ingredients[0].selected, true);
  assert.equal(restored.difficulties[ingredientId][0].category, "texture");
  assert.equal(restored.difficulties[ingredientId][0].subcategory, "hardness");
  assert.equal(restored.difficulties[ingredientId][0].value, "hard");
  assert.equal(restored.difficulties["2"][0].category, "smell");
  assert.deepEqual(
    prepareReviewWrite(reviewFromDraft(restored, meal), saved),
    prepareReviewWrite(review, detail),
  );
});

for (const [category, value, note, subcategory, reason] of [
  ["tasteType", "sweet", "단맛 메모", undefined, "TASTE.SWEET"],
  ["color", "other", "보라색", undefined, 'CUSTOM:["COLOR",null,"보라색"]'],
  ["arrangement", "other", "소스: 한쪽에 몰림\n음식 위에 있음", undefined, 'CUSTOM:["ARRANGEMENT",null,"소스: 한쪽에 몰림\\n음식 위에 있음"]'],
  ["texture", "hard", "씹기 어려움", "hardness", "TEXTURE.HARDNESS.HARD"],
  ["notSure", "notSure", "확인 필요", undefined, "NOT_SURE"],
]) {
  test(`${category}/${value}: food and ingredient reason codes and custom text survive repeated API saves`, async () => {
    const {
      newReviewDraft,
      setOutcome,
      addDifficulty,
      reviewFromDraft,
      reviewDraftFromServer,
    } = require("../../../src/features/after-meal-review/rules.ts");
    const { toMealDetail } = require("../../../src/data/dto/mealDto.ts");
    let detail = toMealDetail(response);
    const meal = toLegacyMeal(detail);
    let draft = newReviewDraft(meal);
    const ingredientId = draft.outcomes[0].ingredients[0].id;
    draft.outcomes = setOutcome(draft.outcomes, "2", "tasted");
    draft.outcomes = setOutcome(draft.outcomes, "2", "untouched", ingredientId);
    for (const targetId of ["2", ingredientId]) {
      draft.difficulties[targetId] = addDifficulty(
        [],
        category,
        value,
        note,
        subcategory,
      );
    }
    const original = prepareReviewWrite(reviewFromDraft(draft, meal), detail);
    request = async (path, init) => {
      assert.equal(path, "/api/v1/meals/8/review");
      const body = JSON.parse(init.body);
      assert.deepEqual(body.food_results[0], {
        food_id: "2",
        outcome: "TASTED",
        difficulty_reasons: [reason],
        ingredient_outcomes: [{
          ingredient_id: "212",
          outcome: "UNTOUCHED",
          difficulty_reasons: [reason],
        }],
      });
      return reviewResponse(response, body);
    };
    for (let save = 0; save < 2; save++) {
      detail = await writeMealReview(reviewFromDraft(draft, meal), detail);
      draft = reviewDraftFromServer(meal, detail);
      for (const targetId of ["2", ingredientId]) {
        const [tag] = draft.difficulties[targetId];
        assert.equal(tag.category, category);
        assert.equal(tag.value, value);
        assert.equal(tag.note, value === 'other' ? note : undefined);
        assert.equal(tag.subcategory, subcategory);
      }
      assert.deepEqual(
        prepareReviewWrite(reviewFromDraft(draft, meal), detail),
        original,
      );
    }
  });
}

for (const value of ["note", "notSure"]) {
  test(`retired shape/${value} is rejected before sending a review`, async () => {
    const { newReviewDraft, setOutcome, addDifficulty, reviewFromDraft } =
      require("../../../src/features/after-meal-review/rules.ts");
    const { toMealDetail } = require("../../../src/data/dto/mealDto.ts");
    const detail = toMealDetail(response);
    const meal = toLegacyMeal(detail);
    const draft = newReviewDraft(meal);
    draft.outcomes = setOutcome(draft.outcomes, "2", "tasted");
    draft.difficulties["2"] = addDifficulty([], "shape", value, "모양 메모");
    let calls = 0;
    request = async () => { calls++; throw new Error("Unexpected HTTP request"); };

    await assert.rejects(
      writeMealReview(reviewFromDraft(draft, meal), detail),
      /Unsupported difficulty category/,
    );
    assert.equal(calls, 0);
  });
}
