import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import taiwanDetail from '../data/taiwan-detail.json'
import { loadIndex } from '../lib/data'
import { fmt } from '../lib/energy'

const householdMonthly = Math.round(taiwanDetail.householdAvgKwhPerYear / 12).toLocaleString()
const householdYearly = taiwanDetail.householdAvgKwhPerYear.toLocaleString()

/** 說明文字裡的資料點一律從即時資料計算，永遠不會與各頁面顯示的數字衝突 */
interface LiveExamples {
  year: number
  worldCi: string
  fraCi: string
  twnCi: string
  twnSelf: string
}

function buildContent(live: LiveExamples) {
  return {
  zh: {
    intro: [
      '全球電力地圖是一個開放的公益工具，讓任何人都能輕鬆查詢：全世界每個國家的電從哪裡來（煤、天然氣、核能、水力、風力、太陽能、地熱⋯⋯）、電網有多乾淨、能源靠不靠進口，以及電流向了哪些產業與企業。',
      '網站程式碼以 MIT 授權開放原始碼；所有數據皆整理自下列公開發布的來源，並逐筆標註出處與年份。',
    ],
    methodTitle: '資料來源與方法',
    methods: [
      ['各國發電結構、碳強度、用電量', 'Ember 年度電力資料（files.ember-energy.org），每月由自動化管線直接讀取最新版並經驗證關卡把關；Ember 沒有涵蓋的早年數字，由 Our World in Data（OWID）energy dataset 補上。共 215 個國家/地區，涵蓋 1985 年至今。少數國家最新年的人口尚未公布時，人均用電沿用前一年人口計算。'],
      ['地熱、離岸/陸域風電拆分', 'IRENA（國際再生能源總署）統計。IRENA 年份較 Ember 晚一至兩年時，較新年份沿用最近一年的拆分「比例」估計，圖上會標註。'],
      ['能源自給率', `以 OWID 資料估算：本國生產能源（煤、油、氣＋核能與再生能源）÷ 一次能源總消費（替代法）。與各國官方數字可能有差異——例如台灣官方（能源署）以進口能源占能源供給計算約 96–97%（核燃料視為進口），本站以替代法估算的自產比例目前為 ${live.twnSelf}%（隨資料每月更新），兩者口徑不同、結論一致：台灣能源高度依賴進口。`],
      ['台灣部門用電與用電大戶、企業綠電', '人工整理自經濟部能源署、台電、各公司永續報告、RE100 與媒體報導，每筆資料都標註來源與年份。'],
      ['大型發電廠地圖', '收錄各國裝置容量 100MW 以上的發電廠座標、容量與燃料別，每個國家的地圖底部都標明資料來源與年份。美國採用 EIA-860M（每月更新、公有領域）；重點國家與東亞共 33 國採用 GEM 全球整合電力追蹤資料庫（2026 年 3 月版）；其餘國家採用 WRI 全球電廠資料庫 v1.3（2021）——大型化石、核能、水力電廠變動不大，但較新的風光電廠可能未收錄。地圖底圖為 OpenStreetMap。'],
    ],
    glossaryTitle: '名詞小辭典',
    glossary: [
      ['度（kWh）／ TWh', '「一度電」= 1 kWh，大約可以讓冷氣吹一小時。1 TWh = 10 億度。'],
      ['碳強度', `每發一度電平均排放多少克 CO₂e。越低越乾淨——${live.year} 年實際數值：全球平均約 ${live.worldCi}、法國（核能為主）約 ${live.fraCi}、台灣（化石為主）約 ${live.twnCi}。這些數字直接取自本站即時資料，隨每月更新變動。`],
      ['為什麼本站碳強度和政府公告的「電力排碳係數」不一樣？', `兩個都對，但量的是不同的東西。先釐清一個常見誤解：兩者都是「全電源結構的平均值」，零碳電力（核能、風電、光電）在兩邊都算進分母，只是對分子貢獻 0——差距並不是因為其中一方沒把綠電算進去。本站採用 Ember／OWID 的全生命週期排放係數：涵蓋上游甲烷洩漏、供應鏈與設備製造，所有溫室氣體換算為 CO₂e，分母是該國境內總發電量。各國政府公告的電力排碳係數通常只計燃燒排放，分母是公用售電業的總銷售電量，因此數值明顯較低。台灣就是很清楚的例子：經濟部能源署公告的 113 年度（2024）電力排碳係數為 0.474 公斤 CO₂e／度，本站 ${live.year} 年則約 ${live.twnCi} 克。用台灣 ${live.year} 年的發電結構自行驗算，可確認差距主要來自口徑：用直接燃燒係數約落在 530 克，用生命週期係數約落在 640 克，剛好把兩個公布值夾在中間。做企業溫室氣體盤查（範疇二）請用貴國官方係數；本站數值的用途是讓 200 多個國家能用同一套方法互相比較。`],
      ['低碳電力', '再生能源（水力、風力、太陽能、地熱、生質能）＋核能。'],
      ['CPPA（企業購電契約）', '企業直接與綠電電廠簽訂長期購電合約，是大企業取得綠電的主要方式，也幫新電廠取得融資。'],
      ['RE100', '全球再生能源倡議，成員企業承諾在目標年前 100% 使用再生電力。'],
      ['容量因子', '電廠實際發電量佔理論最大發電量的比例。太陽能約 15–25%、離岸風電約 40–50%、核能可達 90%。'],
      ['家庭用電換算', `本站台灣頁以台電最新統計「每戶每月平均約 ${householdMonthly} 度（年約 ${householdYearly} 度）」為換算基準，數字取自 taiwan-detail.json，與台灣頁同步更新。`],
    ],
    licenseTitle: '授權與引用',
    license: [
      '程式碼：MIT License，歡迎 fork 與改作。',
      '地圖：Natural Earth 公開圖資，僅供資料視覺化參考。',
      '數據：整理自 Our World in Data、Ember、Energy Institute、IRENA、WRI 全球電廠資料庫等機構公開發布的資料集，版權與授權條款歸原機構所有（OWID 與 WRI 標示為 CC BY 4.0）。引用本站內容時，請一併標註上述原始來源；若需再利用原始資料，請先確認各機構的授權條款。',
      '本站為公益資訊工具，數據僅供大眾理解參考，重大決策請以官方統計為準。',
    ],
  },
  en: {
    intro: [
      'Global Power Atlas is an open, public-interest tool: look up where any country’s electricity comes from (coal, gas, nuclear, hydro, wind, solar, geothermal…), how clean its grid is, how import-dependent its energy supply is, and which industries and companies use the power.',
      'The site’s code is open source (MIT); every figure is compiled from the publicly released sources listed below, each cited with its source and year.',
    ],
    methodTitle: 'Data sources & methodology',
    methods: [
      ['Country generation mix, carbon intensity, demand', 'Ember yearly electricity data, read directly from the latest release each month by an automated, validated pipeline. Earlier years not covered by Ember come from the Our World in Data (OWID) energy dataset. Covers 215 countries/areas since 1985. Where the latest population is not yet published, per-capita demand uses the previous year’s population.'],
      ['Geothermal and onshore/offshore wind split', 'IRENA statistics. Where IRENA lags Ember by a year or two, the most recent split ratio is carried forward as an estimate (marked on charts).'],
      ['Energy self-sufficiency', `Estimated from OWID data: domestic energy production (coal, oil, gas + nuclear and renewables) ÷ total primary energy consumption (substitution method). May differ from official national figures — e.g. Taiwan officially reports ~96–97% import dependence (counting nuclear fuel as imported), while our substitution-method estimate of domestic production is currently ${live.twnSelf}% (refreshed monthly); different methods, same conclusion.`],
      ['Taiwan sector/company data, corporate clean power', 'Hand-compiled from Taiwan’s Energy Administration, Taipower, corporate sustainability reports, RE100 and media coverage — every figure carries its source and year.'],
      ['Major power plants map', 'Location, capacity and fuel of plants ≥100 MW, with each country’s source and year shown on its map. The US uses EIA-860M (updated monthly, public domain); 33 priority and East Asian countries use the GEM Global Integrated Power Tracker (March 2026); the rest use the WRI Global Power Plant Database v1.3 (2021) — large fossil, nuclear and hydro plants are stable there, but recent wind/solar may be missing. Basemap by OpenStreetMap.'],
    ],
    glossaryTitle: 'Glossary',
    glossary: [
      ['kWh / TWh', 'One kWh runs an air conditioner for about an hour. 1 TWh = 1 billion kWh.'],
      ['Carbon intensity', `Grams of CO₂e per kWh generated. Lower is cleaner — actual ${live.year} values: world average ≈ ${live.worldCi}, France (mostly nuclear) ≈ ${live.fraCi}, Taiwan (mostly fossil) ≈ ${live.twnCi}. These figures come straight from this site's live data and shift with the monthly refresh.`],
      ['Why our carbon intensity differs from your government’s grid emission factor', `Two different measurements, both correct. One common misreading first: both are averages across the whole generation mix — zero-carbon output (nuclear, wind, solar) sits in the denominator of both and simply contributes nothing to the numerator, so the gap is not because one of them leaves renewables out. We use Ember/OWID lifecycle factors: they include upstream methane, supply-chain and manufacturing emissions, count all greenhouse gases as CO₂e, and divide by total electricity generated inside the country. A national grid emission factor typically counts combustion only and divides by electricity sold by the utility, so it comes out lower. Taiwan is a clear example: the Energy Administration's official 2024 factor is 0.474 kgCO₂e/kWh, while this site shows ≈ ${live.twnCi} g for ${live.year}. A quick check on Taiwan's ${live.year} mix confirms the gap is mostly methodological — direct-combustion factors give roughly 530 g, lifecycle factors roughly 640 g. Use your national factor for corporate carbon accounting (Scope 2); the figures here exist so 200+ countries can be compared on one consistent method.`],
      ['Low-carbon electricity', 'Renewables (hydro, wind, solar, geothermal, bioenergy) plus nuclear.'],
      ['CPPA', 'Corporate Power Purchase Agreement — a long-term contract to buy power directly from a clean-energy plant; how big companies mainly source renewables, and how new plants get financed.'],
      ['RE100', 'A global initiative whose members commit to 100% renewable electricity by a target year.'],
      ['Capacity factor', 'Actual output as a share of theoretical maximum. Solar ≈ 15–25%, offshore wind ≈ 40–50%, nuclear up to 90%.'],
      ['Household conversion', `The Taiwan page converts using Taipower's latest average of ~${householdMonthly} kWh per household per month (≈ ${householdYearly} kWh/yr), sourced from taiwan-detail.json and kept in sync with the Taiwan page.`],
    ],
    licenseTitle: 'License & citation',
    license: [
      'Code: MIT License — forks and derivatives welcome.',
      'Map: Natural Earth public map data, used for visualization reference only.',
      'Figures: compiled from datasets publicly released by Our World in Data, Ember, the Energy Institute, IRENA and the WRI Global Power Plant Database; copyright and license terms remain with those organizations (OWID and WRI are marked CC BY 4.0). When citing this site, please also credit the original sources; verify each organization’s terms before reusing raw data.',
      'This is a public-interest tool; figures are for general understanding. Rely on official statistics for consequential decisions.',
    ],
  },
  }
}

export default function About() {
  const { t, lang } = useLang()
  const [live, setLive] = useState<LiveExamples | null>(null)

  useEffect(() => {
    loadIndex().then((idx) => {
      const twn = idx.countries.find((c) => c.iso3 === 'TWN')
      const fra = idx.countries.find((c) => c.iso3 === 'FRA')
      setLive({
        year: idx.world.latestYear,
        worldCi: fmt(idx.world.latest.carbonIntensity),
        fraCi: fmt(fra?.carbonIntensity),
        twnCi: fmt(twn?.carbonIntensity),
        twnSelf: twn?.selfSufficiency != null ? fmt(twn.selfSufficiency * 100, 1) : '–',
      })
    })
  }, [])

  if (!live) return <div className="py-24 text-stone-400">{t('loading')}</div>
  const c = buildContent(live)[lang]

  return (
    <div className="mx-auto max-w-3xl space-y-10 pt-8">
      <header>
        <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">{t('about_title')}</h1>
        {c.intro.map((p, i) => (
          <p key={i} className="mt-3 text-sm leading-relaxed text-stone-600">{p}</p>
        ))}
      </header>

      <section>
        <h2 className="text-xl font-bold text-stone-900">{c.methodTitle}</h2>
        <dl className="mt-4 space-y-4">
          {c.methods.map(([term, desc]) => (
            <div key={term} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
              <dt className="font-semibold text-stone-800">{term}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-stone-600">{desc}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="text-xl font-bold text-stone-900">{c.glossaryTitle}</h2>
        <dl className="mt-4 space-y-3">
          {c.glossary.map(([term, desc]) => (
            <div key={term} className="flex flex-col gap-0.5 rounded-2xl bg-white p-4 shadow-sm sm:flex-row sm:gap-4">
              <dt className="shrink-0 font-semibold text-brand-700 sm:w-44">{term}</dt>
              <dd className="text-sm leading-relaxed text-stone-600">{desc}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="text-xl font-bold text-stone-900">{c.licenseTitle}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-stone-600">
          {c.license.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      </section>
    </div>
  )
}
