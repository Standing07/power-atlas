import { useEffect, useMemo, useState } from 'react'
import { useLang } from '../i18n'
import { loadIndex } from '../lib/data'
import type { CountryIndexEntry } from '../lib/types'
import CountrySelect from '../components/CountrySelect'
import SearchBox from '../components/SearchBox'
import PriorityGrid from '../components/PriorityGrid'
import { PRIORITY_COUNTRIES } from '../data/priority-countries'

/** 國家深度解析入口：下拉自選任何國家＋主要大國一鍵進入 */
export default function Explore() {
  const { t } = useLang()
  const [countries, setCountries] = useState<CountryIndexEntry[]>([])

  useEffect(() => {
    loadIndex().then((idx) => setCountries(idx.countries))
  }, [])

  const priority = useMemo(() => {
    const byIso = new Map(countries.map((c) => [c.iso3, c]))
    return PRIORITY_COUNTRIES.map((iso) => byIso.get(iso)).filter(Boolean) as CountryIndexEntry[]
  }, [countries])

  return (
    <div className="space-y-10 pt-10">
      <header>
        <h1 className="text-2xl font-bold text-stone-900 sm:text-4xl">{t('explore_title')}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-500">{t('explore_subtitle')}</p>
        <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <CountrySelect />
          <SearchBox />
        </div>
      </header>

      <PriorityGrid countries={priority} />
    </div>
  )
}
