import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLang, pick } from '../i18n'
import { loadIndex } from '../lib/data'
import type { CountriesIndex, CountryIndexEntry } from '../lib/types'
import SearchBox from '../components/SearchBox'
import PriorityGrid from '../components/PriorityGrid'
import WorldMap from '../components/WorldMap'
import MixPie from '../components/MixPie'
import Flag from '../components/Flag'
import InfoTip from '../components/InfoTip'
import { PRIORITY_COUNTRIES } from '../data/priority-countries'
import cleantech from '../data/cleantech.json'
import insightsData from '../data/country-insights.json'
import outlookData from '../data/outlook.json'
import specialBoards from '../data/special-boards.json'
import { fmt, twhToHuman } from '../lib/energy'
import type { TKey } from '../i18n'

const MIN_GEN_TWH = 5 // 排行榜只列入具規模的電力系統

interface Board {
  titleKey: TKey
  descKey: TKey
  /** 顯示用的前 5 名 */
  rows: { c: CountryIndexEntry; display: string }[]
  /** 完整排序後的名單，用來算「基準國排第幾」 */
  ranked: CountryIndexEntry[]
  value: (c: CountryIndexEntry) => number | null
  display: (c: CountryIndexEntry) => string
}

/** 預設基準國：中文讀者多半想看台灣，英文讀者多半想看美國。選了會記在瀏覽器裡。 */
const DEFAULT_BASELINE: Record<string, string> = { zh: 'TWN', en: 'USA' }
const BASELINE_KEY = 'power-atlas:baseline'

export default function Home() {
  const { t, lang, countryName } = useLang()
  const [index, setIndex] = useState<CountriesIndex | null>(null)
  const [baseline, setBaseline] = useState<string>(
    () => localStorage.getItem(BASELINE_KEY) || DEFAULT_BASELINE[lang] || 'TWN',
  )
  const [showAllBoards, setShowAllBoards] = useState(false)

  useEffect(() => {
    loadIndex().then(setIndex)
  }, [])

  useEffect(() => {
    localStorage.setItem(BASELINE_KEY, baseline)
  }, [baseline])

  const boards = useMemo<Board[]>(() => {
    if (!index) return []
    const sizable = index.countries.filter((c) => (c.generation ?? 0) >= MIN_GEN_TWH)
    // 每個榜只取前 5 名（原本 10 名）。原因：這一區塊原本佔首頁 2,274px ≒ 2.5 屏、
    // 全頁 42% 的篇幅，而它是最不可行動的內容 —— 第 6～10 名幾乎沒有人會讀完。
    // 真正有用的是「我關心的那個國家排第幾」，所以改用下面的基準國那一行回答。
    const mk = (
      titleKey: TKey,
      descKey: TKey,
      value: (c: CountryIndexEntry) => number | null,
      display: (c: CountryIndexEntry) => string,
      asc = false,
    ): Board => {
      const ranked = sizable
        .filter((c) => value(c) != null)
        .sort((a, b) => (asc ? value(a)! - value(b)! : value(b)! - value(a)!))
      return {
        titleKey,
        descKey,
        rows: ranked.slice(0, 5).map((c) => ({ c, display: display(c) })),
        ranked,
        value,
        display,
      }
    }

    return [
      mk('lb_cleanest', 'lb_cleanest_desc', (c) => c.shares.lowCarbon, (c) => `${fmt(c.shares.lowCarbon, 1)}%`),
      mk('lb_carbon_high', 'lb_carbon_high_desc', (c) => c.carbonIntensity, (c) => `${fmt(c.carbonIntensity)} g`),
      mk('lb_percapita', 'lb_percapita_desc', (c) => c.demandPerCapita, (c) => `${fmt(c.demandPerCapita)} kWh`),
      mk(
        'lb_windsolar',
        'lb_windsolar_desc',
        (c) => (c.shares.wind ?? 0) + (c.shares.solar ?? 0),
        (c) => `${fmt((c.shares.wind ?? 0) + (c.shares.solar ?? 0), 1)}%`,
      ),
      mk('lb_generation', 'lb_generation_desc', (c) => c.generation, (c) => twhToHuman(c.generation, lang)),
      mk('lb_exporters', 'lb_exporters_desc', (c) => c.selfSufficiency, (c) => `${fmt((c.selfSufficiency ?? 0) * 100)}%`),
      mk('lb_importers', 'lb_importers_desc', (c) => c.selfSufficiency, (c) => `${fmt((c.selfSufficiency ?? 0) * 100)}%`, true),
    ]
  }, [index, lang])

  // 預設只顯示前 3 個榜（最乾淨／碳強度／人均耗電），其餘收在「看其餘 N 個」後面。
  const visibleBoards = showAllBoards ? boards : boards.slice(0, 3)

  // 基準國下拉：只列有規模的電力系統，依當前語言的國名排序
  const baselineOptions = useMemo(() => {
    if (!index) return []
    return index.countries
      .filter((c) => (c.generation ?? 0) >= MIN_GEN_TWH)
      .sort((a, b) => countryName(a.iso2, a.name).localeCompare(countryName(b.iso2, b.name), lang === 'zh' ? 'zh-Hant' : 'en'))
  }, [index, lang, countryName])

  const priority = useMemo(() => {
    if (!index) return []
    const byIso = new Map(index.countries.map((c) => [c.iso3, c]))
    return PRIORITY_COUNTRIES.map((iso) => byIso.get(iso)).filter(Boolean) as CountryIndexEntry[]
  }, [index])

  return (
    <div className="space-y-14">
      {/* Hero */}
      <section className="pt-12 sm:pt-16">
        <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-5xl">{t('hero_title')}</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-stone-500 sm:text-base">{t('hero_subtitle')}</p>
        <div className="mt-7 flex">
          <SearchBox large />
        </div>
      </section>

      {/* 世界地圖 */}
      <section>
        <WorldMap />
      </section>

      {/* 30 大國精選 */}
      <PriorityGrid countries={priority} />

      {/* 全球電力結構 */}
      {index && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-stone-900">
              {t('global_mix_title')}（{index.world.latestYear}）
            </h2>
            <MixPie point={index.world.latest} />
          </div>
          <div className="flex flex-col justify-center gap-4">
            <StatBig label={t('country_generation')} value={lang === 'zh' ? `${fmt((index.world.latest.generation ?? 0) * 10)} 億度` : `${fmt(index.world.latest.generation)} TWh`} tip={t('tip_twh')} />
            <StatBig label={<>{t('metric_lowCarbon')}</>} value={`${fmt(index.world.latest.shares.lowCarbon, 1)}%`} tip={t('tip_lowCarbon')} />
            <StatBig label={t('metric_carbonIntensity')} value={`${fmt(index.world.latest.carbonIntensity)} gCO₂/kWh`} tip={t('tip_carbonIntensity')} />
          </div>
        </section>
      )}

      {/* 全球電力脈動 */}
      <section>
        <h2 className="text-xl font-bold text-stone-900">{t('global_pulse_title')}</h2>
        <p className="mt-1 text-sm text-stone-500">{t('insights_subtitle')}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {insightsData.global.map((it, i) => (
            <div key={i} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
              <p className="text-sm leading-relaxed text-stone-700">{pick(lang, it.text)}</p>
              <a href={it.source.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-brand-600 hover:underline">
                {t('source_label')}：{it.source.label} ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* 未來五年展望（全球） */}
      <section>
        <h2 className="text-xl font-bold text-stone-900">{t('outlook_title')}</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {outlookData.global.map((it, i) => (
            <div key={i} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
              <p className="text-sm leading-relaxed text-stone-700">{pick(lang, it.text)}</p>
              <a href={it.source.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-brand-600 hover:underline">
                {t('source_label')}：{it.source.label} ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* 排行榜 */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-xl font-bold text-stone-900">{t('leaderboards_title')}</h2>
          {/* 基準國可自選：榜上前 5 名多半不是讀者關心的國家，
              真正想知道的是「我自己的國家排第幾」。中文預設台灣，英文預設美國。 */}
          <label className="flex items-center gap-2 text-sm text-stone-500">
            {t('lb_baseline_label')}
            <select
              className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-stone-800"
              value={baseline}
              onChange={(e) => setBaseline(e.target.value)}
            >
              {baselineOptions.map((c) => (
                <option key={c.iso3} value={c.iso3}>
                  {countryName(c.iso2, c.name)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-1 text-sm text-stone-500">{t('lb_min_size_note')}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleBoards.map((b) => {
            const at = b.ranked.findIndex((c) => c.iso3 === baseline)
            const me = at >= 0 ? b.ranked[at] : undefined
            const inTop5 = at >= 0 && at < 5
            return (
            <div key={b.titleKey} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-stone-900">{t(b.titleKey)}</h3>
              <p className="mt-0.5 text-xs text-stone-400">{t(b.descKey)}</p>
              <ol className="mt-3 space-y-1.5">
                {b.rows.map(({ c, display }, i) => (
                  <li key={c.iso3}>
                    <Link
                      to={c.iso3 === 'TWN' ? '/taiwan' : `/country/${c.iso3}`}
                      className={`flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-brand-50 ${
                        c.iso3 === baseline ? 'bg-brand-50 font-semibold' : ''
                      }`}
                    >
                      <span className="w-5 text-right text-xs font-semibold text-stone-400">{i + 1}</span>
                      <Flag iso2={c.iso2} />
                      <span className="flex-1 truncate">{countryName(c.iso2, c.name)}</span>
                      <span className="text-xs font-semibold text-brand-600">{display}</span>
                    </Link>
                  </li>
                ))}
              </ol>
              {/* 基準國不在前 5 名時，單獨補一行，讓讀者不必展開整份名單 */}
              {!inTop5 && (
                <div className="mt-2 border-t border-dashed border-stone-200 pt-2">
                  {me ? (
                    <Link
                      to={me.iso3 === 'TWN' ? '/taiwan' : `/country/${me.iso3}`}
                      className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-brand-50"
                    >
                      <Flag iso2={me.iso2} />
                      <span className="min-w-0 flex-1 truncate">{countryName(me.iso2, me.name)}</span>
                      <span className="whitespace-nowrap text-xs text-stone-400">
                        {t('lb_baseline_rank').replace('{rank}', String(at + 1)).replace('{total}', String(b.ranked.length))}
                      </span>
                      <span className="text-xs font-semibold text-brand-600">{b.display(me)}</span>
                    </Link>
                  ) : (
                    <p className="px-2 py-1 text-xs text-stone-400">{t('lb_baseline_unranked')}</p>
                  )}
                </div>
              )}
            </div>
            )
          })}
          {boards.length > visibleBoards.length && (
            <button
              type="button"
              onClick={() => setShowAllBoards(true)}
              className="rounded-3xl border border-dashed border-stone-300 p-5 text-sm font-medium text-stone-500 transition hover:border-brand-500 hover:text-brand-600"
            >
              {t('lb_show_all').replace('{n}', String(boards.length - visibleBoards.length))}
            </button>
          )}

          {/* 資料中心與重工業：無法自動計算，用 IEA 權威數字整理 */}
          {[specialBoards.dataCenters, specialBoards.industries].map((b) => (
            <div key={b.title.en} className="rounded-3xl border-2 border-brand-100 bg-brand-50/40 p-5 shadow-sm">
              <h3 className="font-bold text-stone-900">{pick(lang, b.title)}</h3>
              <p className="mt-0.5 text-xs text-stone-400">{pick(lang, b.desc)}</p>
              <ol className="mt-3 space-y-1.5">
                {b.rows.map((r, i) => (
                  <li key={i} className="flex items-center gap-2 px-2 py-1 text-sm">
                    <span className="w-5 text-right text-xs font-semibold text-stone-400">{i + 1}</span>
                    {'flag' in r && r.flag ? <Flag iso2={r.flag as string} /> : <span className="w-5" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{pick(lang, r.name)}</span>
                      {r.sub && <span className="block truncate text-[11px] text-stone-400">{pick(lang, r.sub)}</span>}
                    </span>
                    {r.value && <span className="shrink-0 text-xs font-semibold text-brand-600">{r.value}</span>}
                  </li>
                ))}
              </ol>
              <p className="mt-3 border-t border-brand-100 pt-2 text-[11px] leading-relaxed text-stone-500">{pick(lang, b.note)}</p>
              <a href={b.source.url} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-xs text-brand-600 hover:underline">
                {t('source_label')}：{b.source.label} ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* 潔淨科技榜 */}
      <section>
        <h2 className="text-xl font-bold text-stone-900">{t('cleantech_title')}</h2>
        <p className="mt-1 text-sm text-stone-500">{t('cleantech_subtitle')}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {cleantech.items.map((item) => (
            <div key={item.id} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2.5">
                <Flag iso2={item.flag} className="text-lg" />
                <h3 className="font-bold text-stone-900">{pick(lang, item.title)}</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">{pick(lang, item.body)}</p>
              <a href={item.source.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-brand-600 hover:underline">
                {t('source_label')}：{item.source.label} ↗
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function StatBig({ label, value, tip }: { label: React.ReactNode; value: string; tip?: string }) {
  return (
    <div className="rounded-3xl border border-stone-200 bg-white px-6 py-5 shadow-sm">
      <div className="flex items-center gap-1 text-sm text-stone-500">
        {label}
        {tip && <InfoTip text={tip} />}
      </div>
      <div className="mt-1 text-2xl font-bold text-stone-900">{value}</div>
    </div>
  )
}
