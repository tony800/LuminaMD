import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Code2,
  Eye,
  FolderOpen,
  HelpCircle,
  Moon,
  PanelLeft,
  Printer,
  Save,
  Search,
  Settings,
  Sun,
  X,
  FileDown,
} from 'lucide-react';
import { FlowchartIcon, MarkdownIcon, WhiteboardIcon } from './components/Icons';
import { useEditorStore } from './store/useEditorStore';
import {
  exportHtmlFile,
  isSupportedDocFile,
  isTauri,
  openFileDialog,
  saveFileContent,
} from './platform/bridge';
import { Sidebar } from './components/Sidebar';
import { MilkdownEditor } from './components/MilkdownEditor';
import { FindReplaceBar } from './components/FindReplaceBar';
import { SettingsModal } from './components/SettingsModal';
import { HelpModal } from './components/HelpModal';
import { QuickSearchModal } from './components/QuickSearchModal';
import { WelcomeView } from './components/WelcomeView';
import { buildStandaloneHtml } from './utils/exportHtml';
import { useI18n } from './i18n';

const SourceEditor = lazy(() => import('./components/SourceEditor'));
const FlowchartWorkbench = lazy(() => import('./components/FlowchartWorkbench'));
const ExcalidrawWorkbench = lazy(() => import('./components/ExcalidrawWorkbench'));

function countWords(text: string): { words: number; chars: number; minutes: number } {
  const chars = text.length;
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const latin = (text.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[a-zA-Z0-9_]+/g) || []).length;
  const words = cjk + latin;
  const minutes = Math.max(1, Math.ceil(words / 300));
  return { words, chars, minutes };
}

export function App() {
  const {
    tabs,
    activeTabId,
    sidebarOpen,
    setSidebarOpen,
    setSidebarTab,
    setSidebarWidth,
    sidebarWidth,
    theme,
    setTheme,
    typography,
    createNewTab,
    openDocumentTab,
    setActiveTab,
    closeTab,
    updateTabContent,
    markTabSaved,
    toggleActiveViewMode,
    setFindOpen,
    setSettingsOpen,
    quickSearchOpen,
    setQuickSearchOpen,
    helpOpen,
    setHelpOpen,
    syncSampleTabsLocale,
  } = useEditorStore();
  const { locale, t, format } = useI18n();
  const isZh = locale === 'zh-CN';

  useEffect(() => {
    syncSampleTabsLocale(locale);
  }, [locale, syncSampleTabsLocale]);

  const activeTab = tabs.find((t) => t.id === activeTabId) || null;
  const isDark = theme === 'antigravity-dark';
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [saveStatusText, setSaveStatusText] = useState<string | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  // Close export dropdown on outside click
  useEffect(() => {
    if (!exportMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [exportMenuOpen]);

  // Warn before closing window if any tab has unsaved disk changes
  useEffect(() => {
    const hasDirty = tabs.some((t) => t.isDirty);
    if (!hasDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [tabs]);

  // Apply theme attribute to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Listen for Excalidraw #addLibrary= redirect from libraries.excalidraw.com
  useEffect(() => {
    const handleAddLibraryHash = () => {
      const hash = window.location.hash;
      if (!hash || !hash.includes('addLibrary=')) return;
      const params = new URLSearchParams(hash.replace(/^#/, ''));
      const libUrl = params.get('addLibrary');
      if (!libUrl) return;

      // Clear hash cleanly
      window.history.replaceState(null, '', window.location.pathname + window.location.search);

      if (window.opener && typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('luminamd_excalidraw_lib');
        bc.postMessage({ url: libUrl });
        bc.close();
        window.close();
        return;
      }

      // Direct load in main window: ensure an excalidraw tab is active then import
      const hasExcalidraw = tabs.some((t) => t.kind === 'excalidraw');
      if (!hasExcalidraw) {
        createNewTab('excalidraw');
      } else {
        const exTab = tabs.find((t) => t.kind === 'excalidraw');
        if (exTab) setActiveTab(exTab.id);
      }
      setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent('luminamd:import-excalidraw-lib', { detail: { url: libUrl } })
        );
      }, 600);
    };

    handleAddLibraryHash();
    window.addEventListener('hashchange', handleAddLibraryHash);
    return () => window.removeEventListener('hashchange', handleAddLibraryHash);
  }, [createNewTab, setActiveTab, tabs]);

  // Listen for Slash menu request to open Excalidraw whiteboard
  useEffect(() => {
    const onNewExcalidraw = () => createNewTab('excalidraw');
    window.addEventListener('luminamd:new-excalidraw', onNewExcalidraw);
    return () => window.removeEventListener('luminamd:new-excalidraw', onNewExcalidraw);
  }, [createNewTab]);

  // Listen to Tauri initial / single-instance CLI file open events
  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    void (async () => {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const { listen } = await import('@tauri-apps/api/event');

        const initial = await invoke<{ path: string; name: string; content: string } | null>(
          'take_initial_file'
        );
        if (initial) {
          openDocumentTab({
            path: initial.path,
            title: initial.name,
            content: initial.content,
          });
        }

        unlisten = await listen<{ path: string; name: string; content: string }>(
          'open-file-from-cli',
          (event) => {
            openDocumentTab({
              path: event.payload.path,
              title: event.payload.name,
              content: event.payload.content,
            });
          }
        );
      } catch {
        // ignore outside tauri
      }
    })();
    return () => {
      unlisten?.();
    };
  }, [openDocumentTab]);

  const handleOpenFile = useCallback(async () => {
    const res = await openFileDialog();
    if (res) {
      openDocumentTab({
        path: res.path,
        title: res.name,
        content: res.content,
        webHandle: res.webHandle,
      });
    }
  }, [openDocumentTab]);

  const handleSave = useCallback(
    async (forceSaveAs = false, isAuto = false) => {
      if (!activeTab) return;
      const res = await saveFileContent(
        forceSaveAs ? null : activeTab.path,
        activeTab.content,
        activeTab.title,
        forceSaveAs ? undefined : activeTab.webHandle
      );
      if (res) {
        markTabSaved(activeTab.id, res.path, res.name, res.webHandle);
        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;
        setSaveStatusText(isAuto ? `✓ ${t.app.autoSaved} · ${hhmm}` : `✓ ${t.app.saved} · ${hhmm}`);
        setTimeout(() => setSaveStatusText(null), 2600);
      }
    },
    [activeTab, markTabSaved, t.app.autoSaved, t.app.saved]
  );

  const handleCloseTab = useCallback(
    (id: string) => {
      const target = tabs.find((t) => t.id === id);
      if (target?.isDirty) {
        const ok = window.confirm(format(t.app.closeTabConfirm, { title: target.title }));
        if (!ok) return;
      }
      closeTab(id);
    },
    [tabs, closeTab, format, t.app.closeTabConfirm]
  );

  const handleExportHtml = async () => {
    if (!activeTab || !paperRef.current) return;
    const html = buildStandaloneHtml(activeTab.title, paperRef.current.innerHTML);
    const outName = activeTab.title.replace(/\.(md|markdown|mmd|mermaid)$/i, '') + '.html';
    await exportHtmlFile(outName, html);
  };

  // Auto-save after 1.5s idle for files already bound to a path
  useEffect(() => {
    if (!typography.autoSave || !activeTab || !activeTab.path || !activeTab.isDirty) {
      return;
    }
    const timer = setTimeout(() => {
      void handleSave(false, true);
    }, 1500);
    return () => clearTimeout(timer);
  }, [typography.autoSave, activeTab?.id, activeTab?.path, activeTab?.content, activeTab?.isDirty, handleSave]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setHelpOpen(!helpOpen);
        return;
      }
      if (e.key === 'Escape' && helpOpen) {
        setHelpOpen(false);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === 'p') {
        e.preventDefault();
        setQuickSearchOpen(!quickSearchOpen);
      } else if (key === 's' && e.shiftKey) {
        e.preventDefault();
        void handleSave(true);
      } else if (key === 's') {
        e.preventDefault();
        void handleSave(false);
      } else if (key === 'o') {
        e.preventDefault();
        void handleOpenFile();
      } else if (key === 'n') {
        e.preventDefault();
        createNewTab('markdown');
      } else if (key === 'w' && activeTab) {
        e.preventDefault();
        handleCloseTab(activeTab.id);
      } else if (key === '/') {
        e.preventDefault();
        toggleActiveViewMode();
      } else if (key === 'f' && e.shiftKey) {
        e.preventDefault();
        setSidebarTab('search');
      } else if (key === 'f') {
        e.preventDefault();
        setFindOpen(true, false);
      } else if (key === 'h') {
        e.preventDefault();
        setFindOpen(true, true);
      } else if (key === 'l' && e.shiftKey) {
        e.preventDefault();
        setSidebarOpen(!sidebarOpen);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleSave,
    handleOpenFile,
    createNewTab,
    activeTab,
    handleCloseTab,
    toggleActiveViewMode,
    setSidebarTab,
    setFindOpen,
    setSidebarOpen,
    sidebarOpen,
    quickSearchOpen,
    setQuickSearchOpen,
    helpOpen,
    setHelpOpen,
  ]);

  // Sidebar drag resizing
  const startResizingSidebar = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const onMove = (ev: MouseEvent) => {
      setSidebarWidth(startW + (ev.clientX - startX));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  // Drag & drop files into window
  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    for (const file of files) {
      if (isSupportedDocFile(file.name)) {
        const content = await file.text();
        openDocumentTab({
          path: (file as File & { path?: string }).path || file.name,
          title: file.name,
          content,
        });
      }
    }
  };

  const stats = useMemo(
    () => (activeTab ? countWords(activeTab.content) : { words: 0, chars: 0, minutes: 0 }),
    [activeTab?.content]
  );

  return (
    <div
      className="app-shell"
      data-focus-mode={typography.focusMode ? 'true' : 'false'}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      {/* Inject custom user CSS */}
      {typography.customCss && <style>{typography.customCss}</style>}

      {/* Top Bar */}
      <header className="topbar no-print">
        <div className="topbar-left">
          <button
            className={`icon-btn ${sidebarOpen ? 'active' : ''}`}
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title={`${t.app.sidebarToggle} (Ctrl+Shift+L)`}
          >
            <PanelLeft size={15} />
          </button>
          <button
            className="icon-btn"
            onClick={() => createNewTab('markdown')}
            title={`${t.app.newMd} (Ctrl+N)`}
          >
            <MarkdownIcon size={15} />
          </button>
          <button
            className="icon-btn"
            onClick={() => createNewTab('mermaid')}
            title={t.app.newFlowchart}
          >
            <FlowchartIcon size={15} />
          </button>
          <button
            className="icon-btn"
            onClick={() => createNewTab('excalidraw')}
            title={t.app.newWhiteboard}
          >
            <WhiteboardIcon size={15} />
          </button>
          <button className="icon-btn" onClick={handleOpenFile} title={t.app.openFile}>
            <FolderOpen size={15} />
          </button>
          <button
            className="icon-btn"
            onClick={() => setQuickSearchOpen(true)}
            title={t.app.quickSearch}
          >
            <Search size={15} />
          </button>
          <button
            className="icon-btn"
            disabled={!activeTab}
            onClick={() => void handleSave(false)}
            title={t.app.save}
          >
            <Save size={15} />
          </button>
        </div>

        {/* Multi-Tab Strip */}
        <div className="tabs-strip">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              className={`tab-item ${tab.id === activeTabId ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onMouseDown={(e) => {
                if (e.button === 1) {
                  e.preventDefault();
                  handleCloseTab(tab.id);
                }
              }}
              title={tab.path || tab.title}
            >
              {tab.kind === 'mermaid' ? (
                <FlowchartIcon size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              ) : tab.kind === 'excalidraw' ? (
                <WhiteboardIcon size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              ) : (
                <MarkdownIcon size={13} style={{ opacity: 0.72, flexShrink: 0 }} />
              )}
              <span className="tab-title">{tab.title}</span>
              {tab.isDirty && <span className="tab-dirty-dot" title={t.app.unsaved} />}
              <span
                className="tab-close"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCloseTab(tab.id);
                }}
              >
                <X size={11} />
              </span>
            </div>
          ))}
        </div>

        <div className="topbar-right">
          {activeTab && activeTab.kind !== 'excalidraw' && (
            <button
              className={`icon-btn ${activeTab.viewMode === 'source' ? 'active' : ''}`}
              onClick={toggleActiveViewMode}
              title={`${t.app.viewSource} / ${t.app.viewWysiwyg} (Ctrl+/)`}
            >
              {activeTab.viewMode === 'source' ? <Eye size={14} /> : <Code2 size={14} />}
              <span>{activeTab.viewMode === 'source' ? t.app.viewWysiwyg : t.app.viewSource}</span>
            </button>
          )}

          {activeTab && (
            <div ref={exportMenuRef} style={{ position: 'relative' }}>
              <button
                className="icon-btn"
                onClick={() => setExportMenuOpen((v) => !v)}
                title={t.app.moreActions}
              >
                <FileDown size={14} />
                <ChevronDown size={11} style={{ opacity: 0.65 }} />
              </button>

              {exportMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 32,
                    right: 0,
                    zIndex: 90,
                    minWidth: 168,
                    padding: 4,
                    borderRadius: 8,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    boxShadow: 'var(--shadow-md)',
                  }}
                >
                  <div
                    className="slash-item"
                    onClick={() => {
                      setExportMenuOpen(false);
                      void handleSave(true);
                    }}
                  >
                    <Save size={13} />
                    <span>{t.app.saveAs}</span>
                  </div>
                  {activeTab.kind === 'markdown' && (
                    <>
                      <div
                        className="slash-item"
                        onClick={() => {
                          setExportMenuOpen(false);
                          void handleExportHtml();
                        }}
                      >
                        <FileDown size={13} />
                        <span>{t.app.exportHtml}</span>
                      </div>
                      <div
                        className="slash-item"
                        onClick={() => {
                          setExportMenuOpen(false);
                          window.print();
                        }}
                      >
                        <Printer size={13} />
                        <span>{t.app.exportPdf}</span>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            className="icon-btn"
            onClick={() => setTheme(isDark ? 'antigravity-light' : 'antigravity-dark')}
            title={isZh ? '切换亮色 / 深色主题' : 'Toggle Light / Dark Theme'}
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button className="icon-btn" onClick={() => setSettingsOpen(true)} title={t.app.settings}>
            <Settings size={14} />
          </button>
          <button className="icon-btn" onClick={() => setHelpOpen(true)} title={`${t.app.help} (F1)`}>
            <HelpCircle size={14} />
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="workspace-body">
        <Sidebar />
        {sidebarOpen && <div className="sidebar-resizer no-print" onMouseDown={startResizingSidebar} />}

        <main className="editor-main">
          <FindReplaceBar />

          {!activeTab ? (
            <WelcomeView />
          ) : activeTab.kind === 'excalidraw' ? (
            <Suspense
              fallback={
                <div style={{ padding: 32, color: 'var(--text-muted)', fontSize: 13 }}>
                  {isZh ? '正在加载白板画布...' : 'Loading whiteboard...'}
                </div>
              }
            >
              <ExcalidrawWorkbench
                value={activeTab.content}
                onChange={(val) => updateTabContent(activeTab.id, val)}
                isDark={isDark}
                fileName={activeTab.title}
              />
            </Suspense>
          ) : activeTab.kind === 'mermaid' ? (
            <Suspense
              fallback={
                <div style={{ padding: 32, color: 'var(--text-muted)', fontSize: 13 }}>
                  {isZh ? '正在加载流程图工作台...' : 'Loading diagram workbench...'}
                </div>
              }
            >
              <FlowchartWorkbench
                value={activeTab.content}
                onChange={(val) => updateTabContent(activeTab.id, val)}
                isDark={isDark}
                fileName={activeTab.title}
                viewMode={activeTab.viewMode}
              />
            </Suspense>
          ) : activeTab.viewMode === 'source' ? (
            <div style={{ flex: 1, height: '100%', overflow: 'hidden' }}>
              <Suspense
                fallback={
                  <div style={{ padding: 32, color: 'var(--text-muted)', fontSize: 13 }}>
                    {isZh ? '正在加载源码编辑器...' : 'Loading source editor...'}
                  </div>
                }
              >
                <SourceEditor
                  value={activeTab.content}
                  onChange={(val) => updateTabContent(activeTab.id, val)}
                  isDark={isDark}
                  language="markdown"
                />
              </Suspense>
            </div>
          ) : (
            <div ref={scrollContainerRef} className="editor-scroll-container">
              <div
                ref={paperRef}
                className="editor-paper"
                style={
                  {
                    maxWidth: typography.maxWidth >= 1400 ? '100%' : `${typography.maxWidth}px`,
                    '--editor-font-family': typography.fontFamily,
                    '--editor-font-size': `${typography.fontSize}px`,
                    '--editor-line-height': String(typography.lineHeight),
                  } as React.CSSProperties
                }
              >
                <MilkdownEditor
                  tabId={activeTab.id}
                  docPath={activeTab.path}
                  value={activeTab.content}
                  onChange={(md) => updateTabContent(activeTab.id, md)}
                  isDark={isDark}
                  focusMode={typography.focusMode}
                  typewriterMode={typography.typewriterMode}
                  scrollContainerRef={scrollContainerRef}
                />
              </div>
            </div>
          )}

          {dragOver && (
            <div
              style={{
                position: 'absolute',
                inset: 12,
                border: '2px dashed var(--accent)',
                borderRadius: 12,
                background: 'var(--accent-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 15,
                fontWeight: 600,
                color: 'var(--accent)',
                zIndex: 80,
                pointerEvents: 'none',
              }}
            >
              {t.app.dropUnsupported}
            </div>
          )}
        </main>
      </div>

      {/* Bottom Status Bar */}
      {typography.showStatusBar && (
        <footer className="statusbar no-print">
          <div className="statusbar-group">
            <span>{activeTab ? activeTab.path || t.app.draftRestored : isZh ? '就绪' : 'Ready'}</span>
            {saveStatusText && (
              <span style={{ color: 'var(--accent)', fontWeight: 500 }}>{saveStatusText}</span>
            )}
            <span>UTF-8</span>
          </div>
          {activeTab && (
            <div className="statusbar-group">
              <span>{format(t.app.words, { count: stats.words })}</span>
              <span>{format(t.app.chars, { count: stats.chars })}</span>
              <span>{isZh ? `约 ${stats.minutes} 分钟阅读` : `~${stats.minutes} min read`}</span>
              <span>
                {activeTab.kind === 'mermaid'
                  ? t.flow.modeInteractive
                  : activeTab.kind === 'excalidraw'
                  ? t.app.newWhiteboard
                  : activeTab.viewMode === 'source'
                  ? t.app.viewSource
                  : t.app.viewWysiwyg}
              </span>
            </div>
          )}
        </footer>
      )}

      <SettingsModal />
      <HelpModal />
      <QuickSearchModal />
    </div>
  );
}

export default App;
