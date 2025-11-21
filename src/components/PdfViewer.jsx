import React, { useRef, useState, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import HighlighterOverlay from './HighlighterOverlay';

/*
  Optimized PdfViewer:
  - Renders all pages once (no duplicate re-renders)
  - Measures page DOM sizes in a single effect after render
  - Uses width prop on <Page> for crisp rendering
  - Safely initializes ES module worker (.mjs) with fallback
  - Uses local uploaded file path from conversation history
*/

// Try to use module worker from public (you should have copied pdf.worker.mjs into public/)
const workerUrl = `${process.env.PUBLIC_URL}/pdf.worker.mjs`;
let workerCreated = false;
try {
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  // try creating module worker; if environment forbids this it will throw
  const w = new Worker(workerUrl, { type: 'module' });
  pdfjs.GlobalWorkerOptions.workerPort = w;
  workerCreated = true;
  console.info('[pdf] module worker created from', workerUrl);
} catch (err) {
  // fallback: keep workerSrc (pdfjs may use this in some environments)
  console.warn('[pdf] module worker create failed — falling back to workerSrc. Error:', err);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  workerCreated = false;
}

// Use the uploaded local path (will be transformed by your environment)
const PDF_URL = process.env.PUBLIC_URL+'/assets/Report.pdf';

export default function PdfViewer({ highlightId }) {
  const containerRef = useRef(null);

  // document / rendering state
  const [numPages, setNumPages] = useState(null);
  const [docError, setDocError] = useState(null);

  // UI state
  const [scale, setScale] = useState(1.0); // zoom multiplier (affects rendered width)
  const [enableTextLayer, setEnableTextLayer] = useState(false); // Start with false to avoid double render

  // measured base width of the container (logical pixels)
  const [pageBaseWidth, setPageBaseWidth] = useState(800);

  // measured page dimensions after render: {1: {width,height}, 2: {...}, ...}
  const [pageDims, setPageDims] = useState({});

  // highlight map for pages 3, 5, and 15
  const HIGHLIGHT_MAP = React.useMemo(() => ({
    3: {
      'page-3': { 
        searchText: 'EBITDA increase',
        topPct: 0.85, leftPct: 0.055, widthPct: 0.45, heightPct: 0.03 
      }
    },
    5: {
      'page-5': { 
        searchText: 'EBITDA rise',
        topPct: 0.30, leftPct: 0.08, widthPct: 0.85, heightPct: 0.03 
      }
    },
    15: {
      'gain-on-sale': { 
        topPct: 0.365, leftPct: 0.055, widthPct: 0.42, heightPct: 0.018 
      }
    }
  }), []);

  // Function to find text position in the text layer
  const findTextPosition = React.useCallback((pageNumber, searchText) => {
    const textLayer = document.querySelector(`.page_wrapper_${pageNumber} .react-pdf__Page__textContent`);
    if (!textLayer || !pageDims[pageNumber]) return null;

    const spans = textLayer.querySelectorAll('span');
    for (let span of spans) {
      if (span.textContent.includes(searchText)) {
        const spanRect = span.getBoundingClientRect();
        const pageRect = textLayer.getBoundingClientRect();
        
        const topPct = (spanRect.top - pageRect.top) / pageRect.height;
        const leftPct = (spanRect.left - pageRect.left) / pageRect.width;
        const widthPct = spanRect.width / pageRect.width;
        const heightPct = spanRect.height / pageRect.height;

        return { topPct, leftPct, widthPct, heightPct };
      }
    }
    return null;
  }, [pageDims]);

  // Update highlight positions based on text search when text layer is ready
  const [dynamicHighlights, setDynamicHighlights] = useState({});

  useEffect(() => {
    if (!enableTextLayer || !numPages || Object.keys(pageDims).length === 0) return;

    const timer = setTimeout(() => {
      const newHighlights = {};
      
      Object.entries(HIGHLIGHT_MAP).forEach(([page, highlights]) => {
        newHighlights[page] = {};
        Object.entries(highlights).forEach(([id, region]) => {
          if (region.searchText) {
            const found = findTextPosition(parseInt(page), region.searchText);
            newHighlights[page][id] = found || region;
          } else {
            newHighlights[page][id] = region;
          }
        });
      });

      setDynamicHighlights(newHighlights);
    }, 1000); // Wait for text layer to render

    return () => clearTimeout(timer);
  }, [enableTextLayer, numPages, pageDims, HIGHLIGHT_MAP, findTextPosition]);

  // Use dynamic highlights if available, otherwise fall back to static map
  const activeHighlightMap = Object.keys(dynamicHighlights).length > 0 ? dynamicHighlights : HIGHLIGHT_MAP;

  // Measure the container width (used to compute Page width)
  useEffect(() => {
    function measureBase() {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      // use logical width (CSS pixels)
      setPageBaseWidth(Math.max(200, Math.floor(rect.width)));
    }
    measureBase();
    window.addEventListener('resize', measureBase);
    return () => window.removeEventListener('resize', measureBase);
  }, []);

  // Document lifecycle handlers
  function onDocumentLoadSuccess({ numPages }) {
    console.info('[pdf] document loaded, pages:', numPages);
    setDocError(null);
    setPageDims({});
    setNumPages(numPages);
    
    // Auto-enable text layer after initial render to prevent double rendering
    setTimeout(() => {
      if (workerCreated) {
        setEnableTextLayer(true);
      }
    }, 100);
  }
  function onDocumentLoadError(err) {
    console.error('[pdf] document load error:', err);
    setDocError(err?.message || String(err));
  }
  function onSourceError(err) {
    console.error('[pdf] source error:', err);
    setDocError(err?.message || String(err));
  }

  // Try to create worker on a short retry if not created earlier (best-effort)
  useEffect(() => {
    if (workerCreated) return;
    const t = setTimeout(() => {
      try {
        const w = new Worker(workerUrl, { type: 'module' });
        pdfjs.GlobalWorkerOptions.workerPort = w;
        setEnableTextLayer(true);
        console.info('[pdf] worker created on retry');
      } catch (e) {
        console.warn('[pdf] worker still unavailable on retry', e);
        setEnableTextLayer(false);
      }
    }, 500);
    return () => clearTimeout(t);
  }, []);

  // If text-layer runtime error occurs (sendWithStream), disable text layer to avoid crash
  useEffect(() => {
    function onGlobalError(e) {
      const msg = (e && (e.message || e.reason)) || '';
      if (msg && msg.toLowerCase().includes('sendwithstream')) {
        console.warn('[pdf] text-layer failing, disabling text layer to avoid crash:', msg);
        setEnableTextLayer(false);
      }
    }
    window.addEventListener('error', onGlobalError);
    return () => window.removeEventListener('error', onGlobalError);
  }, []);

  // After pages render, measure each page's DOM size ONCE and store them.
  // This avoids per-page state updates during render and prevents double rendering.
  // Also re-measure when highlightId changes to ensure dimensions are available.
  useEffect(() => {
    if (!numPages) return;

    // Use double requestAnimationFrame to ensure DOM is fully painted
    let cancelled = false;
    const measure = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelled) return;
          const dims = {};
          for (let p = 1; p <= numPages; p += 1) {
            const wrapper = document.querySelector(`.page_wrapper_${p}`);
            if (wrapper) {
              const rect = wrapper.getBoundingClientRect();
              dims[p] = { width: rect.width, height: rect.height };
            }
          }
          // Only update if we have measurements and they differ from current state
          setPageDims(prev => {
            if (Object.keys(dims).length === 0) return prev;
            const prevStr = JSON.stringify(prev);
            const newStr = JSON.stringify(dims);
            if (prevStr === newStr) return prev;
            return dims;
          });
        });
      });
    };

    measure();

    return () => {
      cancelled = true;
    };
  }, [numPages, scale, highlightId]);

  // computed render width for <Page>. Passing width yields crisp, full rendering.
  const pageRenderWidth = Math.max(200, Math.floor(pageBaseWidth * scale));

  // build page list
  const pages = numPages ? Array.from({ length: numPages }, (_, i) => i + 1) : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
        <button onClick={() => setScale(s => Math.max(0.3, +(s - 0.1).toFixed(2)))}>-</button>
        <span>Zoom: {Math.round(scale * 100)}%</span>
        <button onClick={() => setScale(s => Math.min(3.0, +(s + 0.1).toFixed(2)))}>+</button>

        <button onClick={() => setEnableTextLayer(v => !v)} style={{ marginLeft: 12 }}>
          Toggle text layer
        </button>

        <div style={{ marginLeft: 'auto', fontSize: 12, color: '#666' }}>
          {enableTextLayer ? 'Text layer: enabled' : 'Text layer: disabled'}
        </div>
      </div>

      <div ref={containerRef} className="pdf-viewer" style={{ overflow: 'auto', padding: 12, position: 'relative', flex: 1 }}
        onClick={(e) => {
          // Helper: click on a page to get coordinates for highlighting
          const target = e.target.closest('.page_wrapper_1, .page_wrapper_2, .page_wrapper_3, .page_wrapper_4, .page_wrapper_5, .page_wrapper_6, .page_wrapper_7, .page_wrapper_8, .page_wrapper_9, .page_wrapper_10, .page_wrapper_11, .page_wrapper_12, .page_wrapper_13, .page_wrapper_14, .page_wrapper_15, .page_wrapper_16, .page_wrapper_17, .page_wrapper_18, .page_wrapper_19, .page_wrapper_20');
          if (target) {
            const rect = target.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const leftPct = (x / rect.width).toFixed(3);
            const topPct = (y / rect.height).toFixed(3);
            console.log(`Click position: { topPct: ${topPct}, leftPct: ${leftPct}, widthPct: 0.42, heightPct: 0.018 }`);
          }
        }}
      >
        <Document
          file={PDF_URL}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={onDocumentLoadError}
          onSourceError={onSourceError}
          loading={<div style={{ padding: 20 }}>Loading PDF…</div>}
        >
          {pages.map((p) => {
            const hasHighlight = highlightId && activeHighlightMap[p]?.[highlightId] && pageDims[p];
            return (
              <div
                key={p}
                className={`page_wrapper_${p}`}
                style={{
                  position: 'relative',
                  marginBottom: 20,
                  display: 'flex',
                  justifyContent: 'center'
                }}
              >
                <Page
                  pageNumber={p}
                  width={pageRenderWidth}
                  renderAnnotationLayer={false}
                  renderTextLayer={enableTextLayer}
                  loading={<div style={{ padding: 8 }}>Loading page {p}…</div>}
                />

                {/* highlight overlay for this page (if mapping present and measurement available) */}
                {hasHighlight && (
                  <div style={{ position: 'absolute', top: 0, left: 0, width: pageDims[p].width + 'px', height: pageDims[p].height + 'px', pointerEvents: 'none' }}>
                    <HighlighterOverlay dims={{ width: pageDims[p].width, height: pageDims[p].height }} region={activeHighlightMap[p][highlightId]} />
                  </div>
                )}
              </div>
            );
          })}
        </Document>

        {docError && (
          <div style={{ position: 'absolute', left: 16, top: 16, background: '#ffd', padding: 10, border: '1px solid #cc9', zIndex: 9999 }}>
            <strong>PDF Error:</strong>
            <div style={{ fontSize: 12, marginTop: 4 }}>{String(docError)}</div>
            <div style={{ marginTop: 6, fontSize: 12 }}>Check console & Network tab for more details.</div>
          </div>
        )}
      </div>

      <style>{`
        /* ensure canvas fills wrapper and is crisp */
        .react-pdf__Page canvas {
          width: 100% !important;
          height: auto !important;
          image-rendering: -webkit-optimize-contrast;
        }
        /* text layer above canvas */
        .react-pdf__Page__textContent {
          z-index: 3;
        }
        .react-pdf__Page canvas {
          z-index: 1;
        }
      `}</style>
    </div>
  );
}
