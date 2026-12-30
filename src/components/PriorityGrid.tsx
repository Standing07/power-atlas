import { Link } from 'react-router-dom'
import { useLang } from '../i18n'
import type { CountryIndexEntry } from '../lib/types'
import Flag from './Flag'

/** 30 個重點國家：低碳電力佔比，長條 0–100%。留一位小數：南韓 39.9% 若寫成 40%，會跟地圖上 20–40% 的顏色對不起來 */
export default function PriorityGrid({ countries }: { countries: CountryIndexEntry[] }) {
  const { t, countryName } = useLang()
  if (!countries.length) return null
  // 標題寫多數國家的資料年；年份不同的國家在卡片上另外標，不讓人誤以為同一年
  const years = countries.map((c) => c.latestYear)
  const year = years.reduce((a, b) => (years.filter((y) => y === b).length > years.filter((y) => y === a).length ? b : a))
  return (
    <section>
      <h2 className="text-xl font-bold text-stone-900">{t('priority_title')}</h2>
      <p className="mt-1 text-sm text-stone-500">{t('priority_subtitle', { y: year })}</p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
        {countries.map((c) => {
          const v = c.shares.lowCarbon
          return (
            <Link
              key={c.iso3}
              to={c.iso3 === 'TWN' ? '/taiwan' : `/country/${c.iso3}`}
              className="group rounded-2xl border border-stone-200 bg-white px-3 py-2.5 shadow-sm transition hover:border-brand-500 hover:shadow"
            >
              <div className="flex items-center gap-2">
                <Flag iso2={c.iso2} className="text-lg" />
                <span className="min-w-0 flex-1 text-sm font-medium leading-tight text-stone-800 group-hover:text-brand-700">
                  {countryName(c.iso2, c.name)}
                </span>
                <span className="text-sm font-bold text-stone-900">{v == null ? '–' : `${v.toFixed(1)}%`}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100">
                <div className="h-full rounded-full bg-brand-500" style={{ width: `${v ?? 0}%` }} />
              </div>
              {c.latestYear !== year && <div className="mt-1 text-[11px] text-stone-500">{c.latestYear}</div>}
            </Link>
          )
        })}
      </div>
    </section>
  )
}
