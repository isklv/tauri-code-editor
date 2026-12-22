import './style.css';

import * as api from './api.js';
import { askConfirm, askFolder, askFilePath, askLinkAction, askText, showInfo } from './dialog.js';
import { showMenu } from './contextmenu.js';
import { openPalette } from './palette.js';
import { createDiffEditor, createEditor, createModel, fixAndroidComposition, monaco, setupCompletions } from './editor.js';
import { FileTree } from './filetree.js';
import { TerminalPanel } from './terminal.js';
import { GitPanel } from './gitpanel.js';
import { getFileIconHtml, SVG_ICONS } from './icons.js';
import { setupLsp } from './lsp.js';
import { renderMarkdown } from './markdown.js';
import { AI_API_PROVIDERS, AI_CLI_PRESETS } from './ai_presets.js';
import { showOpenTerminalTabDialog, showProxyManagerModal } from './proxymanager.js';

// ── Layout ──

document.getElementById('app').innerHTML = `
  <div class="workbench">
    <!-- Desktop Activity Bar (VS Code style left rail) -->
    <nav class="activity-bar" id="activity-bar">
      <div class="activity-top">
        <button class="activity-item active" id="act-explorer" data-view="explorer" title="Explorer (Ctrl+Shift+E)">
          ${SVG_ICONS.explorer}
        </button>
        <button class="activity-item" id="act-search" data-view="search" title="Search Files (Ctrl+Shift+F)">
          ${SVG_ICONS.search}
        </button>
        <button class="activity-item" id="act-git" data-view="git" title="Source Control & GitHub (Ctrl+Shift+G)">
          ${SVG_ICONS.git}
          <span class="activity-badge" id="git-badge" style="display:none">0</span>
        </button>
      </div>
      <div class="activity-bottom">
        <button class="activity-item" id="act-terminal" title="Toggle Terminal (Ctrl+\`)">
          ${SVG_ICONS.terminal}
        </button>
        <button class="activity-item" id="act-github" title="GitHub & Account">
          ${SVG_ICONS.github}
        </button>
      </div>
    </nav>

    <!-- Sidebar with multiple views -->
    <aside class="sidebar" id="sidebar">
      <!-- Explorer View -->
      <div class="sidebar-view" id="view-explorer">
        <div class="sidebar-header">
          <span class="title" id="root-name">Explorer</span>
          <button class="icon-button" id="btn-up" title="Go to parent folder">${SVG_ICONS.arrowUp}</button>
          <button class="icon-button" id="btn-open-file-sidebar" title="Open file (Ctrl+O)">${SVG_ICONS.filePlus}</button>
          <button class="icon-button" id="btn-new-file" title="New file">${SVG_ICONS.plus}</button>
          <button class="icon-button" id="btn-refresh" title="Refresh">${SVG_ICONS.refresh}</button>
        </div>
        <div class="sidebar-path" id="root-path"></div>
        <div class="file-tree" id="file-tree"></div>
      </div>

      <!-- Search View -->
      <div class="sidebar-view" id="view-search" style="display:none;">
        <div class="sidebar-header">
          <span class="title">Search Files</span>
          <button class="icon-button" id="btn-refresh-search" title="Clear search">${SVG_ICONS.close}</button>
        </div>
        <div class="search-panel">
          <input type="text" class="search-input" id="search-query" placeholder="Type filename to search..." />
          <div class="search-results" id="search-results">
            <div style="padding:12px; color:var(--fg-dim); text-align:center;">Type a query above to search files</div>
          </div>
        </div>
      </div>

      <!-- Source Control / Git View -->
      <div class="sidebar-view" id="view-git" style="display:none;">
        <div class="sidebar-header">
          <span class="title">Source Control</span>
        </div>
        <div class="git-panel-host" id="git-panel-host"></div>
      </div>
    </aside>

    <div class="resizer-v" id="resizer-sidebar"></div>
    <div class="scrim" id="scrim"></div>

    <main class="main">
      <!-- Sleek Modern Header / Command Bar -->
      <header class="topbar" id="topbar">
        <div class="topbar-left">
          <button class="icon-button topbar-btn" id="btn-menu" title="Toggle Sidebar (Ctrl+B)">
            ${SVG_ICONS.menu}
          </button>
          <span class="topbar-brand" title="Geko - Code on the go" style="display:inline-flex;align-items:center;margin:0 2px;cursor:default;">
            ${SVG_ICONS.geko}
          </span>
          <button class="topbar-workspace-btn" id="btn-open" title="Open folder">
            <span class="topbar-ws-icon">${SVG_ICONS.folder}</span>
            <span class="topbar-ws-title" id="topbar-root-name">Open Folder</span>
            <span class="topbar-ws-chevron">${SVG_ICONS.chevronDown}</span>
          </button>
        </div>

        <div class="topbar-center">
          <button class="quick-open-pill" id="btn-goto" title="Search files (Ctrl+P)">
            <span class="quick-open-icon">${SVG_ICONS.search}</span>
            <span class="quick-open-text" id="quick-open-label">Go to file...</span>
            <kbd class="quick-open-kbd">Ctrl P</kbd>
          </button>
        </div>

        <div class="topbar-right">
          <button class="icon-button topbar-btn" id="btn-save" title="Save file (Ctrl+S)">
            ${SVG_ICONS.save}
          </button>
          <button class="topbar-proxy-badge" id="btn-proxy-manager" title="Proxy Manager (click to configure)">
            <span class="proxy-badge-icon">${SVG_ICONS.shield}</span>
            <span class="proxy-badge-text" id="topbar-proxy-text">Proxy</span>
          </button>
          <button class="icon-button topbar-btn" id="btn-toggle-terminal" title="Toggle Terminal (Ctrl+\`)">
            ${SVG_ICONS.terminal}
          </button>
          <button class="topbar-linux-badge not-installed" id="topbar-linux-badge" title="Linux Environment">
            <span class="linux-badge-icon">${SVG_ICONS.linux}</span> <span id="topbar-linux-text">Linux</span>
          </button>
        </div>
      </header>

      <div class="tabbar" id="tabbar"></div>

      <!-- Breadcrumbs bar -->
      <div class="breadcrumbs-bar" id="breadcrumbs" style="display:none;"></div>

      <div class="editor-container" id="editor-container">
        <div class="editor" id="editor"></div>
        <div class="editor-terminals" id="editor-terminals" style="display:none;"></div>
        <div class="markdown-preview" id="markdown-preview" style="display:none;">
          <div class="markdown-preview-header">
            <span class="markdown-preview-title">Markdown Preview</span>
            <span class="spacer"></span>
            <button class="icon-button" id="btn-close-md-preview" title="Close Preview">${SVG_ICONS.close}</button>
          </div>
          <div class="markdown-body" id="markdown-body"></div>
        </div>
        <div class="diff-editor" id="diff-editor" style="display:none;">
          <div class="diff-header">
            <span class="diff-title" id="diff-title">Diff View</span>
            <button class="icon-button" id="btn-close-diff" title="Close Diff View">${SVG_ICONS.close}</button>
          </div>
          <div class="diff-host" id="diff-host"></div>
        </div>
        <div class="web-preview-pane" id="web-preview-pane" style="display:none;">
          <div class="web-preview-toolbar">
            <button class="icon-button" id="btn-web-back" title="Back">${SVG_ICONS.arrowLeft}</button>
            <button class="icon-button" id="btn-web-forward" title="Forward">${SVG_ICONS.arrowRight}</button>
            <button class="icon-button" id="btn-web-reload" title="Reload">${SVG_ICONS.refresh}</button>
            <input type="text" class="web-preview-url" id="web-preview-url" readonly />
            <button class="icon-button" id="btn-web-external" title="Open in External Browser">${SVG_ICONS.externalLink}</button>
            <button class="icon-button" id="btn-web-close" title="Close Web Tab">${SVG_ICONS.close}</button>
          </div>
          <iframe class="web-preview-iframe" id="web-preview-iframe" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"></iframe>
        </div>
        <div class="image-preview-pane" id="image-preview-pane" style="display:none;">
          <div class="image-preview-toolbar">
            <span class="image-preview-title" id="image-preview-title">Image</span>
            <span class="image-preview-meta" id="image-preview-meta"></span>
            <span class="spacer"></span>
            <button class="tool" id="btn-img-zoom-out" title="Zoom out">${SVG_ICONS.minus}</button>
            <span class="image-preview-zoom" id="image-preview-zoom-val">100%</span>
            <button class="tool" id="btn-img-zoom-in" title="Zoom in">${SVG_ICONS.plus}</button>
            <button class="tool" id="btn-img-zoom-reset" title="Actual size">1:1</button>
            <button class="tool" id="btn-img-zoom-fit" title="Fit to screen">Fit</button>
            <button class="icon-button" id="btn-close-image-preview" title="Close Preview">${SVG_ICONS.close}</button>
          </div>
          <div class="image-preview-viewport" id="image-preview-viewport">
            <img id="image-preview-img" class="image-preview-img" alt="Preview" />
            <div id="media-preview-container" class="media-preview-container" style="display:none;"></div>
          </div>
        </div>
        <div class="binary-preview-pane" id="binary-preview-pane" style="display:none;">
          <div class="binary-preview-toolbar">
            <span class="binary-preview-title" id="binary-preview-title">Binary File</span>
            <span class="binary-preview-meta" id="binary-preview-meta"></span>
            <span class="spacer"></span>
            <button class="tool primary" id="btn-binary-force-text" title="Try opening in text editor (UTF-8 lossy)">Open as Text</button>
            <button class="icon-button" id="btn-close-binary-preview" title="Close">${SVG_ICONS.close}</button>
          </div>
          <div class="binary-preview-content">
            <div class="binary-notice">
              <div class="binary-notice-title">This file is binary or uses an unsupported encoding</div>
              <div class="binary-notice-desc">Geko can display a hex inspection preview below, or you can force-open it in the code editor.</div>
            </div>
            <pre class="binary-hex-dump" id="binary-hex-dump"></pre>
          </div>
        </div>
      </div>

      <!-- Starts closed, the way VS Code does: an editor that opens with half the
           screen taken by a terminal nobody asked for is unusable on a phone.
           toggleTerminal drives both of these from here on. -->
      <div class="resizer-h hidden" id="resizer-panel"></div>
      <section class="panel hidden" id="panel">
        <div class="panel-header">
          <span>Terminal</span>
          <button class="panel-pill" id="btn-install-linux" title="Install Alpine Linux + apk package manager"><span style="display:inline-flex;align-items:center;gap:4px;">${SVG_ICONS.linux} Install Linux</span></button>
          <select class="panel-select" id="select-shell" style="display:none" title="Choose shell environment">
            <option value="alpine">Alpine Linux (apk)</option>
            <option value="native">Native Shell</option>
            <option value="settings">Alpine Settings…</option>
            <option value="reinstall">Reinstall Linux</option>
          </select>
          <button class="icon-button" id="btn-alpine-settings" title="Alpine Linux version & settings" style="display:none">${SVG_ICONS.settings}</button>
          <span class="spacer"></span>
          <button class="icon-button" id="btn-linux-log" title="Show Linux setup log">${SVG_ICONS.fileText}</button>
          <button class="icon-button" id="btn-term-keys" title="Toggle on-screen keys">${SVG_ICONS.keyboard}</button>
          <button class="icon-button" id="btn-restart-terminal" title="Restart shell">${SVG_ICONS.refresh}</button>
          <button class="icon-button" id="btn-close-terminal" title="Hide terminal">${SVG_ICONS.close}</button>
        </div>
        <div class="linux-progress" id="linux-progress" style="display:none">
          <span class="linux-progress-text" id="linux-progress-text">Preparing Linux environment...</span>
          <div class="linux-progress-bar-bg">
            <div class="linux-progress-bar" id="linux-progress-bar"></div>
          </div>
        </div>
        <pre class="linux-log" id="linux-log" style="display:none"></pre>
        <div class="terminal-host" id="terminal"></div>
        <div class="term-keys" id="term-keys"></div>
      </section>
      <div class="drop-overlay" id="drop-overlay" style="display:none;">
        <div class="drop-overlay-box">
          <span class="drop-overlay-icon">${SVG_ICONS.file}</span>
          <span class="drop-overlay-title">Drop files to open in Geko</span>
        </div>
      </div>
    </main>
  </div>

  <!-- Mobile Bottom Navigation Bar (Thumb-friendly, visible on <= 700px) -->
  <nav class="mobile-nav" id="mobile-nav">
    <button class="mobile-nav-item active" id="mob-act-explorer" data-view="explorer" title="Files">
      <span class="mobile-nav-icon">${SVG_ICONS.explorer}</span>
      <span class="mobile-nav-label">Files</span>
    </button>
    <button class="mobile-nav-item" id="mob-act-search" data-view="search" title="Search">
      <span class="mobile-nav-icon">${SVG_ICONS.search}</span>
      <span class="mobile-nav-label">Search</span>
    </button>
    <button class="mobile-nav-item" id="mob-act-git" data-view="git" title="Git">
      <span class="mobile-nav-icon">
        ${SVG_ICONS.git}
        <span class="mobile-badge" id="mob-git-badge" style="display:none">0</span>
      </span>
      <span class="mobile-nav-label">Git</span>
    </button>
    <button class="mobile-nav-item" id="mob-act-terminal" title="Terminal">
      <span class="mobile-nav-icon">${SVG_ICONS.terminal}</span>
      <span class="mobile-nav-label">Terminal</span>
    </button>
    <button class="mobile-nav-item" id="mob-act-github" title="GitHub">
      <span class="mobile-nav-icon">${SVG_ICONS.github}</span>
      <span class="mobile-nav-label">GitHub</span>
    </button>
  </nav>

  <footer class="statusbar">
    <button class="statusbar-item statusbar-git" id="status-git-branch" style="display:none;" title="Git Branch (click to switch or create)">
      ${SVG_ICONS.branch} <span id="status-branch-name">main</span>
    </button>
    <button class="statusbar-item statusbar-sync" id="status-git-sync" style="display:none;" title="Sync Changes (Pull & Push)">
      ${SVG_ICONS.sync} <span id="status-sync-counts">0↓ 0↑</span>
    </button>
    <button class="statusbar-item statusbar-proxy" id="status-proxy" title="Proxy Manager (click to configure)">
      ${SVG_ICONS.shield} <span id="status-proxy-name">Direct</span>
    </button>
    <span class="statusbar-item message" id="status-message">Ready</span>
    <span class="spacer"></span>
    <span class="statusbar-item" id="status-position"></span>
    <span class="statusbar-item" id="status-encoding">UTF-8</span>
    <span class="statusbar-item" id="status-indent">Spaces: 2</span>
    <span class="statusbar-item" id="status-language"></span>
    <button class="statusbar-item" id="status-version" style="background:none;border:none;color:inherit;cursor:pointer;" title="Click for build info"></button>
  </footer>
`;

const $ = (id) => document.getElementById(id);

// ── State ──

/** @type {Map<string, {model: any, viewState: any, saved: string}>} */
const openFiles = new Map();
let activePath = null;
let rootPath = null;
let statusTimer = null;
let currentView = 'explorer';

// ── Preview & External Links State ──
let isMarkdownPreviewOpen = false;
let mdPreviewDebounce = null;
let activeWebUrl = null;

function persistOpenFiles() {
  try {
    localStorage.setItem('geko_open_files', JSON.stringify([...openFiles.keys()]));
    localStorage.setItem('geko_active_file', activePath || '');
  } catch {}
}

function isMarkdownFile(path) {
  return typeof path === 'string' && /\.(md|markdown)$/i.test(path);
}

function updateMarkdownPreview() {
  if (!isMarkdownPreviewOpen) return;
  const entry = activePath ? openFiles.get(activePath) : null;
  const content = entry ? entry.model.getValue() : '';
  const body = $('markdown-body');
  if (body) {
    body.innerHTML = renderMarkdown(content);
  }
}

function scheduleMarkdownPreviewUpdate() {
  clearTimeout(mdPreviewDebounce);
  mdPreviewDebounce = setTimeout(updateMarkdownPreview, 100);
}

function toggleMarkdownPreview(force) {
  if (force !== undefined) {
    isMarkdownPreviewOpen = Boolean(force);
  } else {
    isMarkdownPreviewOpen = !isMarkdownPreviewOpen;
  }

  const container = $('editor-container');
  const preview = $('markdown-preview');
  const edNode = $('editor');

  if (!isMarkdownPreviewOpen) {
    container.classList.remove('split-preview');
    preview.style.display = 'none';
    edNode.style.display = 'block';
    editor.layout();
    renderTabs();
    return;
  }

  const isWide = window.innerWidth > 720;
  if (isWide) {
    container.classList.add('split-preview');
    preview.style.display = 'flex';
    edNode.style.display = 'block';
  } else {
    container.classList.remove('split-preview');
    preview.style.display = 'flex';
    edNode.style.display = 'none';
  }

  updateMarkdownPreview();
  editor.layout();
  renderTabs();
}

function openWebPreview(url) {
  if (activeTerminalId) {
    activeTerminalId = null;
    if ($('editor-terminals')) $('editor-terminals').style.display = 'none';
  }
  activeWebUrl = url;
  if (activePath && openFiles.has(activePath)) {
    openFiles.get(activePath).viewState = editor.saveViewState();
  }
  activePath = null;
  tree.setActive(null);

  $('diff-editor').style.display = 'none';
  $('markdown-preview').style.display = 'none';
  $('editor-container').classList.remove('split-preview');
  $('editor').style.display = 'none';
  $('web-preview-pane').style.display = 'flex';

  $('web-preview-url').value = url;
  $('web-preview-iframe').src = url;

  renderTabs();
  updateStatus();
}

function closeWebPreview(restoreFile = true) {
  activeWebUrl = null;
  $('web-preview-pane').style.display = 'none';
  $('web-preview-iframe').src = 'about:blank';
  if (restoreFile) {
    const next = [...openFiles.keys()].pop();
    if (next) activate(next);
    else if (openTerminals.size > 0) {
      activateTerminalTab([...openTerminals.keys()].pop());
    } else {
      editor.setModel(null);
      $('editor').style.display = 'block';
    }
  }
  renderTabs();
  updateStatus();
}

// ── Terminal Tabs State & Management ──
let terminalTabCounter = 0;
/** @type {Map<string, {id: string, title: string, shellMode: string, proxyConfig: any, panel: TerminalPanel, hostEl: HTMLElement, keyBar?: HTMLElement, keysBtn?: HTMLElement}>} */
const openTerminals = new Map();
let activeTerminalId = null;

const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches || /Android/i.test(navigator.userAgent);
const savedTermKeysPref = localStorage.getItem('geko_term_keys_visible');
let termKeysVisible = savedTermKeysPref !== null ? savedTermKeysPref === 'true' : isTouchDevice;

function setTermKeysVisible(visible) {
  termKeysVisible = visible;
  localStorage.setItem('geko_term_keys_visible', String(visible));
  $('term-keys')?.classList.toggle('visible', visible);
  $('btn-term-keys')?.classList.toggle('active', visible);
  for (const t of openTerminals.values()) {
    t.keyBar?.classList.toggle('visible', visible);
    t.keysBtn?.classList.toggle('active', visible);
    t.panel?.fit();
  }
  if (typeof terminal !== 'undefined' && terminal?.fit) {
    terminal.fit();
  }
}

function toggleTermKeys() {
  setTermKeysVisible(!termKeysVisible);
}

async function promptOpenTerminalTab() {
  const res = await showOpenTerminalTabDialog();
  if (!res) return;
  await openTerminalTab(res);
}

async function openTerminalTab({ shellMode = 'alpine', proxyConfig = null, initCommand = null, customTitle = null } = {}) {
  const termId = `term_${++terminalTabCounter}`;
  const title = customTitle || (proxyConfig
    ? `${proxyConfig.name || 'Proxy'}`
    : `Term ${terminalTabCounter}`);

  const hostContainer = $('editor-terminals');
  const pane = document.createElement('div');
  pane.className = 'editor-term-pane';
  pane.id = `editor-term-${termId}`;
  hostContainer.appendChild(pane);

  // Terminal tab header
  const header = document.createElement('div');
  header.className = 'editor-term-header';

  const titleWrap = document.createElement('span');
  titleWrap.className = 'editor-term-title';
  titleWrap.innerHTML = `${proxyConfig ? SVG_ICONS.shield : SVG_ICONS.terminal} <span>${title}</span>`;
  header.appendChild(titleWrap);

  const badge = document.createElement('span');
  badge.className = 'editor-term-badge';
  badge.textContent = shellMode;
  header.appendChild(badge);

  const spacer = document.createElement('span');
  spacer.className = 'spacer';
  header.appendChild(spacer);

  const keysBtn = document.createElement('button');
  keysBtn.className = 'icon-button' + (termKeysVisible ? ' active' : '');
  keysBtn.title = 'Toggle on-screen keys';
  keysBtn.innerHTML = SVG_ICONS.keyboard;
  keysBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleTermKeys();
  });
  header.appendChild(keysBtn);

  const restartBtn = document.createElement('button');
  restartBtn.className = 'icon-button';
  restartBtn.title = 'Restart terminal';
  restartBtn.innerHTML = SVG_ICONS.refresh;
  restartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const proxyOpts = proxyConfig ? { proxy_url: proxyConfig.proxy_url } : null;
    termPanel.start(rootPath, shellMode, proxyOpts);
  });
  header.appendChild(restartBtn);

  pane.appendChild(header);

  // Terminal host
  const termHost = document.createElement('div');
  termHost.className = 'terminal-host editor-term-host';
  pane.appendChild(termHost);

  // On-screen helper keys
  const keyBar = document.createElement('div');
  keyBar.className = 'term-keys' + (termKeysVisible ? ' visible' : '');
  pane.appendChild(keyBar);

  const termPanel = new TerminalPanel(termHost, keyBar);

  const record = {
    id: termId,
    title,
    shellMode,
    proxyConfig,
    panel: termPanel,
    hostEl: pane,
    keyBar,
    keysBtn,
  };
  openTerminals.set(termId, record);

  closeDiff();
  if (activeWebUrl) closeWebPreview(false);
  activateTerminalTab(termId);

  const proxyOpts = proxyConfig ? { proxy_url: proxyConfig.proxy_url } : null;
  const started = await termPanel.start(rootPath, shellMode, proxyOpts);
  if (started) {
    setStatus(`Terminal tab opened (${shellMode}${proxyConfig ? ' via ' + proxyConfig.name : ''})`);
    if (initCommand) {
      let sent = false;
      const sendOnce = () => {
        if (sent) return;
        sent = true;
        termPanel.send(initCommand + '\r');
      };
      // Wait for shell to produce first output (banner/prompt ready)
      termPanel.onFirstOutput(() => {
        setTimeout(sendOnce, 200);
      });
      // Safety fallback in case output was missed or delayed
      setTimeout(sendOnce, 900);
    }
  }
  renderTabs();
  return termId;
}

function activateTerminalTab(termId) {
  if (!openTerminals.has(termId)) return;
  if (activeWebUrl) closeWebPreview(false);
  if (activePath && openFiles.has(activePath)) {
    const prev = openFiles.get(activePath);
    if (prev?.model) {
      prev.viewState = editor.saveViewState();
    }
  }
  activePath = null;
  activeTerminalId = termId;
  tree.setActive(null);

  $('diff-editor').style.display = 'none';
  $('markdown-preview').style.display = 'none';
  $('editor-container').classList.remove('split-preview');
  $('editor').style.display = 'none';
  if ($('image-preview-pane')) $('image-preview-pane').style.display = 'none';
  if ($('binary-preview-pane')) $('binary-preview-pane').style.display = 'none';
  if ($('web-preview-pane')) $('web-preview-pane').style.display = 'none';

  const hostContainer = $('editor-terminals');
  hostContainer.style.display = 'flex';

  for (const [id, t] of openTerminals.entries()) {
    t.hostEl.style.display = id === termId ? 'flex' : 'none';
  }

  const current = openTerminals.get(termId);
  setTimeout(() => {
    current.panel.fit();
    current.panel.focus();
  }, 20);

  renderTabs();
  updateStatus();
}

async function closeTerminalTab(termId) {
  const t = openTerminals.get(termId);
  if (!t) return;
  await t.panel.dispose();
  t.hostEl.remove();
  openTerminals.delete(termId);

  if (activeTerminalId === termId) {
    activeTerminalId = null;
    const remainingTermIds = [...openTerminals.keys()];
    if (remainingTermIds.length > 0) {
      activateTerminalTab(remainingTermIds[remainingTermIds.length - 1]);
    } else {
      $('editor-terminals').style.display = 'none';
      const next = [...openFiles.keys()].pop();
      if (next) activate(next);
      else {
        editor.setModel(null);
        $('editor').style.display = 'block';
      }
    }
  }
  renderTabs();
  updateStatus();
}

async function handleExternalLink(url) {
  const action = await askLinkAction(url);
  if (action === 'tab') {
    openWebPreview(url);
  } else if (action === 'external') {
    await api.openExternalUrl(url);
  } else if (action === 'copy') {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link copied to clipboard');
    } catch {
      setStatus(`Link: ${url}`);
    }
  }
}

const editor = createEditor($('editor'));
const diffEditor = createDiffEditor($('diff-host'));
for (const target of [editor, diffEditor.getOriginalEditor(), diffEditor.getModifiedEditor()]) {
  fixAndroidComposition(target);
}
let diffOriginalModel = null;
let diffModifiedModel = null;

const terminal = new TerminalPanel($('terminal'), $('term-keys'));
const tree = new FileTree($('file-tree'), {
  onOpenFile: async (path) => {
    closeDiff();
    await openFile(path);
    if (isNarrow()) setSidebar(false);
  },
  onError: (msg) => setStatus(msg, true),
  onContextMenu: (entry, x, y) => showEntryMenu(entry, x, y),
});

const gitPanel = new GitPanel($('git-panel-host'), {
  getRoot: () => rootPath,
  onOpenFile: async (path) => {
    closeDiff();
    await openFile(path);
    if (isNarrow()) setSidebar(false);
  },
  onOpenDiff: async (file) => {
    await openDiff(file);
    if (isNarrow()) setSidebar(false);
  },
  onFolderChanged: async (newRoot) => {
    await openFolder(newRoot);
    await terminal.setCwd(newRoot);
  },
  onError: (msg) => setStatus(msg, true),
  onStatusUpdated: (status) => updateGitStatus(status),
});

setupCompletions(monaco, {
  getActivePath: () => activePath,
  getRootPath: () => rootPath,
});

const lspClient = setupLsp(monaco, {
  getRootPath: () => rootPath,
});

let refreshDebounceTimer = null;
function scheduleTreeRefresh(delay = 150) {
  clearTimeout(refreshDebounceTimer);
  refreshDebounceTimer = setTimeout(() => {
    tree.refresh();
    if (currentView === 'git') {
      gitPanel.refresh();
    }
  }, delay);
}

api.onFsChange(() => {
  scheduleTreeRefresh();
});

function isPrivateAppRoot(path) {
  if (!path) return true;
  const p = path.replace(/[\\/]+$/, '');
  return p === '/data/user/0/dev.codeeditor.ide' ||
         p === '/data/data/dev.codeeditor.ide' ||
         /\/dev\.codeeditor\.ide$/.test(p);
}

window.addEventListener('focus', async () => {
  if (!rootPath || isPrivateAppRoot(rootPath)) {
    try {
      const def = await api.defaultRoot();
      if (def && (!rootPath || isPrivateAppRoot(rootPath))) {
        await openFolder(def);
      }
    } catch {}
  }
  scheduleTreeRefresh(50);
});

setInterval(() => {
  if (document.visibilityState === 'visible' && rootPath) {
    tree.refresh();
    if (currentView === 'git') {
      gitPanel.refresh();
    }
  }
}, 5000);

// ── Activity Bar Navigation ──

function setSidebarView(viewName) {
  const isOpen = document.body.classList.contains('sidebar-open');
  if (currentView === viewName && isOpen) {
    setSidebar(false);
    return;
  }

  currentView = viewName;
  document.querySelectorAll('.activity-item[data-view], .mobile-nav-item[data-view]').forEach((el) => {
    el.classList.toggle('active', el.getAttribute('data-view') === viewName);
  });

  ['explorer', 'search', 'git'].forEach((v) => {
    const viewEl = $(`view-${v}`);
    if (viewEl) viewEl.style.display = v === viewName ? 'flex' : 'none';
  });

  if (viewName === 'git') {
    gitPanel.refresh();
  } else if (viewName === 'search') {
    setTimeout(() => $('search-query')?.focus(), 50);
  }

  setSidebar(true);
}

$('act-explorer')?.addEventListener('click', () => setSidebarView('explorer'));
$('act-search')?.addEventListener('click', () => setSidebarView('search'));
$('act-git')?.addEventListener('click', () => setSidebarView('git'));
$('act-terminal')?.addEventListener('click', () => toggleTerminal());
$('act-github')?.addEventListener('click', () => gitPanel.showGitHubModal());
$('btn-clone-toolbar')?.addEventListener('click', () => gitPanel.showCloneModal());

// Mobile Bottom Nav handlers
$('mob-act-explorer')?.addEventListener('click', () => {
  if (currentView === 'explorer' && document.body.classList.contains('sidebar-open')) {
    setSidebar(false);
  } else {
    setSidebarView('explorer');
  }
});
$('mob-act-search')?.addEventListener('click', () => {
  if (currentView === 'search' && document.body.classList.contains('sidebar-open')) {
    setSidebar(false);
  } else {
    setSidebarView('search');
  }
});
$('mob-act-git')?.addEventListener('click', () => {
  if (currentView === 'git' && document.body.classList.contains('sidebar-open')) {
    setSidebar(false);
  } else {
    setSidebarView('git');
  }
});
$('mob-act-terminal')?.addEventListener('click', () => toggleTerminal());
$('mob-act-github')?.addEventListener('click', () => gitPanel.showGitHubModal());

// ── Search View Implementation ──

let searchDebounce = null;
$('search-query')?.addEventListener('input', (e) => {
  clearTimeout(searchDebounce);
  const query = e.target.value.trim();
  searchDebounce = setTimeout(async () => {
    if (!rootPath || !query) {
      $('search-results').innerHTML = '<div style="padding:12px; color:var(--fg-dim); text-align:center;">Type filename to search...</div>';
      return;
    }
    try {
      const results = await api.findFiles(rootPath, query);
      const host = $('search-results');
      host.innerHTML = '';
      if (results.length === 0) {
        host.innerHTML = '<div style="padding:12px; color:var(--fg-dim); text-align:center;">No files found</div>';
        return;
      }
      for (const file of results.slice(0, 60)) {
        const row = document.createElement('div');
        row.className = 'search-result-item';
        const base = api.basename(file);
        const dir = api.dirname(file);
        row.innerHTML = `
          <span class="tab-icon">${getFileIconHtml(base)}</span>
          <span class="search-result-name">${base}</span>
          <span class="search-result-path">${dir}</span>
        `;
        row.addEventListener('click', () => {
          closeDiff();
          openFile(file);
          if (isNarrow()) setSidebar(false);
        });
        host.appendChild(row);
      }
    } catch (err) {
      $('search-results').innerHTML = `<div style="padding:8px; color:var(--error);">${err}</div>`;
    }
  }, 200);
});

$('btn-refresh-search')?.addEventListener('click', () => {
  const q = $('search-query');
  if (q) {
    q.value = '';
    $('search-results').innerHTML = '<div style="padding:12px; color:var(--fg-dim); text-align:center;">Type a query above to search files</div>';
  }
});

// ── Diff Viewer ──

async function openDiff(file) {
  try {
    let origText = '';
    if (file.status !== 'untracked' && file.status !== 'added') {
      try {
        origText = await api.gitShowFile(rootPath, file.path, file.staged ? 'HEAD' : null);
      } catch {
        origText = '';
      }
    }

    let currText = '';
    try {
      currText = await api.readFile(file.full_path);
    } catch {
      currText = '';
    }

    if (diffOriginalModel) diffOriginalModel.dispose();
    if (diffModifiedModel) diffModifiedModel.dispose();

    diffOriginalModel = createModel(origText, file.path, monaco.Uri.parse(`diff-orig://${file.path}`));
    diffModifiedModel = createModel(currText, file.path, monaco.Uri.parse(`diff-mod://${file.path}`));

    diffEditor.setModel({
      original: diffOriginalModel,
      modified: diffModifiedModel,
    });

    $('diff-title').textContent = `${api.basename(file.path)} (${file.staged ? 'Index ↔ HEAD' : 'Working Tree ↔ Index'})`;
    $('diff-editor').style.display = 'flex';
    $('editor').style.display = 'none';
  } catch (e) {
    setStatus(`Cannot open diff: ${e}`, true);
  }
}

function closeDiff() {
  $('diff-editor').style.display = 'none';
  if (!activeWebUrl) {
    if (isMarkdownPreviewOpen) {
      toggleMarkdownPreview(true);
    } else {
      $('editor').style.display = 'block';
    }
  }
  if (diffOriginalModel) {
    diffOriginalModel.dispose();
    diffOriginalModel = null;
  }
  if (diffModifiedModel) {
    diffModifiedModel.dispose();
    diffModifiedModel = null;
  }
  editor.focus();
}

$('btn-close-diff')?.addEventListener('click', closeDiff);

// ── Git Status & Status Bar ──

function updateGitStatus(status) {
  const branchPill = $('status-git-branch');
  const branchName = $('status-branch-name');
  const syncPill = $('status-git-sync');
  const syncCounts = $('status-sync-counts');
  const gitBadge = $('git-badge');
  const mobBadge = $('mob-git-badge');

  if (status && status.is_repo) {
    branchPill.style.display = 'inline-flex';
    branchName.textContent = status.branch || 'HEAD';
    syncPill.style.display = 'inline-flex';
    syncCounts.textContent = `${status.behind}↓ ${status.ahead}↑`;

    const count = status.total_changes;
    if (count > 0) {
      const text = count > 99 ? '99+' : String(count);
      if (gitBadge) {
        gitBadge.style.display = 'block';
        gitBadge.textContent = text;
      }
      if (mobBadge) {
        mobBadge.style.display = 'block';
        mobBadge.textContent = text;
      }
    } else {
      if (gitBadge) gitBadge.style.display = 'none';
      if (mobBadge) mobBadge.style.display = 'none';
    }
  } else {
    branchPill.style.display = 'none';
    syncPill.style.display = 'none';
    if (gitBadge) gitBadge.style.display = 'none';
    if (mobBadge) mobBadge.style.display = 'none';
  }
}

$('status-git-branch')?.addEventListener('click', () => gitPanel.switchBranch());
$('status-git-sync')?.addEventListener('click', async () => {
  if (gitPanel.status?.behind > 0) await gitPanel.pull();
  if (gitPanel.status?.ahead > 0) await gitPanel.push();
});

function setStatus(message, isError = false, resetAfter = isError ? 6000 : 2500) {
  const el = $('status-message');
  el.textContent = message;
  el.classList.toggle('error', isError);
  clearTimeout(statusTimer);
  if (resetAfter) statusTimer = setTimeout(() => updateStatus(), resetAfter);
}

function updateStatus() {
  const el = $('status-message');
  el.classList.remove('error');
  el.textContent = activePath ?? (rootPath ? 'No file open' : 'Open a folder to start');
  const model = activePath ? editor.getModel() : null;
  $('status-language').textContent = model ? model.getLanguageId() : '';
  if (!activePath) $('status-position').textContent = '';
  updateBreadcrumbs();
  updateProxyIndicator();
}

function updateProxyIndicator() {
  let proxyName = 'Direct';
  let isProxy = false;
  if (activeTerminalId && openTerminals.has(activeTerminalId)) {
    const t = openTerminals.get(activeTerminalId);
    if (t.proxyConfig?.name) {
      proxyName = t.proxyConfig.name;
      isProxy = true;
    }
  }
  const statusName = $('status-proxy-name');
  if (statusName) statusName.textContent = proxyName;

  const topText = $('topbar-proxy-text');
  if (topText) topText.textContent = isProxy ? proxyName : 'Proxy';

  const topBadge = $('btn-proxy-manager');
  if (topBadge) {
    if (isProxy) topBadge.classList.add('active-proxy');
    else topBadge.classList.remove('active-proxy');
  }
}

editor.onDidChangeCursorPosition((e) => {
  $('status-position').textContent = `Ln ${e.position.lineNumber}, Col ${e.position.column}`;
});

// ── Breadcrumbs ──

function updateBreadcrumbs() {
  const container = $('breadcrumbs');
  if (!container) return;
  container.textContent = '';
  if (!activePath) {
    container.style.display = 'none';
    return;
  }
  container.style.display = 'flex';
  const rootName = rootPath ? api.folderDisplayName(rootPath) : 'Workspace';
  const rel = rootPath && activePath.startsWith(rootPath)
    ? activePath.slice(rootPath.length).replace(/^[\\/]+/, '')
    : activePath;
  const parts = rel.split(/[\\/]/).filter(Boolean);

  const rootSeg = document.createElement('span');
  rootSeg.className = 'breadcrumb-segment';
  rootSeg.textContent = rootName;
  rootSeg.addEventListener('click', () => setSidebarView('explorer'));
  container.appendChild(rootSeg);

  for (let i = 0; i < parts.length; i++) {
    const sep = document.createElement('span');
    sep.className = 'breadcrumb-sep';
    sep.textContent = '›';
    container.appendChild(sep);

    const seg = document.createElement('span');
    seg.className = 'breadcrumb-segment';
    if (i === parts.length - 1) {
      seg.innerHTML = `${getFileIconHtml(parts[i])} <span>${parts[i]}</span>`;
      seg.style.fontWeight = '500';
      seg.style.color = 'var(--fg)';
    } else {
      seg.textContent = parts[i];
    }
    container.appendChild(seg);
  }
}

// ── Files ──

function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || isNaN(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

let currentImgZoom = 1;
function updateImgZoom(val) {
  currentImgZoom = Math.max(0.1, Math.min(val, 10));
  const img = $('image-preview-img');
  if (img) {
    img.style.maxWidth = currentImgZoom === 1 ? 'none' : '100%';
    img.style.maxHeight = currentImgZoom === 1 ? 'none' : '100%';
    img.style.transform = `scale(${currentImgZoom})`;
  }
  if ($('image-preview-zoom-val')) {
    $('image-preview-zoom-val').textContent = `${Math.round(currentImgZoom * 100)}%`;
  }
}

async function forceOpenAsText(path) {
  try {
    const text = await api.readFileForceText(path);
    const existing = openFiles.get(path);
    if (existing?.model) existing.model.dispose();
    openFiles.set(path, {
      type: 'text',
      model: createModel(text, path),
      viewState: null,
      saved: text,
    });
    openFiles.get(path).model.onDidChangeContent(() => renderTabs());
    activate(path);
    setStatus(`Opened ${api.basename(path)} in text editor (UTF-8 lossy)`);
  } catch (e) {
    setStatus(`Failed to read as text: ${e}`, true);
  }
}

let temporaryFileCounter = 0;

async function chooseFile() {
  try {
    const picked = api.hasNativeFilePicker
      ? await api.pickFiles(rootPath ?? undefined)
      : await (async () => {
          const res = await askFilePath(await api.quickRoots(), rootPath ?? '');
          return res;
        })();
    if (!picked) return;

    if (Array.isArray(picked)) {
      for (const filePath of picked) {
        await handleIncomingPath(filePath);
      }
      return;
    }

    if (typeof picked === 'string') {
      await handleIncomingPath(picked);
      return;
    }

    if (picked.type === 'files' && picked.files?.length) {
      for (const file of picked.files) {
        const content = await file.text().catch(() => '');
        await openFile(file.name, { temporary: true, content, saved: content });
        setStatus(`Opened '${file.name}' as temporary file`);
      }
      return;
    }

    if (picked.type === 'temp') {
      const tempName = `temp-${++temporaryFileCounter}.txt`;
      await openFile(tempName, { temporary: true, content: '', saved: '' });
      setStatus(`Opened new temporary file: ${tempName}`);
      return;
    }

    if (picked.type === 'path' && picked.path) {
      await handleIncomingPath(picked.path);
      return;
    }
  } catch (e) {
    console.error('Error choosing file:', e);
    setStatus(`Cannot open file: ${e}`, true);
  }
}

async function handleIncomingPath(p) {
  if (!p) return;
  try {
    const listing = await api.listDir(p);
    if (listing && listing.entries) {
      await openFolder(p);
      await terminal.setCwd(p);
      return;
    }
  } catch (_) {}
  await openFile(p);
}

async function openFile(path, options = {}) {
  try {
    if (!openFiles.has(path)) {
      let isTemp = Boolean(options.temporary);
      let content = options.content ?? null;
      let preview = null;

      if (content === null && !isTemp) {
        try {
          preview = await api.readFilePreview(path);
        } catch (errPreview) {
          console.warn('readFilePreview fallback:', errPreview);
        }

        if (preview && (preview.is_image || preview.is_media)) {
          openFiles.set(path, {
            type: preview.is_image ? 'image' : 'media',
            preview,
            saved: '',
            isTemp: false,
          });
          activate(path);
          return;
        } else if (preview && preview.is_binary) {
          openFiles.set(path, {
            type: 'binary',
            preview,
            saved: '',
            isTemp: false,
          });
          activate(path);
          return;
        }

        try {
          content = preview?.text_content ?? (await api.readFile(path));
        } catch (errRead) {
          console.warn(`Could not read '${path}' from disk, opening as temporary file:`, errRead);
          isTemp = true;
          content = '';
          setStatus(`Opened '${api.basename(path)}' as temporary file`);
        }
      }

      const textContent = content ?? '';
      openFiles.set(path, {
        type: 'text',
        model: createModel(textContent, path),
        viewState: null,
        saved: isTemp ? (options.saved ?? null) : textContent,
        isTemp,
      });

      openFiles.get(path).model.onDidChangeContent(() => {
        renderTabs();
        if (path === activePath && isMarkdownPreviewOpen && isMarkdownFile(path)) {
          scheduleMarkdownPreviewUpdate();
        }
      });
    }
    activate(path);
  } catch (e) {
    console.warn(`Fallback open as temporary file for '${path}':`, e);
    if (!openFiles.has(path)) {
      openFiles.set(path, {
        type: 'text',
        model: createModel(options.content ?? '', path),
        viewState: null,
        saved: null,
        isTemp: true,
      });
      openFiles.get(path).model.onDidChangeContent(() => renderTabs());
    }
    activate(path);
    setStatus(`Opened as temporary file (${api.basename(path)})`);
  }
}

function activate(path) {
  if (activeWebUrl) {
    closeWebPreview(false);
  }
  if (activeTerminalId) {
    activeTerminalId = null;
    if ($('editor-terminals')) $('editor-terminals').style.display = 'none';
  }
  if (activePath && openFiles.has(activePath)) {
    const prev = openFiles.get(activePath);
    if (prev?.model) {
      prev.viewState = editor.saveViewState();
    }
  }
  const entry = openFiles.get(path);
  if (!entry) return;
  activePath = path;

  const imgPane = $('image-preview-pane');
  const binPane = $('binary-preview-pane');
  const editorEl = $('editor');

  if (entry.type === 'image') {
    if (editorEl) editorEl.style.display = 'none';
    if (binPane) binPane.style.display = 'none';
    if (imgPane) {
      imgPane.style.display = 'flex';
      $('image-preview-title').textContent = api.basename(path);
      $('image-preview-meta').textContent = `${entry.preview?.mime || 'image'} • ${formatFileSize(entry.preview?.size)}`;
      const img = $('image-preview-img');
      const mediaBox = $('media-preview-container');
      if (img) {
        img.src = entry.preview?.data_url || '';
        img.style.display = 'block';
        img.style.transform = 'none';
      }
      if (mediaBox) mediaBox.style.display = 'none';
      if ($('image-preview-zoom-val')) $('image-preview-zoom-val').textContent = 'Fit';
      currentImgZoom = 1;
    }
  } else if (entry.type === 'media') {
    if (editorEl) editorEl.style.display = 'none';
    if (binPane) binPane.style.display = 'none';
    if (imgPane) {
      imgPane.style.display = 'flex';
      $('image-preview-title').textContent = api.basename(path);
      $('image-preview-meta').textContent = `${entry.preview?.mime || 'media'} • ${formatFileSize(entry.preview?.size)}`;
      const img = $('image-preview-img');
      const mediaBox = $('media-preview-container');
      if (img) img.style.display = 'none';
      if (mediaBox) {
        mediaBox.style.display = 'flex';
        mediaBox.textContent = '';
        const isVideo = entry.preview?.mime?.startsWith('video/');
        const el = document.createElement(isVideo ? 'video' : 'audio');
        el.controls = true;
        el.autoplay = true;
        el.src = entry.preview?.data_url || '';
        mediaBox.appendChild(el);
      }
    }
  } else if (entry.type === 'binary') {
    if (editorEl) editorEl.style.display = 'none';
    if (imgPane) imgPane.style.display = 'none';
    if (binPane) {
      binPane.style.display = 'flex';
      $('binary-preview-title').textContent = api.basename(path);
      $('binary-preview-meta').textContent = `${entry.preview?.mime || 'binary'} • ${formatFileSize(entry.preview?.size)}`;
      $('binary-hex-dump').textContent = entry.preview?.hex_dump || '(Binary file)';
    }
  } else {
    if (imgPane) imgPane.style.display = 'none';
    if (binPane) binPane.style.display = 'none';
    if (editorEl) editorEl.style.display = 'block';

    if (entry.model) {
      editor.setModel(entry.model);
      if (entry.viewState) editor.restoreViewState(entry.viewState);
      editor.focus();
    }
  }

  tree.setActive(path);
  renderTabs();
  updateStatus();
  updateBreadcrumbs();
  persistOpenFiles();

  // Markdown preview support
  const isMd = isMarkdownFile(path);
  if (isMd && isMarkdownPreviewOpen) {
    updateMarkdownPreview();
  } else if (!isMd && isMarkdownPreviewOpen) {
    toggleMarkdownPreview(false);
  }
}

function isDirty(path) {
  const entry = openFiles.get(path);
  if (!entry || entry.type !== 'text' || !entry.model) return false;
  return entry.model.getValue() !== entry.saved;
}

async function saveFile(path = activePath) {
  if (!path) return;
  const entry = openFiles.get(path);
  if (!entry || entry.type !== 'text' || !entry.model) return;
  const content = entry.model.getValue();

  let targetPath = path;
  const isNoAbsolutePath = !path.startsWith('/') && !/^[a-zA-Z]:/.test(path);
  if (entry.isTemp && isNoAbsolutePath) {
    const suggested = rootPath ? api.join(rootPath, api.basename(path)) : api.basename(path);
    const chosen = await askText('Save file to path:', suggested);
    if (!chosen) return;
    targetPath = chosen.startsWith('/') || /^[a-zA-Z]:/.test(chosen)
      ? chosen
      : (rootPath ? api.join(rootPath, chosen) : chosen);
  }

  try {
    await api.writeFile(targetPath, content);
    entry.saved = content;
    entry.isTemp = false;

    if (targetPath !== path) {
      openFiles.delete(path);
      openFiles.set(targetPath, entry);
      if (activePath === path) {
        activePath = targetPath;
      }
      persistOpenFiles();
    }

    lspClient?.notifySave(entry.model);
    renderTabs();
    setStatus(`Saved ${api.basename(targetPath)}`);
    scheduleTreeRefresh(50);
  } catch (e) {
    // If saving to current path failed, offer to save to an alternate location
    const fallbackPath = await askText(`Save failed (${e}). Save to alternate path:`, rootPath ? api.join(rootPath, api.basename(path)) : api.basename(path));
    if (fallbackPath) {
      try {
        const finalTarget = fallbackPath.startsWith('/') || /^[a-zA-Z]:/.test(fallbackPath)
          ? fallbackPath
          : (rootPath ? api.join(rootPath, fallbackPath) : fallbackPath);
        await api.writeFile(finalTarget, content);
        entry.saved = content;
        entry.isTemp = false;
        openFiles.delete(path);
        openFiles.set(finalTarget, entry);
        if (activePath === path) activePath = finalTarget;
        persistOpenFiles();
        renderTabs();
        setStatus(`Saved ${api.basename(finalTarget)}`);
        scheduleTreeRefresh(50);
        return;
      } catch (errFallback) {
        setStatus(`Save failed: ${errFallback}`, true);
        return;
      }
    }
    setStatus(`Save failed: ${e}`, true);
  }
}

async function closeFile(path) {
  if (isDirty(path)) {
    const discard = await askConfirm(
      `${api.basename(path)} has unsaved changes. Close without saving?`,
      'Discard',
    );
    if (!discard) return;
  }
  const entry = openFiles.get(path);
  entry?.model?.dispose();
  openFiles.delete(path);
  persistOpenFiles();

  if (activePath === path) {
    activePath = null;
    const next = [...openFiles.keys()].pop();
    if (next) activate(next);
    else if (openTerminals.size > 0) {
      activateTerminalTab([...openTerminals.keys()].pop());
    } else {
      if (isMarkdownPreviewOpen) toggleMarkdownPreview(false);
      $('image-preview-pane').style.display = 'none';
      $('binary-preview-pane').style.display = 'none';
      $('editor').style.display = 'block';
      editor.setModel(null);
      tree.setActive(null);
      renderTabs();
      updateStatus();
      updateBreadcrumbs();
    }
  } else {
    renderTabs();
  }
}

// ── Tabs ──

function renderTabs() {
  const bar = $('tabbar');
  bar.textContent = '';
  for (const path of openFiles.keys()) {
    const tab = document.createElement('div');
    tab.className = 'tab';
    if (path === activePath && !activeWebUrl && !activeTerminalId) tab.classList.add('active');
    if (isDirty(path)) tab.classList.add('dirty');
    const isMd = isMarkdownFile(path);
    if (isMd) {
      tab.classList.add('tab-markdown');
      if (path === activePath && isMarkdownPreviewOpen) {
        tab.classList.add('preview-active');
      }
    }
    const entry = openFiles.get(path);
    const isTemp = Boolean(entry?.isTemp);
    tab.title = isMd
      ? `${path} ${isTemp ? '(temporary)' : ''} (Click when active to toggle Preview)`
      : `${path} ${isTemp ? '(temporary)' : ''}`;

    const icon = document.createElement('span');
    icon.className = 'tab-icon';
    icon.innerHTML = getFileIconHtml(api.basename(path));
    tab.appendChild(icon);

    const name = document.createElement('span');
    name.textContent = isTemp ? `${api.basename(path)} • temp` : api.basename(path);
    tab.appendChild(name);

    if (isMd) {
      const previewBtn = document.createElement('span');
      previewBtn.className = 'tab-preview-btn' + (path === activePath && isMarkdownPreviewOpen ? ' active' : '');
      previewBtn.title = path === activePath && isMarkdownPreviewOpen ? 'Switch to Editor' : 'Open Preview';
      previewBtn.innerHTML = SVG_ICONS.preview;
      previewBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeDiff();
        if (activeWebUrl) closeWebPreview(false);
        if (path !== activePath) {
          activate(path);
          toggleMarkdownPreview(true);
        } else {
          toggleMarkdownPreview();
        }
      });
      tab.appendChild(previewBtn);
    }

    const close = document.createElement('span');
    close.className = 'close';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      closeFile(path);
    });
    tab.appendChild(close);

    tab.addEventListener('click', () => {
      closeDiff();
      if (activeWebUrl) closeWebPreview(false);
      if (isMd) {
        if (path !== activePath) {
          activate(path);
          toggleMarkdownPreview(true);
        } else {
          toggleMarkdownPreview();
        }
      } else {
        activate(path);
      }
    });
    bar.appendChild(tab);
  }

  if (activeWebUrl) {
    const tab = document.createElement('div');
    tab.className = 'tab web-tab';
    if (!activeTerminalId) tab.classList.add('active');
    tab.title = activeWebUrl;

    const icon = document.createElement('span');
    icon.className = 'tab-icon';
    icon.innerHTML = SVG_ICONS.globe;
    tab.appendChild(icon);

    const name = document.createElement('span');
    try {
      name.textContent = new URL(activeWebUrl).hostname;
    } catch {
      name.textContent = 'Web Preview';
    }
    tab.appendChild(name);

    const close = document.createElement('span');
    close.className = 'close';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWebPreview(true);
    });
    tab.appendChild(close);

    tab.addEventListener('click', () => {
      closeDiff();
      openWebPreview(activeWebUrl);
    });
    bar.appendChild(tab);
  }

  for (const [termId, term] of openTerminals.entries()) {
    const tab = document.createElement('div');
    tab.className = 'tab term-tab';
    if (termId === activeTerminalId) tab.classList.add('active');
    if (term.proxyConfig) tab.classList.add('proxy-tab');
    tab.title = term.proxyConfig
      ? `${term.title} (${term.proxyConfig.proxy_url})`
      : term.title;

    const icon = document.createElement('span');
    icon.className = 'tab-icon';
    icon.innerHTML = term.proxyConfig ? SVG_ICONS.shield : SVG_ICONS.terminal;
    tab.appendChild(icon);

    const name = document.createElement('span');
    name.textContent = term.title;
    tab.appendChild(name);

    const close = document.createElement('span');
    close.className = 'close';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      closeTerminalTab(termId);
    });
    tab.appendChild(close);

    tab.addEventListener('click', () => {
      closeDiff();
      if (activeWebUrl) closeWebPreview(false);
      activateTerminalTab(termId);
    });
    bar.appendChild(tab);
  }

  const addTabBtn = document.createElement('button');
  addTabBtn.className = 'tab-add-btn';
  addTabBtn.title = 'New Terminal Tab (Ctrl+Shift+T)';
  addTabBtn.innerHTML = SVG_ICONS.plus;
  addTabBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    promptOpenTerminalTab();
  });
  bar.appendChild(addTabBtn);
}

function cycleTab(step) {
  const paths = [...openFiles.keys()];
  if (paths.length < 2) return;
  const current = paths.indexOf(activePath);
  activate(paths[(current + step + paths.length) % paths.length]);
}

// ── Folder ──

async function openFolder(path) {
  if (isPrivateAppRoot(path)) {
    console.warn('Cannot open private app sandbox root:', path);
    return false;
  }
  try {
    await tree.setRoot(path);
  } catch (e) {
    setStatus(`Cannot open ${path}: ${e}`, true);
    return false;
  }
  rootPath = path;
  try {
    localStorage.setItem('geko_last_root', path);
  } catch {}
  const name = api.folderDisplayName(path);
  $('root-name').textContent = name;
  if ($('topbar-root-name')) $('topbar-root-name').textContent = name;
  if ($('quick-open-label')) $('quick-open-label').textContent = `${name} — Go to file...`;
  $('root-path').textContent = path;
  $('root-path').title = path;
  if (activePath) tree.setActive(activePath);
  updateStatus();
  try {
    await api.watchDir(path);
  } catch (e) {
    console.warn('Cannot watch folder:', e);
  }
  gitPanel.refresh();
  return true;
}

// ── File operations ──

async function createEntryUnder(dir) {
  const name = await askText('New name (end with / to create a folder):');
  if (!name) return;
  const path = api.join(dir, name);
  try {
    await api.createEntry(path, name.endsWith('/'));
    await tree.refresh();
    if (!name.endsWith('/')) await openFile(path);
  } catch (e) {
    setStatus(`Cannot create ${name}: ${e}`, true);
  }
}

async function renameEntry(entry) {
  const name = await askText(`Rename ${api.basename(entry.path)} to:`, api.basename(entry.path));
  if (!name || name === api.basename(entry.path)) return;
  const target = api.join(api.dirname(entry.path), name);
  try {
    await api.renameEntry(entry.path, target);
    if (openFiles.has(entry.path)) {
      const open = openFiles.get(entry.path);
      openFiles.delete(entry.path);
      openFiles.set(target, open);
      if (activePath === entry.path) activePath = target;
    }
    await tree.refresh();
    renderTabs();
    updateStatus();
  } catch (e) {
    setStatus(`Cannot rename: ${e}`, true);
  }
}

async function deleteEntry(entry) {
  const kind = entry.is_dir ? 'folder and everything in it' : 'file';
  const confirmed = await askConfirm(`Delete ${api.basename(entry.path)}? This ${kind} cannot be recovered.`, 'Delete');
  if (!confirmed) return;
  try {
    await api.deleteEntry(entry.path);
    for (const path of [...openFiles.keys()]) {
      if (path === entry.path || path.startsWith(entry.path + '/')) {
        openFiles.get(path).model.dispose();
        openFiles.delete(path);
        if (activePath === path) activePath = null;
      }
    }
    if (!activePath) {
      const next = [...openFiles.keys()].pop();
      if (next) activate(next);
      else editor.setModel(null);
    }
    await tree.refresh();
    renderTabs();
    updateStatus();
  } catch (e) {
    setStatus(`Cannot delete: ${e}`, true);
  }
}

function showEntryMenu(entry, x, y) {
  const parent = entry.is_dir ? entry.path : api.dirname(entry.path);
  showMenu(x, y, [
    entry.is_dir
      ? {
          label: 'Open as root',
          action: async () => {
            await openFolder(entry.path);
            await terminal.setCwd(entry.path);
          },
        }
      : { label: 'Open', action: () => openFile(entry.path) },
    { label: 'New file / folder here…', action: () => createEntryUnder(parent) },
    { separator: true },
    { label: 'Rename…', action: () => renameEntry(entry) },
    { label: 'Copy path', action: () => copyText(entry.path) },
    { separator: true },
    { label: 'Delete…', action: () => deleteEntry(entry), danger: true },
  ]);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    setStatus('Path copied');
  } catch {
    setStatus('Clipboard is not available', true);
  }
}

// ── Toolbar / commands ──

async function chooseFolder() {
  const picked = api.hasNativeFolderPicker
    ? await api.pickFolder(rootPath ?? undefined)
    : await askFolder(await api.quickRoots(), rootPath ?? '');
  if (!picked) return;
  await openFolder(picked);
  await terminal.setCwd(picked);
}

$('btn-open').addEventListener('click', chooseFolder);
$('btn-open-file')?.addEventListener('click', chooseFile);
$('btn-open-file-sidebar')?.addEventListener('click', chooseFile);

$('btn-img-zoom-in')?.addEventListener('click', () => updateImgZoom(currentImgZoom + 0.25));
$('btn-img-zoom-out')?.addEventListener('click', () => updateImgZoom(currentImgZoom - 0.25));
$('btn-img-zoom-reset')?.addEventListener('click', () => updateImgZoom(1));
$('btn-img-zoom-fit')?.addEventListener('click', () => {
  const img = $('image-preview-img');
  if (img) {
    img.style.maxWidth = '100%';
    img.style.maxHeight = '100%';
    img.style.transform = 'none';
  }
  currentImgZoom = 1;
  if ($('image-preview-zoom-val')) $('image-preview-zoom-val').textContent = 'Fit';
});
$('btn-close-image-preview')?.addEventListener('click', () => activePath && closeFile(activePath));
$('btn-close-binary-preview')?.addEventListener('click', () => activePath && closeFile(activePath));
$('btn-binary-force-text')?.addEventListener('click', () => activePath && forceOpenAsText(activePath));

// Drag & drop handlers
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  const overlay = $('drop-overlay');
  if (overlay) overlay.style.display = 'flex';
});
window.addEventListener('dragleave', (e) => {
  if (e.relatedTarget === null || e.clientX <= 0 || e.clientY <= 0) {
    const overlay = $('drop-overlay');
    if (overlay) overlay.style.display = 'none';
  }
});
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  const overlay = $('drop-overlay');
  if (overlay) overlay.style.display = 'none';
  if (e.dataTransfer?.files?.length) {
    for (const f of e.dataTransfer.files) {
      if (f.path) {
        await handleIncomingPath(f.path);
      } else {
        const content = await f.text().catch(() => '');
        await openFile(f.name, { temporary: true, content, saved: content });
        setStatus(`Opened '${f.name}' as temporary file`);
      }
    }
  }
});

$('btn-up').addEventListener('click', async () => {
  if (!rootPath) return;
  const parent = api.dirname(rootPath);
  if (parent === rootPath) return;
  await openFolder(parent);
  await terminal.setCwd(parent);
});

$('btn-save').addEventListener('click', () => saveFile());
$('btn-goto').addEventListener('click', () => quickOpen());
$('btn-refresh').addEventListener('click', () => tree.refresh());

$('btn-new-file').addEventListener('click', () => {
  if (!rootPath) return setStatus('Open a folder first', true);
  createEntryUnder(rootPath);
});

const isNarrow = () => window.matchMedia('(max-width: 700px)').matches;

function setSidebar(open) {
  document.body.classList.toggle('sidebar-open', open);
  if (!open) {
    editor.focus();
    if (isNarrow()) {
      document.querySelectorAll('.mobile-nav-item[data-view]').forEach((el) => {
        el.classList.remove('active');
      });
    }
  } else if (isNarrow()) {
    document.querySelectorAll('.mobile-nav-item[data-view]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-view') === currentView);
    });
  }
}

$('btn-menu').addEventListener('click', () => setSidebar(!document.body.classList.contains('sidebar-open')));
$('scrim').addEventListener('click', () => setSidebar(false));

function toggleTerminal(force) {
  const panel = $('panel');
  const resizer = $('resizer-panel');
  const hide = force ?? !panel.classList.contains('hidden');
  panel.classList.toggle('hidden', hide);
  resizer.classList.toggle('hidden', hide);
  if (!hide) {
    if (isNarrow()) {
      const isKeyboardOpen = document.body.classList.contains('keyboard-open');
      if (isKeyboardOpen && window.visualViewport) {
        const topbarHeight = $('topbar')?.offsetHeight || 42;
        panel.style.height = `${Math.max(120, window.visualViewport.height - topbarHeight)}px`;
      } else {
        panel.style.height = '42vh';
      }
    }
    terminal.fit();
    terminal.focus();
    terminal.term.scrollToBottom();
  } else {
    editor.focus();
  }
}

$('btn-toggle-terminal').addEventListener('click', () => toggleTerminal());
$('btn-close-terminal').addEventListener('click', () => toggleTerminal(true));
$('btn-restart-terminal').addEventListener('click', async () => {
  const mode = currentShellMode === 'native' ? 'native' : 'alpine';
  await startShell(mode);
});

// ── Linux Environment (Alpine + PRoot) ──

let currentShellMode = 'auto';
let autoInstallTried = false;
// Only an install the user asked for is allowed to pop the terminal open; the
// first-launch one finishes in the background without stealing the screen.
let openTerminalAfterInstall = true;

let installWatch = null;
const linuxLogLines = [];

/** Append one setup line to the log box, keeping it scrolled to the newest line. */
function appendLinuxLog(line) {
  linuxLogLines.push(line);
  if (linuxLogLines.length > 300) linuxLogLines.shift();
  const box = $('linux-log');
  if (!box) return;
  box.textContent = linuxLogLines.join('\n');
  if (box.style.display !== 'none') box.scrollTop = box.scrollHeight;
}

function showLinuxLog(visible) {
  const box = $('linux-log');
  if (!box) return;
  box.style.display = visible ? 'block' : 'none';
  if (visible) box.scrollTop = box.scrollHeight;
  terminal.fit();
}


/** Poll while an install runs — it may have been started by the backend before
 * the webview attached its event listeners. */
function watchInstall() {
  if (installWatch) return;
  installWatch = setInterval(async () => {
    const status = await api.getLinuxEnvStatus().catch(() => null);
    if (!status || status.is_installing) return;
    clearInterval(installWatch);
    installWatch = null;
    await updateLinuxEnvUI();
    if (status.is_installed) await linuxEnvReady();
  }, 2000);
}

/** Switch the terminal over to Alpine once the environment exists. */
async function linuxEnvReady() {
  if (currentShellMode === 'native') return;
  currentShellMode = 'alpine';
  const selectShell = $('select-shell');
  if (selectShell) selectShell.value = 'alpine';
  if (openTerminalAfterInstall) {
    toggleTerminal(false);
  }
  await startShell('alpine');
}

async function updateLinuxEnvUI() {
  const btnInstall = $('btn-install-linux');
  const selectShell = $('select-shell');
  const btnSettings = $('btn-alpine-settings');
  const progressBox = $('linux-progress');
  const topbarBadge = $('topbar-linux-badge');
  const topbarText = $('topbar-linux-text');
  if (!btnInstall || !selectShell) return;

  try {
    const status = await api.getLinuxEnvStatus();
    if (status.is_installing) {
      btnInstall.style.display = 'none';
      selectShell.style.display = 'none';
      if (btnSettings) btnSettings.style.display = 'none';
      progressBox.style.display = 'flex';
      if (topbarBadge) {
        topbarBadge.style.display = 'inline-flex';
        topbarBadge.className = 'topbar-linux-badge installing';
        if (topbarText) topbarText.textContent = 'Installing…';
      }
      watchInstall();
    } else if (status.is_installed) {
      btnInstall.style.display = 'none';
      selectShell.style.display = 'inline-block';
      selectShell.value = currentShellMode === 'native' ? 'native' : 'alpine';
      if (btnSettings) btnSettings.style.display = 'inline-flex';
      progressBox.style.display = 'none';

      const config = await api.getAlpineConfig().catch(() => null);
      const branchName = config?.current_branch || 'v3.22';
      if (btnSettings) {
        btnSettings.title = `Alpine settings (current branch: ${branchName})`;
      }
      if (topbarBadge) {
        topbarBadge.style.display = 'inline-flex';
        topbarBadge.className = 'topbar-linux-badge installed';
        if (topbarText) topbarText.textContent = `Alpine ${branchName}`;
        topbarBadge.title = `Alpine Linux (${branchName})\nClick to change version / settings`;
      }
    } else {
      btnInstall.style.display = 'inline-flex';
      btnInstall.textContent = '🐧 Install Linux';
      selectShell.style.display = 'none';
      if (btnSettings) btnSettings.style.display = 'none';
      progressBox.style.display = 'none';
      if (topbarBadge) {
        topbarBadge.style.display = 'inline-flex';
        topbarBadge.className = 'topbar-linux-badge not-installed';
        if (topbarText) topbarText.textContent = 'Install Linux';
        topbarBadge.title = 'Click to set up Alpine Linux';
      }
    }
  } catch {
    btnInstall.style.display = 'none';
    selectShell.style.display = 'none';
    if (btnSettings) btnSettings.style.display = 'none';
  }
}

async function triggerInstallLinux({ openTerminal = true, branch = null } = {}) {
  openTerminalAfterInstall = openTerminal;
  showLinuxLog(openTerminal);
  const progressBox = $('linux-progress');
  const progressText = $('linux-progress-text');
  const progressBar = $('linux-progress-bar');
  const btnInstall = $('btn-install-linux');

  btnInstall.style.display = 'none';
  progressBox.style.display = 'flex';
  progressText.textContent = 'Downloading Alpine Linux & PRoot (~7 MB)...';
  progressBar.style.width = '10%';

  try {
    await api.installLinuxEnv(branch);
  } catch (e) {
    setStatus(`Installation failed: ${e}`, true);
    await updateLinuxEnvUI();
  }
}

/**
 * The Alpine environment is what makes `apk`, git and compilers available, so it
 * is set up on first launch instead of waiting for the user to find the button.
 */
async function ensureLinuxEnv() {
  if (autoInstallTried) return;
  autoInstallTried = true;
  try {
    const status = await api.getLinuxEnvStatus();
    if (status.is_installed) return;
    if (status.is_installing) {
      openTerminalAfterInstall = false;
      watchInstall();
      return;
    }
    setStatus('Setting up Alpine Linux environment (~7 MB)...');
    await triggerInstallLinux({ openTerminal: false });
  } catch {
    // No Tauri backend (browser preview) — nothing to install.
  }
}

$('btn-install-linux')?.addEventListener('click', () => triggerInstallLinux());
$('topbar-linux-badge')?.addEventListener('click', async () => {
  try {
    const status = await api.getLinuxEnvStatus();
    if (status.is_installed) {
      openAlpineSettingsModal();
    } else if (!status.is_installing) {
      triggerInstallLinux();
    }
  } catch {
    toggleTerminal(false);
  }
});

$('btn-alpine-settings')?.addEventListener('click', () => openAlpineSettingsModal());

$('select-shell')?.addEventListener('change', async (e) => {
  if (e.target.value === 'settings') {
    e.target.value = currentShellMode === 'native' ? 'native' : 'alpine';
    openAlpineSettingsModal();
    return;
  }
  if (e.target.value === 'reinstall') {
    e.target.value = currentShellMode === 'native' ? 'native' : 'alpine';
    await reinstallLinuxEnv();
    return;
  }
  await startShell(e.target.value);
});

/** Start the requested shell, dropping back to the native one if Alpine refuses. */
async function startShell(mode) {
  currentShellMode = mode;
  const selectShell = $('select-shell');
  if (await terminal.restart(rootPath, mode)) {
    if (selectShell) selectShell.value = mode;
    return;
  }
  if (mode !== 'alpine') return;
  currentShellMode = 'native';
  if (selectShell) selectShell.value = 'native';
  await terminal.restart(rootPath, 'native');
}

/** Wipe and rebuild the environment — the fix when apk or the shell misbehaves. */
async function reinstallLinuxEnv(branch = null) {
  try {
    // Detach from the rootfs before deleting it, but keep Alpine as the wanted
    // shell so the terminal returns to it once the new install lands.
    currentShellMode = 'auto';
    await terminal.restart(rootPath, 'native');
    await api.removeLinuxEnv();
    await updateLinuxEnvUI();
    await triggerInstallLinux({ branch });
  } catch (err) {
    setStatus(`Reinstall failed: ${err}`, true);
    await updateLinuxEnvUI();
  }
}

/** Modal dialog for switching Alpine Linux version / branch and managing AI assistants. */
async function openAlpineSettingsModal() {
  const existing = document.getElementById('alpine-settings-modal');
  if (existing) existing.remove();

  let config;
  let aiKeys = { anthropic: '', openai: '', gemini: '', openrouter: '' };
  let cliStatusList = [];
  try {
    [config, aiKeys, cliStatusList] = await Promise.all([
      api.getAlpineConfig().catch(() => ({ current_branch: 'v3.22', edge_enabled: false, available_branches: ['v3.22', 'v3.23', 'edge'] })),
      api.getAiApiKeys().catch(() => ({ anthropic: '', openai: '', gemini: '', openrouter: '' })),
      api.getAiCliStatus().catch(() => []),
    ]);
  } catch (err) {
    config = { current_branch: 'v3.22', edge_enabled: false, available_branches: ['v3.22', 'v3.23', 'edge'] };
    aiKeys = { anthropic: '', openai: '', gemini: '', openrouter: '' };
    cliStatusList = [];
  }

  const installedMap = new Map(cliStatusList.map((s) => [s.id, Boolean(s.installed)]));
  const configuredKeysCount = AI_API_PROVIDERS.filter((p) => Boolean(aiKeys[p.id])).length;
  const escapeAttr = (val) =>
    String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const branches = [
    { id: 'v3.22', name: 'v3.22 (Стабильная)', desc: 'Go 1.24, Python 3.12, Node 22' },
    { id: 'v3.23', name: 'v3.23 (Стабильная)', desc: 'Go 1.25, свежие библиотеки' },
    { id: 'edge', name: 'edge (Rolling / Новейшая)', desc: 'Go 1.27+, новейшие пакеты' },
  ];

  const overlay = document.createElement('div');
  overlay.id = 'alpine-settings-modal';
  overlay.className = 'modal-overlay';

  overlay.innerHTML = `
    <div class="modal-box alpine-modal">
      <div class="modal-header">
        <div class="modal-title">🐧 Окружение Alpine Linux</div>
        <button class="icon-button" id="btn-close-alpine-modal" title="Закрыть">×</button>
      </div>
      <div class="modal-body">
        <div class="alpine-status-bar">
          <span class="alpine-status-label">Текущая ветка:</span>
          <span class="alpine-branch-pill">${config.current_branch}</span>
          ${config.edge_enabled ? '<span class="alpine-edge-pill">+ @edge</span>' : ''}
        </div>

        <details class="ai-keys-panel" ${configuredKeysCount === 0 ? 'open' : ''}>
          <summary class="ai-keys-summary">
            <span>🔑 API-ключи провайдеров</span>
            <span class="ai-keys-count" id="ai-keys-count">${configuredKeysCount}/${AI_API_PROVIDERS.length} настроено</span>
          </summary>
          <div class="ai-keys-body">
            ${AI_API_PROVIDERS.map(
              (provider) => `
              <div class="ai-preset-key-row">
                <label class="ai-key-label" for="inp-ai-key-${provider.id}">${provider.label}</label>
                <input
                  type="password"
                  id="inp-ai-key-${provider.id}"
                  data-provider="${provider.id}"
                  placeholder="${provider.placeholder}"
                  value="${escapeAttr(aiKeys[provider.id])}"
                />
                <button class="btn-primary btn-save-ai-key" data-provider="${provider.id}">Сохранить</button>
              </div>
            `
            ).join('')}
          </div>
        </details>

        <div class="alpine-section-title">🤖 AI-Ассистенты и CLI (Топ-5, native musl):</div>
        <div class="alpine-ai-presets">
          ${AI_CLI_PRESETS.map((preset) => {
            const isInstalled = installedMap.get(preset.id) === true;
            return `
            <div class="ai-preset-card" data-preset="${preset.id}">
              <div class="ai-preset-header">
                <div class="ai-preset-title-wrap">
                  <span class="ai-preset-title">${preset.name}</span>
                  <span class="ai-preset-status ${isInstalled ? 'installed' : 'missing'}">${isInstalled ? '✓ Установлен' : 'Не установлен'}</span>
                </div>
                <span class="ai-preset-tag" title="${preset.stack}">${preset.tag}</span>
              </div>
              <div class="ai-preset-desc">${preset.description}</div>
              <div class="ai-preset-actions">
                <button class="btn-secondary btn-install-ai-cli" data-preset="${preset.id}">
                  ${isInstalled ? `🔄 Обновить (${preset.installCommand})` : `📦 Установить (${preset.installCommand})`}
                </button>
                <button class="btn-primary btn-run-ai-cli" data-preset="${preset.id}">
                  ▶ Запустить (${preset.command})
                </button>
              </div>
            </div>
          `;
          }).join('')}
        </div>

        <div class="alpine-section-title">Ветка пакетов Alpine:</div>
        <div class="alpine-branch-list">
          ${branches
            .map(
              (b) => `
            <label class="alpine-branch-option ${b.id === config.current_branch ? 'selected' : ''}">
              <input type="radio" name="alpine-branch" value="${b.id}" ${b.id === config.current_branch ? 'checked' : ''} />
              <div class="alpine-branch-info">
                <div class="alpine-branch-name">${b.name}</div>
                <div class="alpine-branch-desc">${b.desc}</div>
              </div>
            </label>
          `
            )
            .join('')}
        </div>

        <div class="alpine-options">
          <label class="alpine-checkbox-option" id="label-enable-edge">
            <input type="checkbox" id="chk-enable-edge" ${config.edge_enabled || config.current_branch !== 'edge' ? 'checked' : ''} />
            <span>Подключить <code>@edge</code> параллельно (установка через <code>apk add pkg@edge</code>)</span>
          </label>
          <label class="alpine-checkbox-option">
            <input type="checkbox" id="chk-run-upgrade" />
            <span>Обновить все установленные пакеты до выбранной ветки (<code>apk upgrade</code>)</span>
          </label>
        </div>

        <div class="alpine-modal-footer">
          <button class="btn-danger" id="btn-alpine-reinstall" title="Переустановить Alpine с нуля">С нуля 🔄</button>
          <div class="spacer"></div>
          <button class="btn-secondary" id="btn-alpine-cancel">Отмена</button>
          <button class="btn-primary" id="btn-alpine-apply">Применить ветку</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const closeModal = () => overlay.remove();

  overlay.querySelector('#btn-close-alpine-modal')?.addEventListener('click', closeModal);
  overlay.querySelector('#btn-alpine-cancel')?.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  const refreshKeyCount = () => {
    const countEl = overlay.querySelector('#ai-keys-count');
    if (!countEl) return;
    const n = AI_API_PROVIDERS.filter((p) => {
      const inp = overlay.querySelector(`#inp-ai-key-${p.id}`);
      return Boolean(inp?.value?.trim());
    }).length;
    countEl.textContent = `${n}/${AI_API_PROVIDERS.length} настроено`;
  };

  // AI API key handlers
  overlay.querySelectorAll('.btn-save-ai-key').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const providerId = btn.dataset.provider;
      const provider = AI_API_PROVIDERS.find((p) => p.id === providerId);
      const inp = overlay.querySelector(`#inp-ai-key-${providerId}`);
      const keyVal = inp?.value?.trim() || '';
      const origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = '...';
      try {
        await api.setAiApiKey(providerId, keyVal);
        refreshKeyCount();
        const label = provider ? provider.label : providerId;
        setStatus(keyVal ? `API ключ ${label} сохранён` : `API ключ ${label} удалён`);
        btn.textContent = '✓';
        setTimeout(() => {
          btn.textContent = origText;
          btn.disabled = false;
        }, 1500);
      } catch (e) {
        setStatus(`Ошибка сохранения ключа: ${e}`, true);
        btn.textContent = origText;
        btn.disabled = false;
      }
    });
  });

  // Top-5 AI CLI install/launch handlers
  overlay.querySelectorAll('.btn-install-ai-cli').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const preset = AI_CLI_PRESETS.find((p) => p.id === btn.dataset.preset);
      if (!preset) return;
      closeModal();
      await openTerminalTab({
        shellMode: 'alpine',
        initCommand: preset.installCommand,
        customTitle: preset.installTitle,
      });
    });
  });

  overlay.querySelectorAll('.btn-run-ai-cli').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const preset = AI_CLI_PRESETS.find((p) => p.id === btn.dataset.preset);
      if (!preset) return;
      closeModal();
      await openTerminalTab({
        shellMode: 'alpine',
        initCommand: preset.command,
        customTitle: preset.tabTitle,
      });
    });
  });

  const branchRadios = overlay.querySelectorAll('input[name="alpine-branch"]');
  const chkEdge = overlay.querySelector('#chk-enable-edge');
  const labelEdge = overlay.querySelector('#label-enable-edge');

  const updateEdgeVisibility = (selected) => {
    if (selected === 'edge') {
      chkEdge.disabled = true;
      labelEdge.style.opacity = '0.5';
    } else {
      chkEdge.disabled = false;
      labelEdge.style.opacity = '1';
    }
  };

  branchRadios.forEach((r) => {
    r.addEventListener('change', (e) => {
      overlay.querySelectorAll('.alpine-branch-option').forEach((el) => el.classList.remove('selected'));
      r.closest('.alpine-branch-option')?.classList.add('selected');
      updateEdgeVisibility(e.target.value);
    });
  });

  updateEdgeVisibility(config.current_branch);

  overlay.querySelector('#btn-alpine-apply')?.addEventListener('click', async () => {
    const selectedBranch = overlay.querySelector('input[name="alpine-branch"]:checked')?.value || 'v3.22';
    const enableEdge = chkEdge.checked;
    const runUpgrade = overlay.querySelector('#chk-run-upgrade')?.checked || false;

    closeModal();
    setStatus(`Переключение Alpine на ${selectedBranch}...`);
    toggleTerminal(false);
    showLinuxLog(true);

    try {
      await api.setAlpineBranch({ branch: selectedBranch, enableEdge, runUpgrade });
      await updateLinuxEnvUI();
    } catch (e) {
      setStatus(`Ошибка переключения: ${e}`, true);
    }
  });

  overlay.querySelector('#btn-alpine-reinstall')?.addEventListener('click', async () => {
    const selectedBranch = overlay.querySelector('input[name="alpine-branch"]:checked')?.value || 'v3.22';
    const confirmed = await askConfirm(
      `Переустановить Alpine Linux на ветку ${selectedBranch}? Все пакеты и файлы внутри rootfs будут пересозданы.`,
      'Переустановить'
    );
    if (!confirmed) return;
    closeModal();
    await reinstallLinuxEnv(selectedBranch);
  });
}

api.onLinuxEnvLog((payload) => appendLinuxLog(payload.message));

$('btn-linux-log')?.addEventListener('click', () => {
  const box = $('linux-log');
  if (!box) return;
  if (!linuxLogLines.length) appendLinuxLog('No Linux setup activity yet.');
  const show = box.style.display === 'none';
  if (show) toggleTerminal(false);
  showLinuxLog(show);
});

api.onLinuxEnvProgress((payload) => {
  const progressBox = $('linux-progress');
  const progressText = $('linux-progress-text');
  const progressBar = $('linux-progress-bar');
  if (progressBox) progressBox.style.display = 'flex';
  if (progressText) progressText.textContent = `${payload.message} (${payload.percent}%)`;
  if (progressBar) progressBar.style.width = `${payload.percent}%`;
});

api.onLinuxEnvComplete(async (payload) => {
  const progressBox = $('linux-progress');
  if (progressBox) progressBox.style.display = 'none';
  setStatus(payload.message || 'Alpine Linux environment ready!', payload.warning === true);
  // A clean install needs no explanation; a warned one does, so its log stays up.
  showLinuxLog(payload.warning === true);
  if (installWatch) {
    clearInterval(installWatch);
    installWatch = null;
  }
  await updateLinuxEnvUI();
  await linuxEnvReady();
});

api.onLinuxEnvFallback((payload) => {
  currentShellMode = 'native';
  const selectShell = $('select-shell');
  if (selectShell) selectShell.value = 'native';
  setStatus(payload.message, true);
});

api.onLinuxEnvError(async (payload) => {
  const progressBox = $('linux-progress');
  if (progressBox) progressBox.style.display = 'none';
  appendLinuxLog(`error: ${payload.message}`);
  toggleTerminal(false);
  showLinuxLog(true);
  setStatus(`Linux setup error: ${payload.message}`, true);
  await updateLinuxEnvUI();
});

$('term-keys')?.classList.toggle('visible', termKeysVisible);
$('btn-term-keys')?.classList.toggle('active', termKeysVisible);
$('btn-term-keys')?.addEventListener('click', () => {
  toggleTermKeys();
});

// ── Keyboard ──

window.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (!mod) return;

  const inTerminal = $('terminal').contains(e.target);

  // VS Code global shortcuts
  if (e.shiftKey) {
    if (e.key.toLowerCase() === 't') {
      e.preventDefault();
      promptOpenTerminalTab();
      return;
    }
    if (e.key.toLowerCase() === 'g') {
      e.preventDefault();
      setSidebarView('git');
      return;
    }
    if (e.key.toLowerCase() === 'e') {
      e.preventDefault();
      setSidebarView('explorer');
      return;
    }
    if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setSidebarView('search');
      return;
    }
  }

  const handlers = {
    '`': () => toggleTerminal(),
    b: () => setSidebar(!document.body.classList.contains('sidebar-open')),
    Tab: () => cycleTab(e.shiftKey ? -1 : 1),
    o: () => chooseFile(),
    O: () => chooseFile(),
  };
  const editorHandlers = {
    s: () => saveFile(),
    w: () => activePath && closeFile(activePath),
    p: () => quickOpen(),
    o: () => chooseFile(),
    O: () => chooseFile(),
    n: () => rootPath && createEntryUnder(rootPath),
    v: () => e.shiftKey && isMarkdownFile(activePath) && toggleMarkdownPreview(),
    V: () => isMarkdownFile(activePath) && toggleMarkdownPreview(),
  };

  const handler = handlers[e.key] ?? (inTerminal ? undefined : editorHandlers[e.key]);
  if (handler) {
    e.preventDefault();
    handler();
  }
});

// Terminal tab and proxy manager buttons
$('btn-new-term-tab')?.addEventListener('click', () => promptOpenTerminalTab());
$('btn-proxy-manager')?.addEventListener('click', () => showProxyManagerModal());
$('status-proxy')?.addEventListener('click', () => showProxyManagerModal());

// Toolbar buttons for preview & external links
$('btn-close-md-preview')?.addEventListener('click', () => toggleMarkdownPreview(false));

$('btn-web-back')?.addEventListener('click', () => {
  $('web-preview-iframe')?.contentWindow?.history?.back();
});
$('btn-web-forward')?.addEventListener('click', () => {
  $('web-preview-iframe')?.contentWindow?.history?.forward();
});
$('btn-web-reload')?.addEventListener('click', () => {
  const f = $('web-preview-iframe');
  if (f && f.src) f.src = f.src;
});
$('btn-web-external')?.addEventListener('click', () => {
  if (activeWebUrl) api.openExternalUrl(activeWebUrl);
});
$('btn-web-close')?.addEventListener('click', () => {
  closeWebPreview(true);
});

// Intercept clicks on external links globally (preventing full screen webview navigation)
document.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (!a) return;
  const href = a.getAttribute('href');
  if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
  if (/^https?:\/\//i.test(a.href) || /^mailto:/i.test(a.href)) {
    e.preventDefault();
    e.stopPropagation();
    handleExternalLink(a.href);
  }
}, true);

window.addEventListener('geko:open-link', (e) => {
  if (e.detail?.url) handleExternalLink(e.detail.url);
});

async function quickOpen() {
  if (!rootPath) return setStatus('Open a folder first', true);
  const picked = await openPalette(rootPath);
  if (picked) {
    closeDiff();
    await openFile(picked);
  }
}

terminal.term.attachCustomKeyEventHandler((e) => {
  const mod = e.ctrlKey || e.metaKey;
  return !(mod && (e.key === '`' || e.key === 'b' || e.key === 'Tab'));
});

window.addEventListener('beforeunload', (e) => {
  if ([...openFiles.keys()].some(isDirty)) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// ── Drag-to-resize ──

function makeResizer(handle, apply) {
  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    const move = (ev) => apply(ev);
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  });
}

makeResizer($('resizer-sidebar'), (e) => {
  const width = Math.min(Math.max(e.clientX - 48, 150), window.innerWidth * 0.6);
  $('sidebar').style.width = `${width}px`;
});

makeResizer($('resizer-panel'), (e) => {
  const workbench = document.querySelector('.workbench').getBoundingClientRect();
  const height = Math.min(Math.max(workbench.bottom - e.clientY, 60), maxPanelHeight());
  $('panel').style.height = `${height}px`;
  terminal.fit();
});

function isTerminalFocused() {
  const active = document.activeElement;
  return active === terminal?.term?.textarea || $('terminal')?.contains(active);
}

function maxPanelHeight() {
  const main = document.querySelector('.main');
  if (!main) return 220;
  const mainHeight = main.getBoundingClientRect().height;
  const topbar = $('topbar')?.offsetHeight || 0;
  const tabbar = $('tabbar')?.offsetHeight || 0;
  const breadcrumbs = $('breadcrumbs')?.style.display !== 'none' ? ($('breadcrumbs')?.offsetHeight || 0) : 0;
  const resizer = $('resizer-panel')?.offsetHeight || 4;
  const isKeyboardOpen = document.body.classList.contains('keyboard-open');
  const MIN_EDITOR = (isKeyboardOpen && isNarrow() && isTerminalFocused()) ? 0 : 80;
  return Math.max(60, mainHeight - topbar - tabbar - breadcrumbs - resizer - MIN_EDITOR);
}

function clampLayout() {
  const panel = $('panel');
  const maxPanel = maxPanelHeight();
  if (panel.getBoundingClientRect().height > maxPanel) {
    panel.style.height = `${maxPanel}px`;
  }

  const sidebar = $('sidebar');
  const narrow = isNarrow();
  if (narrow) {
    sidebar.style.width = '';
  } else {
    const maxSidebar = Math.max(150, window.innerWidth * 0.6);
    if (sidebar.getBoundingClientRect().width > maxSidebar) {
      sidebar.style.width = `${maxSidebar}px`;
    }
  }

  editor.updateOptions({
    minimap: { enabled: !narrow && window.innerWidth > 900 },
    glyphMargin: !narrow,
    folding: !narrow,
    lineNumbersMinChars: narrow ? 3 : 5,
    lineDecorationsWidth: narrow ? 4 : 10,
  });

  diffEditor.updateOptions({
    renderSideBySide: window.innerWidth > 750,
  });

  terminal.fit();
}

function initViewportKeyboardHandling() {
  if (!window.visualViewport) return;

  const app = $('app');
  const panel = $('panel');

  const onViewportChange = () => {
    const vv = window.visualViewport;
    const isKeyboardOpen = (window.innerHeight - vv.height) > 100;
    document.body.classList.toggle('keyboard-open', isKeyboardOpen);

    // Keep app height matching the visible area above the soft keyboard
    app.style.height = `${vv.height}px`;
    document.documentElement.style.setProperty('--app-height', `${vv.height}px`);

    // Ensure visual viewport isn't panned off-screen
    if (vv.offsetTop > 0) {
      window.scrollTo(0, 0);
    }

    if (!panel.classList.contains('hidden')) {
      if (isKeyboardOpen && isNarrow() && isTerminalFocused()) {
        const topbarHeight = $('topbar')?.offsetHeight || 0;
        const tabbarHeight = $('tabbar')?.offsetHeight || 0;
        const breadcrumbsHeight = $('breadcrumbs')?.style.display !== 'none' ? ($('breadcrumbs')?.offsetHeight || 0) : 0;
        const resizerHeight = $('resizer-panel')?.offsetHeight || 4;
        const chrome = topbarHeight + tabbarHeight + breadcrumbsHeight + resizerHeight;
        const available = Math.max(120, vv.height - chrome);
        panel.style.height = `${available}px`;
      } else if (!isKeyboardOpen && isNarrow()) {
        panel.style.height = '42vh';
      }

      clampLayout();
      terminal.fit();
      terminal.term.scrollToBottom();
    } else {
      clampLayout();
    }
  };

  window.visualViewport.addEventListener('resize', onViewportChange);
  window.visualViewport.addEventListener('scroll', onViewportChange);
}

window.addEventListener('resize', clampLayout);
initViewportKeyboardHandling();

function initSwipeGestures() {
  const targets = [$('editor-container'), $('tabbar')].filter(Boolean);

  for (const el of targets) {
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let tracking = false;

    el.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) {
        tracking = false;
        return;
      }
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      startTime = Date.now();
      tracking = true;
    }, { passive: true });

    el.addEventListener('touchend', (e) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches?.[0];
      if (!t) return;

      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      const dt = Date.now() - startTime;

      // Swipe requirements:
      // - Quick gesture: 50ms <= dt <= 450ms
      // - Substantial horizontal distance: |dx| >= 50px
      // - Strongly horizontal: |dx| > 2 * |dy| to avoid conflicting with vertical code scrolling
      if (dt >= 50 && dt <= 450 && Math.abs(dx) >= 50 && Math.abs(dx) > 2 * Math.abs(dy)) {
        if (dx < 0) {
          cycleTab(1);
        } else {
          cycleTab(-1);
        }
      }
    }, { passive: true });

    el.addEventListener('touchcancel', () => {
      tracking = false;
    }, { passive: true });
  }
}

initSwipeGestures();

async function initAppInfo() {
  try {
    const info = await api.getAppInfo();
    if (!info) return;
    const vText = `v${info.version}`;
    const commitText = info.commit_hash ? ` (${info.commit_hash})` : '';
    const fullText = `Geko ${vText}${commitText} [${info.build_profile}]`;

    const statusVersion = $('status-version');
    if (statusVersion) {
      statusVersion.textContent = `${vText}${commitText}`;
      statusVersion.title = `${fullText} on ${info.target_os} (${info.target_arch})\nClick for build details`;
      statusVersion.addEventListener('click', () => {
        showInfo('About Geko',
          `Geko Code Editor\n` +
          `Version: ${info.version}\n` +
          (info.commit_hash ? `Commit: ${info.commit_hash}\n` : '') +
          `Profile: ${info.build_profile}\n` +
          `Platform: ${info.target_os} (${info.target_arch})\n` +
          `Runtime: ${api.isTauri ? 'Tauri 2 (Native)' : 'Web Browser'}`
        );
      });
    }

    const brand = document.querySelector('.topbar-brand');
    if (brand) {
      brand.title = `${fullText}\nClick for details`;
      brand.style.cursor = 'pointer';
      brand.addEventListener('click', () => {
        showInfo('About Geko',
          `Geko Code Editor\n` +
          `Version: ${info.version}\n` +
          (info.commit_hash ? `Commit: ${info.commit_hash}\n` : '') +
          `Profile: ${info.build_profile}\n` +
          `Platform: ${info.target_os} (${info.target_arch})\n` +
          `Runtime: ${api.isTauri ? 'Tauri 2 (Native)' : 'Web Browser'}`
        );
      });
    }
  } catch (err) {
    console.warn('Could not load app info:', err);
  }
}

async function init() {
  setSidebar(!isNarrow());
  let savedRoot = localStorage.getItem('geko_last_root');
  if (savedRoot && isPrivateAppRoot(savedRoot)) {
    console.log('Resetting private app root from localStorage:', savedRoot);
    localStorage.removeItem('geko_last_root');
    savedRoot = null;
  }
  let opened = false;
  if (savedRoot) {
    try {
      opened = await openFolder(savedRoot);
    } catch {
      opened = false;
    }
  }
  if (!opened) {
    try {
      const defRoot = await api.defaultRoot();
      if (defRoot) {
        await openFolder(defRoot);
      }
    } catch (e) {
      setStatus(`Cannot determine a starting folder: ${e}`, true);
    }
  }

  // Restore previously opened file tabs if any
  try {
    const savedFilesStr = localStorage.getItem('geko_open_files');
    const lastActive = localStorage.getItem('geko_active_file');
    if (savedFilesStr) {
      const savedFiles = JSON.parse(savedFilesStr);
      if (Array.isArray(savedFiles)) {
        for (const filePath of savedFiles) {
          await openFile(filePath).catch(() => {});
        }
      }
    }
    if (lastActive && openFiles.has(lastActive)) {
      activate(lastActive);
    }
  } catch (e) {
    console.warn('Could not restore open files:', e);
  }

  // If still no file is open, try to open README.md or the first file in the opened directory
  if (openFiles.size === 0 && rootPath) {
    try {
      const listing = await api.listDir(rootPath);
      const readme = listing.entries?.find((e) => !e.is_dir && e.name.toLowerCase() === 'readme.md');
      const firstFile = readme || listing.entries?.find((e) => !e.is_dir);
      if (firstFile) {
        await openFile(firstFile.path);
      }
    } catch (e) {
      console.warn('Could not auto-open starter file:', e);
    }
  }

  // Open files requested via CLI arguments or system triggers
  try {
    const cliTargets = await api.getCliOpenTargets();
    if (cliTargets && cliTargets.length > 0) {
      for (const target of cliTargets) {
        await handleIncomingPath(target);
      }
    }
  } catch (e) {
    console.warn('Could not read CLI targets:', e);
  }

  // Listen for files passed from single-instance second launch
  api.onOpenFiles((paths) => {
    if (Array.isArray(paths)) {
      for (const p of paths) {
        handleIncomingPath(p);
      }
    }
  });

  // Listen for native Tauri window drag & drop
  api.onTauriDrop((paths) => {
    if (Array.isArray(paths)) {
      for (const p of paths) {
        handleIncomingPath(p);
      }
    }
  });

  // Listen for Android incoming intent event
  window.addEventListener('geko:open-external-file', (e) => {
    if (e.detail?.path) {
      handleIncomingPath(e.detail.path);
    }
  });
  window.gekoOpenPath = (path) => {
    if (path) handleIncomingPath(path);
  };

  await updateLinuxEnvUI();
  await terminal.start(rootPath, currentShellMode);
  ensureLinuxEnv();
  renderTabs();
  updateStatus();
  clampLayout();
  initAppInfo();
}

init();
