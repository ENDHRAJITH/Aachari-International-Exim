 'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { BookOpen, Download, ArrowRight } from 'lucide-react'

const CATALOGUE_PDF = '/catalogue.pdf'

// Single import function → used by dynamic() AND by the preloader (same chunk)
const loadViewer = () => import('@/components/catalogue/CatalogueViewer')

function ViewerLoading() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1001,
        background: 'rgba(0,0,0,0.88)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'rgba(255,255,255,0.4)',
        fontSize: 13,
        letterSpacing: '0.06em',
      }}
    >
      Opening catalogue…
    </div>
  )
}

// SSR false — pdfjs uses DOMMatrix which is browser-only
const CatalogueViewer = dynamic(loadViewer, { ssr: false, loading: ViewerLoading })

export default function CataloguePageClient() {
  const [viewerOpen, setViewerOpen] = useState(false)
  const warmed = useRef(false)

  // Download viewer JS + parse PDF + render first pages BEFORE the click
  const warmUp = useCallback(() => {
    if (warmed.current) return
    warmed.current = true
    loadViewer().then((m) => m.preloadCatalogue(CATALOGUE_PDF))
  }, [])

  // Idle warm-up (skipped on data-saver connections)
  useEffect(() => {
    const conn = (navigator as any).connection
    if (conn?.saveData) return
    const t = setTimeout(warmUp, 2000)
    return () => clearTimeout(t)
  }, [warmUp])

  const openViewer = useCallback(() => setViewerOpen(true), [])
  const closeViewer = useCallback(() => setViewerOpen(false), [])

  return (
    <>
      <style>{`
        .cat-hero {
          box-sizing: border-box;
          min-height: 100vh;
          min-height: 100svh;
          padding: 100px 24px 48px;
          background: linear-gradient(160deg, #0D0D0D 0%, #1A0C04 50%, #0D0D0D 100%);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
        }
        .cat-hero::before {
          content: '';
          position: absolute;
          inset: 0;
          pointer-events: none;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E");
        }
        .cat-hero::after {
          content: '';
          position: absolute;
          top: 30%;
          left: 50%;
          width: 500px;
          height: 300px;
          transform: translate(-50%, -50%);
          pointer-events: none;
          background: radial-gradient(ellipse, rgba(255,120,40,0.07) 0%, transparent 70%);
        }
        .cat-content {
          position: relative;
          z-index: 2;
          text-align: center;
          max-width: 580px;
        }
        .cat-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 5px 14px;
          border-radius: 20px;
          border: 1px solid rgba(255,140,60,0.25);
          background: rgba(255,140,60,0.06);
          color: #FF9A50;
          font-size: 11px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          margin-bottom: 28px;
        }
        .cat-title {
          font-size: clamp(2.4rem, 5vw, 3.6rem);
          font-weight: 700;
          color: #fff;
          line-height: 1.1;
          margin: 0 0 20px;
          letter-spacing: -0.02em;
        }
        .cat-title span {
          background: linear-gradient(90deg, #FF8C3A, #FFB86C);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .cat-desc {
          font-size: 16px;
          color: rgba(255,255,255,0.45);
          line-height: 1.7;
          margin: 0 0 40px;
        }
        .cat-actions {
          display: flex;
          gap: 14px;
          justify-content: center;
          flex-wrap: wrap;
        }
        .cat-btn-primary,
        .cat-btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          padding: 14px 28px;
          border-radius: 12px;
          font-size: 15px;
          cursor: pointer;
        }
        .cat-btn-primary {
          border: none;
          background: linear-gradient(135deg, #FF8C3A 0%, #C0440A 100%);
          color: #fff;
          font-weight: 600;
          letter-spacing: 0.01em;
          box-shadow: 0 8px 32px rgba(255,100,40,0.25);
          transition: transform 0.15s, box-shadow 0.15s;
        }
        .cat-btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 40px rgba(255,100,40,0.35);
        }
        .cat-btn-secondary {
          border: 1px solid rgba(255,255,255,0.12);
          background: rgba(255,255,255,0.04);
          color: rgba(255,255,255,0.7);
          font-weight: 500;
          text-decoration: none;
          transition: border-color 0.15s, background 0.15s;
        }
        .cat-btn-secondary:hover {
          border-color: rgba(255,255,255,0.25);
          background: rgba(255,255,255,0.08);
        }
      `}</style>

      <main className="cat-hero">
        <div className="cat-content">
          <div className="cat-eyebrow">
            <BookOpen size={11} />
            2026 Edition
          </div>

          <h1 className="cat-title">
            Export <span>Catalogue</span>
          </h1>

          <p className="cat-desc">
            Browse our complete range of premium Indian products with full specs, HSN codes,
            and certifications — built for international buyers.
          </p>

          <div className="cat-actions">
            <button
              className="cat-btn-primary"
              onClick={openViewer}
              onMouseEnter={warmUp}
              onFocus={warmUp}
              onTouchStart={warmUp}
            >
              <BookOpen size={16} />
              View Catalogue
              <ArrowRight size={15} />
            </button>

            <a href={CATALOGUE_PDF} download className="cat-btn-secondary">
              <Download size={16} />
              Download PDF
            </a>
          </div>
        </div>
      </main>

      {viewerOpen && (
        <CatalogueViewer
          fileUrl={CATALOGUE_PDF}
          name="Aachari International — Export Catalogue 2026"
          onClose={closeViewer}
        />
      )}
    </>
  )
}
