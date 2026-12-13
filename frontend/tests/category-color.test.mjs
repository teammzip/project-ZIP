import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

/* 일정 카테고리 색(features/life/data/presets.ts): 사용자가 고른 색이 먼저, 없으면 카테고리 순서대로 돌려 씀 */
const source = ts.transpileModule(readFileSync(new URL('../src/features/life/data/presets.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const module = { exports: {} }
vm.runInNewContext(source, { module, exports: module.exports })
const { catColor, evColor, CATEGORY_PALETTE, EV_COLOR_DEFAULT, EV_COLOR_TRASH, EV_PRESETS } = module.exports

const categories = [{ name: '집 관리' }, { name: '청소·빨래', color: '#3d5a98' }, { name: '돈·계약' }, { name: '미분류' }]

test('고른 색이 있으면 그 색, 없으면 순서대로 정한 색을 쓴다', () => {
  assert.equal(catColor('청소·빨래', categories), '#3d5a98')
  assert.equal(catColor('집 관리', categories), EV_PRESETS[0].color)
  assert.equal(catColor('돈·계약', categories), EV_PRESETS[2].color, '앞 카테고리의 색 선택이 다른 카테고리 색을 바꾸지 않음')
})

test('미분류 · 없는 이름은 파랑이고, 미분류도 색을 고르면 그 색을 쓴다', () => {
  assert.equal(catColor('미분류', categories), EV_COLOR_DEFAULT)
  assert.equal(catColor('없는 분류', categories), EV_COLOR_DEFAULT)
  assert.equal(catColor(undefined, categories), EV_COLOR_DEFAULT)
  assert.equal(catColor('미분류', [...categories.slice(0, 3), { name: '미분류', color: '#8a93a6' }]), '#8a93a6')
})

test('달력 막대 색은 카테고리 색을 따르고 쓰레기 배출은 초록이다', () => {
  assert.equal(evColor('아무 일정', false, '청소·빨래', categories), '#3d5a98')
  assert.equal(evColor('배수구 청소', true, '청소·빨래', categories), EV_COLOR_TRASH)
  assert.equal(evColor('이불 빨래', false, '미분류', categories), EV_PRESETS[1].color, '색 없는 미분류는 기본 항목 이름으로 찾음')
})

test('팔레트는 서버가 받는 #rrggbb 소문자이고 겹치지 않는다', () => {
  for (const p of CATEGORY_PALETTE) assert.match(p.color, /^#[0-9a-f]{6}$/)
  assert.equal(new Set(CATEGORY_PALETTE.map((p) => p.color)).size, CATEGORY_PALETTE.length)
})

test('기본 카테고리는 앞 카테고리를 지워도 이름에 정해진 색을 유지하고, 직접 만든 카테고리만 순서 색을 쓴다', () => {
  const withoutFirst = [{ name: '청소·빨래' }, { name: '돈·계약' }, { name: '반려동물' }, { name: '미분류' }]
  assert.equal(catColor('청소·빨래', withoutFirst), EV_PRESETS[1].color)
  assert.equal(catColor('돈·계약', withoutFirst), EV_PRESETS[2].color)
  assert.equal(catColor('반려동물', withoutFirst), EV_PRESETS[2].color, '직접 만든 카테고리는 세 번째 자리의 순서 색')
})
