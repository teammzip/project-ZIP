import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const exports = {}
const code = ts.transpileModule(readFileSync(new URL('../src/features/documents/reportItems.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
vm.runInNewContext(code, { exports })
const { readReportItems, reportItemText } = exports

test('OCR 표와 일반 줄의 청구 항목을 원화 금액과 묶는다', () => {
  const ocr = [
    '| 당월사용량 | 24.250 m³ | 기본 요금 | 910 |',
    '전력요금', '8,400',
    '기후환경요금 630',
    '연료비조정액 350',
    '전기요금계： １０，２９０원',
    '부가 가치세 1,029',
    '전력 기금 270',
    '10원미만할인금액 −4원',
    '사용요금(당월) 0',
    '상수도 사용료 1200',
  ].join('\r\n')
  const items = readReportItems(ocr)
  assert.deepEqual(Array.from(items.filter((item) => item.kind === 'charge'), reportItemText), [
    '기본 요금: 910원', '전력요금: 8,400원', '기후환경요금: 630원', '연료비조정액: 350원', '전기요금계: 10,290원',
    '부가 가치세: 1,029원', '전력 기금: 270원', '10원미만할인금액: -4원', '사용요금(당월): 0원', '상수도 사용료: 1,200원',
  ])
  assert.equal(reportItemText(items[0]), '당월사용량: 24.250 m³')
})

test('안내문, 식별번호와 짝이 불명확한 숫자는 기타 내용으로 남긴다', () => {
  const lines = [
    '청구내역', '요금 안내 2026', '가상 주소 202호', '고객번호 123456', '계량기번호', '260217', '사용량 합계 450',
    '미납요금', '', '2026', '검침 확인', '기본요금', '전력요금', '910', '8,400',
  ]
  const items = readReportItems(lines.join('\n'))
  assert.ok(items.every((item) => item.kind === 'other'))
  assert.deepEqual(Array.from(items, reportItemText), lines.filter(Boolean))
})
