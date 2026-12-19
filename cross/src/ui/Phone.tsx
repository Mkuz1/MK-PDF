// The phone layout: a slim top bar, a labelled tab bar at the bottom, a markup tray, a hint for the armed tool
// and a page counter. Computers and wide tablets keep the toolbar, sidebar and tools panel.
import { useEffect, useState } from 'preact/hooks';
import {
  TOOL_INFO, Tool, active, activeId, closeDocument, color, docs, lineWidth, organizing, pageIndex, panel, placing, prompt, readingView,
  saveActive, showPanel, showSidebar, sidebarMode, tool, tray,
} from '../app/store';
import * as actions from '../app/actions';
import { platform } from '../app/platform';
import { Icon } from './icons';
import { applyMarkupToSelection, hasPageSelection } from './Viewer';

const MARKUP_TOOLS: Tool[] = ['highlight', 'underline', 'strikeout', 'ink', 'note', 'text', 'rect', 'oval', 'line', 'arrow', 'eraser'];
const SELECTION_TOOLS = new Set<Tool>(['highlight', 'underline', 'strikeout']);
const COLOURS: [string, [number, number, number]][] = [
  ['Yellow', [1, 0.84, 0.1]], ['Green', [0.3, 0.85, 0.4]], ['Blue', [0.25, 0.55, 1]], ['Pink', [1, 0.35, 0.6]], ['Red', [0.9, 0.15, 0.15]], ['Black', [0, 0, 0]],
];
const css = (c: number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;

const HINTS: Partial<Record<Tool, string>> = {
  editContent: 'Tap a paragraph to edit it. Double-tap empty space to add text.',
  highlight: 'Select text, then tap Apply.', underline: 'Select text, then tap Apply.', strikeout: 'Select text, then tap Apply.',
  ink: 'Draw with one finger. Pinch with two to zoom.', note: 'Tap where the note goes.', text: 'Tap where the text goes.',
  rect: 'Drag to draw.', oval: 'Drag to draw.', line: 'Drag to draw.', arrow: 'Drag to draw.', eraser: 'Tap a mark or comment to delete it.',
  stamp: 'Tap the page where it goes.', check: 'Tap to place.', cross: 'Tap to place.', dot: 'Tap to place.', date: 'Tap to place the date.',
  whiteout: 'Drag over what to cover.', retype: 'Drag over the text to replace.', redact: 'Drag over what to remove.', link: 'Drag over the link area.',
  crop: 'Drag the area to keep.', textField: 'Drag to place the field.', checkbox: 'Tap to place the checkbox.', dropdown: 'Drag to place the dropdown.',
  exportArea: 'Drag over the area to export.', hand: 'Drag to move around.',
};

/** Closes every phone sheet, then runs `open` (the tabs are exclusive: one sheet at a time). */
function only(open?: () => void) {
  showPanel.value = false; showSidebar.value = false; tray.value = false; organizing.value = false;
  open?.();
}

export function PhoneTopBar() {
  const d = active.value!;
  void d.version.value;
  const [menu, setMenu] = useState(false);
  const n = d.js?.numPages ?? 0;
  const pick = (run: () => void) => () => { setMenu(false); run(); };
  return (
    <header class="ptop glass">
      <button class="icon-btn big" title="Home" aria-label="Home" onClick={() => (activeId.value = null)}><Icon name="prev" size={22} /></button>
      <button class="ptitle" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
        <span class="ptitle-name">{d.dirty.value ? '● ' : ''}{d.name}</span>
        <small class="muted">{n} {n === 1 ? 'page' : 'pages'}{docs.value.length > 1 ? ` · ${docs.value.length} open` : ''}</small>
      </button>
      <button class="icon-btn big" title={d.canUndo ? `Undo ${d.undoLabel}` : 'Undo'} disabled={!d.canUndo} onClick={actions.undo}><Icon name="undo" size={20} /></button>
      <button class="icon-btn big" title={d.canRedo ? `Redo ${d.redoLabel}` : 'Redo'} disabled={!d.canRedo} onClick={actions.redo}><Icon name="redo" size={20} /></button>
      <button class="icon-btn big" title="Reading view" onClick={() => (readingView.value = true)}><Icon name="reflow" size={20} /></button>
      <button class="icon-btn big" title="Save" onClick={() => saveActive(false)}><Icon name="save" size={20} /></button>
      <button class={`icon-btn big ${menu ? 'on' : ''}`} title="More" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name="more" size={20} /></button>
      {menu && (
        <>
          <div class="pmenu-scrim" onClick={() => setMenu(false)} />
          <div class="pmenu glass" role="menu">
            {docs.value.length > 1 && <>
              <small class="pmenu-head">Open documents</small>
              {docs.value.map((x) => (
                <div key={x.id} class={`pmenu-doc ${x.id === d.id ? 'on' : ''}`}>
                  <button role="menuitem" onClick={pick(() => (activeId.value = x.id))}>{x.dirty.value ? '● ' : ''}{x.name}</button>
                  <button class="icon-btn" title={`Close ${x.name}`} onClick={() => closeDocument(x.id)}><Icon name="x" size={16} /></button>
                </div>
              ))}
              <hr />
            </>}
            {platform.share && <button role="menuitem" onClick={pick(actions.shareActive)}><Icon name="share" />Share</button>}
            <button role="menuitem" onClick={pick(() => saveActive(true))}><Icon name="download" />Save a copy</button>
            <button role="menuitem" onClick={pick(() => only(() => { sidebarMode.value = 'search'; showSidebar.value = true; }))}><Icon name="search" />Search</button>
            <button role="menuitem" onClick={pick(() => only(() => { sidebarMode.value = 'outline'; showSidebar.value = true; }))}><Icon name="bookmark" />Bookmarks</button>
            <button role="menuitem" onClick={pick(() => only(() => { sidebarMode.value = 'comments'; showSidebar.value = true; }))}><Icon name="comment" />Comments</button>
            <button role="menuitem" onClick={pick(() => only(() => { organizing.value = true; panel.value = 'organize'; }))}><Icon name="grid" />Organize pages</button>
            <button role="menuitem" onClick={pick(actions.enterReadMode)}><Icon name="read" />Read mode</button>
            <hr />
            <button role="menuitem" onClick={pick(actions.openFiles)}><Icon name="open" />Open another file</button>
            <button role="menuitem" onClick={pick(() => closeDocument(d.id))}><Icon name="x" />Close document</button>
          </div>
        </>
      )}
    </header>
  );
}

export function PhoneTabBar() {
  const t = tool.value;
  const markupOn = tray.value || (MARKUP_TOOLS.includes(t) && !showPanel.value);
  const tabs: { id: string; label: string; name?: string; icon: string; on: boolean; run: () => void }[] = [
    { id: 'pages', label: 'Pages', icon: 'grid', on: showSidebar.value || organizing.value,
      run: () => (showSidebar.value || organizing.value ? only() : only(() => { sidebarMode.value = 'thumbs'; showSidebar.value = true; })) },
    { id: 'edit', label: 'Edit', name: 'Edit Text & Images', icon: 'textcursor', on: t === 'editContent' && !showPanel.value,
      run: () => only(() => (tool.value = t === 'editContent' ? 'select' : 'editContent')) },
    { id: 'markup', label: 'Markup', icon: 'highlighter', on: markupOn,
      run: () => { const open = !tray.value; only(() => { tray.value = open; if (!open && MARKUP_TOOLS.includes(t)) tool.value = 'select'; }); } },
    { id: 'sign', label: 'Sign', name: 'Fill & Sign', icon: 'sign', on: showPanel.value && panel.value === 'sign',
      run: () => (showPanel.value && panel.value === 'sign' ? only() : only(() => { panel.value = 'sign'; showPanel.value = true; })) },
    { id: 'tools', label: 'Tools', name: 'All tools', icon: 'panel', on: showPanel.value && panel.value !== 'sign',
      run: () => (showPanel.value && panel.value !== 'sign' ? only() : only(() => { if (panel.value === 'sign') panel.value = 'edit'; showPanel.value = true; })) },
  ];
  return (
    <nav class="ptabs glass" aria-label="Tools">
      {tabs.map((x) => (
        <button key={x.id} class={`ptab ${x.on ? 'on' : ''}`} aria-label={x.name} aria-pressed={x.on} onClick={x.run}>
          <Icon name={x.icon} size={22} /><span>{x.label}</span>
        </button>
      ))}
    </nav>
  );
}

export function MarkupTray() {
  if (!tray.value) return null;
  const t = tool.value;
  return (
    <div class="ptray glass" role="toolbar" aria-label="Markup">
      <div class="ptray-tools">
        {MARKUP_TOOLS.map((x) => (
          <button key={x} class={`ptool ${t === x ? 'on' : ''}`} title={TOOL_INFO[x].title} aria-pressed={t === x}
            onClick={() => { tool.value = t === x ? 'select' : x; }}>
            <Icon name={TOOL_INFO[x].icon} size={20} /><span>{TOOL_INFO[x].title.replace('Strikethrough', 'Strike').replace('Sticky Note', 'Note').replace('Add Text', 'Text')}</span>
          </button>
        ))}
      </div>
      <div class="ptray-style">
        {COLOURS.map(([name, c]) => (
          <button key={name} class={`swatch ${color.value.join() === c.join() ? 'on' : ''}`} title={name} aria-label={name} aria-pressed={color.value.join() === c.join()}
            style={{ background: css(c) }} onClick={() => (color.value = c)} />
        ))}
        <label class="ptray-width">
          <span class="sr-only">Line width</span>
          <input type="range" min="0.5" max="12" step="0.5" value={lineWidth.value} aria-label="Line width" onInput={(e) => (lineWidth.value = Number((e.target as HTMLInputElement).value))} />
        </label>
      </div>
    </div>
  );
}

/** What the armed tool does, with Done (and Apply for the text markup tools while text is selected). */
export function ToolHint() {
  const t = tool.value;
  const [selected, setSelected] = useState(false);
  useEffect(() => {
    const on = () => setSelected(hasPageSelection());
    document.addEventListener('selectionchange', on);
    return () => document.removeEventListener('selectionchange', on);
  }, []);
  if (t === 'select' || showPanel.value || showSidebar.value) return null;
  const hint = t === 'stamp' && !placing.value ? 'Pick a signature or stamp first.' : HINTS[t];
  return (
    <div class="phint glass" role="status">
      <Icon name={TOOL_INFO[t].icon} size={18} />
      <span class="phint-text"><b>{TOOL_INFO[t].title}</b>{hint && <small>{hint}</small>}</span>
      {SELECTION_TOOLS.has(t) && selected && <button class="glass-btn prominent small" onClick={() => void applyMarkupToSelection()}>Apply</button>}
      {t === 'editContent' && <button class="glass-btn small" onClick={() => only(() => { panel.value = 'edit'; showPanel.value = true; })}>More</button>}
      <button class="glass-btn small" onClick={() => { tool.value = 'select'; placing.value = null; }}>Done</button>
    </div>
  );
}

/** Page counter over the page; tapping it jumps to a page. */
export function PagePill() {
  const d = active.value!;
  // Full strength while the pages move, faded 2.5 s after they stop.
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer = 0;
    const wake = () => { setIdle(false); clearTimeout(timer); timer = window.setTimeout(() => setIdle(true), 2500); };
    wake();
    document.addEventListener('scroll', wake, true);
    return () => { clearTimeout(timer); document.removeEventListener('scroll', wake, true); };
  }, []);
  const n = d.js?.numPages ?? 0;
  if (!n) return null;
  const jump = async () => {
    const v = await prompt('Go to page', String(pageIndex.value + 1), `Page number (1 to ${n})`);
    const want = Math.round(Number(v));
    if (v !== null && Number.isFinite(want) && want >= 1) actions.goTo(Math.min(n, want) - 1);
  };
  const zoom = (f: number) => window.dispatchEvent(new CustomEvent('mk-zoom', { detail: f }));
  return (
    <div class={`ppill glass ${idle ? 'idle' : ''}`}>
      <button class="icon-btn" title="Zoom out" onClick={() => zoom(1 / 1.25)}><Icon name="zoomout" size={16} /></button>
      <button class="ppill-page" title="Go to page" onClick={jump}>{pageIndex.value + 1} / {n}</button>
      <button class="icon-btn" title="Zoom in" onClick={() => zoom(1.25)}><Icon name="zoomin" size={16} /></button>
    </div>
  );
}
