import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import KoreanLunarCalendar from 'korean-lunar-calendar'
import { birthCalendar as calendar } from './helpers/birth-calendar.mjs'

test('공통 변환표의 매월 첫날·말일은 원본 한국 음력 라이브러리와 일치한다', () => {
  const source = new KoreanLunarCalendar()
  const iso = ({ year, month, day }) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  for (let year = 1900; year <= 2050; year++) for (let month = 1; month <= 12; month++) for (const leap of [false, true]) for (const day of [1, 18, 29, 30]) {
    const raw = iso({ year, month, day })
    const expected = source.setLunarDate(year, month, day, leap) ? iso(source.getSolarCalendar()) : null
    assert.equal(calendar.lunarToSolar(raw, leap), expected, `${raw} leap=${leap}`)
    if (expected) assert.equal(JSON.stringify(calendar.solarToLunar(expected)), JSON.stringify({ date: raw, leapMonth: leap }))
  }
})

test('양력 입력의 음력 생일 미리보기는 출생연도로 환산하고 올해 반복일을 보여 준다', () => {
  const solar = calendar.birthdayRepeat('2000-04-04', 'solar', false, 'solar')
  const lunar = calendar.birthdayRepeat('2000-04-04', 'solar', false, 'lunar')
  assert.equal(lunar.originalDate, '2000-02-30')
  assert.equal(calendar.nextBirthday(solar, '2026-03-31'), '2026-04-04')
  assert.equal(calendar.nextBirthday(lunar, '2026-03-31'), '2026-04-16')
  assert.equal(calendar.birthdayRepeat('1899-01-01', 'solar', false, 'lunar'), null)
})

test('한국 음력 설·윤달과 잘못된 원본을 구분한다', () => {
  assert.equal(calendar.lunarToSolar('2026-01-01'), '2026-02-17')
  assert.equal(calendar.lunarToSolar('2025-06-01', true), '2025-07-25')
  assert.equal(calendar.lunarToSolar('2026-06-01', true), null)
  assert.equal(calendar.lunarToSolar('1899-01-01'), null)
  assert.equal(calendar.lunarToSolar('2050-11-19'), null)
})

test('없는 음력 30일과 윤달은 말일 또는 원본 양력 생일로 대체한다', () => {
  const original = '2025-06-29'
  const base = calendar.lunarToSolar(original, true)
  assert.ok(base)
  const metadata = { calendarType: 'lunar', originalDate: original, leapMonth: true }
  assert.equal(calendar.anniversaryDate(base, 2026, metadata), calendar.lunarToSolar('2026-06-30'))
  assert.equal(calendar.anniversaryDate(base, 2026, { ...metadata, calendarFallback: 'solar' }), `2026${base.slice(4)}`)
  assert.equal(calendar.anniversaryDate(base, 2051, metadata), null)
  assert.equal(calendar.anniversaryDate('2000-04-04', 2026, { calendarType: 'lunar', originalDate: '2000-02-30' }), '2026-04-16')
  assert.equal(calendar.anniversaryDate('2000-02-29', 2027), '2027-02-28')
  assert.equal(calendar.anniversaryDate('2027-02-06', 2028, { calendarType: 'lunar', originalDate: '2026-12-30', calendarFallback: 'solar' }), '2029-02-06')
})

test('나이는 음력 입력을 출생 당시 양력으로 변환한 날짜로 계산한다', () => {
  const age = {}
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/lib/age.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: age, require: () => calendar })
  assert.equal(age.calculateAge('2000-01-01', '2026-02-04', 'lunar'), 25)
  assert.equal(age.calculateAge('2000-01-01', '2026-02-05', 'lunar'), 26)
  assert.equal(age.calculateAge('2000-01-01', '2026-02-04', 'solar'), 26)
  assert.equal(age.calculateAge('2026-12-01', '2026-12-10', 'lunar'), null)
})

test('달력은 음력 12월의 양력 다음 해 발생일을 놓치거나 중복하지 않는다', () => {
  const derive = {}
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/features/life/derive.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: derive, require: (name) => name === '@/lib/birthCalendar' ? calendar : {} })
  const event = { id: 1, date: calendar.lunarToSolar('2000-12-01'), originalDate: '2000-12-01', calendarType: 'lunar', title: '생일', time: '', anniv: true, yearly: true }
  const target = calendar.lunarToSolar('2026-12-01')
  assert.ok(target.startsWith('2027'))
  const results = derive.expandAnniversaries([event], 2027, 2027)
  assert.equal(results.filter((row) => row.date === target).length, 1)
})
