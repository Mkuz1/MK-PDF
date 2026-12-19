import { useEffect, useRef } from 'preact/hooks';
import { render } from 'preact';
import { AnnotationMode } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { EventBus, PDFFindController, PDFLinkService, PDFViewer, ScrollMode, SpreadMode } from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';
import 'pdfjs-dist/legacy/web/pdf_viewer.css';
import type { DocModel } from '../pdf/doc';
import { color, layout, nightMode, pageIndex, rightToLeft, scale, search, searchResults, tool } from '../app/store';
import { edit } from '../app/actions';
import * as annots from '../pdf/annots';
import { PageOverlay } from './Overlay';

export interface ViewerApi { viewer: PDFViewer; find: PDFFindController; bus: EventBus }
export const viewerApi: { current: ViewerApi | null } = { current: null };

const MARKUP = { highlight: 'Highlight', underline: 'Underline', strikeout: 'StrikeOut' } as const;
const MIN_ZOOM = 0.25, MAX_ZOOM = 8;

/** True when some page text is selected (the markup tools then have something to apply to). */
export function hasPageSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return false;
  const n = sel.getRangeAt(0).commonAncestorContainer;
  return !!(n instanceof Element ? n : n.parentElement)?.closest('.viewer-container');
}

/** Highlights, underlines or strikes through the selected page text with the armed markup tool. */
export async function applyMarkupToSelection() {
  const t = tool.value as keyof typeof MARKUP;
  if (!(t in MARKUP)) return;
  const sel = window.getSelection();
  const api = viewerApi.current;
  if (!sel || sel.isCollapsed || !api) return;
  const byPage = new Map<number, { x: number; y: number; w: number; h: number }[]>();
  for (let r = 0; r < sel.rangeCount; r++) {
    for (const rect of sel.getRangeAt(r).getClientRects()) {
      if (rect.width < 1 || rect.height < 1) continue;
      for (let p = 0; p < api.viewer.pagesCount; p++) {
        const pv = api.viewer.getPageView(p) as unknown as { div: HTMLDivElement; viewport: { convertToPdfPoint(x: number, y: number): number[] } };
        const box = pv?.div?.getBoundingClientRect();
        if (!box || rect.top < box.top || rect.bottom > box.bottom + 2) continue;
        const [x0, y0] = pv.viewport.convertToPdfPoint(rect.left - box.left, rect.bottom - box.top);
        const [x1, y1] = pv.viewport.convertToPdfPoint(rect.right - box.left, rect.top - box.top);
        byPage.set(p, [...(byPage.get(p) ?? []), { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) }]);
      }
    }
  }
  sel.removeAllRanges();
  if (!byPage.size) return;
  await edit(t === 'highlight' ? 'Highlight' : t === 'underline' ? 'Underline' : 'Strikethrough', (d) => {
    for (const [p, rects] of byPage) annots.addMarkup(d, p, mergeLines(rects), MARKUP[t], t === 'highlight' ? color.value : color.value.map((c) => c * 0.8) as never);
  });
}

export function Viewer({ doc }: { doc: DocModel }) {
  const container = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const api = useRef<ViewerApi | null>(null);
  const restore = useRef<{ scale: string | number; top: number; left: number } | null>(null);
  const version = doc.version.value;

  useEffect(() => {
    const bus = new EventBus();
    const link = new PDFLinkService({ eventBus: bus });
    const find = new PDFFindController({ eventBus: bus, linkService: link });
    const viewer = new PDFViewer({
      container: container.current!, viewer: inner.current!, eventBus: bus, linkService: link, findController: find,
      annotationMode: AnnotationMode.ENABLE_FORMS, textLayerMode: 1, removePageBorders: false, maxCanvasPixels: 16_777_216,
    } as never);
    link.setViewer(viewer);
    api.current = { viewer, find, bus };
    viewerApi.current = api.current;
    bus.on('pagesinit', () => {
      const r = restore.current;
      if (r) viewer.currentScale = r.scale as number; else viewer.currentScaleValue = window.innerWidth < 700 ? 'page-width' : 'auto';
      if (r) requestAnimationFrame(() => { container.current!.scrollTop = r.top; container.current!.scrollLeft = r.left; });
    });
    bus.on('pagechanging', (e: { pageNumber: number }) => (pageIndex.value = e.pageNumber - 1));
    bus.on('scalechanging', (e: { scale: number }) => (scale.value = e.scale));
    const attach = (e: { pageNumber: number; source: { div: HTMLDivElement; viewport: unknown } }) => {
      // At high zoom pdf.js also renders a sharper detail view of the visible part; it reports through the page.
      const pv = (e.source?.viewport ? e.source : viewer.getPageView(e.pageNumber - 1)) as unknown as { div: HTMLDivElement; viewport: unknown } | undefined;
      if (!pv?.div || !pv.viewport) return;
      let host = pv.div.querySelector<HTMLDivElement>(':scope > .mk-overlay');
      if (!host) { host = document.createElement('div'); host.className = 'mk-overlay'; pv.div.appendChild(host); }
      render(<PageOverlay doc={doc} page={e.pageNumber - 1} viewport={pv.viewport as never} />, host);
    };
    bus.on('pagerendered', attach);
    bus.on('annotationlayerrendered', attach as never);
    bus.on('updatefindmatchescount', () => collectResults(find));
    const goto = (e: Event) => viewer.scrollPageIntoView({ pageNumber: (e as CustomEvent).detail + 1 });
    window.addEventListener('mkpdf-goto', goto);
    return () => { window.removeEventListener('mkpdf-goto', goto); viewer.setDocument(null as never); viewerApi.current = null; };
  }, [doc]);

  useEffect(() => {
    const a = api.current;
    if (!a || !doc.js) return;
    const c = container.current!;
    restore.current = a.viewer.pdfDocument ? { scale: a.viewer.currentScale, top: c.scrollTop, left: c.scrollLeft } : null;
    a.viewer.setDocument(doc.js);
    (a.viewer as unknown as { linkService: PDFLinkService }).linkService.setDocument(doc.js);
  }, [doc, version]);

  // Highlight / underline / strikethrough the text selection when the mouse is released. On a touch screen the
  // selection handles are dragged after the finger lifts, so there the tool hint's Apply button does it.
  useEffect(() => {
    const onUp = (e: PointerEvent) => { if (e.pointerType !== 'touch') void applyMarkupToSelection(); };
    document.addEventListener('pointerup', onUp);
    return () => document.removeEventListener('pointerup', onUp);
  }, []);

  // Zoom: two-finger pinch (previewed with a transform, drawn sharp on release), double tap, and Ctrl + wheel
  // or a trackpad pinch on a computer. The point under the fingers or the pointer stays put.
  useEffect(() => {
    const c = container.current!, el = inner.current!;
    const viewer = () => api.current?.viewer;
    const clamp = (v: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v));
    const zoomAround = (next: number, cx: number, cy: number) => {
      const v = viewer();
      if (!v?.pagesCount) return;
      const r = c.getBoundingClientRect(), mx = cx - r.left, my = cy - r.top;
      const old = v.currentScale, px = c.scrollLeft + mx, py = c.scrollTop + my;
      next = clamp(next);
      if (Math.abs(next - old) < 0.001) return;
      v.currentScale = next;
      const k = next / old;
      c.scrollLeft = px * k - mx; c.scrollTop = py * k - my;
    };
    let pinch: { d0: number; m0: [number, number]; left: number; top: number; scale: number; k: number; m: [number, number] } | null = null;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const mid = (t: TouchList): [number, number] => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
    let zoomedIn = false;
    let lastTap: { at: number; x: number; y: number } | null = null;
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !viewer()?.pagesCount) return;
      e.preventDefault();
      const r = c.getBoundingClientRect(), m = mid(e.touches);
      pinch = { d0: dist(e.touches), m0: [m[0] - r.left, m[1] - r.top], left: c.scrollLeft, top: c.scrollTop, scale: viewer()!.currentScale, k: 1, m: [m[0] - r.left, m[1] - r.top] };
      lastTap = null;
      // Drawing, dragging and text selection started by the first finger are dropped.
      window.getSelection()?.removeAllRanges();
      window.dispatchEvent(new Event('mk-pinch-start'));
      el.style.transformOrigin = `${pinch.left + pinch.m0[0] - el.offsetLeft}px ${pinch.top + pinch.m0[1] - el.offsetTop}px`;
      el.style.willChange = 'transform';
    };
    const move = (e: TouchEvent) => {
      if (!pinch || e.touches.length < 2) return;
      e.preventDefault();
      const r = c.getBoundingClientRect(), m = mid(e.touches);
      pinch.k = clamp(pinch.scale * (dist(e.touches) / pinch.d0)) / pinch.scale;
      pinch.m = [m[0] - r.left, m[1] - r.top];
      el.style.transform = `translate(${pinch.m[0] - pinch.m0[0]}px, ${pinch.m[1] - pinch.m0[1]}px) scale(${pinch.k})`;
    };
    const end = (e: TouchEvent) => {
      if (pinch) {
        if (e.touches.length >= 2) return;
        const p = pinch;
        pinch = null;
        el.style.transform = ''; el.style.transformOrigin = ''; el.style.willChange = '';
        const v = viewer();
        if (!v || Math.abs(p.k - 1) < 0.01) { c.scrollLeft = p.left - (p.m[0] - p.m0[0]); c.scrollTop = p.top - (p.m[1] - p.m0[1]); return; }
        v.currentScale = p.scale * p.k;
        const k = v.currentScale / p.scale;
        c.scrollLeft = (p.left + p.m0[0]) * k - p.m[0];
        c.scrollTop = (p.top + p.m0[1]) * k - p.m[1];
        zoomedIn = k > 1;
        return;
      }
      // Double tap: zoom in where tapped, or back to the page width.
      if (e.touches.length || e.changedTouches.length !== 1 || !['select', 'hand'].includes(tool.peek())) return;
      const t = e.changedTouches[0], now = Date.now();
      if (lastTap && now - lastTap.at < 320 && Math.hypot(t.clientX - lastTap.x, t.clientY - lastTap.y) < 30) {
        lastTap = null;
        e.preventDefault();
        const v = viewer();
        if (!v) return;
        if (zoomedIn) { v.currentScaleValue = 'page-width'; zoomedIn = false; }
        else { zoomAround(v.currentScale * 2, t.clientX, t.clientY); zoomedIn = true; }
      } else lastTap = { at: now, x: t.clientX, y: t.clientY };
    };
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const v = viewer();
      if (v) zoomAround(v.currentScale * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0025)), e.clientX, e.clientY);
    };
    // Safari's own page zoom gesture.
    const gesture = (e: Event) => e.preventDefault();
    const opts = { capture: true, passive: false } as const;
    c.addEventListener('touchstart', start, opts);
    c.addEventListener('touchmove', move, opts);
    c.addEventListener('touchend', end, opts);
    c.addEventListener('touchcancel', end, opts);
    c.addEventListener('wheel', wheel, { passive: false });
    c.addEventListener('gesturestart', gesture);
    const zoomBy = (ev: Event) => { const v = viewer(); const r = c.getBoundingClientRect(); if (v) zoomAround(v.currentScale * (ev as CustomEvent<number>).detail, r.left + r.width / 2, r.top + r.height / 2); };
    window.addEventListener('mk-zoom', zoomBy);
    return () => {
      c.removeEventListener('touchstart', start, opts); c.removeEventListener('touchmove', move, opts);
      c.removeEventListener('touchend', end, opts); c.removeEventListener('touchcancel', end, opts);
      c.removeEventListener('wheel', wheel); c.removeEventListener('gesturestart', gesture);
      window.removeEventListener('mk-zoom', zoomBy);
    };
  }, [doc]);

  // Page layout: continuous scrolling, one page at a time, or two pages side by side (optionally a cover first).
  const l = layout.value;
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    const apply = () => {
      a.viewer.scrollMode = l === 'single' ? ScrollMode.PAGE : l === 'continuous' ? ScrollMode.VERTICAL : ScrollMode.WRAPPED;
      a.viewer.spreadMode = l === 'two' ? SpreadMode.ODD : l === 'twoCover' ? SpreadMode.EVEN : SpreadMode.NONE;
      if (l !== 'continuous') a.viewer.currentScaleValue = 'page-fit';
    };
    if (a.viewer.pagesCount) apply(); else a.bus.on('pagesinit', apply);
  }, [l, doc, version]);

  // Search box drives pdf.js's find controller.
  const q = search.value;
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    if (!q.trim()) { searchResults.value = []; a.bus.dispatch('findbarclose', { source: null }); return; }
    a.bus.dispatch('find', { source: null, type: '', query: q, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: false, matchDiacritics: false });
  }, [q, version]);

  const hand = tool.value === 'hand';
  return (
    <div ref={container} class={`viewer-container ${hand ? 'hand' : ''} ${nightMode.value ? 'night' : ''} ${rightToLeft.value ? 'rtl-spreads' : ''}`} data-tool={tool.value}
      onPointerDown={hand ? (e) => startPan(e, container.current!) : undefined}>
      <div ref={inner} class="pdfViewer" />
    </div>
  );
}

/** Joins selection rectangles on the same line into one box per line. */
function mergeLines(rects: { x: number; y: number; w: number; h: number }[]) {
  const sorted = [...rects].sort((a, b) => b.y - a.y || a.x - b.x);
  const out: typeof rects = [];
  for (const r of sorted) {
    const l = out[out.length - 1];
    if (l && Math.abs(l.y - r.y) < Math.min(l.h, r.h) * 0.5 && r.x <= l.x + l.w + 3) {
      const x = Math.min(l.x, r.x), y = Math.min(l.y, r.y);
      out[out.length - 1] = { x, y, w: Math.max(l.x + l.w, r.x + r.w) - x, h: Math.max(l.y + l.h, r.y + r.h) - y };
    } else out.push({ ...r });
  }
  return out;
}

function startPan(e: PointerEvent, c: HTMLDivElement) {
  const sx = e.clientX, sy = e.clientY, top = c.scrollTop, left = c.scrollLeft;
  const move = (m: PointerEvent) => { c.scrollTop = top - (m.clientY - sy); c.scrollLeft = left - (m.clientX - sx); };
  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}

function collectResults(find: PDFFindController) {
  const f = find as unknown as { pageMatches: number[][]; _pageContents?: string[]; pageContents?: string[] };
  const contents = f._pageContents ?? f.pageContents ?? [];
  const out: { page: number; text: string; index: number }[] = [];
  (f.pageMatches ?? []).forEach((matches, page) => (matches ?? []).forEach((m, index) => {
    const text = contents[page] ?? '';
    out.push({ page, index, text: text.slice(Math.max(0, m - 30), m + 50).replace(/\s+/g, ' ') });
  }));
  searchResults.value = out.slice(0, 500);
}
