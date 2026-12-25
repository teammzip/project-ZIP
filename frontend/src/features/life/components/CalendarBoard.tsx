import { Fragment, useEffect, useMemo, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { Button, Card, Modal, Segmented } from '@/components/ui'
import { SaveRecovery } from '@/components/SaveRecovery'
import { CalendarDateInput } from '@/components/CalendarDateInput'
import { anniversaryDate, birthToSolar, calendarLabel, type CalendarDate } from '@/lib/birthCalendar'
import { cx } from '@/lib/cx'
import { DOW, fmt, monthDay, pad, todayStr } from '@/lib/date'
import { useScrollFade } from '@/lib/useScrollFade'
import { useToday } from '@/lib/useToday'
import common from '@/styles/common.module.css'
import { eventRecovery, retryEventDraft } from '../calendarSync'
import { trashIco } from '../data/catalog'
import { EV_COLOR_TRASH, UNCATEGORIZED, catColor, evColor, shortCategoryName, type CategoryColorSource } from '../data/presets'
import { expandAnniversaries, isTrash, pendingEvents, sortEvents, trashEventsBetween, weekRange } from '../derive'
import { useLifeStore } from '../store'
import { useVisibleCalendarEvents } from '../visibleCalendarEvents'
import type { CalEvent, TrashEvent } from '../types'
import cal from './calendar.module.css'
import { CategorySelect, RecordCard, type Picked } from './RecordCard'
import { TrashScheduleDisclosure } from './TrashScheduleDisclosure'
import styles from './life.module.css'

/** 달력 필터 키 (카테고리 이름 외에 기념일 · 쓰레기 배출) */
const ANNIV_KEY = '기념일'
const TRASH_KEY = '쓰레기 배출'
const ANNIV_COLOR = '#ff5a7e'
/** 일정이 속한 필터: 기념일 > 카테고리 (없거나 지운 카테고리는 미분류) */
const filterKeyOf = (ev: CalEvent, names: string[]) => (ev.anniv ? ANNIV_KEY : ev.category && names.includes(ev.category) ? ev.category : UNCATEGORIZED)

/** 목록 보기: 오늘 할 일 · 이번 주 할 일 · 선택한 날 · 전체 */
export type CalMode = 'today' | 'week' | 'day' | 'pending' | 'all'
const MODES: CalMode[] = ['today', 'week', 'day', 'pending', 'all']

/** 일정 = 할 일
 * - 왼쪽: 큰 달력(월간 · 주간, 칸 안에 일정 막대)
 * - 오른쪽: 일정 기록하기(카테고리 항목 버튼 → 달력에서 날짜 누르기 / 직접 입력) + 할 일 목록
 * ?mode=today|week|day|pending|all 로 목록 보기를 고름. week 는 주간 달력도 함께 열고, date 가 있으면 그 날짜를 우선함. */
export function CalendarBoard() {
  const events = useVisibleCalendarEvents()
  const { addEvent, categories } = useLifeStore(useShallow((s) => ({ addEvent: s.addEvent, categories: s.categories })))
  const now = useToday()
  const today = todayStr()
  const [params] = useSearchParams()
  const initialMode = params.get('mode') as CalMode | null
  // ?date=2026-11-24 (알림에서 열 때) 면 그 날을 고른 채로 시작
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') ?? '') ? params.get('date')! : null
  const [view, setView] = useState(() => initialDate ? { y: Number(initialDate.slice(0, 4)), m: Number(initialDate.slice(5, 7)) - 1 } : { y: now.getFullYear(), m: now.getMonth() })
  // 매년 반복 기념일은 보고 있는 해 앞뒤로 펼쳐서 보여 줌
  const shown = useMemo(() => expandAnniversaries(events, view.y - 1, view.y + 1), [events, view.y])
  // 일정 목록은 보고 있는 해의 기념일만 (여러 해가 같은 날짜로 겹쳐 보이지 않게)
  const listed = useMemo(() => expandAnniversaries(events, view.y, view.y), [events, view.y])
  const [calView, setCalView] = useState<'month' | 'week'>(!initialDate && initialMode === 'week' ? 'week' : 'month')
  const [selected, setSelected] = useState(initialDate ?? today)
  const [mode, setMode] = useState<CalMode>(initialDate ? (initialDate === today ? 'today' : 'day') : initialMode && MODES.includes(initialMode) ? initialMode : 'today')
  const [query, setQuery] = useState('')
  // 일정 기록하기에서 골라 둔 항목 (달력에서 날짜를 누르면 이 이름 · 카테고리로 추가)
  const [picked, setPicked] = useState<Picked | null>(null)
  const [pickTime, setPickTime] = useState('')
  const [pickNote, setPickNote] = useState('')
  // 달력에서 누른 날 (그날 일정 창)
  const [openDay, setOpenDay] = useState<string | null>(null)
  // 새 일정 창 · 달력 검색 · 숨긴 필터 (달력을 넓게 쓰고, 기록하기는 '+ 새 일정' 창으로)
  const [recordOpen, setRecordOpen] = useState(() => ['custom', 'anniv'].includes(params.get('tab') ?? ''))
  const [calQuery, setCalQuery] = useState('')
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set())
  // 목록에서 누른 일정: 달력에서 그 날로 옮겨 막대를 잠깐 강조
  const [focus, setFocus] = useState<{ id: string; date: string; at: number } | null>(null)
  useEffect(() => {
    if (!focus) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    document.querySelector(`[data-cal-date="${focus.date}"]`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' })
    const timer = window.setTimeout(() => setFocus(null), 2400)
    return () => window.clearTimeout(timer)
  }, [focus])

  /** 날짜를 고르면 그 달로 이동하고 '선택한 날' 목록을 보여줌 */
  const pick = (date: string, nextMode: CalMode = 'day') => {
    setSelected(date)
    setView({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) - 1 })
    setMode(nextMode)
    setQuery('')
  }
  /** 오늘 할 일 · 이번 주 할 일 보기는 오늘로 돌아감 */
  const changeMode = (m: CalMode) => {
    if (m === 'today' || m === 'week') pick(today, m)
    else {
      setMode(m)
      setQuery('')
    }
  }
  /** 일정 하나 저장 후 그 날짜로 달력 · 목록을 맞춤 (직접 입력과 항목 버튼이 같이 씀) */
  const add = (title: string, date: string, time: string, category?: string) => {
    addEvent({ title, date, time, ...(category ? { category } : {}) })
    const week = weekRange(now)
    pick(date, date === today ? 'today' : mode === 'week' && date >= week.start && date <= week.end ? 'week' : 'day')
  }
  /** 기념일 저장 (제목 앞에 🎉 를 붙여 달력 · 목록에서 구분) */
  const addAnniv = (name: string, date: string, yearly: boolean, metadata?: CalendarDate & { birthday?: boolean }) => {
    addEvent({ title: `🎉 ${name}`, date, time: '', anniv: true, yearly, ...metadata })
    pick(date)
  }
  const addPicked = (date: string) => {
    if (!picked) return
    const label = `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`
    if (events.some((ev) => ev.date === date && ev.title === picked.title && (ev.category ?? '') === picked.category)) return setPickNote(`${label}에 이미 있어요.`)
    add(picked.title, date, pickTime, picked.category)
    setPickNote(`✅ ${label}에 추가했어요. 다른 날짜도 눌러 추가할 수 있어요.`)
  }
  const choose = (p: Picked | null) => {
    setPicked(p)
    setPickNote('')
    if (p) setRecordOpen(false) // 항목을 고르면 창을 닫고 달력에서 날짜를 누름
  }
  /** 이전 · 다음: 월간은 한 달, 주간은 한 주 */
  const shift = (dir: number) => {
    if (calView === 'week') {
      const d = new Date(`${selected}T00:00:00`)
      d.setDate(d.getDate() + 7 * dir)
      setSelected(fmt(d))
      setView({ y: d.getFullYear(), m: d.getMonth() })
    } else {
      const d = new Date(view.y, view.m + dir, 1)
      setView({ y: d.getFullYear(), m: d.getMonth() })
    }
  }
  const changeCalView = (v: 'month' | 'week') => {
    setCalView(v)
    if (v === 'month') setView({ y: Number(selected.slice(0, 4)), m: Number(selected.slice(5, 7)) - 1 })
  }

  const { ref: filterRowRef, left: filterFadeLeft, right: filterFadeRight } = useScrollFade<HTMLDivElement>()
  const names = categories.map((c) => c.name)
  const filters = [
    ...categories.map((c) => ({ key: c.name, color: catColor(c.name, categories) })),
    // 카테고리가 아닌 표시용 필터 (구분선 뒤에 따로)
    { key: ANNIV_KEY, color: ANNIV_COLOR, extra: true },
    { key: TRASH_KEY, color: EV_COLOR_TRASH, extra: true },
  ]
  const toggleFilter = (key: string) =>
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  /** 목록의 일정을 달력에서 보여 줌: 그 달(주간이면 그 주)로 옮기고, 필터 · 검색에 가려 있으면 풀어 줌. 목록 보기는 그대로 */
  const showOnCalendar = (ev: CalEvent) => {
    setSelected(ev.date)
    setView({ y: Number(ev.date.slice(0, 4)), m: Number(ev.date.slice(5, 7)) - 1 })
    const key = filterKeyOf(ev, names)
    if (hidden.has(key)) toggleFilter(key)
    if (calQuery && !ev.title.toLowerCase().includes(calQuery.trim().toLowerCase())) setCalQuery('')
    setFocus((prev) => ({ id: String(ev.id), date: ev.date, at: (prev?.at ?? 0) + 1 })) // 같은 일정을 다시 눌러도 강조가 다시 시작되게 번호를 올림
  }
  const q = calQuery.trim().toLowerCase()
  // 달력에 보일 일정: 숨긴 필터 · 검색어 적용 (목록 · 저장된 일정은 그대로)
  const visible = shown.filter((ev) => !hidden.has(filterKeyOf(ev, names)) && (!q || ev.title.toLowerCase().includes(q)))

  return (
    <div className={cal.board}>
      <SaveRecovery name="일정" store={eventRecovery} titleOf={(event) => event.title} retry={retryEventDraft}
        renderEditor={(event, change, saving) => <EventFields draft={event} change={change} disabled={saving} />}
      />
      <BigCalendar
          events={visible}
          showTrash={!hidden.has(TRASH_KEY) && !q}
          filterBar={
            <div className={cal.filterBar}>
              <input
                type="search"
                className={cal.calSearch}
                value={calQuery}
                onChange={(e) => setCalQuery(e.target.value)}
                placeholder="일정 검색"
                aria-label="달력에서 일정 검색"
              />
              {/* 색 원 한 줄: 앞쪽은 새 일정 창과 같은 카테고리 원(같은 순서 · 색), 구분선 뒤는 기념일 · 쓰레기 배출. 넘치면 옆으로 밀어서 봄 */}
              <div ref={filterRowRef} className={cx(cal.filters, cal.orbRow, filterFadeLeft && cal.fadeL, filterFadeRight && cal.fadeR)} role="group" aria-label="달력에 보일 종류">
                {filters.map((x, i) => (
                  <Fragment key={x.key}>
                    {'extra' in x && i > 0 && !('extra' in filters[i - 1]) && <span className={cal.orbDivider} aria-hidden="true" />}
                    <label className={cal.orb} style={{ '--c': x.color } as CSSProperties} title={x.key}>
                      <input type="checkbox" checked={!hidden.has(x.key)} onChange={() => toggleFilter(x.key)} aria-label={x.key} />
                      <i aria-hidden="true" />
                      <small aria-hidden="true">
                        <span className={cal.nameShort}>{x.key === TRASH_KEY ? '배출' : shortCategoryName(x.key)}</span>
                        <span className={cal.nameFull}>{x.key}</span>
                      </small>
                    </label>
                  </Fragment>
                ))}
              </div>
              <Button className={cal.newBtn} onClick={() => setRecordOpen(true)}>
                + 새 일정
              </Button>
            </div>
          }
          picker={
            picked && (
              <div className={cal.pickBar} role="status" style={{ '--c': catColor(picked.category, categories) } as CSSProperties}>
                <b>{picked.title}</b>
                <span>{pickNote || '달력에서 날짜를 누르면 그날에 추가돼요.'}</span>
                <label className={cal.pickBarTime}>
                  시간
                  <input type="time" value={pickTime} onChange={(e) => setPickTime(e.target.value)} aria-label="시간 (선택)" />
                </label>
                <button type="button" onClick={() => addPicked(today)}>
                  오늘 추가
                </button>
                <button type="button" onClick={() => choose(null)}>
                  그만
                </button>
              </div>
            )
          }
          view={view}
          calView={calView}
          onCalView={changeCalView}
          selected={selected}
          focusId={focus?.id ?? null}
          picking={!!picked}
          categories={categories}
          onDay={(d) => {
            if (picked) return addPicked(d)
            pick(d)
            setOpenDay(d)
          }}
          onShift={shift}
          onToday={() => pick(today)}
        />
      {/* 달력 아래: 할 일 목록 · 배출표 */}
      <div className={cal.below}>
        <EventList events={listed} selected={selected} mode={mode} setMode={changeMode} query={query} setQuery={setQuery} onMoved={(d) => pick(d)} onShow={showOnCalendar} focusId={focus?.id ?? null} viewMonth={view} />
        <TrashScheduleDisclosure />
      </div>
      {/* '+ 새 일정': 예전 오른쪽 '일정 기록하기'를 창으로. 빠른 추가는 항목을 고르면 창이 닫히고 달력에서 날짜를 누름 */}
      <Modal open={recordOpen} onClose={() => setRecordOpen(false)} title="새 일정" className={cal.recordModal}>
        {recordOpen && (
          <RecordCard
            picked={picked}
            onChoose={choose}
            pickNote={pickNote}
            pickTime={pickTime}
            onPickTime={setPickTime}
            onAddToday={() => addPicked(today)}
            onAddWeek={() => addPicked(weekRange(now).end)}
            date={selected}
            onAdd={(title, date, time, category) => {
              add(title, date, time, category)
              setRecordOpen(false)
            }}
            onAddAnniv={(name, date, yearly, metadata) => {
              addAnniv(name, date, yearly, metadata)
              setRecordOpen(false)
            }}
          />
        )}
      </Modal>
      <DayDetail date={openDay} onClose={() => setOpenDay(null)} onAdd={(title, time) => openDay && addEvent({ title, date: openDay, time })} onMoved={(d) => pick(d)} />
    </div>
  )
}

type GridProps = {
  events: CalEvent[]
  /** 쓰레기 배출 일정도 보일지 (필터 · 검색) */
  showTrash: boolean
  /** 검색 · 필터 · 새 일정 줄 */
  filterBar: ReactNode
  /** 항목을 골라 둔 동안의 안내 띠 */
  picker: ReactNode
  view: { y: number; m: number }
  calView: 'month' | 'week'
  onCalView: (v: 'month' | 'week') => void
  selected: string
  /** 목록에서 눌러 잠깐 강조할 일정 */
  focusId: string | null
  picking: boolean
  /** 막대 색을 정하는 카테고리 (순서 + 고른 색) */
  categories: CategoryColorSource
  onDay: (date: string) => void
  onShift: (dir: number) => void
  onToday: () => void
}

/** 큰 달력: 월간은 그 달 전체(앞뒤 달 날짜는 흐리게), 주간은 선택한 날이 든 한 주.
 * 칸마다 날짜 + 일정 막대(월간 최대 3개, 넘으면 "+N개 더", 주간은 전부). 좁은 화면도 막대(얇게, "+N"만) */
function BigCalendar({ events, showTrash, filterBar, picker, view, calView, onCalView, selected, focusId, picking, categories, onDay, onShift, onToday }: GridProps) {
  const { y, m } = view
  const today = todayStr()
  const weekdays = calView === 'week' ? [...DOW.slice(1), DOW[0]] : DOW
  let start: Date
  let count: number
  let title: string
  if (calView === 'week') {
    const week = weekRange(new Date(`${selected}T00:00:00`))
    start = new Date(`${week.start}T00:00:00`)
    count = 7
    const endLabel = week.start.slice(0, 4) === week.end.slice(0, 4) ? week.end.slice(5) : week.end
    title = `${week.start.replaceAll('-', '.')} ~ ${endLabel.replaceAll('-', '.')}`
  } else {
    const first = new Date(y, m, 1)
    start = new Date(y, m, 1 - first.getDay())
    count = Math.ceil((first.getDay() + new Date(y, m + 1, 0).getDate()) / 7) * 7
    title = `${y}년 ${m + 1}월`
  }
  const dates = Array.from({ length: count }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
  const trash = showTrash ? trashEventsBetween(fmt(dates[0]), fmt(dates[dates.length - 1])) : []
  const days = layoutSlots(dates, events, trash)
  const maxChips = calView === 'week' ? 12 : 3

  return (
    <Card className={cal.bigCard}>
      <h2 className="sr-only">내 일정</h2>
      {/* 첫 줄: 연월 · 이전/다음 · 오늘 | 월간 · 주간 */}
      <div className={cal.toolbar}>
        <div className={cal.nav}>
          <span className={cx(cal.ym, calView === 'week' && cal.ymLong)}>{title}</span>
          <button type="button" onClick={() => onShift(-1)} aria-label="이전">
            ‹
          </button>
          <button type="button" onClick={() => onShift(1)} aria-label="다음">
            ›
          </button>
          <button type="button" className={cal.todayBtn} onClick={onToday}>
            오늘
          </button>
        </div>
        <div className={cal.pills} role="group" aria-label="보기 방식">
          <button type="button" className={cx(cal.pill, calView === 'month' && cal.pillOn)} aria-pressed={calView === 'month'} onClick={() => onCalView('month')}>
            월간
          </button>
          <button type="button" className={cx(cal.pill, calView === 'week' && cal.pillOn)} aria-pressed={calView === 'week'} onClick={() => onCalView('week')}>
            주간
          </button>
        </div>
      </div>
      {filterBar}
      {picker}
      <div className={cx(cal.grid, calView === 'week' && cal.week, picking && cal.picking)}>
        {weekdays.map((d) => (
          <div key={d} className={cx(cal.dow, d === DOW[0] && cal.sun)}>
            {d}
          </div>
        ))}
        {days.map(({ date: d, ds, evs, slots }) => {
          return (
            <div
              key={ds}
              data-cal-date={ds}
              role="button"
              tabIndex={0}
              className={cx(cal.day, calView === 'month' && d.getMonth() !== m && cal.out, d.getDay() === 0 && cal.sun, ds === today && cal.today, ds === selected && cal.sel)}
              onClick={() => onDay(ds)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onDay(ds))}
              aria-label={`${d.getMonth() + 1}월 ${d.getDate()}일${evs.length ? `, 일정 ${evs.length}개` : ''}${picking ? ', 눌러서 추가' : ''}`}
              aria-pressed={ds === selected}
            >
              <span className={cal.dn}>{d.getDate()}</span>
              <div className={cal.chips}>
                {slots.slice(0, maxChips).map((slot, q) => {
                  if (!slot) return <div key={`gap${q}`} className={cx(cal.cev, cal.gap)} aria-hidden="true" />
                  const { ev, joinPrev, joinNext } = slot
                  const trashEv = isTrash(ev)
                  return (
                    <div
                      key={ev.id}
                      className={cx(cal.cev, !trashEv && ev.done && cal.cevDone, joinPrev && cal.joinPrev, joinNext && cal.joinNext, focusId !== null && String(ev.id) === focusId && cal.cevFocus)}
                      style={{ '--c': evColor(ev.title, trashEv, trashEv ? undefined : ev.category, categories) } as CSSProperties}
                      title={`${ev.time ? `${ev.time} ` : ''}${ev.title}`}
                    >
                      {/* 이어지는 막대에는 제목을 다시 쓰지 않음 */}
                      {joinPrev ? '\u00a0' : (
                        <>
                          {ev.time && !trashEv && <i>{ev.time}</i>}
                          {ev.title}
                        </>
                      )}
                    </div>
                  )
                })}
                {slots.length > maxChips && (
                  <div className={cal.more}>
                    +{slots.length - maxChips}
                    <span className={cal.moreWord}>개 더</span>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

type Slot = { ev: CalEvent | TrashEvent; joinPrev: boolean; joinNext: boolean } | null

/** 달력 칸마다 일정을 줄(slot)에 배치. 같은 제목의 일정이 이어지는 날(예: 병원 예약 8~10일)은
 * 앞날과 같은 줄에 놓고 막대를 이어 붙임 (달력 행 경계와 쓰레기 배출은 잇지 않음) */
function layoutSlots(dates: Date[], events: CalEvent[], trash: TrashEvent[]) {
  const out: Array<{ date: Date; ds: string; evs: Array<CalEvent | TrashEvent>; slots: Slot[] }> = []
  dates.forEach((date, n) => {
    const ds = fmt(date)
    const evs: Array<CalEvent | TrashEvent> = [...sortEvents(events.filter((ev) => ev.date === ds)), ...trash.filter((t) => t.date === ds)]
    const slots: Slot[] = []
    const prev = out[n - 1]
    const placed = new Set<CalEvent | TrashEvent>()
    if (prev && n % 7 !== 0) {
      for (const ev of evs) {
        if (isTrash(ev)) continue
        const q = prev.slots.findIndex((p) => p && !p.joinNext && !isTrash(p.ev) && p.ev.title === ev.title)
        if (q >= 0 && !slots[q]) {
          prev.slots[q] = { ...prev.slots[q]!, joinNext: true }
          slots[q] = { ev, joinPrev: true, joinNext: false }
          placed.add(ev)
        }
      }
    }
    for (const ev of evs) {
      if (placed.has(ev)) continue
      let q = 0
      while (slots[q]) q++
      slots[q] = { ev, joinPrev: false, joinNext: false }
    }
    for (let q = 0; q < slots.length; q++) slots[q] ??= null
    out.push({ date, ds, evs, slots })
  })
  return out
}

type ListProps = {
  events: CalEvent[]
  selected: string
  mode: CalMode
  setMode: (m: CalMode) => void
  query: string
  setQuery: (q: string) => void
  onMoved: (date: string) => void
  /** 줄을 누르면 달력에서 그 일정을 보여 줌 */
  onShow: (ev: CalEvent) => void
  focusId: string | null
  viewMonth: { y: number; m: number }
}

const LIST_TITLE: Record<CalMode, string> = { today: '오늘 할 일', week: '이번 주 할 일', day: '', pending: '남은 일정', all: '전체 일정' }

/** 목록 제목의 달 이름: 올해면 "12월", 다른 해면 "2027년 1월" */
const monthTitle = (v: { y: number; m: number }, thisYear: number) => (v.y === thisYear ? `${v.m + 1}월` : `${v.y}년 ${v.m + 1}월`)

function EventList({ events, selected, mode, setMode, query, setQuery, onMoved, onShow, focusId, viewMonth }: ListProps) {
  const { removeEvent, toggleEvent } = useLifeStore(useShallow((s) => ({ removeEvent: s.removeEvent, toggleEvent: s.toggleEvent })))
  const now = useToday()
  const today = todayStr()
  const [editingId, setEditingId] = useState<CalEvent['id'] | null>(null)

  // 검색어가 있으면 전체에서 찾음
  const effective: CalMode = query ? 'all' : mode
  const week = weekRange(now)
  const lastDay = new Date(viewMonth.y, viewMonth.m + 1, 0).getDate()
  const monthStart = `${viewMonth.y}-${pad(viewMonth.m + 1)}-01`
  const monthEnd = `${viewMonth.y}-${pad(viewMonth.m + 1)}-${pad(lastDay)}`
  const [from, to] =
    effective === 'today' ? [today, today] : effective === 'week' ? [week.start, week.end] : effective === 'day' ? [selected, selected] : [monthStart, monthEnd]
  // 남은 일정: 날짜와 상관없이 끝내지 않은 일정 (기념일 · 쓰레기 배출 제외). 지난 것부터 위에, "지남" 표시 — 내 정보 카드와 같은 기준(pendingEvents). 홈 첫 카드는 2026-12-05부터 '이번 주 일정'(이번 주 할 일 기준)
  // 전체: 달력에서 보고 있는 달의 일정 (쓰레기 배출과 같은 기준). 검색할 때만 모든 날짜에서 찾음
  const mine = effective === 'pending' ? pendingEvents(events) : query ? events : events.filter((ev) => ev.date >= from && ev.date <= to)
  let items: Array<CalEvent | TrashEvent> = effective === 'pending' ? mine : [...mine, ...trashEventsBetween(from, to)]
  if (query) items = items.filter((ev) => ev.title.toLowerCase().includes(query.toLowerCase()))
  items = sortEvents(items)
  const title =
    (effective === 'day' ? `${monthDay(selected)} 일정` : effective === 'all' && !query ? `${monthTitle(viewMonth, now.getFullYear())} 일정` : LIST_TITLE[effective]) +
    (query ? ` · 검색: ${query}` : '')
  const showDate = effective === 'all' || effective === 'week' || effective === 'pending'

  return (
    <Card title={title}>
      <Segmented
        label="일정 보기"
        value={effective}
        onChange={(v) => {
          setEditingId(null)
          setQuery('')
          setMode(v)
        }}
        options={[
          { value: 'today', label: '오늘 할 일' },
          { value: 'week', label: '이번 주 할 일' },
          { value: 'day', label: '선택한 날' },
          { value: 'pending', label: '남은 일정' },
          { value: 'all', label: '전체' },
        ]}
      />
      <input type="search" className={cx(common.input, styles.search)} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="일정 제목 검색" aria-label="일정 검색" />
      {items.some(isTrash) && <p className={common.note}>요일별 쓰레기 배출은 날짜에 맞춰 정기 일정으로 보여요. 실제 배출 일정은 사는 동네 안내를 확인하세요.</p>}
      <ul className={styles.evList}>
        {items.map((ev) => {
          if (isTrash(ev))
            return (
              <li key={ev.id} className={cx(styles.ev, styles.evTrash)}>
                <span className={styles.evWhen}>
                  {showDate && `${ev.date.slice(5).replace('-', '/')} `}
                  {ev.time}
                </span>
                <span className={styles.evName} title={ev.detail}>
                  {trashIco(ev.title)} {ev.title}
                </span>
                <small className={styles.evDetail}>{ev.detail}</small>
              </li>
            )
          if (ev.id === editingId)
            return (
              <EditRow
                key={ev.id}
                ev={ev}
                onDone={(saved) => {
                  setEditingId(null)
                  if (saved) onMoved(saved.date) // 날짜를 바꿨으면 그 날로 따라감
                }}
              />
            )
          return (
            <li
              key={ev.id}
              className={cx(styles.ev, ev.done && styles.evDone, cal.evRow, focusId !== null && String(ev.id) === focusId && cal.evRowFocus)}
              tabIndex={0}
              title="눌러서 달력에서 보기"
              onClick={(e) => !(e.target as HTMLElement).closest('button, input, a') && onShow(ev)}
              onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onShow(ev)}
              onPointerUp={(e) => e.pointerType === 'touch' && !(e.target as HTMLElement).closest('button, input') && e.currentTarget.classList.toggle(cal.showActions)}
            >
              {!ev.anniv && <input type="checkbox" className={common.checkbox} checked={!!ev.done} onChange={(e) => toggleEvent(ev.id, e.target.checked)} aria-label={`${ev.title} 완료`} />}
              <span className={styles.evWhen}>
                {showDate && `${ev.date.slice(5).replace('-', '/')} `}
                {ev.time || '종일'}
                {effective === 'pending' && ev.date < today && <small className={cal.evOverdue}>지남</small>}
              </span>
              <span className={styles.evName}>
                {ev.category && <small className={cal.evCategory}>{ev.category}</small>}
                {ev.anniv && <small className={cal.evCategory}>{calendarLabel(ev)}{ev.originalDate ? ` ${ev.originalDate}` : ''}</small>}
                {ev.title}
              </span>
              {ev.profileBirthday ? <Link className={common.link} to="/my/settings?sheet=personal">내 정보에서 변경</Link> : <span className={cal.evActions}>
              <button type="button" className={styles.evEdit} onClick={() => setEditingId(ev.id)} aria-label={`${ev.title} 일정 수정`}>
                수정
              </button>
              <button type="button" className={common.del} onClick={() => removeEvent(ev.id)} aria-label={`${ev.title} 일정 삭제`} title="삭제">
                ×
              </button>
              </span>}
            </li>
          )
        })}
        {!items.length && <li className={common.empty}>{query ? '검색 결과가 없어요.' : '등록된 일정이 없어요.'}</li>}
      </ul>
    </Card>
  )
}

/** 일정 한 줄을 입력칸으로 바꿔 제목·날짜·시간을 고침 (Enter 저장, Esc 취소) */
function EditRow({ ev, onDone }: { ev: CalEvent; onDone: (saved: CalEvent | null) => void }) {
  const updateEvent = useLifeStore((s) => s.updateEvent)
  const [draft, setDraft] = useState(() => useLifeStore.getState().events.find((item) => String(item.id) === String(ev.id).split('@')[0]) ?? ev)
  const [error, setError] = useState('')

  const save = () => {
    const title = draft.title.trim()
    if (!title || !draft.date) return
    const date = draft.birthday && draft.calendarType === 'lunar'
      ? birthToSolar(draft.originalDate ?? '', 'lunar', draft.leapMonth)
      : draft.date
    if (!date) return setError('날짜와 양력·음력, 윤달 여부를 확인해 주세요.')
    const next = { ...draft, title, date }
    updateEvent(next)
    const year = Number(String(ev.id).split('@')[1])
    const displayedDate = next.anniv && next.yearly && year ? anniversaryDate(next.date, year, next) : null
    onDone(displayedDate ? { ...next, date: displayedDate } : next)
  }
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'BUTTON' || (e.target as HTMLElement).tagName === 'SELECT') return
    if (e.key === 'Enter') {
      e.preventDefault()
      save()
    } else if (e.key === 'Escape') onDone(null)
  }

  return (
    <li className={cx(styles.ev, styles.evEditing)} onKeyDown={onKey}>
      <EventFields draft={draft} change={(patch) => setDraft((value) => ({ ...value, ...patch }))} autoFocus />
      {error && <p role="alert">{error}</p>}
      <div className={styles.evBtns}>
        <Button onClick={save}>저장</Button>
        <Button variant="line" onClick={() => onDone(null)}>
          취소
        </Button>
      </div>
    </li>
  )
}

function EventFields({ draft, change, disabled, autoFocus }: {
  draft: CalEvent; change: (patch: Partial<CalEvent>) => void; disabled?: boolean; autoFocus?: boolean
}) {
  const legacyLunar = draft.anniv && !draft.birthday && draft.calendarType === 'lunar'
  return (
    <fieldset className={cx(styles.evFields, cal.editFields)} disabled={disabled}>
      <input className={common.input} value={draft.title} onChange={(e) => change({ title: e.target.value })} maxLength={60} aria-label="일정 제목" autoFocus={autoFocus} />
      {!draft.anniv && <div className={cal.editCategory}>
        <CategorySelect value={draft.category || UNCATEGORIZED} onChange={(category) => change({ category })} label="카테고리 (선택)" />
        <Button variant="line" onClick={() => change({ category: UNCATEGORIZED })}>카테고리 삭제</Button>
      </div>}
      {draft.anniv ? <>
        <label>기념일 종류<select aria-label="기념일 종류" value={draft.birthday ? 'birthday' : 'anniversary'} onChange={(e) => change(e.target.value === 'birthday' ? { birthday: true } : { birthday: false, calendarType: 'solar', originalDate: undefined, leapMonth: false, calendarFallback: 'lastDay' })}>
          <option value="birthday">생일</option><option value="anniversary">{legacyLunar ? '기존 음력 기념일' : '기타 기념일'}</option>
        </select></label>
        {draft.birthday ? <CalendarDateInput label="생년월일" value={{ date: draft.calendarType === 'lunar' ? draft.originalDate ?? '' : draft.date, calendarType: draft.calendarType ?? 'solar', leapMonth: !!draft.leapMonth, calendarFallback: draft.calendarFallback ?? 'lastDay' }} onChange={(value) => {
          const date = birthToSolar(value.date, value.calendarType, value.leapMonth)
          change({ calendarType: value.calendarType, originalDate: value.calendarType === 'lunar' ? value.date : undefined, leapMonth: value.leapMonth, calendarFallback: value.calendarFallback, date: date ?? (value.calendarType === 'solar' ? value.date : draft.date) })
        }} fallback disabled={disabled} /> : legacyLunar ? (
          <label>기존 음력 날짜<input className={common.input} value={`${calendarLabel(draft)} ${draft.originalDate ?? ''}`} readOnly /></label>
        ) : <input type="date" className={common.input} value={draft.date} onChange={(e) => change({ date: e.target.value })} aria-label="날짜" />}
        <label><input type="checkbox" checked={!!draft.yearly} onChange={(e) => change({ yearly: e.target.checked })} />매년 반복</label>
      </> : <div className={common.two}>
        <input type="date" className={common.input} value={draft.date} onChange={(e) => change({ date: e.target.value })} aria-label="날짜" />
        <input type="time" className={common.input} value={draft.time} onChange={(e) => change({ time: e.target.value })} aria-label="시간 (선택)" />
      </div>}
    </fieldset>
  )
}

/** 달력·홈에서 여는 일정 창: 그날 일정 모두(시간순, 쓰레기 배출 포함) + 완료 체크 · 수정 · 삭제 + 이 날에 바로 추가 */
export function DayDetail({ date, onClose, onAdd, onMoved }: { date: string | null; onClose: () => void; onAdd: (title: string, time: string) => void; onMoved?: (date: string) => void }) {
  const events = useVisibleCalendarEvents()
  const { removeEvent, toggleEvent, categories } = useLifeStore(useShallow((s) => ({ removeEvent: s.removeEvent, toggleEvent: s.toggleEvent, categories: s.categories })))
  const [editingId, setEditingId] = useState<CalEvent['id'] | null>(null)
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  if (!date) return null
  const close = () => {
    setEditingId(null)
    setTitle('')
    setTime('')
    onClose()
  }
  const d = new Date(`${date}T00:00:00`)
  const items = sortEvents<CalEvent | TrashEvent>([...expandAnniversaries(events, Number(date.slice(0, 4)), Number(date.slice(0, 4))).filter((ev) => ev.date === date), ...trashEventsBetween(date, date)])
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return
    onAdd(t, time)
    setTitle('')
    setTime('')
  }

  return (
    <Modal open onClose={close} title={`${monthDay(date)} 일정`}>
      <div className={cal.dayBox}>
        <h3 className={cal.dayTitle}>
          {monthDay(date)} <span className={cx(d.getDay() === 0 && cal.sunText)}>({DOW[d.getDay()]})</span>
          {date === todayStr() && <em>오늘</em>}
          <small>{items.length ? `일정 ${items.length}개` : ''}</small>
        </h3>
        <ul className={cal.dayList}>
          {items.map((ev) => {
            const trashEv = isTrash(ev)
            if (!trashEv && ev.id === editingId)
              return (
                <EditRow
                  key={ev.id}
                  ev={ev}
                  onDone={(saved) => {
                    setEditingId(null)
                    if (saved && saved.date !== date) onMoved?.(saved.date)
                  }}
                />
              )
            return (
              <li key={ev.id} className={cx(cal.dayItem, !trashEv && ev.done && cal.dayItemDone)} style={{ '--c': evColor(ev.title, trashEv, trashEv ? undefined : ev.category, categories) } as CSSProperties}>
                {trashEv ? (
                  <span className={cal.dayIco}>{trashIco(ev.title)}</span>
                ) : ev.anniv ? (
                  <span className={cal.dayIco} aria-hidden="true" />
                ) : (
                  <input type="checkbox" className={common.checkbox} checked={!!ev.done} onChange={(e) => toggleEvent(ev.id, e.target.checked)} aria-label={`${ev.title} 완료`} />
                )}
                <span className={cal.dayTime}>{ev.time || '종일'}</span>
                <span className={cal.dayMain}>
                  <b>{ev.title}</b>
                  <small>{trashEv ? ev.detail : ev.anniv ? `${calendarLabel(ev)}${ev.originalDate ? ` ${ev.originalDate}` : ''}` : ev.category || UNCATEGORIZED}</small>
                </span>
                {!trashEv && (ev.profileBirthday ? <Link className={common.link} to="/my/settings?sheet=personal" onClick={close}>내 정보에서 변경</Link> : (
                  <span className={cal.dayBtns}>
                    <button type="button" onClick={() => setEditingId(ev.id)} aria-label={`${ev.title} 수정`}>
                      수정
                    </button>
                    <button type="button" className={cal.dayDel} onClick={() => removeEvent(ev.id)} aria-label={`${ev.title} 삭제`}>
                      삭제
                    </button>
                  </span>
                ))}
              </li>
            )
          })}
          {!items.length && <li className={common.empty}>이 날은 일정이 없어요.</li>}
        </ul>
        <form className={cal.dayAdd} onSubmit={submit}>
          <input className={common.input} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="이 날에 일정 추가" aria-label="추가할 일정 제목" />
          <input type="time" className={common.input} value={time} onChange={(e) => setTime(e.target.value)} aria-label="시간 (선택)" />
          <Button type="submit" disabled={!title.trim()}>
            추가
          </Button>
        </form>
      </div>
    </Modal>
  )
}
