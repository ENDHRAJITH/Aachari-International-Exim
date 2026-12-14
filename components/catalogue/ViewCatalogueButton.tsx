'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { BookOpen } from 'lucide-react'

const CATALOGUE_PDF = '/catalogue.pdf'

// One import function for dynamic() and the warm-up, so both share a chunk.
const loadViewer = () => import('./CatalogueViewer')

const CatalogueViewer = dynamic(loadViewer, {
  ssr: false,
  loading: () => (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1001, background: 'rgba(0,0,0,0.88)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'rgba(255,255,255,0.5)', fontSize: 13, letterSpacing: '0.06em',
      }}
    >
      Opening catalogue…
    </div>
  ),
})

/** "View as Book" — opens the flipbook viewer. Supports deep links:
 *  /catalogue?view=book opens it straight away (handy for WhatsApp/email). */
export default function ViewCatalogueButton() {
  const [open, setOpen] = useState(false)
  const warmed = useRef(false)

  const warmUp = useCallback(() => {
    if (warmed.current) return
    warmed.current = true
    loadViewer().then((m) => m.preloadCatalogue(CATALOGUE_PDF)).catch(() => {})
  }, [])

  const openViewer = useCallback(() => {
    setOpen(true)
    const url = new URL(window.location.href)
    if (url.searchParams.get('view') !== 'book') {
      url.searchParams.set('view', 'book')
      // History entry → the phone's back button closes the book instead of leaving the page
      window.history.pushState({ catalogueBook: true }, '', url)
    }
  }, [])

  const closeViewer = useCallback(() => {
    setOpen(false)
    const url = new URL(window.location.href)
    if (url.searchParams.get('view') === 'book') {
      if (window.history.state?.catalogueBook) window.history.back()
      else {
        url.searchParams.delete('view')
        window.history.replaceState(null, '', url)
      }
    }
  }, [])

  useEffect(() => {
    const onPop = () => setOpen(new URLSearchParams(window.location.search).get('view') === 'book')
    window.addEventListener('popstate', onPop)
    // Deep link (?view=book): open after mount (URL isn't known during SSR)
    const t0 = setTimeout(onPop, 0)

    // Idle warm-up (skipped on data-saver connections)
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    const t = conn?.saveData ? undefined : setTimeout(warmUp, 2500)
    return () => {
      window.removeEventListener('popstate', onPop)
      clearTimeout(t0)
      if (t) clearTimeout(t)
    }
  }, [warmUp])

  return (
    <>
      <button
        type="button"
        onClick={openViewer}
        onMouseEnter={warmUp}
        onFocus={warmUp}
        onTouchStart={warmUp}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold tracking-wider uppercase transition-all shadow-sm hover:shadow-md hover:scale-[1.02] active:scale-95 cursor-pointer"
        style={{ background: '#3A2E1E', color: '#EDE4CC', fontFamily: 'var(--font-plex-mono)' }}
      >
        <BookOpen size={15} />
        View as Book
      </button>

      {open && (
        <CatalogueViewer
          fileUrl={CATALOGUE_PDF}
          name="Aachari International — Export Catalogue 2026"
          onClose={closeViewer}
        />
      )}
    </>
  )
}
