import { create } from 'zustand';
import type {
  EditorTab,
  EditorViewMode,
  FileKind,
  FileNode,
  OutlineItem,
  RecentItem,
  SidebarTab,
  ThemeId,
  TypographySettings,
} from '../types/editor';
import { detectFileKind } from '../platform/bridge';
import { getSampleFlowchartMmd, getSampleWelcomeMd } from '../platform/samples';
import { getDict, getLocale, type ResolvedLocale } from '../i18n';

const STORAGE_THEME_KEY = 'luminamd_theme';
const STORAGE_TYPO_KEY = 'luminamd_typography';
const STORAGE_RECENT_KEY = 'luminamd_recent';
const STORAGE_DRAFTS_KEY = 'luminamd_draft_tabs';
const STORAGE_ACTIVE_TAB_KEY = 'luminamd_active_tab';

const DEFAULT_TYPOGRAPHY: TypographySettings = {
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  fontSize: 16,
  lineHeight: 1.75,
  maxWidth: 780,
  focusMode: false,
  typewriterMode: false,
  showStatusBar: true,
  autoSave: true,
  customCss: '',
};

function loadTheme(): ThemeId {
  try {
    const val = localStorage.getItem(STORAGE_THEME_KEY) as ThemeId | null;
    if (
      val === 'antigravity-light' ||
      val === 'antigravity-dark' ||
      val === 'typora-classic' ||
      val === 'warm-sepia'
    ) {
      return val;
    }
  } catch {
    // ignore
  }
  return 'antigravity-light';
}

function loadTypography(): TypographySettings {
  try {
    const raw = localStorage.getItem(STORAGE_TYPO_KEY);
    if (raw) {
      return { ...DEFAULT_TYPOGRAPHY, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_TYPOGRAPHY;
}

function loadRecent(): RecentItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function extractOutline(markdown: string): OutlineItem[] {
  const lines = markdown.split(/\r?\n/);
  const items: OutlineItem[] = [];
  let inCodeFence = false;
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('```') || trimmed.startsWith('~~~')) {
      inCodeFence = !inCodeFence;
      return;
    }
    if (inCodeFence) return;
    const match = /^(#{1,6})\s+(.+?)\s*#*$/.exec(trimmed);
    if (match) {
      items.push({
        id: `heading-${idx}-${match[2].slice(0, 20)}`,
        level: match[1].length,
        text: match[2].replace(/[`*_~]/g, ''),
        line: idx + 1,
      });
    }
  });
  return items;
}

interface EditorState {
  tabs: EditorTab[];
  activeTabId: string | null;
  sidebarOpen: boolean;
  sidebarTab: SidebarTab;
  sidebarWidth: number;
  autoCollapsedByDiagram: boolean;
  workspaceRootPath: string | null;
  workspaceName: string | null;
  fileTree: FileNode[];
  recentItems: RecentItem[];
  theme: ThemeId;
  typography: TypographySettings;
  findOpen: boolean;
  findReplaceMode: boolean;
  settingsOpen: boolean;
  quickSearchOpen: boolean;
  helpOpen: boolean;
  outline: OutlineItem[];

  // Actions
  setSidebarOpen: (open: boolean) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  setSidebarWidth: (width: number) => void;
  setFindOpen: (open: boolean, replaceMode?: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setQuickSearchOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;

  createNewTab: (kind?: FileKind) => void;
  openDocumentTab: (doc: {
    path: string | null;
    title: string;
    content: string;
    webHandle?: unknown;
  }) => void;
  setActiveTab: (id: string) => void;
  closeTab: (id: string) => void;
  updateTabContent: (id: string, content: string) => void;
  markTabSaved: (id: string, path: string, title: string, webHandle?: unknown) => void;
  setTabViewMode: (id: string, mode: EditorViewMode) => void;
  toggleActiveViewMode: () => void;

  setWorkspace: (rootPath: string, name: string, tree: FileNode[]) => void;
  setTheme: (theme: ThemeId) => void;
  updateTypography: (partial: Partial<TypographySettings>) => void;
  addRecentItem: (item: Omit<RecentItem, 'openedAt'>) => void;
  syncSampleTabsLocale: (locale: ResolvedLocale) => void;
}

function makeInitialWelcomeTab(locale: ResolvedLocale = getLocale()): EditorTab {
  const d = getDict(locale);
  const content = getSampleWelcomeMd(locale);
  return {
    id: 'welcome-md',
    title: d.app.welcomeTitle,
    path: null,
    kind: 'markdown',
    content,
    savedContent: content,
    viewMode: 'wysiwyg',
    isDirty: false,
  };
}

function makeInitialFlowchartTab(locale: ResolvedLocale = getLocale()): EditorTab {
  const d = getDict(locale);
  const content = getSampleFlowchartMmd(locale);
  return {
    id: 'sample-mmd',
    title: d.app.sampleFlowTitle,
    path: null,
    kind: 'mermaid',
    content,
    savedContent: content,
    viewMode: 'wysiwyg',
    isDirty: false,
  };
}

function loadInitialTabs(): { tabs: EditorTab[]; activeTabId: string | null } {
  try {
    const raw = localStorage.getItem(STORAGE_DRAFTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EditorTab[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const savedActive = localStorage.getItem(STORAGE_ACTIVE_TAB_KEY);
        const activeId =
          savedActive && parsed.some((t) => t.id === savedActive)
            ? savedActive
            : parsed[0].id;
        return { tabs: parsed, activeTabId: activeId };
      }
    }
  } catch {
    // ignore storage errors
  }
  const welcome = makeInitialWelcomeTab();
  const flow = makeInitialFlowchartTab();
  return {
    tabs: [welcome, flow],
    activeTabId: welcome.id,
  };
}

let draftPersistTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersistDrafts(tabs: EditorTab[], activeTabId: string | null) {
  if (draftPersistTimer) clearTimeout(draftPersistTimer);
  draftPersistTimer = setTimeout(() => {
    try {
      const serializable = tabs.map(({ webHandle: _wh, ...rest }) => ({
        ...rest,
        content: rest.content.length > 500_000 ? rest.content.slice(0, 500_000) : rest.content,
      }));
      localStorage.setItem(STORAGE_DRAFTS_KEY, JSON.stringify(serializable));
      if (activeTabId) {
        localStorage.setItem(STORAGE_ACTIVE_TAB_KEY, activeTabId);
      } else {
        localStorage.removeItem(STORAGE_ACTIVE_TAB_KEY);
      }
    } catch {
      // ignore quota exceeded
    }
  }, 400);
}

const initialSession = loadInitialTabs();
const initialActiveDoc = initialSession.tabs.find((t) => t.id === initialSession.activeTabId);

export const useEditorStore = create<EditorState>((set, get) => ({
  tabs: initialSession.tabs,
  activeTabId: initialSession.activeTabId,
  sidebarOpen: true,
  sidebarTab: 'outline',
  sidebarWidth: 250,
  autoCollapsedByDiagram: false,
  workspaceRootPath: null,
  workspaceName: null,
  fileTree: [],
  recentItems: loadRecent(),
  theme: loadTheme(),
  typography: loadTypography(),
  findOpen: false,
  findReplaceMode: false,
  settingsOpen: false,
  quickSearchOpen: false,
  helpOpen: false,
  outline:
    initialActiveDoc && initialActiveDoc.kind === 'markdown'
      ? extractOutline(initialActiveDoc.content)
      : [],

  setSidebarOpen: (open) => set({ sidebarOpen: open, autoCollapsedByDiagram: false }),
  setSidebarTab: (tab) => set({ sidebarTab: tab, sidebarOpen: true, autoCollapsedByDiagram: false }),
  setSidebarWidth: (width) => set({ sidebarWidth: Math.max(180, Math.min(480, width)) }),
  setFindOpen: (open, replaceMode = false) =>
    set({ findOpen: open, findReplaceMode: replaceMode }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setQuickSearchOpen: (open) => set({ quickSearchOpen: open }),
  setHelpOpen: (open) => set({ helpOpen: open }),

  createNewTab: (kind = 'markdown') => {
    const id = makeId();
    const locale = getLocale();
    const d = getDict(locale);
    const initial =
      kind === 'mermaid'
        ? locale === 'zh-CN'
          ? `flowchart TD\n    A[开始] --> B[处理]\n    B --> C[结束]\n`
          : `flowchart TD\n    A[Start] --> B[Process]\n    B --> C[End]\n`
        : kind === 'excalidraw'
        ? JSON.stringify({ type: 'excalidraw', version: 2, elements: [], appState: {} }, null, 2)
        : '';
    const title =
      kind === 'mermaid'
        ? d.app.untitledMmd
        : kind === 'excalidraw'
        ? d.app.untitledBoard
        : d.app.untitledMd;
    const newTab: EditorTab = {
      id,
      title,
      path: null,
      kind,
      content: initial,
      savedContent: initial,
      viewMode: 'wysiwyg',
      isDirty: false,
    };
    set((state) => {
      const shouldAutoCollapse =
        kind !== 'markdown' && state.sidebarTab === 'outline' && state.sidebarOpen;
      const shouldAutoRestore = kind === 'markdown' && state.autoCollapsedByDiagram;
      return {
        tabs: [...state.tabs, newTab],
        activeTabId: id,
        outline: kind === 'markdown' ? extractOutline(initial) : [],
        sidebarOpen: shouldAutoCollapse
          ? false
          : shouldAutoRestore
          ? true
          : state.sidebarOpen,
        autoCollapsedByDiagram: shouldAutoCollapse
          ? true
          : shouldAutoRestore
          ? false
          : state.autoCollapsedByDiagram,
      };
    });
  },

  openDocumentTab: ({ path, title, content, webHandle }) => {
    const state = get();
    if (path) {
      const existing = state.tabs.find((t) => t.path === path);
      if (existing) {
        const shouldAutoCollapse =
          existing.kind !== 'markdown' && state.sidebarTab === 'outline' && state.sidebarOpen;
        const shouldAutoRestore =
          existing.kind === 'markdown' && state.autoCollapsedByDiagram;
        set({
          activeTabId: existing.id,
          outline: existing.kind === 'markdown' ? extractOutline(existing.content) : [],
          sidebarOpen: shouldAutoCollapse
            ? false
            : shouldAutoRestore
            ? true
            : state.sidebarOpen,
          autoCollapsedByDiagram: shouldAutoCollapse
            ? true
            : shouldAutoRestore
            ? false
            : state.autoCollapsedByDiagram,
        });
        return;
      }
    }
    const kind = detectFileKind(path || title);
    const id = makeId();
    const tab: EditorTab = {
      id,
      title,
      path,
      kind,
      content,
      savedContent: content,
      viewMode: 'wysiwyg',
      isDirty: false,
      webHandle,
    };
    set((s) => {
      const shouldAutoCollapse =
        kind !== 'markdown' && s.sidebarTab === 'outline' && s.sidebarOpen;
      const shouldAutoRestore = kind === 'markdown' && s.autoCollapsedByDiagram;
      return {
        tabs: [...s.tabs, tab],
        activeTabId: id,
        outline: kind === 'markdown' ? extractOutline(content) : [],
        sidebarOpen: shouldAutoCollapse
          ? false
          : shouldAutoRestore
          ? true
          : s.sidebarOpen,
        autoCollapsedByDiagram: shouldAutoCollapse
          ? true
          : shouldAutoRestore
          ? false
          : s.autoCollapsedByDiagram,
      };
    });
    if (path) {
      get().addRecentItem({ name: title, path, isDir: false });
    }
  },

  setActiveTab: (id) => {
    const state = get();
    const tab = state.tabs.find((t) => t.id === id);
    if (!tab) return;
    const shouldAutoCollapse =
      tab.kind !== 'markdown' && state.sidebarTab === 'outline' && state.sidebarOpen;
    const shouldAutoRestore = tab.kind === 'markdown' && state.autoCollapsedByDiagram;
    set({
      activeTabId: id,
      outline: tab.kind === 'markdown' ? extractOutline(tab.content) : [],
      sidebarOpen: shouldAutoCollapse
        ? false
        : shouldAutoRestore
        ? true
        : state.sidebarOpen,
      autoCollapsedByDiagram: shouldAutoCollapse
        ? true
        : shouldAutoRestore
        ? false
        : state.autoCollapsedByDiagram,
    });
  },

  closeTab: (id) => {
    const state = get();
    const idx = state.tabs.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const nextTabs = state.tabs.filter((t) => t.id !== id);
    let nextActiveId = state.activeTabId;
    if (state.activeTabId === id) {
      const fallback = nextTabs[idx] || nextTabs[idx - 1] || null;
      nextActiveId = fallback ? fallback.id : null;
    }
    const activeTab = nextTabs.find((t) => t.id === nextActiveId);
    set({
      tabs: nextTabs,
      activeTabId: nextActiveId,
      outline: activeTab && activeTab.kind === 'markdown' ? extractOutline(activeTab.content) : [],
    });
  },

  updateTabContent: (id, content) => {
    set((state) => {
      const tabs = state.tabs.map((t) =>
        t.id === id
          ? {
              ...t,
              content,
              isDirty: content !== t.savedContent,
            }
          : t
      );
      const isActive = state.activeTabId === id;
      const target = tabs.find((t) => t.id === id);
      return {
        tabs,
        outline:
          isActive && target?.kind === 'markdown' ? extractOutline(content) : state.outline,
      };
    });
  },

  markTabSaved: (id, path, title, webHandle) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id
          ? {
              ...t,
              path,
              title,
              kind: detectFileKind(path || title),
              savedContent: t.content,
              isDirty: false,
              webHandle: webHandle ?? t.webHandle,
            }
          : t
      ),
    }));
    get().addRecentItem({ name: title, path, isDir: false });
  },

  setTabViewMode: (id, mode) => {
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, viewMode: mode } : t)),
    }));
  },

  toggleActiveViewMode: () => {
    const state = get();
    const active = state.tabs.find((t) => t.id === state.activeTabId);
    if (!active) return;
    const nextMode: EditorViewMode = active.viewMode === 'wysiwyg' ? 'source' : 'wysiwyg';
    state.setTabViewMode(active.id, nextMode);
  },

  setWorkspace: (rootPath, name, tree) => {
    set({
      workspaceRootPath: rootPath,
      workspaceName: name,
      fileTree: tree,
      sidebarOpen: true,
      sidebarTab: 'files',
    });
    get().addRecentItem({ name, path: rootPath, isDir: true });
  },

  setTheme: (theme) => {
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore
    }
    set({ theme });
  },

  updateTypography: (partial) => {
    set((state) => {
      const next = { ...state.typography, ...partial };
      try {
        localStorage.setItem(STORAGE_TYPO_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return { typography: next };
    });
  },

  addRecentItem: (item) => {
    set((state) => {
      const filtered = state.recentItems.filter((r) => r.path !== item.path);
      const next = [{ ...item, openedAt: Date.now() }, ...filtered].slice(0, 12);
      try {
        localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return { recentItems: next };
    });
  },

  syncSampleTabsLocale: (locale) => {
    set((state) => {
      const d = getDict(locale);
      let changed = false;
      const nextTabs = state.tabs.map((tab) => {
        if (tab.id === 'welcome-md' && !tab.isDirty && tab.path === null) {
          changed = true;
          const content = getSampleWelcomeMd(locale);
          return { ...tab, title: d.app.welcomeTitle, content, savedContent: content };
        }
        if (tab.id === 'sample-mmd' && !tab.isDirty && tab.path === null) {
          changed = true;
          const content = getSampleFlowchartMmd(locale);
          return { ...tab, title: d.app.sampleFlowTitle, content, savedContent: content };
        }
        return tab;
      });
      if (!changed) return state;
      const active = nextTabs.find((t) => t.id === state.activeTabId);
      return {
        tabs: nextTabs,
        outline: active && active.kind === 'markdown' ? extractOutline(active.content) : state.outline,
      };
    });
  },
}));

// Persist draft tabs and active tab automatically for zero-data-loss recovery
useEditorStore.subscribe((state, prevState) => {
  if (state.tabs !== prevState.tabs || state.activeTabId !== prevState.activeTabId) {
    schedulePersistDrafts(state.tabs, state.activeTabId);
  }
});
