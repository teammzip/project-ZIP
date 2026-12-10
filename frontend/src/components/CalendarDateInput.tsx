import { birthToSolar, type CalendarFallback, type CalendarType } from '@/lib/birthCalendar'
import common from '@/styles/common.module.css'

type Value = { date: string; calendarType: CalendarType; leapMonth: boolean; calendarFallback?: CalendarFallback }
export function CalendarDateInput({ value, onChange, label = '날짜', disabled, required, fallback = false }: {
  value: Value; onChange: (value: Value) => void; label?: string; disabled?: boolean; required?: boolean; fallback?: boolean
}) {
  const lunar = value.calendarType === 'lunar'
  const solar = birthToSolar(value.date, value.calendarType, value.leapMonth)
  return <div className={common.form}>
    <label>양력·음력<select aria-label={`${label} 양력·음력`} disabled={disabled} value={value.calendarType} onChange={(e) => onChange({ ...value, calendarType: e.target.value as CalendarType, leapMonth: false })}>
      <option value="solar">양력</option><option value="lunar">음력</option>
    </select></label>
    <label>{label}<input aria-label={label} disabled={disabled} required={required} type={lunar ? 'text' : 'date'} placeholder={lunar ? 'YYYY-MM-DD (예: 2000-02-30)' : undefined} pattern={lunar ? '[0-9]{4}-[0-9]{2}-[0-9]{2}' : undefined} value={value.date} onChange={(e) => onChange({ ...value, date: e.target.value })} /></label>
    {lunar && <>
      <label className={common.check}><input type="checkbox" disabled={disabled} checked={value.leapMonth} onChange={(e) => onChange({ ...value, leapMonth: e.target.checked })} />윤달</label>
      <p className={common.note} role="status">{!value.date ? '음력 날짜를 연-월-일로 입력해 주세요.' : solar ? `양력 ${solar}` : '음력 날짜와 윤달 여부를 확인해 주세요.'} 음력 변환 지원: 1900-01-01 ~ 2050-11-18.</p>
      {fallback && <label>음력 날짜가 없는 해<select aria-label="음력 날짜 대체 방식" disabled={disabled} value={value.calendarFallback ?? 'lastDay'} onChange={(e) => onChange({ ...value, calendarFallback: e.target.value as CalendarFallback })}>
        <option value="lastDay">해당 음력 월의 말일 (윤달이 없으면 평달 말일)</option>
        <option value="solar">처음 등록한 양력 날짜로 대체</option>
      </select></label>}
    </>}
  </div>
}
