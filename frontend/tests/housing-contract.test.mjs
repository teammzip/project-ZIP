import assert from 'node:assert/strict'
import { birthCalendar } from './helpers/birth-calendar.mjs'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const require = createRequire(import.meta.url)
const compile = (path) => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const policy = {}
vm.runInNewContext(compile('../src/features/onboarding/housingContract.ts'), { exports: policy })
const date = {}
vm.runInNewContext(compile('../src/lib/date.ts'), { exports: date })
const interest = {}
vm.runInNewContext(compile('../src/features/loan/interest.ts'), { exports: interest })
const cssVars = {}
vm.runInNewContext(compile('../src/lib/cssVar.ts'), { exports: cssVars })
const payments = {}
vm.runInNewContext(compile('../src/features/life/payments.ts'), { exports: payments })
const lifeValidation = {}
vm.runInNewContext(compile('../src/features/life/validateLifeInfo.ts'), { exports: lifeValidation })
const currentMonth = date.todayStr().slice(0, 7)
const settings = { rent: 55, rentDay: 25, region: '서울 마포구', notiOn: true, moveIn: currentMonth, contractEnd: currentMonth }
const survey = { userId: 'member-a', kind: 'jeonse', contractFee: 20000000 }

function setup(kind) {
  const contract = { kind, isMonthly: kind === 'monthly', isJeonse: kind === 'jeonse', survey: { ...survey, kind } }
  const life = { settings, bills: [{ id: 1, name: '관리비', tag: '관리비', amount: 70000, paidMonth: null }], events: [], rentPaid: {}, saveSettings: () => {} }
  const loan = { plan: { id: 'loan-a', userId: 'member-a', active: true, principal: 120000000, annualRate: 4, paymentDay: 25, startDate: `${currentMonth}-01` }, charges: [] }
  const derivatives = {}
  const info = {}
  const loanFields = {}
  const lifeStore = (selector) => selector(life)
  lifeStore.getState = () => life
  const ui = {
    Card: ({ title, actions, children }) => React.createElement('article', null, React.createElement('h2', null, title), actions, children),
    Button: ({ children, type }) => React.createElement('button', { type }, children),
    AmountInput: ({ value }) => React.createElement('input', { value, readOnly: true }),
    Modal: ({ open, children }) => open ? React.createElement('div', null, children) : null,
  }
  const breakdown = {}
  const ledgerSummary = {}
  const ledgerLayout = {}
  const categoryBreakdown = {}
  const mocks = (name) => {
    if (name === '@/lib/birthCalendar') return birthCalendar
    if (name.endsWith('.module.css')) return { __esModule: true, default: {} }
    if (name === '@/components/ui') return ui
    if (name === '@/lib/date') return date
    // 2026-12-02 가계부 세부내역 (도넛 대신)
    if (name === '../breakdown') return breakdown
    if (name === './CategoryBreakdown') return categoryBreakdown
    // 2026-12-05 가계부 리디자인: 고른 달은 가계부 머리가 내려 줌 · 분석/기록/목록 배치(LedgerSplit)는 실제 모듈
    if (name === '../ledgerMonth') return { useLedgerMonth: () => ({ month: currentMonth, currentMonth, timeZone: 'Asia/Seoul', ready: true, choose: () => {} }) }
    if (name === '../ledgerToast') return { showLedgerToast: () => {} }
    if (name === '../ledgerSummary') return ledgerSummary
    if (name === './LedgerLayout') return ledgerLayout
    if (name === './LedgerIcons') return { CategoryIcon: () => null, LedgerIcon: () => null }
    if (name === '@/lib/useMediaQuery') return { useMediaQuery: () => false }
    if (name === '@/lib/cssVar') return cssVars
    if (name === '../payments') return payments
    if (name === '../validateLifeInfo') return lifeValidation
    if (name === '@tanstack/react-query') return { useQueryClient: () => ({ invalidateQueries: async () => {} }) }
      if (name === '@/features/auth/api') return { isMockApi: true }
    if (name === '../homeApi') return {}
    if (name === '../settingsApi') return { saveNotiOn: async (on) => on }
    if (name === '../notiTypes') return { NOTI_KINDS: [], NOTI_COMMON_RULES: [], withDefaults: (types) => ({ event: true, rent: true, comment: true, notice: true, support: true, moderation: true, ...types }) }
    if (name === '@/lib/apiClient') return { getErrorMessage: (cause) => cause.message }
    if (name === '@/features/map/components/MyReviews') return { MyReviews: () => null }
    if (name === '@/features/onboarding/AddressSearch') return { AddressSearch: () => null }
    // 내 정보 수입·지출 카드의 서버 조회 (이 테스트에서는 렌더하지 않음)
    if (name === '../ledgerQueries') return {}
    if (name === '../useBillingTimeZone') return { useBillingTimeZone: () => ({ choice: null, resolving: false }) }
    if (name === '../useLocalMonth') return { useLocalMonth: () => ({ timeZone: 'Asia/Seoul', currentMonth: '2026-11' }) }
    if (name === './interest') return interest
    if (name === './MyInfo') return info
    if (name === './MonthlyFixedExpense') return { MonthlyFixedExpense: () => null }
    if (name === '../ledgerCategories') return { useLedgerCategories: () => [{ name: '공과금' }, { name: '관리비' }] }
    if (name === '../useCategoryDrag') return { useCategoryDrag: () => () => ({}) }
    if (name === './LedgerCategoryDialog') return { LedgerCategoryDialog: () => null }
    if (name === '@/lib/useToday') return { useToday: () => new Date() }
    if (name === '@/lib/cx') return { cx: (...values) => values.filter(Boolean).join(' ') }
    if (name === '@/features/onboarding/useHousingContract') return { useHousingContract: () => contract }
    if (name === '@/features/onboarding/store') return { useHousingSurveyStore: (selector) => selector({ save: () => {} }) }
    if (name === '@/features/auth/store/authStore' || name === '@/features/auth') return { useAuthStore: (selector) => selector({ user: { id: 'member-a' } }) }
    if (name === '../store' || name === './store') return { useLifeStore: lifeStore }
    if (name === '../types') return { BILL_TAGS: ['공과금', '관리비'] }
    if (name === './data/catalog') return { TRASH: [], trashIco: () => '🗑️' }
    if (name === './regionVerification') return { VERIFY_DAYS: 30 }
    if (name === '../derive') return derivatives
    if (name === '../notifications') return { useNotis: () => ({ notis: [], notiRead: {}, unread: 0, showDot: false }) }
    if (name === '@/features/loan') return {
      ...interest,
      useLoanInterest: () => loan,
      useLoanStore: (selector) => selector({ savePlan: () => {}, stopPlan: () => {} }),
      ...loanFields,
      LoanInterestCard: () => React.createElement('p', null, '전세 대출 이자 설정'),
    }
    return require(name)
  }
  vm.runInNewContext(compile('../src/features/loan/LoanFields.tsx'), { exports: loanFields, require: mocks })
  vm.runInNewContext(compile('../src/features/life/derive.ts'), { exports: derivatives, require: mocks })
  vm.runInNewContext(compile('../src/features/life/breakdown.ts'), { exports: breakdown })
  vm.runInNewContext(compile('../src/features/life/components/CategoryBreakdown.tsx'), { exports: categoryBreakdown, require: mocks })
  vm.runInNewContext(compile('../src/features/life/ledgerSummary.ts'), { exports: ledgerSummary, Date })
  vm.runInNewContext(compile('../src/features/life/components/LedgerLayout.tsx'), { exports: ledgerLayout, require: mocks })
  const fixed = {}
  vm.runInNewContext(compile('../src/features/life/components/FixedExpense.tsx'), { exports: fixed, require: mocks })
  vm.runInNewContext(compile('../src/features/life/components/MyInfo.tsx'), { exports: info, require: mocks })
  const render = (Component) => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Component)))
  return { ...derivatives, fixed: () => render(fixed.FixedExpense), info: () => render(info.LifeInfoForm) }
}

test('현재 회원의 계약 유형을 우선하고 다른 회원의 설문을 표시하지 않는다', () => {
  assert.equal(policy.housingContractKind(survey, 'member-a'), 'jeonse')
  assert.equal(policy.housingContractKind({ ...survey, kind: 'monthly' }, 'member-a', true), 'monthly')
  assert.equal(policy.housingContractKind(survey, 'member-b'), 'monthly')
  assert.equal(policy.housingContractKind(null, 'member-a', true), 'jeonse')
})

test('월세 가계부는 월세만 표시하고 전세 대출 카드·이자 예정액은 표시하지 않는다', () => {
  const html = setup('monthly').fixed()
  assert.match(html, /월세 납부/)
  assert.match(html, /다음 월세/)
  assert.match(html, /620,000원/)
  assert.doesNotMatch(html, /전세|대출 이자/)
})

test('전세 가계부는 대출 설정을 표시하고 월세 금액·납부 체크·납부일을 숨긴다', () => {
  const html = setup('jeonse').fixed()
  assert.match(html, /전세 대출 이자 설정.*\d+월 고정 지출/)
  assert.match(html, /470,000원/)
  assert.doesNotMatch(html, /월세/)
  assert.match(html, /관리비/)
})

test('생활 정보도 계약 유형별 입력칸만 표시한다', () => {
  const monthly = setup('monthly').info()
  assert.match(monthly, /<option value="monthly" selected="">월세<\/option>/)
  assert.match(monthly, /월세 납부일/)
  assert.match(monthly, /내 집 주소/)
  assert.match(monthly, />주소 검색</)
  assert.doesNotMatch(monthly, /전세 계약금|대출 금액 \(원\)|이자 납부일/)
  const jeonse = setup('jeonse').info()
  assert.match(jeonse, /<option value="jeonse" selected="">전세<\/option>/)
  assert.match(jeonse, /전세 계약금/)
  assert.match(jeonse, /전세 대출을 받았나요/)
  assert.match(jeonse, /대출 금액 \(원\)/)
  assert.match(jeonse, /이자 납부일/)
  assert.doesNotMatch(jeonse, /월세 납부일|월세 \(원\)|월세에 관리비/)
})

test('모의 월세 알림은 납부 기한과 미납 상태를 확인하고 해당 월별로 구분한다', () => {
  const ctx = setup('jeonse')
  const today = { ...settings, rentDay: new Date().getDate() }
  assert.equal(ctx.buildMockRentNoti(today, {}, 'jeonse'), undefined)
  assert.equal(ctx.buildMockRentNoti(today, { [currentMonth]: true }, 'monthly'), undefined)
  assert.equal(ctx.buildMockRentNoti({ ...today, notiOn: false }, {}, 'monthly'), undefined)
  assert.equal(ctx.buildMockRentNoti(today, {}, 'monthly').id, `rent-${currentMonth}`)
})

test('전세는 남아 있는 예전 월세 설정을 집계하지 않고 실제 이자 내역은 보존한다', () => {
  const ctx = setup('jeonse')
  const charges = [{ date: `${currentMonth}-01`, amount: 400000 }]
  const total = ctx.spendBreakdown(0, [], [{ amount: 70000 }], settings, charges, 'jeonse')
  assert.equal(total.total, 470000)
  assert.equal(total.rows.some(([name]) => name === '월세'), false)
  assert.equal(total.rows.find(([name]) => name === '대출 이자')[1], 400000)
  assert.equal(charges.length, 1)
})

test('월세 계약은 이자 자동 기록을 실행하지 않고 전세 계약만 실행한다', () => {
  for (const kind of ['monthly', 'jeonse']) {
    const effects = []
    let count = 0
    let timers = 0
    const state = { plans: [], syncDue: () => { count++ } }
    const exports = {}
    vm.runInNewContext(compile('../src/features/loan/useLoanInterest.ts'), {
      exports,
      window: { setInterval: () => { timers++; return 1 }, addEventListener: () => {}, clearInterval: () => {}, removeEventListener: () => {} },
      document: { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} },
      require: (name) => {
        if (name === 'react') return { useEffect: (fn) => effects.push(fn) }
        if (name === '@/features/onboarding/useHousingContract') return { useHousingContract: () => ({ isJeonse: kind === 'jeonse' }) }
        if (name === '@/features/life/homeApi') return {}
        if (name === '@/lib/apiMode') return { isMockApi: true }
        if (name === '@/features/auth/store/authStore') return { useAuthStore: (selector) => selector({ user: { id: 'member-a' }, sessionKey: 'test-token' }) }
        if (name === './store') return { useLoanStore: (selector) => selector(state) }
        return require(name)
      },
    })
    exports.LoanInterestSync()
    effects.forEach((fn) => fn())
    assert.equal(count, kind === 'jeonse' ? 1 : 0)
    assert.equal(timers, kind === 'jeonse' ? 1 : 0)
  }
})
