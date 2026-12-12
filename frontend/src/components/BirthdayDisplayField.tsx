import { birthdayDisplayLabels, birthdayRepeat, nextBirthday, type BirthdayDisplay, type CalendarType } from '@/lib/birthCalendar'
import { useToday } from '@/lib/useToday'
import common from '@/styles/common.module.css'

export function BirthdayDisplayField({ birth, calendar, leap, value, onChange, disabled }: {
  birth: string; calendar: CalendarType; leap: boolean; value: BirthdayDisplay; onChange: (value: BirthdayDisplay) => void; disabled?: boolean
}) {
  const now = useToday()
  const today = new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10)
  const repeat = birthdayRepeat(birth, calendar, leap, value)
  const lunar = birthdayRepeat(birth, calendar, leap, 'lunar')
  const next = repeat && nextBirthday(repeat, today)
  return <div className={common.form}>
    <label>내 생일 표시<select value={value} onChange={(e) => onChange(e.target.value as BirthdayDisplay)} disabled={disabled}>
      <option value="off">표시 안 함</option>
      <option value="solar" disabled={!birth}>양력으로 표시</option>
      <option value="lunar" disabled={!lunar}>{birthdayDisplayLabels.lunar}</option>
    </select></label>
    {value !== 'off' && <p className={common.note} role="status">
      {repeat && next ? `다음 생일 · ${next}${repeat.originalDate ? ` (음력${repeat.leapMonth ? ' 윤달' : ''} ${Number(repeat.originalDate.slice(5, 7))}월 ${Number(repeat.originalDate.slice(8))}일 기준)` : ' (양력 기준)'}`
        : '다음 생일을 계산할 수 없어요. 생년월일과 표시 기준을 확인해 주세요.'}
    </p>}
  </div>
}
