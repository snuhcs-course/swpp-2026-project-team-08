// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천에서 식사 음식을 만드는 규칙 검증
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('../../helpers/register.cjs');
const { foodFromSuggestion } = require('../../../src/features/meal-checkin/rules.ts');

test('추천으로 만든 음식은 추천의 음식 이름·재료를 쓰고 나머지 입력은 비어 있다', () => {
  const food = foodFromSuggestion({ id: '31', title: ' Potato mash ', description: 'Offer a small spoonful.',
    ingredients: ['Potato', ' Milk ', 'Potato', ''], servingTip: 'Serve separately.' });
  assert.ok(food.id);
  assert.deepEqual({ ...food, id: 'new' }, { id: 'new', name: 'Potato mash', ingredients: ['Potato', 'Milk'],
    preparation: '', servingNote: '', source: 'parent', confirmed: true });
});

test('재료가 없는 추천으로 만든 음식은 재료 없이 이름만 가지며 음식마다 ID가 다르다', () => {
  const option = { id: '32', title: 'Soft carrot', description: 'Try a soft strip.' };
  const first = foodFromSuggestion(option);
  const second = foodFromSuggestion(option);
  assert.deepEqual(first.ingredients, []);
  assert.equal(first.name, 'Soft carrot');
  assert.notEqual(first.id, second.id);
});
