import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

// 2026-12-05 가계부 리디자인의 계산 규칙 (월 이동 · 월간 요약 · 생활비 요약 · 날짜별 묶음 · 분류 아이콘)
const compile = (file) => ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const ledger = {}
vm.runInNewContext(compile('../src/features/life/ledgerSummary.ts'), { exports: ledger, Date, URLSearchParams })

test('월 이동은 해를 넘기고 0001-01 앞이나 잘못된 값은 막는다', () => {
  assert.equal(ledger.shiftMonth('2026-12', 1), '2027-01')
  assert.equal(ledger.shiftMonth('2026-01', -1), '2025-12')
  assert.equal(ledger.shiftMonth('2026-05', -14), '2025-03')
  assert.equal(ledger.shiftMonth('0001-01', -1), undefined)
  assert.equal(ledger.shiftMonth('2026-13', 1), undefined)
  assert.equal(ledger.monthTitle('2026-03'), '2026년 3월')
})

test('보는 달은 주소의 ?month= → 메모에서 돌아온 초안의 달 → 이번 달 순서이고 미래 달은 열지 않는다', () => {
  assert.equal(ledger.resolveLedgerMonth(null, undefined, '2026-05'), '2026-05')
  assert.equal(ledger.resolveLedgerMonth('2026-03', '2026-04', '2026-05'), '2026-03')
  assert.equal(ledger.resolveLedgerMonth(null, '2026-04', '2026-05'), '2026-04')
  assert.equal(ledger.resolveLedgerMonth('2026-06', null, '2026-05'), '2026-05')
  assert.equal(ledger.resolveLedgerMonth('2026-5', null, '2026-05'), '2026-05')
  // 이번 달을 보고 있으면(주소에 달이 없으면) 새달로 넘어가고, 과거 선택은 유지
  assert.equal(ledger.resolveLedgerMonth(null, null, '2026-06'), '2026-06')
  assert.equal(ledger.resolveLedgerMonth('2026-04', null, '2026-07'), '2026-04')
})

test('월을 고르면 다른 검색어는 두고 ?month= 만 바꾸며 이번 달은 주소에서 지운다', () => {
  const search = new URLSearchParams('month=2026-03&memoReturn=abc')
  assert.equal(ledger.ledgerMonthSearch(search, '2026-04', '2026-05').toString(), 'month=2026-04&memoReturn=abc')
  assert.equal(ledger.ledgerMonthSearch(search, '2026-05', '2026-05').toString(), 'memoReturn=abc')
  assert.equal(ledger.ledgerMonthSearch(search, '2026-08', '2026-05'), undefined)
  assert.equal(ledger.ledgerMonthSearch(search, '', '2026-05'), undefined)
  assert.equal(search.toString(), 'month=2026-03&memoReturn=abc')
})

test('서버 조회는 우선순위 시간대가 확정되고 월 계산이 맞춰진 뒤에만 시작한다', () => {
  assert.equal(ledger.billingClockReady(undefined, true, 'Asia/Seoul'), false)
  assert.equal(ledger.billingClockReady({ source: 'location', timeZone: 'America/New_York' }, false, 'Asia/Seoul'), false)
  assert.equal(ledger.billingClockReady({ source: 'location', timeZone: 'America/New_York' }, false, 'America/New_York'), true)
  assert.equal(ledger.billingClockReady({ source: 'device', timeZone: 'Europe/Paris' }, false, 'Asia/Seoul'), true)
})

test('월간 요약: 지출은 고정(미납 포함) + 기타, 순수입과 수입 대비 지출 비율, 가장 큰 지출 분류', () => {
  const summary = ledger.summarizeLedgerMonth(
    [{ amount: 2500000 }, { amount: 500000 }],
    [{ cat: '월세', amount: 600000 }, { cat: '공과금', amount: 90000 }],
    [{ cat: '식비', amount: 320000 }, { cat: '식비', amount: 80000 }, { cat: '교통', amount: 60000 }],
  )
  assert.deepEqual({ ...summary, top: { ...summary.top } }, {
    income: 3000000, incomeCount: 2, fixed: 690000, fixedCount: 2, spend: 460000, spendCount: 3,
    expense: 1150000, net: 1850000, ratio: 38, top: { name: '월세', amount: 600000 },
  })
  const noIncome = ledger.summarizeLedgerMonth([], [], [{ cat: '식비', amount: 1000 }])
  assert.equal(noIncome.ratio, null)
  assert.equal(noIncome.net, -1000)
  assert.equal(ledger.summarizeLedgerMonth([], [], []).top, null)
})

test('생활비 요약은 규칙으로 문장과 도움말 하나를 고르고, 전월 자료가 없으면 비교 문장을 뺀다', () => {
  const sum = (incomes, fixed, spends) => ledger.summarizeLedgerMonth(incomes.map((amount) => ({ amount })), fixed, spends)
  const empty = ledger.ledgerBriefing(sum([], [], []))
  assert.deepEqual(Array.from(empty.lines), ['이 달에는 아직 수입·지출 기록이 없어요.'])

  const healthy = ledger.ledgerBriefing(sum([3000000], [{ cat: '월세', amount: 600000 }], [{ cat: '식비', amount: 300000 }]))
  assert.deepEqual(Array.from(healthy.lines), ['수입의 30%를 지출했어요.', '가장 많이 쓴 분류는 월세(600,000원)이에요.', '수입에서 지출을 빼면 2,100,000원이 남아요.'])
  assert.match(healthy.tip, /저축 목표/)

  const compared = ledger.ledgerBriefing(sum([3000000], [], [{ cat: '식비', amount: 1200000 }]), 1000000)
  assert.ok(compared.lines.includes('지난달보다 지출이 200,000원(20%) 늘었어요.'))
  assert.match(compared.tip, /크게 늘었어요/)
  assert.ok(ledger.ledgerBriefing(sum([3000000], [], [{ cat: '식비', amount: 800000 }]), 1000000).lines.includes('지난달보다 지출이 200,000원(20%) 줄었어요.'))
  assert.equal(ledger.ledgerBriefing(sum([3000000], [], [{ cat: '식비', amount: 800000 }]), 0).lines.some((line) => line.includes('지난달')), false)

  const over = ledger.ledgerBriefing(sum([1000000], [], [{ cat: '식비', amount: 1500000 }]))
  assert.ok(over.lines.includes('지출이 수입보다 500,000원 많아요.'))
  assert.match(over.tip, /수입을 넘었어요/)
  assert.match(ledger.ledgerBriefing(sum([1000000], [], [{ cat: '식비', amount: 850000 }])).tip, /높은 편/)
  assert.match(ledger.ledgerBriefing(sum([1000000], [{ cat: '월세', amount: 600000 }], [{ cat: '식비', amount: 100000 }])).tip, /대부분이 고정 지출/)
  const noIncome = ledger.ledgerBriefing(sum([], [], [{ cat: '식비', amount: 1000 }]))
  assert.equal(noIncome.lines[0], '수입 기록 없이 1,000원을 지출했어요.')
  assert.match(noIncome.tip, /수입도 기록하면/)
})

test('수입 대비 지출이 0% 초과 1% 미만이면 "1% 미만", 지출이 없으면 지출 기록이 없다고 말한다', () => {
  const sum = (income, spend) => ledger.summarizeLedgerMonth([{ amount: income }], [], spend ? [{ cat: '식비', amount: spend }] : [])
  assert.equal(ledger.ledgerBriefing(sum(1020000, 5000)).lines[0], '수입의 1% 미만을 지출했어요.')
  assert.equal(ledger.ratioText(5000, 1020000), '1% 미만')
  assert.equal(ledger.ledgerBriefing(sum(1020000, 0)).lines[0], '이번 달 지출 기록이 아직 없어요.')
  assert.equal(ledger.ratioText(0, 1020000), '0%')
  assert.equal(ledger.ledgerBriefing(sum(1000000, 10000)).lines[0], '수입의 1%를 지출했어요.')
  assert.equal(ledger.ratioText(15000, 1000000), '2%')
  assert.equal(ledger.ratioText(1000, 0), null)
})

test('거래 내역은 최근 날짜부터 묶고 그날 합계를 내며 날짜 없는 항목은 맨 아래에 둔다', () => {
  const groups = ledger.groupByDate([
    { id: 1, date: '2026-12-01', amount: 1000 },
    { id: 2, date: null, amount: 300 },
    { id: 3, date: '2026-12-05', amount: 2000 },
    { id: 4, date: '2026-12-01', amount: 500 },
  ], (row) => row.date)
  assert.deepEqual(JSON.parse(JSON.stringify(groups.map((group) => [group.date, group.total, group.items.map((item) => item.id)]))), [
    ['2026-12-05', 2000, [3]], ['2026-12-01', 1500, [1, 4]], [null, 300, [2]],
  ])
  assert.equal(ledger.dayHeading('2026-12-05'), '12월 5일 토요일')
  assert.equal(ledger.dayHeading('2027-01-01'), '1월 1일 금요일')
  assert.equal(ledger.dayHeading(null), '날짜 없음')
})

test('분류 이름으로 아이콘을 고르고 모르는 분류는 꼬리표로 둔다', () => {
  for (const [name, icon] of [['월급', 'salary'], ['이자', 'bank'], ['대출 이자', 'bank'], ['월세', 'home'], ['임대 수입', 'home'], ['식비', 'food'], ['교통', 'bus'],
    ['건강·의료', 'health'], ['공과금', 'bolt'], ['통신', 'phone'], ['구독', 'repeat'], ['관리비', 'building'], ['환급·정산', 'refund'], ['기타', 'tag'], ['반려동물', 'tag']]) {
    assert.equal(ledger.categoryIconKey(name), icon, name)
  }
})
