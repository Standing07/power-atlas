import { useEffect, useMemo, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { useNavigate } from 'react-router-dom'
import EChart from './EChart'
import { useLang } from '../i18n'
import { loadIndex, loadWorldGeo } from '../lib/data'
import type { CountryIndexEntry } from '../lib/types'
import { fmt } from '../lib/energy'
import { BANDS, NO_DATA_COLOR, bandOf, metricValue, type MapMetric } from '../lib/bands'

const REGIONS: Record<string, { center: [number, number]; zoom: number }> = {
  world: { center: [10, 20], zoom: 1.15 },
  eastAsia: { center: [122, 30], zoom: 4.2 },
  europe: { center: [12, 53], zoom: 3.8 },
  northAmerica: { center: [-98, 45], zoom: 2.4 },
  seAsia: { center: [110, 8], zoom: 4 },
}

/** 可縮放/拖曳的世界著色地圖 */
export default function WorldMap() {
  const { t, lang, countryName } = useLang()
  const navigate = useNavigate()
  const [metric, setMetric] = useState<MapMetric>('lowCarbon')
  const [countries, setCountries] = useState<CountryIndexEntry[]>([])
  const [mapReady, setMapReady] = useState(false)
  const chartRef = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    Promise.all([loadWorldGeo(), loadIndex()]).then(([geo, idx]) => {
      // 北賽普勒斯、索馬利蘭、科索沃在地圖檔裡沒有國碼，ECharts 會用預設的亮藍色塗它們。
      // 補上名稱當識別，讓它們跟其他「沒有資料」的地區同色。
      for (const f of (geo as { features: { properties: { iso3?: string; name?: string } }[] }).features) {
        f.properties.iso3 ??= f.properties.name
      }
      echarts.registerMap('world', geo as Parameters<typeof echarts.registerMap>[1])
      setCountries(idx.countries)
      setMapReady(true)
    })
  }, [])

  const option = useMemo<echarts.EChartsOption>(() => {
    if (!mapReady) return {}
    const byIso = new Map(countries.map((c) => [c.iso3, c]))
    const data = countries
      .map((c) => ({ name: c.iso3, value: metricValue(c, metric) }))
      .filter((d) => d.value != null) as { name: string; value: number }[]

    return {
      tooltip: {
        trigger: 'item',
        confine: true,
        formatter: (params) => {
          const p = params as { name: string; value: number | undefined }
          const c = byIso.get(p.name)
          if (!c) return ''
          const name = countryName(c.iso2, c.name)
          const val =
            metric === 'lowCarbon' ? `${t('metric_lowCarbon')}：${fmt(c.shares.lowCarbon, 1)}%`
            : metric === 'carbonIntensity' ? `${t('metric_carbonIntensity')}：${fmt(c.carbonIntensity)} gCO₂/kWh`
            : `${t('metric_selfSufficiency')}：${c.selfSufficiency == null ? '–' : fmt(c.selfSufficiency * 100)}%`
          return `<b>${name}</b><br/>${val}<br/><span style="color:#6d5b43;font-size:11px">${t('map_hint')}</span>`
        },
      },
      // 圖例另外用網頁文字畫在地圖下方，手機上才不會蓋住南美洲
      visualMap: {
        type: 'piecewise',
        show: false,
        pieces: BANDS[metric].map((b) => ({ gte: b.gte, lt: b.lt, color: b.color })),
        outOfRange: { color: NO_DATA_COLOR },
      },
      series: [
        {
          type: 'map',
          map: 'world',
          nameProperty: 'iso3',
          roam: true,
          zoom: REGIONS.world.zoom,
          center: REGIONS.world.center,
          scaleLimit: { min: 0.8, max: 12 },
          itemStyle: { areaColor: NO_DATA_COLOR, borderColor: '#fdf7e9', borderWidth: 0.6 },
          emphasis: { label: { show: false }, itemStyle: { areaColor: '#d98a3d' } },
          select: { disabled: true },
          data,
        },
      ],
    }
  }, [countries, metric, mapReady, t, countryName, lang])

  // 每一級有幾個國家，讓圖例本身就能讀出全貌
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of countries) {
      const b = bandOf(metricValue(c, metric), metric)
      if (b) m.set(b.label, (m.get(b.label) ?? 0) + 1)
    }
    return m
  }, [countries, metric])

  return (
    <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          {(['lowCarbon', 'carbonIntensity', 'selfSufficiency'] as MapMetric[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                metric === m ? 'bg-brand-500 text-white shadow' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {t(`metric_${m}` as const)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Object.keys(REGIONS).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                const cfg = REGIONS[r]
                chartRef.current?.setOption({ series: [{ center: cfg.center, zoom: cfg.zoom }] })
              }}
              className="rounded-full border border-stone-200 px-2.5 py-1 text-xs text-stone-500 hover:border-brand-500 hover:text-brand-600"
            >
              {t(`focus_${r}` as never)}
            </button>
          ))}
        </div>
      </div>
      {mapReady ? (
        <EChart
          option={option}
          className="h-[250px] w-full sm:h-[460px]"
          onReady={(chart) => (chartRef.current = chart)}
          onClick={(params) => {
            // 只導向有資料檔的國家，避免點到無資料的小型屬地出現錯誤頁
            if (
              params.componentType === 'series' &&
              typeof params.name === 'string' &&
              countries.some((c) => c.iso3 === params.name)
            ) {
              navigate(params.name === 'TWN' ? '/taiwan' : `/country/${params.name}`)
            }
          }}
        />
      ) : (
        <div className="flex h-[250px] items-center justify-center text-stone-400 sm:h-[460px]">{t('loading')}</div>
      )}
      <div className="border-t border-stone-100 px-4 py-3">
        <p className="text-xs font-medium text-stone-700">{t(`legend_${metric}` as const)}</p>
        <ul className="mt-2 grid grid-cols-3 gap-x-3 gap-y-2 sm:flex sm:gap-1">
          {BANDS[metric].map((b) => (
            <li key={b.label} className="sm:flex-1">
              <span className="block h-3 rounded-sm" style={{ background: b.color }} />
              <span className="mt-1 block text-xs font-medium text-stone-800">{b.label}</span>
              <span className="block text-[11px] text-stone-500">{t('legend_count', { n: counts.get(b.label) ?? 0 })}</span>
            </li>
          ))}
          <li className="sm:ml-3 sm:w-20">
            <span className="block h-3 rounded-sm" style={{ background: NO_DATA_COLOR }} />
            <span className="mt-1 block text-xs font-medium text-stone-800">{t('legend_none')}</span>
          </li>
        </ul>
        <p className="mt-2 text-xs text-stone-500">{t('map_hint')}</p>
      </div>
    </div>
  )
}
