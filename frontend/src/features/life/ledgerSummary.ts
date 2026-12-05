/* 가계부 화면(2026-12-05 리디자인)의 계산 규칙: 월 이동 · 월간 요약 · 생활비 요약 문장 · 날짜별 묶음 · 분류 아이콘.
 * 화면·API 를 모르는 순수 함수만 둠 (tests/ledger-summary.test.mjs) */

type Amount = { amount: number }
type Categorized = Amount & { cat: string }

const MONTH = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/

/** 'YYYY-MM' 을 delta 달만큼 옮김. 0001-01 보다 앞이면 undefined */
export function shiftMonth(month: string, delta: number) {
  if (!MONTH.test(month)) return undefined
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + delta
  const year = Math.floor(index / 12)
  if (year < 1) return undefined
  return `${String(year).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`
}

/** '2026-12' → '2026년 12월' */
export function monthTitle(month: string) {
  return `${Number(month.slice(0, 4))}년 ${Number(month.slice(5, 7))}월`
}

/** 화면이 보는 달: 주소의 ?month= → 메모 작성 후 돌아온 초안의 달 → 이번 달 (미래 · 잘못된 값은 이번 달) */
export function resolveLedgerMonth(searchMonth: string | null, draftMonth: string | null | undefined, currentMonth: string) {
  for (const month of [searchMonth, draftMonth]) if (month && MONTH.test(month) && month <= currentMonth) return month
  return currentMonth
}

/** 월을 고르면 주소의 ?month= 만 바꾼 새 검색어 (이번 달이면 지워서 새달이 되면 따라감). 미래 · 잘못된 값은 undefined */
export function ledgerMonthSearch(search: URLSearchParams, month: string, currentMonth: string) {
  if (!MONTH.test(month) || month > currentMonth) return undefined
  const next = new URLSearchParams(search)
  if (month === currentMonth) next.delete('month')
  else next.set('month', month)
  return next
}

/** 서버 조회를 시작해도 되는지: 우선순위 시간대(주소 → 위치 → 기기)가 확정되고 월 계산이 그 시간대로 맞춰졌을 때만 */
export function billingClockReady(choice: { source: string; timeZone: string } | undefined, resolving: boolean, clockZone: string) {
  const preferred = choice?.source === 'device' ? undefined : choice?.timeZone
  return !resolving && (!preferred || preferred === clockZone)
}

export type LedgerMonthSummary = {
  income: number; incomeCount: number
  fixed: number; fixedCount: number
  spend: number; spendCount: number
  expense: number; net: number
  /** 수입 대비 지출 비율(%) — 수입이 없으면 null */
  ratio: number | null
  /** 지출(고정 + 기타)에서 가장 큰 분류 */
  top: { name: string; amount: number } | null
}

const sum = (rows: Amount[]) => rows.reduce((total, row) => total + (Number(row.amount) || 0), 0)

/** 한 달 요약: 수입 = 고정 + 기타 수입, 지출 = 고정 지출(미납·예정 포함) + 기타 지출 */
export function summarizeLedgerMonth(incomes: Amount[], fixed: Categorized[], spends: Categorized[]): LedgerMonthSummary {
  const income = sum(incomes), fixedTotal = sum(fixed), spendTotal = sum(spends)
  const expense = fixedTotal + spendTotal
  const totals = new Map<string, number>()
  for (const row of [...fixed, ...spends]) if (row.amount > 0) totals.set(row.cat, (totals.get(row.cat) ?? 0) + row.amount)
  const [top] = [...totals].sort((a, b) => b[1] - a[1])
  return {
    income, incomeCount: incomes.length,
    fixed: fixedTotal, fixedCount: fixed.length,
    spend: spendTotal, spendCount: spends.length,
    expense, net: income - expense,
    ratio: income > 0 ? Math.round((expense / income) * 100) : null,
    top: top ? { name: top[0], amount: top[1] } : null,
  }
}

const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`

/** 수입 대비 지출 비율 글자: 0원이면 '0%', 0% 초과 1% 미만은 '1% 미만'(반올림으로 0%가 되지 않게, breakdown.ts shareText 와 같은 기준), 나머지는 정수 % */
export function ratioText(expense: number, income: number) {
  if (!(income > 0)) return null
  if (expense <= 0) return '0%'
  const share = (expense / income) * 100
  return share < 1 ? '1% 미만' : `${Math.round(share)}%`
}

export type LedgerBriefing = { lines: string[]; tip: string | null }

/** 생활비 요약 (규칙 기반, AI 아님). previousExpense 가 없으면 전월 비교 문장은 뺌 */
export function ledgerBriefing(summary: LedgerMonthSummary, previousExpense?: number | null): LedgerBriefing {
  const { income, expense, net, ratio, top, fixed } = summary
  if (income === 0 && expense === 0) {
    return { lines: ['이 달에는 아직 수입·지출 기록이 없어요.'], tip: '수입과 지출을 기록하면 이 달의 생활비 흐름을 요약해 드려요.' }
  }
  const lines: string[] = []
  if (ratio === null) lines.push(`수입 기록 없이 ${won(expense)}을 지출했어요.`)
  else if (expense === 0) lines.push('이번 달 지출 기록이 아직 없어요.')
  else {
    const text = ratioText(expense, income)
    lines.push(`수입의 ${text}${text?.endsWith('미만') ? '을' : '를'} 지출했어요.`)
  }
  if (top) lines.push(`가장 많이 쓴 분류는 ${top.name}(${won(top.amount)})이에요.`)
  if (income > 0) lines.push(net >= 0 ? `수입에서 지출을 빼면 ${won(net)}이 남아요.` : `지출이 수입보다 ${won(-net)} 많아요.`)
  let change: number | null = null
  if (previousExpense != null && previousExpense > 0) {
    change = Math.round(((expense - previousExpense) / previousExpense) * 100)
    const diff = expense - previousExpense
    lines.push(diff === 0 ? '지난달과 지출이 같아요.' : `지난달보다 지출이 ${won(Math.abs(diff))}(${Math.abs(change)}%) ${diff > 0 ? '늘었어요' : '줄었어요'}.`)
  }
  let tip: string
  if (income === 0) tip = '수입도 기록하면 수입 대비 지출 비율을 함께 볼 수 있어요.'
  else if (net < 0) tip = '지출이 수입을 넘었어요. 기타 지출에서 줄일 수 있는 항목부터 살펴보세요.'
  else if (change !== null && change >= 20) tip = '지난달보다 지출이 크게 늘었어요. 늘어난 분류를 확인해 보세요.'
  else if (ratio !== null && ratio >= 80) tip = '수입 대비 지출이 높은 편이에요. 구독·통신처럼 줄일 수 있는 고정 지출이 있는지 확인해 보세요.'
  else if (expense > 0 && fixed / expense >= 0.7) tip = '지출 대부분이 고정 지출이에요. 납부 기한을 놓치지 않도록 고정 지출 목록을 확인해 보세요.'
  else if (ratio !== null && ratio < 50) tip = '수입의 절반 이상이 남았어요. 남는 금액으로 저축 목표를 세워 보세요.'
  else tip = '남은 기간에도 지출을 꾸준히 기록하면 다음 달 계획에 도움이 돼요.'
  return { lines, tip }
}

export type DayGroup<T> = { date: string | null; total: number; items: T[] }

/** 날짜별 묶음 (최근 날짜가 위, 날짜 없는 항목은 맨 아래). 같은 날 안의 순서는 그대로 */
export function groupByDate<T extends Amount>(rows: T[], dateOf: (row: T) => string | null | undefined): DayGroup<T>[] {
  const groups = new Map<string | null, DayGroup<T>>()
  for (const row of rows) {
    const date = dateOf(row) || null
    const group = groups.get(date) ?? { date, total: 0, items: [] }
    group.items.push(row)
    group.total += Number(row.amount) || 0
    groups.set(date, group)
  }
  return [...groups.values()].sort((a, b) => a.date === b.date ? 0 : a.date === null ? 1 : b.date === null ? -1 : b.date.localeCompare(a.date))
}

const DOW = ['일', '월', '화', '수', '목', '금', '토']

/** '2026-12-05' → '12월 5일 토요일' (요일은 달력 날짜로 계산해서 시간대와 무관) */
export function dayHeading(date: string | null) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return '날짜 없음'
  const [year, month, day] = date.split('-').map(Number)
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return `${month}월 ${day}일 ${DOW[dow]}요일`
}

export type CategoryIconName =
  | 'salary' | 'bank' | 'home' | 'work' | 'gift' | 'plus' | 'refund' | 'food' | 'cart' | 'bus'
  | 'health' | 'culture' | 'bolt' | 'phone' | 'repeat' | 'building' | 'tag'

const ICON_RULES: Array<[RegExp, CategoryIconName]> = [
  [/월급|급여|상여|보너스/, 'salary'],
  [/이자|연금|예금|적금|대출|투자|배당/, 'bank'],
  [/월세|임대|전세|주거|집/, 'home'],
  [/아르바이트|알바|부업|근로/, 'work'],
  [/용돈|선물|축의|경조/, 'gift'],
  [/부수입|수당/, 'plus'],
  [/환급|정산|환불/, 'refund'],
  [/식비|식사|외식|카페|간식|배달|장보기/, 'food'],
  [/생활용품|쇼핑|마트|생필품/, 'cart'],
  [/교통|택시|버스|지하철|주유|차량/, 'bus'],
  [/건강|의료|병원|약국|운동/, 'health'],
  [/문화|여가|취미|여행|영화|도서/, 'culture'],
  [/공과금|전기|가스|수도|난방/, 'bolt'],
  [/통신|휴대폰|인터넷|전화/, 'phone'],
  [/구독|멤버십|OTT/i, 'repeat'],
  [/관리비/, 'building'],
]

/** 분류 이름으로 아이콘을 고름 (직접 만든 분류도 이름에 맞는 아이콘, 없으면 꼬리표) */
export function categoryIconKey(name: string): CategoryIconName {
  return ICON_RULES.find(([rule]) => rule.test(name))?.[1] ?? 'tag'
}
