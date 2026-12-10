import years from '../../../shared/korean-lunar-years.json'

export type CalendarType = 'solar' | 'lunar'
export type CalendarFallback = 'lastDay' | 'solar'
export type CalendarDate = { calendarType?: CalendarType; originalDate?: string | null; leapMonth?: boolean; calendarFallback?: CalendarFallback }
const table = years as unknown as Record<string, [string, number, number[]]>
const DAY = 86400000

export function validSolarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  if (value < '0001-01-01') return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** Original lunar input is not a Gregorian DATE (e.g. a valid lunar February 30). */
export function lunarToSolar(value: string, leapMonth = false): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const row = table[year]
  if (!row || month < 1 || month > 12 || day < 1 || (leapMonth && row[1] !== month)) return null
  const index = month - 1 + (row[1] > 0 && (month > row[1] || (month === row[1] && leapMonth)) ? 1 : 0)
  if (!row[2][index] || day > row[2][index]) return null
  const offset = row[2].slice(0, index).reduce((sum, days) => sum + days, 0) + day - 1
  return new Date(Date.parse(`${row[0]}T00:00:00Z`) + offset * DAY).toISOString().slice(0, 10)
}

export function birthToSolar(birth: string, calendarType: CalendarType = 'solar', leapMonth = false): string | null {
  return calendarType === 'lunar' ? lunarToSolar(birth, leapMonth) : validSolarDate(birth) ? birth : null
}

/** Same policy and table as backend BirthCalendar. year is a lunar year for lunar input. */
export function anniversaryDate(base: string, year: number, metadata: CalendarDate = {}): string | null {
  const solarAnniversary = (solarYear = year) => {
    const value = `${solarYear}${base.slice(4)}`
    return validSolarDate(value) ? value : base.slice(5) === '02-29' ? `${solarYear}-02-28` : null
  }
  if (metadata.calendarType !== 'lunar' || !metadata.originalDate) return solarAnniversary()
  const original = metadata.originalDate
  const value = `${year}${original.slice(4)}`
  const exact = lunarToSolar(value, metadata.leapMonth)
  if (exact) return exact
  if (!table[year]) return null // Never guess beyond the conversion data.
  if (year === 2050 && original.slice(5) > '11-18') return null
  const month = Number(original.slice(5, 7))
  const leap = !!metadata.leapMonth && table[year][1] === month
  // Missing leap month: corresponding regular month's last day. Small month: day 29.
  for (let day = 30; day >= 29; day--) {
    const date = lunarToSolar(`${year}-${String(month).padStart(2, '0')}-${day}`, leap)
    if (date) return metadata.calendarFallback === 'solar' ? solarAnniversary(Number(date.slice(0, 4))) : date
  }
  return null
}

export function calendarLabel(metadata: CalendarDate): string {
  return metadata.calendarType === 'lunar' ? `음력${metadata.leapMonth ? ' 윤달' : ''}` : '양력'
}
