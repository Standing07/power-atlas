import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** 名詞白話解釋：ⓘ 點擊/hover 顯示（手機也能點） */
export default function InfoTip({ text, children }: { text: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const btnRef = useRef<HTMLButtonElement>(null)
  const tipRef = useRef<HTMLSpanElement>(null)
  const [shift, setShift] = useState(0)

  // 泡泡靠近螢幕邊緣時往內推，避免手機上被切掉、或把整頁撐寬
  useLayoutEffect(() => {
    const place = () => {
      const btn = btnRef.current
      const tip = tipRef.current
      if (!btn || !tip) return
      const r = btn.getBoundingClientRect()
      const mid = r.left + r.width / 2
      const half = tip.offsetWidth / 2
      const vw = document.documentElement.clientWidth
      setShift(Math.max(8 + half - mid, 0) || Math.min(vw - 8 - half - mid, 0))
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [])
  return (
    <span className="relative inline-flex items-center gap-1">
      {children}
      <button
        ref={btnRef}
        type="button"
        aria-label="explain"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className="group relative inline-flex h-4 w-4 items-center justify-center rounded-full bg-stone-200 text-[10px] font-bold text-stone-500 hover:bg-brand-100 hover:text-brand-700"
      >
        i
        <span
          ref={tipRef}
          style={{ marginLeft: shift }}
          className={`pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-72 max-w-[85vw] -translate-x-1/2 whitespace-pre-line rounded-lg bg-stone-800 p-2.5 text-left text-xs font-normal leading-relaxed text-white shadow-lg transition-opacity ${
            open ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {text}
        </span>
      </button>
    </span>
  )
}
