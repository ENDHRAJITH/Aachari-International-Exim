 'use client'

import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import HTMLFlipBook from 'react-pageflip'
import type { pdfjs as PdfjsNS } from 'react-pdf'
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Download,
  BookOpen,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
} from 'lucide-react'

// pdf.js (+ its 1 MB worker) is only loaded as a fallback when there are no
// pre-rendered page images for a PDF (see scripts/optimize_catalogue.py).
let pdfjsPromise: Promise<typeof PdfjsNS> | null = null
function getPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('react-pdf').then((m) => {
      m.pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'
      return m.pdfjs
    })
  }
  return pdfjsPromise
}

// ─── Types ───────────────────────────────────────────────────────────────────

interface CatalogueViewerProps {
  fileUrl: string
  name: string
  onClose: () => void
}

type PDFDoc = Awaited<ReturnType<typeof PdfjsNS.getDocument>['promise']>

// ─── Module-level caches (survive close / re-open → instant 2nd open) ────────

const docCache = new Map<string, Promise<PDFDoc>>()

function loadDoc(url: string): Promise<PDFDoc> {
  let p = docCache.get(url)
  if (!p) {
    // Range requests + linearised PDF → page 1 renders before the whole file arrives
    p = getPdfjs().then(
      (pdfjs) => pdfjs.getDocument({ url, disableAutoFetch: true, rangeChunkSize: 65536 }).promise
    )
    p.catch(() => docCache.delete(url))
    docCache.set(url, p)
  }
  return p
}

/** Holds rendered page images (blob URLs). Components subscribe per page,
 *  so a finished render only re-renders that one page, never the flipbook. */
class PageStore {
  private urls = new Map<number, string>()
  private subs = new Map<number, Set<() => void>>()
  pending = new Set<number>()

  get = (n: number) => this.urls.get(n)
  has = (n: number) => this.urls.has(n)
  keys = () => Array.from(this.urls.keys())

  set(n: number, url: string) {
    this.urls.set(n, url)
    this.emit(n)
  }

  delete(n: number) {
    const u = this.urls.get(n)
    if (!u) return
    URL.revokeObjectURL(u)
    this.urls.delete(n)
    this.emit(n)
  }

  subscribe = (n: number, cb: () => void) => {
    let s = this.subs.get(n)
    if (!s) {
      s = new Set()
      this.subs.set(n, s)
    }
    s.add(cb)
    return () => {
      s!.delete(cb)
    }
  }

  private emit(n: number) {
    this.subs.get(n)?.forEach((cb) => cb())
  }
}

const stores = new Map<string, PageStore>()
function getStore(url: string) {
  let s = stores.get(url)
  if (!s) {
    s = new PageStore()
    stores.set(url, s)
  }
  return s
}

function targetWidth() {
  return typeof window !== 'undefined' && window.innerWidth < 700 ? 800 : 1100
}

/** Render one PDF page → JPEG blob URL (once). */
async function ensurePage(doc: PDFDoc, n: number, store: PageStore, targetW: number) {
  if (store.has(n) || store.pending.has(n) || n < 1 || n > doc.numPages) return
  store.pending.add(n)
  try {
    const page = await doc.getPage(n)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: targetW / base.width })

    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    const ctx = canvas.getContext('2d', { alpha: false })!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    await page.render({ canvasContext: ctx, viewport, canvas } as any).promise

    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, 'image/jpeg', 0.85)
    )
    canvas.width = canvas.height = 0 // free canvas memory
    page.cleanup()
    if (blob) store.set(n, URL.createObjectURL(blob))
  } catch {
    // ignore — page will retry on next window pass
  } finally {
    store.pending.delete(n)
  }
}

// ─── Page source: pre-rendered images (fast) or pdf.js (fallback) ───────────

interface PagesManifest {
  pages: number
  ratio: number
  sizes: Record<string, number>
  pattern: string
  version?: number
}

type Source =
  | { kind: 'images'; numPages: number; ratio: number; manifest: PagesManifest }
  | { kind: 'pdf'; numPages: number; ratio: number; doc: PDFDoc }

const sourceCache = new Map<string, Promise<Source>>()

function manifestUrlFor(fileUrl: string): string | null {
  return fileUrl === '/catalogue.pdf' ? '/catalogue/pages/manifest.json' : null
}

function loadSource(fileUrl: string): Promise<Source> {
  let p = sourceCache.get(fileUrl)
  if (!p) {
    p = (async (): Promise<Source> => {
      const mUrl = manifestUrlFor(fileUrl)
      if (mUrl) {
        try {
          const r = await fetch(mUrl)
          if (r.ok) {
            const m = (await r.json()) as PagesManifest
            if (m.pages > 0 && m.pattern) return { kind: 'images', numPages: m.pages, ratio: m.ratio || 0.707, manifest: m }
          }
        } catch {
          /* fall back to pdf.js */
        }
      }
      const doc = await loadDoc(fileUrl)
      const vp = (await doc.getPage(1)).getViewport({ scale: 1 })
      return { kind: 'pdf', numPages: doc.numPages, ratio: vp.width / vp.height, doc }
    })()
    p.catch(() => sourceCache.delete(fileUrl))
    sourceCache.set(fileUrl, p)
  }
  return p
}

function pageImageUrl(m: PagesManifest, n: number, targetW: number) {
  const entries = Object.entries(m.sizes).sort((a, b) => a[1] - b[1])
  const size = (entries.find(([, w]) => w >= targetW * 0.9) ?? entries[entries.length - 1])[0]
  const url = m.pattern.replace('{n}', String(n).padStart(3, '0')).replace('{size}', size)
  return m.version ? `${url}?v=${m.version}` : url
}

async function ensureSourcePage(src: Source, n: number, store: PageStore, targetW: number) {
  if (src.kind === 'pdf') return ensurePage(src.doc, n, store, targetW)
  if (store.has(n) || store.pending.has(n) || n < 1 || n > src.numPages) return
  store.pending.add(n)
  try {
    const url = pageImageUrl(src.manifest, n, targetW)
    const img = new Image()
    img.src = url
    await img.decode().catch(() => {})
    store.set(n, url)
  } finally {
    store.pending.delete(n)
  }
}

/** Call this from the page (idle / hover) so the viewer opens instantly. */
export async function preloadCatalogue(fileUrl: string) {
  try {
    const src = await loadSource(fileUrl)
    const store = getStore(fileUrl)
    const w = targetWidth()
    for (const n of [1, 2, 3]) await ensureSourcePage(src, n, store, w)
  } catch {
    /* noop */
  }
}

// ─── Sound (buffer generated once, reused on every flip) ─────────────────────

let noiseBuffer: AudioBuffer | null = null

function playFlipSound(ctx: AudioContext) {
  const duration = 0.18
  const now = ctx.currentTime

  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    const size = Math.floor(ctx.sampleRate * duration)
    noiseBuffer = ctx.createBuffer(1, size, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < size; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / size, 1.5)
    }
  }

  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuffer

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(1800, now)
  filter.frequency.exponentialRampToValueAtTime(800, now + duration)
  filter.Q.value = 0.8

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.35, now)
  gain.gain.linearRampToValueAtTime(0, now + duration)

  noise.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  noise.start(now)
  noise.stop(now + duration)
}

// ─── Page components ─────────────────────────────────────────────────────────

function PageImage({ store, n }: { store: PageStore; n: number }) {
  const subscribe = useCallback((cb: () => void) => store.subscribe(n, cb), [store, n])
  const src = useSyncExternalStore(
    subscribe,
    () => store.get(n),
    () => undefined
  )
  return src ? (
    <img src={src} alt={`Page ${n}`} draggable={false} decoding="async" />
  ) : (
    <div className="cat-skeleton">{n}</div>
  )
}

const FlipPage = forwardRef<
  HTMLDivElement,
  { pageNumber: number; numPages: number; store: PageStore }
>(({ pageNumber, numPages, store }, ref) => {
  const isLeft = pageNumber % 2 === 0
  const hard = pageNumber === 1 || pageNumber === numPages
  return (
    <div ref={ref} className="cat-page" data-density={hard ? 'hard' : 'soft'}>
      <PageImage store={store} n={pageNumber} />
      <div className={`cat-spine ${isLeft ? 'cat-spine-r' : 'cat-spine-l'}`} />
      <div className={`cat-pnum ${isLeft ? 'cat-pnum-l' : 'cat-pnum-r'}`}>
        {pageNumber} / {numPages}
      </div>
    </div>
  )
})
FlipPage.displayName = 'FlipPage'

// ─── Main component ──────────────────────────────────────────────────────────

const ZOOM_MIN = 0.6
const ZOOM_MAX = 1.4

export default function CatalogueViewer({ fileUrl, name, onClose }: CatalogueViewerProps) {
  const store = useMemo(() => getStore(fileUrl), [fileUrl])

  const [doc, setDoc] = useState<Source | null>(null)
  const [numPages, setNumPages] = useState(0)
  const [ratio, setRatio] = useState(0.707) // width / height of page 1
  const [error, setError] = useState(false)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [soundOn, setSoundOn] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [stage, setStage] = useState({ w: 0, h: 0 })

  const bookRef = useRef<any>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const soundOnRef = useRef(true)
  const idxRef = useRef(0)
  const renderToken = useRef(0)

  soundOnRef.current = soundOn

  // ── Load PDF once (shared module cache) ──
  useEffect(() => {
    let alive = true
    loadSource(fileUrl)
      .then((d) => {
        if (!alive) return
        setRatio(d.ratio)
        setNumPages(d.numPages)
        setDoc(d)
      })
      .catch(() => alive && setError(true))
    return () => {
      alive = false
    }
  }, [fileUrl])

  // ── Render only the pages around the current spread ──
  useEffect(() => {
    if (!doc) return
    const token = ++renderToken.current
    const center = currentIdx + 1
    const w = targetWidth()

    const wanted: number[] = []
    for (let n = center - 3; n <= center + 6; n++) {
      if (n >= 1 && n <= doc.numPages) wanted.push(n)
    }
    wanted.sort((a, b) => Math.abs(a - center) - Math.abs(b - center))

    ;(async () => {
      for (const n of wanted) {
        if (renderToken.current !== token) return
        if (store.has(n)) continue
        await ensureSourcePage(doc, n, store, w)
        // let the browser breathe (keeps flip animation smooth)
        await new Promise((r) => setTimeout(r, 16))
      }
      // free memory of far-away pages
      store.keys().forEach((k) => {
        if (Math.abs(k - center) > 12) store.delete(k)
      })
    })()
  }, [doc, currentIdx, store])

  // ── Measure stage (debounced) ──
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      setStage((s) =>
        Math.abs(s.w - r.width) < 2 && Math.abs(s.h - r.height) < 2
          ? s
          : { w: Math.round(r.width), h: Math.round(r.height) }
      )
    }
    measure()
    let t: ReturnType<typeof setTimeout>
    const ro = new ResizeObserver(() => {
      clearTimeout(t)
      t = setTimeout(measure, 120)
    })
    ro.observe(el)
    return () => {
      clearTimeout(t)
      ro.disconnect()
    }
  }, [])

  const layout = useMemo(() => {
    if (!stage.w || !stage.h) return null
    const isMobile = stage.w < 700
    const padX = isMobile ? 12 : 76
    const padY = 22
    const availW = stage.w - padX * 2
    const availH = stage.h - padY * 2
    const spreadW = isMobile ? availW : availW / 2
    const pageH = Math.floor(Math.min(availH, spreadW / ratio))
    const pageW = Math.floor(pageH * ratio)
    return { isMobile, pageW, pageH, bookW: isMobile ? pageW : pageW * 2 }
  }, [stage, ratio])

  // ── Flip handlers ──
  const goNext = useCallback(() => bookRef.current?.pageFlip()?.flipNext(), [])
  const goPrev = useCallback(() => bookRef.current?.pageFlip()?.flipPrev(), [])

  const handleFlip = useCallback((e: { data: number }) => {
    idxRef.current = e.data
    setCurrentIdx(e.data)
  }, [])

  const handleState = useCallback((e: { data: string }) => {
    if (e.data !== 'flipping' || !soundOnRef.current) return
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext ||
          (window as any).webkitAudioContext)()
      }
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') ctx.resume()
      playFlipSound(ctx)
    } catch {
      /* noop */
    }
  }, [])

  // ── Keyboard ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext()
      else if (e.key === 'ArrowLeft') goPrev()
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [goNext, goPrev, onClose])

  // ── Lock body scroll while open ──
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  // ── Fullscreen ──
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) containerRef.current?.requestFullscreen?.()
    else document.exitFullscreen()
  }, [])

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', handler)
    return () => document.removeEventListener('fullscreenchange', handler)
  }, [])

  // ── Stable page elements: never re-created while flipping ──
  const pages = useMemo(
    () =>
      Array.from({ length: numPages }, (_, i) => (
        <FlipPage key={i} pageNumber={i + 1} numPages={numPages} store={store} />
      )),
    [numPages, store]
  )

  const ready = !!doc && numPages > 0
  const isMobile = layout?.isMobile ?? false

  // normalise index to the left page of the spread (landscape)
  const idx = !isMobile && currentIdx > 0 && currentIdx % 2 === 0 ? currentIdx - 1 : currentIdx
  const p = idx + 1
  const pageLabel =
    isMobile || p === 1 || p + 1 > numPages ? `${p}` : `${p}–${p + 1}`
  const canPrev = idx > 0
  const canNext = isMobile ? idx + 1 < numPages : idx === 0 ? numPages > 1 : idx + 2 < numPages

  return (
    <>
      <style>{`
        @keyframes catalogueFadeIn {
          from { opacity: 0; transform: translate(-50%,-47%) scale(0.97); }
          to   { opacity: 1; transform: translate(-50%,-50%) scale(1); }
        }
        .cat-backdrop {
          position: fixed; inset: 0; z-index: 1001;
          background: rgba(0,0,0,0.88);
        }
        .catalogue-modal {
          position: fixed; top: 50%; left: 50%;
          transform: translate(-50%,-50%);
          width: 97%; max-width: 1100px;
          height: 92vh; height: 92dvh;
          background: #0D0D0D; border-radius: 22px; z-index: 1002;
          overflow: hidden; display: flex; flex-direction: column;
          border: 1px solid rgba(255,255,255,0.07);
          box-shadow: 0 0 90px rgba(255,140,60,0.10), 0 24px 60px rgba(0,0,0,0.6);
          animation: catalogueFadeIn 0.25s ease-out forwards;
        }
        .catalogue-modal:fullscreen { border-radius: 0; width: 100vw; max-width: none; height: 100vh; }
        .catalogue-modal:-webkit-full-screen { border-radius: 0; }
        .catalogue-ctrl-btn {
          width: 32px; height: 32px; border-radius: 8px; border: none;
          background: rgba(255,255,255,0.07); color: rgba(255,255,255,0.75);
          cursor: pointer; display: flex; align-items: center; justify-content: center;
          transition: background 0.15s, color 0.15s;
        }
        .catalogue-ctrl-btn:hover:not(:disabled) { background: rgba(255,255,255,0.14); color: #fff; }
        .catalogue-ctrl-btn:active:not(:disabled) { transform: scale(0.93); }
        .catalogue-ctrl-btn:disabled { opacity: 0.22; cursor: not-allowed; }
        .catalogue-nav-btn {
          position: absolute; top: 50%; margin-top: -22px;
          width: 44px; height: 44px; border-radius: 50%;
          border: 1px solid rgba(255,255,255,0.1);
          background: rgba(20,20,20,0.9); color: rgba(255,255,255,0.8);
          cursor: pointer; display: flex; align-items: center; justify-content: center;
          transition: background 0.2s, border-color 0.2s; z-index: 10;
        }
        .catalogue-nav-btn:hover:not(:disabled) {
          background: rgba(255,140,60,0.18); border-color: rgba(255,140,60,0.35); color: #FFB07A;
        }
        .catalogue-nav-btn:disabled { opacity: 0.18; cursor: not-allowed; }
        .cat-stage {
          flex: 1; min-height: 0; position: relative; overflow: hidden;
          display: flex; align-items: center; justify-content: center;
          background: radial-gradient(ellipse 70% 70% at 50% 55%, #1A1008 0%, #0A0A0A 100%);
        }
        .cat-book { box-shadow: 0 20px 50px rgba(0,0,0,0.7); transition: transform 0.2s ease; will-change: transform; }
        .cat-page { width: 100%; height: 100%; background: #fff; position: relative; overflow: hidden; }
        .cat-page img { width: 100%; height: 100%; object-fit: contain; display: block; user-select: none; -webkit-user-drag: none; pointer-events: none; }
        .cat-skeleton { width: 100%; height: 100%; background: #181818; color: rgba(255,255,255,0.15); display: flex; align-items: center; justify-content: center; font-size: 28px; }
        .cat-spine { position: absolute; top: 0; width: 18px; height: 100%; pointer-events: none; z-index: 3; }
        .cat-spine-r { right: 0; background: linear-gradient(to left, rgba(0,0,0,0.28), transparent); }
        .cat-spine-l { left: 0; background: linear-gradient(to right, rgba(0,0,0,0.28), transparent); }
        .cat-pnum { position: absolute; bottom: 8px; font-size: 10px; letter-spacing: 0.1em; color: rgba(0,0,0,0.35); z-index: 4; pointer-events: none; }
        .cat-pnum-l { left: 14px; }
        .cat-pnum-r { right: 14px; }
        .stf__parent { background: transparent !important; }
      `}</style>

      <div className="cat-backdrop" onClick={onClose} />

      <div
        ref={containerRef}
        className="catalogue-modal"
        role="dialog"
        aria-modal="true"
        aria-label={name}
      >
        {/* ── Header ── */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '11px 16px',
            background: 'linear-gradient(135deg, #181818 0%, #2A1508 60%, #3D1F08 100%)',
            borderBottom: '1px solid rgba(255,160,80,0.1)',
            flexShrink: 0,
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 7,
                background: 'linear-gradient(135deg,#FF8C3A,#C0440A)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <BookOpen size={14} color="#fff" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#fff',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  maxWidth: 220,
                }}
              >
                {name}
              </div>
              {ready && (
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', marginTop: 1 }}>
                  {numPages} pages · PDF
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
            {ready && (
              <div
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: 'rgba(255,255,255,0.5)',
                  fontSize: 11,
                  marginRight: 4,
                  whiteSpace: 'nowrap',
                }}
              >
                {pageLabel} / {numPages}
              </div>
            )}

            <div style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.08)' }} />

            <button
              className="catalogue-ctrl-btn"
              onClick={() => setZoom((z) => Math.max(ZOOM_MIN, +(z - 0.1).toFixed(1)))}
              disabled={zoom <= ZOOM_MIN}
              title="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <span
              style={{
                fontSize: 10,
                color: 'rgba(255,255,255,0.3)',
                minWidth: 30,
                textAlign: 'center',
              }}
            >
              {Math.round(zoom * 100)}%
            </span>
            <button
              className="catalogue-ctrl-btn"
              onClick={() => setZoom((z) => Math.min(ZOOM_MAX, +(z + 0.1).toFixed(1)))}
              disabled={zoom >= ZOOM_MAX}
              title="Zoom in"
            >
              <ZoomIn size={14} />
            </button>

            <div style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.08)' }} />

            <button
              className="catalogue-ctrl-btn"
              onClick={() => setSoundOn((v) => !v)}
              title={soundOn ? 'Mute sound' : 'Enable sound'}
            >
              {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>

            <button className="catalogue-ctrl-btn" onClick={toggleFullscreen} title="Fullscreen">
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>

            <a
              href={fileUrl}
              download
              className="catalogue-ctrl-btn"
              title="Download PDF"
              style={{ textDecoration: 'none' }}
            >
              <Download size={14} />
            </a>

            <button className="catalogue-ctrl-btn" onClick={onClose} title="Close">
              <X size={14} />
            </button>
          </div>
        </div>

        {/* ── Book stage ── */}
        <div ref={stageRef} className="cat-stage">
          {error && (
            <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: 14, textAlign: 'center' }}>
              Could not load the catalogue.{' '}
              <a href={fileUrl} download style={{ color: '#FF9A50' }}>
                Download the PDF instead
              </a>
            </div>
          )}

          {!error && !ready && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
                color: 'rgba(255,255,255,0.3)',
              }}
            >
              <BookOpen size={32} strokeWidth={1} />
              <span style={{ fontSize: 13, letterSpacing: '0.06em' }}>Opening catalogue…</span>
            </div>
          )}

          {ready && layout && (
            <>
              {!layout.isMobile && (
                <button
                  className="catalogue-nav-btn"
                  style={{ left: 14 }}
                  onClick={goPrev}
                  disabled={!canPrev}
                  title="Previous page"
                >
                  <ChevronLeft size={20} />
                </button>
              )}

              <div
                className="cat-book"
                style={{
                  width: layout.bookW,
                  height: layout.pageH,
                  transform: `scale(${zoom})`,
                }}
              >
                <HTMLFlipBook
                  key={`${layout.pageW}x${layout.pageH}-${layout.isMobile}`}
                  ref={bookRef}
                  width={layout.pageW}
                  height={layout.pageH}
                  size="fixed"
                  minWidth={layout.pageW}
                  maxWidth={layout.pageW}
                  minHeight={layout.pageH}
                  maxHeight={layout.pageH}
                  startPage={idxRef.current}
                  showCover
                  drawShadow
                  maxShadowOpacity={0.35}
                  flippingTime={550}
                  usePortrait
                  startZIndex={0}
                  autoSize={false}
                  mobileScrollSupport={false}
                  clickEventForward={false}
                  useMouseEvents
                  swipeDistance={30}
                  showPageCorners={false}
                  disableFlipByClick={false}
                  className=""
                  style={{}}
                  onFlip={handleFlip}
                  onChangeState={handleState}
                >
                  {pages}
                </HTMLFlipBook>
              </div>

              {!layout.isMobile && (
                <button
                  className="catalogue-nav-btn"
                  style={{ right: 14 }}
                  onClick={goNext}
                  disabled={!canNext}
                  title="Next page"
                >
                  <ChevronRight size={20} />
                </button>
              )}
            </>
          )}
        </div>

        {/* ── Mobile footer controls ── */}
        {ready && isMobile && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 18,
              padding: '10px 0',
              background: '#0D0D0D',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              flexShrink: 0,
            }}
          >
            <button className="catalogue-ctrl-btn" onClick={goPrev} disabled={!canPrev}>
              <ChevronLeft size={16} />
            </button>
            <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>
              {pageLabel} / {numPages}
            </span>
            <button className="catalogue-ctrl-btn" onClick={goNext} disabled={!canNext}>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </>
  )
}
