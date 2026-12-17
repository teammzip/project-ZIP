import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { useShallow } from 'zustand/react/shallow'
import { Button, Card } from '@/components/ui'
import { CalendarDateInput } from '@/components/CalendarDateInput'
import { birthToSolar, calendarLabel, type CalendarDate, type CalendarType, type CalendarFallback } from '@/lib/birthCalendar'
import { useAuthStore } from '@/features/auth'
import { cx } from '@/lib/cx'
import { useScrollFade } from '@/lib/useScrollFade'
import common from '@/styles/common.module.css'
import { CATEGORY_PALETTE, UNCATEGORIZED, catColor, shortCategoryName } from '../data/presets'
import { useLifeStore } from '../store'
import type { CustomPreset } from '../types'
import cal from './calendar.module.css'

/** 골라 둔 항목: 이름 + 카테고리 */
export type Picked = { title: string; category: string }

type Props = {
  picked: Picked | null
  onChoose: (p: Picked | null) => void
  /** 골라 둔 항목 안내 문장 ("10월 27일에 추가했어요" 등) */
  pickNote: string
  pickTime: string
  onPickTime: (t: string) => void
  onAddToday: () => void
  onAddWeek: () => void
  /** 직접 입력 폼의 날짜 (달력에서 고른 날을 따라감) */
  date: string
  onAdd: (title: string, date: string, time: string, category: string) => void
  /** 기념일 저장 (이름 · 날짜 · 매년 반복) */
  onAddAnniv: (name: string, date: string, yearly: boolean, metadata?: CalendarDate & { birthday?: boolean }) => void
}

type Tab = 'quick' | 'custom'
type EntryKind = 'event' | 'birthday' | 'anniversary'

/** 일정 기록하기
 * - 빠른 추가 | 직접 입력 (일반 일정 · 생일 · 기타 기념일)
 * - 빠른 추가: 단계 표시 → 카테고리 탭(색 = 달력 막대 색, 끝에 ⚙ 편집) → 그 카테고리 항목 타일 → 선택 카드(시간 · 오늘 · 이번 주)
 * - ⚙ 편집: 카테고리 추가 · 이름 변경 · 삭제(그 카테고리의 항목과 일정은 미분류로)
 * - 직접 입력: 일정을 넣으면 고른 카테고리 아래 항목 타일로도 저장. 직접 만든 항목은 수정 · 삭제 */
export function RecordCard({ picked, onChoose, pickNote, pickTime, onPickTime, onAddToday, onAddWeek, date, onAdd, onAddAnniv }: Props) {
  const { categories, customPresets, addPreset, updatePreset, removePreset } = useLifeStore(
    useShallow((s) => ({ categories: s.categories, customPresets: s.customPresets, addPreset: s.addPreset, updatePreset: s.updatePreset, removePreset: s.removePreset })),
  )
  const [params, setParams] = useSearchParams()
  const { hash } = useLocation()
  const requestedTab = params.get('tab')
  const tab: Tab = requestedTab === 'custom' || requestedTab === 'anniv' ? 'custom' : 'quick'
  const requestedKind = params.get('kind')
  const entryKind: EntryKind = requestedTab === 'anniv' ? 'anniversary' : requestedKind === 'birthday' || requestedKind === 'anniversary' ? requestedKind : 'event'
  const cardRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (tab === 'custom' && hash === '#calendar-record') cardRef.current?.scrollIntoView({ block: 'start' })
  }, [tab, hash])
  const [catName, setCatName] = useState(categories[0]?.name ?? UNCATEGORIZED)
  const [managing, setManaging] = useState(false)
  const { ref: catRowRef, left: catFadeLeft, right: catFadeRight } = useScrollFade<HTMLDivElement>()
  const [form, setForm] = useState({ title: '', date, time: '', category: UNCATEGORIZED })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const user = useAuthStore((state) => state.user)
  const [anniv, setAnniv] = useState({ name: '', date, yearly: true, calendarType: 'solar' as CalendarType, leapMonth: false, calendarFallback: 'lastDay' as CalendarFallback })
  const [annivMsg, setAnnivMsg] = useState('')

  // 달력에서 다른 날을 고르면 직접 입력 날짜도 따라감 (렌더 중에 이전 값과 비교 — effect 안에서 setState 하지 않으려고)
  const [lastDate, setLastDate] = useState(date)
  if (lastDate !== date) {
    setLastDate(date)
    setForm((f) => ({ ...f, date }))
    setAnniv((a) => ({ ...a, date, calendarType: 'solar', leapMonth: false }))
  }

  const names = categories.map((c) => c.name)
  // 달력 필터 칩과 같은 구성 · 순서로 미분류도 늘 보여 줌 (항목이 없으면 "직접 입력으로 만들어 보세요" 안내)
  const groups = categories
  const current = groups.find((c) => c.name === catName) ?? groups[0]
  const categoryOk = (name: string) => names.includes(name)
  const isOn = (title: string, category: string) => picked?.title === title && picked.category === category
  const hasPick = (category: string) => !!picked && picked.category === category

  const switchTab = (t: Tab) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      if (t === 'quick') { next.delete('tab'); next.delete('kind') }
      else { next.set('tab', t); if (requestedTab === 'anniv') next.set('kind', 'anniversary') }
      return next
    }, { replace: true })
    if (t !== 'quick') onChoose(null)
  }
  const switchKind = (kind: EntryKind) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous)
      next.set('tab', 'custom')
      if (kind === 'event') next.delete('kind')
      else next.set('kind', kind)
      return next
    }, { replace: true })
    setAnnivMsg('')
    if (kind !== 'birthday') setAnniv((a) => ({ ...a, date: birthToSolar(a.date, a.calendarType, a.leapMonth) ?? date, calendarType: 'solar', leapMonth: false, calendarFallback: 'lastDay' }))
  }
  const startEdit = (p: CustomPreset) => {
    setEditingId(p.id)
    setForm((f) => ({ ...f, title: p.title, category: categoryOk(p.category) ? p.category : UNCATEGORIZED }))
    setMsg('항목 이름 · 카테고리를 바꾼 뒤 "항목 수정"을 눌러 주세요.')
    setParams((previous) => { const next = new URLSearchParams(previous); next.set('tab', 'custom'); next.delete('kind'); return next }, { replace: true })
    onChoose(null)
  }
  const stopEdit = () => {
    setEditingId(null)
    setForm((f) => ({ ...f, title: '' }))
  }

  const submitAnniv = (e: FormEvent) => {
    e.preventDefault()
    const name = anniv.name.trim()
    if (!name || !anniv.date) return
    const solar = birthToSolar(anniv.date, anniv.calendarType, anniv.leapMonth)
    if (!solar || solar < '1900-01-01' || solar > '2200-12-31') return setAnnivMsg('날짜와 양력·음력, 윤달 여부를 확인해 주세요.')
    onAddAnniv(name, solar, anniv.yearly, { birthday: entryKind === 'birthday', calendarType: anniv.calendarType, originalDate: anniv.calendarType === 'lunar' ? anniv.date : undefined, leapMonth: anniv.leapMonth, calendarFallback: anniv.calendarFallback })
    setAnniv((a) => ({ ...a, name: '' }))
    setAnnivMsg(`🎉 "${name}" 기념일을 ${calendarLabel(anniv)} ${Number(anniv.date.slice(5, 7))}월 ${Number(anniv.date.slice(8))}일에 넣었어요.${anniv.yearly ? ' 매년 달력에 보여요.' : ''}`)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const title = form.title.trim()
    const category = form.category
    if (!title || !form.date) return
    if (!categoryOk(category)) return setMsg('목록에서 카테고리를 선택해 주세요.')
    const duplicate =
      categories.some((c) => c.name === category && c.items.includes(title)) || customPresets.some((p) => p.id !== editingId && p.title === title && p.category === category)
    if (editingId) {
      if (duplicate) return setMsg('해당 카테고리에 같은 항목이 이미 있어요.')
      const old = customPresets.find((p) => p.id === editingId)
      updatePreset(editingId, title, category)
      if (old && isOn(old.title, old.category)) onChoose({ title, category }) // 골라 둔 항목이었으면 바뀐 이름으로
      stopEdit()
      setMsg('항목을 수정했어요.')
      return
    }
    if (!duplicate) addPreset(title, category)
    onAdd(title, form.date, form.time, category)
    setForm((f) => ({ ...f, title: '', time: '' }))
    setMsg(`✅ 일정을 넣고, "${category}" 빠른 추가에 항목으로도 저장했어요.`)
  }

  return (
    <Card id="calendar-record" ref={cardRef} className={cal.recordAnchor}>
      <div className={cal.recHead}>
        <h2>일정 기록하기</h2>
        <div className={cal.recTabs} role="tablist" aria-label="일정 기록 방법">
          <button type="button" role="tab" className={cx(cal.recTab, tab === 'quick' && cal.on)} aria-selected={tab === 'quick'} onClick={() => switchTab('quick')}>
            빠른 추가
          </button>
          <button type="button" role="tab" className={cx(cal.recTab, tab === 'custom' && cal.on)} aria-selected={tab === 'custom'} onClick={() => switchTab('custom')}>
            직접 입력
          </button>
        </div>
      </div>

      {tab === 'quick' ? (
        <div role="tabpanel">
          <ol className={cal.steps}>
            <li className={picked ? cal.done : cal.on}>
              <b>1</b> 항목 고르기
            </li>
            <li className={cx(picked && cal.on)}>
              <b>2</b> 달력에서 날짜 누르기
            </li>
          </ol>

          {/* 카테고리 색 원 한 줄(달력 필터와 같은 원 · 순서 · 색, 고른 것에 체크) + 편집. 넘치면 옆으로 밀어서 봄 */}
          <div className={cal.catsRow}>
          <div ref={catRowRef} className={cx(cal.orbRow, catFadeLeft && cal.fadeL, catFadeRight && cal.fadeR)} role="tablist" aria-label="카테고리">
            {groups.map((c) => (
              <button
                key={c.name}
                type="button"
                role="tab"
                aria-selected={current?.name === c.name}
                className={cx(cal.orb, cal.orbPick, current?.name === c.name && cal.on)}
                style={{ '--c': catColor(c.name, categories) } as CSSProperties}
                onClick={() => setCatName(c.name)}
                title={c.name}
                aria-label={c.name}
              >
                <i aria-hidden="true" />
                <small aria-hidden="true">
                  <span className={cal.nameShort}>{shortCategoryName(c.name)}</span>
                  <span className={cal.nameFull}>{c.name}</span>
                </small>
                {hasPick(c.name) && <b className={cal.catDot} aria-label="골라 둔 항목 있음" />}
              </button>
            ))}
          </div>
          {/* 편집은 카테고리가 아니라서 가로 스크롤 밖 오른쪽에 고정 */}
          <button type="button" className={cx(cal.orb, cal.orbEdit, managing && cal.on)} aria-expanded={managing} onClick={() => setManaging((v) => !v)}>
            <i aria-hidden="true">✎</i>
            <small>편집</small>
          </button>
          </div>

          {managing && (
            <CategoryManager
              current={current?.name ?? UNCATEGORIZED}
              onSelect={setCatName}
              onRenamed={(from, to) => {
                if (picked?.category === from) onChoose({ ...picked, category: to })
              }}
              onClose={() => setManaging(false)}
            />
          )}

          {/* 고른 카테고리의 항목 타일 (기본 항목 + 직접 만든 항목) */}
          {current && (
            <div className={cal.items} style={{ '--c': catColor(current.name, categories) } as CSSProperties}>
              {current.items.map((name) => (
                <ItemTile key={name} title={name} on={isOn(name, current.name)} onClick={() => onChoose(isOn(name, current.name) ? null : { title: name, category: current.name })} />
              ))}
              {customPresets
                .filter((p) => p.category === current.name)
                .map((p) => (
                  <div key={p.id} className={cal.itemWrap} onPointerUp={(e) => e.pointerType === 'touch' && e.currentTarget.classList.add(cal.showActions)}>
                    <ItemTile title={p.title} mine on={isOn(p.title, p.category)} onClick={() => onChoose(isOn(p.title, p.category) ? null : { title: p.title, category: p.category })} />
                    <span className={cal.itemActions}>
                      <button type="button" onClick={() => startEdit(p)} aria-label={`${p.title} 항목 수정`}>
                        수정
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removePreset(p.id)
                          if (editingId === p.id) stopEdit()
                          if (isOn(p.title, p.category)) onChoose(null)
                        }}
                        aria-label={`${p.title} 항목 삭제`}
                      >
                        삭제
                      </button>
                    </span>
                  </div>
                ))}
              {current.items.length === 0 && !customPresets.some((p) => p.category === current.name) && (
                <p className={cal.itemsEmpty}>
                  아직 항목이 없어요.{' '}
                  <button type="button" className={cal.linkBtn} onClick={() => (setForm((f) => ({ ...f, category: current.name })), switchTab('custom'))}>
                    직접 입력
                  </button>
                  으로 이 카테고리에 항목을 만들어 보세요.
                </p>
              )}
            </div>
          )}

          {/* 선택 카드 */}
          {picked && (
            <div className={cal.pickCard} style={{ '--c': catColor(picked.category, categories) } as CSSProperties}>
              <div className={cal.pickTop}>
                <span>선택한 항목</span>
                <button type="button" className={cal.pickX} onClick={() => onChoose(null)} aria-label="선택 해제">
                  ✕
                </button>
              </div>
              <b className={cal.pickName}>{picked.title}</b>
              <p className={cal.pickNote} aria-live="polite">
                {pickNote || '왼쪽 달력에서 날짜를 눌러 주세요. 여러 날을 눌러도 돼요.'}
              </p>
              <div className={cal.pickRow}>
                <label className={cal.pickTime}>
                  🕒 <input type="time" value={pickTime} onChange={(e) => onPickTime(e.target.value)} aria-label="시간 (선택)" />
                </label>
                <Button variant="line" onClick={onAddToday}>
                  오늘로 추가
                </Button>
                <Button variant="line" onClick={onAddWeek}>
                  이번 주 일요일로
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div role="tabpanel">
          {!editingId && <label className={common.form}>일정 종류
            <select aria-label="일정 종류" value={entryKind} onChange={(e) => switchKind(e.target.value as EntryKind)}>
              <option value="event">일반 일정</option><option value="birthday">생일</option><option value="anniversary">기타 기념일</option>
            </select>
          </label>}
          {!editingId && entryKind !== 'event' ? <>
          {/* 기념일: 이름 + 날짜 + 매년 반복. 홈 화면에는 가장 가까운 기념일이 보임 */}
          <form className={cx(common.form, cal.recForm)} onSubmit={submitAnniv}>
            <label>
              {entryKind === 'birthday' ? '생일 이름' : '기념일 이름'}
              <input value={anniv.name} onChange={(e) => setAnniv({ ...anniv, name: e.target.value })} maxLength={40} placeholder="예) 엄마 생신, 입주 1주년, 친구 결혼식" required autoFocus />
            </label>
            {entryKind === 'birthday' ? <CalendarDateInput label="생년월일" value={anniv} onChange={(value) => setAnniv({ ...anniv, ...value })} required fallback /> : <label>날짜<input type="date" value={anniv.date} onChange={(e) => setAnniv({ ...anniv, date: e.target.value })} required /></label>}
            {entryKind === 'birthday' && user?.birth && <Button variant="line" onClick={() => setAnniv({ ...anniv, name: `${user.nickname} 생일`, date: user.birth!, calendarType: user.birthCalendar ?? 'solar', leapMonth: !!user.birthLeapMonth })}>내 생년월일 사용</Button>}
            <label className={cal.yearlyCheck}>
              <input type="checkbox" checked={anniv.yearly} onChange={(e) => setAnniv({ ...anniv, yearly: e.target.checked })} />
              매년 반복 (생일 · 기념일처럼 해마다 같은 날)
            </label>
            <Button type="submit" block>
              {entryKind === 'birthday' ? '생일 추가' : '기념일 추가'}
            </Button>
            <p className={cal.recTip} role="status" aria-live="polite">
              {annivMsg || '기념일은 달력과 일정 목록에 🎉 로 보이고, 홈 화면에는 다가오는 기념일이 D-day로 나와요.'}
            </p>
          </form>
          </> : <>
          {/* 직접 입력: 일정을 넣으면 고른 카테고리 아래 항목 타일로도 저장 */}
          <form className={cx(common.form, cal.recForm)} onSubmit={submit}>
            <label>
              {editingId ? '항목 이름' : '일정 제목'}
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={60} placeholder="예) 월세 이체, 집주인 통화, 장보기" required autoFocus />
            </label>
            <label>
              카테고리
              <CategorySelect value={form.category} onChange={(category) => setForm({ ...form, category })} />
            </label>
            {!editingId && (
              <div className={common.two}>
                <label>
                  날짜
                  <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
                </label>
                <label>
                  시간 (선택)
                  <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                </label>
              </div>
            )}
            <Button type="submit" block>
              {editingId ? '항목 수정' : '일정 추가'}
            </Button>
            {editingId && (
              <Button
                variant="line"
                block
                onClick={() => {
                  stopEdit()
                  setMsg('')
                  switchTab('quick')
                }}
              >
                수정 취소
              </Button>
            )}
            <p className={cal.recTip} role="status" aria-live="polite">
              {msg || (
                <>
                  💡 넣은 일정은 고른 카테고리의 빠른 추가에 항목으로도 저장돼요. 자주 쓰는 일정은{' '}
                  <button type="button" className={cal.linkBtn} onClick={() => switchTab('quick')}>
                    빠른 추가
                  </button>
                  에서 한 번에 넣을 수 있어요.
                </>
              )}
            </p>
          </form>
          </>}
        </div>
      )}
    </Card>
  )
}

/** 항목 타일: 동그라미 체크 + 이름 (직접 만든 항목은 ✎ 표시) */
function ItemTile({ title, on, mine, onClick }: { title: string; on: boolean; mine?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={cx(cal.item, on && cal.on)} aria-pressed={on} onClick={onClick}>
      <span className={cal.check}>{on ? '✓' : ''}</span>
      <span className={cal.itemT}>{title}</span>
      {mine && (
        <span className={cal.mine} title="직접 만든 항목">
          ✎
        </span>
      )}
    </button>
  )
}

/** 카테고리 선택 상자 (없는 값이면 미분류) */
export function CategorySelect({ value, onChange, label }: { value: string; onChange: (v: string) => void; label?: string }) {
  const categories = useLifeStore((s) => s.categories)
  const current = categories.some((c) => c.name === value) ? value : UNCATEGORIZED
  return (
    <select className={common.input} value={current} onChange={(e) => onChange(e.target.value)} aria-label={label ?? '일정 카테고리'}>
      {categories.map((c) => (
        <option key={c.name} value={c.name}>
          {c.ico} {c.name}
        </option>
      ))}
    </select>
  )
}

/** ⚙ 편집: 카테고리 추가 · 이름 변경 · 삭제 (삭제한 카테고리의 항목과 일정은 미분류로, 미분류는 바꿀 수 없음)
 * 편집 대상은 위 카테고리 줄에서 고른 것과 같은 값을 씀 (한쪽에서 바꾸면 다른 쪽도 따라감) */
function CategoryManager({ current, onSelect, onRenamed, onClose }: { current: string; onSelect: (name: string) => void; onRenamed: (from: string, to: string) => void; onClose: () => void }) {
  const { categories, addCategory, renameCategory, deleteCategory, setCategoryColor } = useLifeStore(
    useShallow((s) => ({ categories: s.categories, addCategory: s.addCategory, renameCategory: s.renameCategory, deleteCategory: s.deleteCategory, setCategoryColor: s.setCategoryColor })),
  )
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)
  // 편집 대상이 바뀌면 삭제 확인을 취소함 (다른 카테고리가 바로 삭제되지 않게)
  const [lastCurrent, setLastCurrent] = useState(current)
  if (lastCurrent !== current) {
    setLastCurrent(current)
    setConfirmDel(false)
  }
  const currentColor = categories.find((c) => c.name === current)?.color
  const paint = (color: string | null) => {
    setCategoryColor(current, color)
    setMsg(color ? `"${current}" 색을 ${CATEGORY_PALETTE.find((p) => p.color === color)?.label ?? color}(으)로 바꿨어요.` : `"${current}" 색을 자동으로 되돌렸어요.`)
  }

  const run = (err: string | null, ok: string, next?: string) => {
    if (err) return setMsg(err)
    setMsg(ok)
    setName('')
    if (next) onSelect(next)
  }

  return (
    <div className={cal.manager}>
      <div className={cal.managerHead}>
        <b>카테고리 편집</b>
        <button type="button" className={cal.pickX} onClick={onClose} aria-label="편집 닫기">
          ✕
        </button>
      </div>
      <div className={cal.managerRow}>
        <CategorySelect
          value={current}
          onChange={onSelect}
          label="편집할 카테고리"
        />
        <input className={common.input} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="새 이름" aria-label="새 이름" />
      </div>
      {/* 색: 누르면 바로 저장. 자동은 카테고리 순서대로 정해지는 색 */}
      <div className={cal.swatches} role="radiogroup" aria-label={`${current} 색`}>
        <span className={cal.swatchLabel}>색</span>
        <button
          type="button"
          role="radio"
          aria-checked={!currentColor}
          className={cx(cal.swatchAuto, !currentColor && cal.swatchOn)}
          style={{ '--c': catColor(current, categories.map((c) => (c.name === current ? { name: c.name } : c))) } as CSSProperties}
          onClick={() => paint(null)}
        >
          자동
        </button>
        {CATEGORY_PALETTE.map((p) => (
          <button
            key={p.color}
            type="button"
            role="radio"
            aria-checked={currentColor === p.color}
            aria-label={p.label}
            title={p.label}
            className={cx(cal.swatch, currentColor === p.color && cal.swatchOn)}
            style={{ '--c': p.color } as CSSProperties}
            onClick={() => paint(p.color)}
          />
        ))}
      </div>
      <div className={cal.pickRow}>
        <Button variant="line" onClick={() => run(addCategory(name), `"${name.trim()}" 카테고리를 추가했어요.`, name.trim())}>
          + 추가
        </Button>
        <Button
          variant="line"
          onClick={() => {
            const to = name.trim()
            const err = renameCategory(current, to)
            run(err, `"${current}" → "${to}"(으)로 바꿨어요.`, to)
            if (!err) onRenamed(current, to)
          }}
        >
          이름 변경
        </Button>
        {confirmDel ? (
          <Button
            variant="danger"
            onClick={() => {
              setConfirmDel(false)
              run(deleteCategory(current), `"${current}" 카테고리를 삭제했어요. 항목과 일정은 미분류로 옮겼어요.`, UNCATEGORIZED)
              if (current !== UNCATEGORIZED) onRenamed(current, UNCATEGORIZED)
            }}
          >
            정말 삭제
          </Button>
        ) : (
          <Button variant="line" onClick={() => (current === UNCATEGORIZED ? setMsg('미분류는 삭제할 수 없어요.') : setConfirmDel(true))}>
            삭제
          </Button>
        )}
      </div>
      <p className={cal.recTip} role="status" aria-live="polite">
        {msg || '삭제한 카테고리의 항목과 일정은 미분류로 이동해요. 미분류는 변경·삭제할 수 없어요.'}
      </p>
    </div>
  )
}
