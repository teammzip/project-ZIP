import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

// 내 정보 '이번 달 남은 일정' 숫자 기준 (2026-12-03): 이번 달 · 오늘 이후(오늘 포함) · 끝내지 않음 · 기념일 아님
const source = readFileSync(new URL('../src/features/life/derive.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } })
const exports = {}
vm.runInNewContext(outputText, { exports, require: () => ({}) })

const ev = (id, date, extra = {}) => ({ id, title: id, date, time: '', done: false, anniv: false, ...extra })

test('이번 달 중 날짜가 안 지났고 끝내지 않은 일정만 센다', () => {
  const events = [
    ev('지난 미완료', '2026-12-02'),
    ev('오늘', '2026-12-03'),
    ev('이번 달 남은 것', '2026-12-20'),
    ev('끝낸 것', '2026-12-10', { done: true }),
    ev('기념일', '2026-12-25', { anniv: true }),
    ev('다음 달', '2027-01-05'),
    ev('지난달', '2026-11-30'),
  ]
  assert.deepEqual(JSON.parse(JSON.stringify(exports.remainingThisMonth(events, '2026-12-03').map((e) => e.id))), ['오늘', '이번 달 남은 것'])
})

test('남은 일정이 없으면 0개', () => {
  assert.equal(exports.remainingThisMonth([ev('지난 것', '2026-12-01')], '2026-12-03').length, 0)
})
