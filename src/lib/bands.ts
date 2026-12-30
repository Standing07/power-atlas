import type { CountryIndexEntry } from './types'

export type MapMetric = 'lowCarbon' | 'carbonIntensity' | 'selfSufficiency'

export interface Band {
  /** 含下限 */
  gte: number
  /** 不含上限；最後一級沒有 */
  lt?: number
  label: string
  color: string
}

/** 固定級距：同一個指標不論看哪個區域，同一個顏色永遠代表同一個範圍。顏色越深＝數字越大。 */
const GREEN = ['#e9dfae', '#bfc27c', '#8ba354', '#55763a', '#253c1f']
const CLAY = ['#f1d3a4', '#dda866', '#c07a3d', '#8f4a22', '#4f2412']

const build = (edges: number[], colors: string[], unit: string, last: string): Band[] =>
  edges.map((e, i) => {
    const next = edges[i + 1]
    return { gte: e, lt: next, label: next == null ? last : `${e}–${next}${unit}`, color: colors[i] }
  })

export const BANDS: Record<MapMetric, Band[]> = {
  lowCarbon: build([0, 20, 40, 60, 80], GREEN, '%', '80–100%'),
  carbonIntensity: build([0, 200, 400, 600, 800], CLAY, ' g', '800+ g'),
  // 100% 以上＝生產比消費多，用藍綠色跟「還不夠用」的五級分開
  selfSufficiency: build([0, 20, 40, 60, 80, 100], [...GREEN, '#2f6d78'], '%', '100%+'),
}

export const NO_DATA_COLOR = '#d9d5cd'

export const metricValue = (c: CountryIndexEntry, m: MapMetric): number | null =>
  m === 'lowCarbon' ? c.shares.lowCarbon
  : m === 'carbonIntensity' ? c.carbonIntensity
  : c.selfSufficiency == null ? null : c.selfSufficiency * 100

export const bandOf = (v: number | null, m: MapMetric): Band | undefined =>
  v == null ? undefined : BANDS[m].find((b) => v >= b.gte && (b.lt == null || v < b.lt))
