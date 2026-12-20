export type FileKind = 'markdown' | 'mermaid' | 'excalidraw';

export type EditorViewMode = 'wysiwyg' | 'source';

export type ThemeId =
  | 'antigravity-light'
  | 'antigravity-dark'
  | 'typora-classic'
  | 'warm-sepia';

export type SidebarTab = 'files' | 'outline' | 'search';

export interface EditorTab {
  id: string;
  title: string;
  path: string | null;
  kind: FileKind;
  content: string;
  savedContent: string;
  viewMode: EditorViewMode;
  isDirty: boolean;
  /** Optional browser FileSystemFileHandle for saving in web fallback mode */
  webHandle?: unknown;
}

export interface FileNode {
  name: string;
  path: string;
  isDir: boolean;
  children?: FileNode[];
  webHandle?: unknown;
}

export interface OutlineItem {
  id: string;
  level: number;
  text: string;
  line: number;
}

export interface SearchMatch {
  filePath: string;
  fileName: string;
  line: number;
  preview: string;
}

export interface DiskDocEntry {
  path: string;
  name: string;
}

export interface TypographySettings {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  maxWidth: number;
  focusMode: boolean;
  typewriterMode: boolean;
  showStatusBar: boolean;
  autoSave: boolean;
  customCss: string;
}

export interface RecentItem {
  name: string;
  path: string;
  isDir: boolean;
  openedAt: number;
}
