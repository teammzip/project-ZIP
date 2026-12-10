// Regenerate with: node scripts/generate-lunar-calendar.mjs (from frontend).
// Pinned MIT source: korean-lunar-calendar 0.4.0. No API calls or personal data.
import KoreanLunarCalendar from 'korean-lunar-calendar'
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
const years = {}
const calendar = new KoreanLunarCalendar()
const iso = ({ year, month, day }) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
for (let year = 1900; year <= 2050; year++) {
  calendar.setLunarDate(year, 1, 1, false)
  const start = iso(calendar.getSolarCalendar())
  let leap = 0
  const lengths = []
  for (let month = 1; month <= 12; month++) {
    for (const intercalation of [false, true]) {
      if (!calendar.setLunarDate(year, month, 1, intercalation)) continue
      if (intercalation) leap = month
      let days = 1
      while (days < 30 && calendar.setLunarDate(year, month, days + 1, intercalation)) days++
      lengths.push(days)
    }
  }
  years[year] = [start, leap, lengths]
}
const dir = new URL('../../shared/', import.meta.url)
mkdirSync(dir, { recursive: true })
writeFileSync(new URL('korean-lunar-years.json', dir), JSON.stringify(years) + '\n')
copyFileSync(new URL('../node_modules/korean-lunar-calendar/LICENSE', import.meta.url), new URL('korean-lunar-calendar.LICENSE', dir))
const publicLicenses = new URL('../public/licenses/', import.meta.url)
mkdirSync(publicLicenses, { recursive: true })
copyFileSync(new URL('korean-lunar-calendar.LICENSE', dir), new URL('korean-lunar-calendar.txt', publicLicenses))
