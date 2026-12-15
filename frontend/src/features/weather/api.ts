import { z } from '@/lib/zod'
import { normRegion, sameRegion } from '@/features/life/locateRegion'
import { readJSON, writeJSON } from '@/lib/storage'

const placeSchema = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), name: z.string() })
export type WeatherPlace = z.infer<typeof placeSchema>
const cacheSchema = z.object({ place: placeSchema, expires: z.number() })
const numberOrNull = z.number().finite().nullable()
const forecastSchema = z.object({
  current: z.object({ time: z.string(), temperature_2m: numberOrNull, weather_code: numberOrNull, is_day: numberOrNull }),
  daily: z.object({ time: z.array(z.string()), temperature_2m_min: z.array(numberOrNull), temperature_2m_max: z.array(numberOrNull), precipitation_probability_max: z.array(numberOrNull) }),
  hourly: z.object({ time: z.array(z.string()), temperature_2m: z.array(numberOrNull), precipitation_probability: z.array(numberOrNull), weather_code: z.array(numberOrNull), is_day: z.array(numberOrNull) }),
})
export type Forecast = z.infer<typeof forecastSchema>

export const koreaTime = (now = Date.now()) => new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 16)
export const temperatureText = (value: number | null | undefined) => value == null ? '—' : `${Math.round(value)}°`
export const probabilityText = (value: number | null | undefined) => value == null ? '정보 없음' : `${Math.round(value)}%`

export function weatherDescription(code: number | null | undefined, isDay = true) {
  if (code === 0) return { icon: isDay ? '☀️' : '🌙', text: '맑음' }
  if (code === 1) return { icon: isDay ? '🌤️' : '🌙', text: '대체로 맑음' }
  if (code === 2) return { icon: '⛅', text: '구름 조금' }
  if (code === 3) return { icon: '☁️', text: '흐림' }
  if (code === 45 || code === 48) return { icon: '🌫️', text: '안개' }
  if ([51, 53, 55, 56, 57].includes(code ?? -1)) return { icon: '🌧️', text: '이슬비' }
  if ([61, 63, 65, 66, 67].includes(code ?? -1)) return { icon: '🌧️', text: '비' }
  if ([71, 73, 75, 77, 85, 86].includes(code ?? -1)) return { icon: '❄️', text: '눈' }
  if ([80, 81, 82].includes(code ?? -1)) return { icon: '🌦️', text: '소나기' }
  if ([95, 96, 99].includes(code ?? -1)) return { icon: '⛈️', text: '뇌우' }
  return { icon: '🌡️', text: '날씨 정보 없음' }
}

export function upcomingHours(data: Forecast, now = Date.now()) {
  const hour = `${koreaTime(now).slice(0, 13)}:00`
  return data.hourly.time.flatMap((time, i) => time >= hour ? [{
    time, temperature: data.hourly.temperature_2m[i], probability: data.hourly.precipitation_probability[i],
    code: data.hourly.weather_code[i], isDay: data.hourly.is_day[i] !== 0,
  }] : []).slice(0, 12)
}

async function fetchJSON(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]) })
  if (!response.ok) throw new Error('날씨 서비스에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.')
  return response.json() as Promise<unknown>
}

// 전남광주통합특별시(2026-07): OpenStreetMap 은 시 · 군마다 새 이름(예: 순천시)과 예전 이름(예: 광주 북구 = 광주광역시)이 섞여 있어서
// 새 이름으로 먼저 찾고, 없으면 예전 이름(광주광역시 · 전라남도)으로 다시 찾음. 결과 비교(sameRegion)는 셋 다 '전남광주'로 읽음
const GWANGJU_GU = ['광산구', '동구', '서구', '남구', '북구']
export function osmQueries(normalized: string): string[] {
  const [sido, sigungu = ''] = normalized.split(' ')
  if (sido !== '전남광주') return [normalized]
  return [normalized.replace('전남광주', '전남광주통합특별시'), normalized.replace('전남광주', GWANGJU_GU.includes(sigungu) ? '광주광역시' : '전라남도')]
}

// Nominatim은 자동완성 없이 저장한 동네만 검색. 결과를 캐시하고 요청을 직렬화한다.
let geoQueue: Promise<unknown> = Promise.resolve()
let nextGeoAt = 0
export async function resolveWeatherPlace(region: string, signal: AbortSignal): Promise<WeatherPlace> {
  const normalized = normRegion(region)
  if (!normalized) throw new Error('날씨를 볼 동네를 입력해 주세요.')
  const key = `zip-weather-place:${normalized}`
  const cached = cacheSchema.safeParse(readJSON(key))
  if (cached.success && cached.data.expires > Date.now()) return cached.data.place
  const request = geoQueue.catch(() => undefined).then(async () => {
    let matches: { lat: string; lon: string; display_name: string }[] = []
    for (const query of osmQueries(normalized)) {
      const delay = nextGeoAt - Date.now()
      if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
      signal.throwIfAborted()
      nextGeoAt = Date.now() + 1100 // 이용 정책: 초당 1회 이하 (다시 찾을 때도 지킴)
      const url = new URL(import.meta.env.VITE_WEATHER_GEOCODING_URL || 'https://nominatim.openstreetmap.org/search', window.location.origin)
      url.search = new URLSearchParams({ q: query, format: 'jsonv2', countrycodes: 'kr', limit: '5', layer: 'address', 'accept-language': 'ko' }).toString()
      const result = z.array(z.object({ lat: z.string(), lon: z.string(), display_name: z.string() })).parse(await fetchJSON(url.toString(), signal))
      matches = result.filter((r) => sameRegion(normalized, r.display_name.replaceAll(',', ' ')))
      if (matches.length) break
    }
    const unique = [...new Map(matches.map((r) => [r.display_name, r])).values()]
    // 동까지 넣으면 같은 동네가 '동' · '우편번호 구역'으로 두 번 나올 수 있음 → 모두 5km 안이면 같은 곳으로 보고 첫 번째를 씀.
    // 서울 중구 · 부산 중구처럼 멀리 떨어진 다른 지역이 섞이면 고르지 않음
    const near = unique.every((r) => Math.abs(Number(r.lat) - Number(unique[0].lat)) < 0.05 && Math.abs(Number(r.lon) - Number(unique[0].lon)) < 0.05)
    if (!unique.length || !near) throw new Error('동네를 찾기 어려워요. “서울 마포구”처럼 시·도와 시·군·구를 함께 입력해 주세요.')
    const place = placeSchema.parse({ latitude: Number(unique[0].lat), longitude: Number(unique[0].lon), name: normalized })
    writeJSON(key, { place, expires: Date.now() + 90 * 24 * 60 * 60 * 1000 })
    return place
  })
  geoQueue = request
  return request
}

export async function fetchForecast(place: WeatherPlace, signal: AbortSignal): Promise<Forecast> {
  const url = new URL(import.meta.env.VITE_WEATHER_FORECAST_URL || 'https://api.open-meteo.com/v1/forecast', window.location.origin)
  url.search = new URLSearchParams({
    latitude: String(place.latitude), longitude: String(place.longitude), timezone: 'Asia/Seoul', forecast_days: '2',
    current: 'temperature_2m,weather_code,is_day',
    hourly: 'temperature_2m,precipitation_probability,weather_code,is_day',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  }).toString()
  const parsed = forecastSchema.safeParse(await fetchJSON(url.toString(), signal))
  if (!parsed.success || parsed.data.current.temperature_2m == null || !parsed.data.daily.time.includes(koreaTime().slice(0, 10))) {
    throw new Error('오늘 날씨 정보를 받지 못했어요. 잠시 후 다시 시도해 주세요.')
  }
  return parsed.data
}
