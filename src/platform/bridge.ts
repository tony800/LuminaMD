import type { DiskDocEntry, EditorTab, FileKind, FileNode, SearchMatch } from '../types/editor';
import { compressImageIfNeeded } from '../utils/imageCompress';

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function detectFileKind(nameOrPath: string): FileKind {
  const lower = nameOrPath.toLowerCase();
  if (lower.endsWith('.excalidraw')) {
    return 'excalidraw';
  }
  if (lower.endsWith('.mmd') || lower.endsWith('.mermaid')) {
    return 'mermaid';
  }
  return 'markdown';
}

export function isSupportedDocFile(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith('.md') ||
    lower.endsWith('.markdown') ||
    lower.endsWith('.mmd') ||
    lower.endsWith('.mermaid') ||
    lower.endsWith('.excalidraw') ||
    lower.endsWith('.txt')
  );
}

/** Memory map for web-mode pasted images (relative path -> object URL) */
const webAssetUrls = new Map<string, string>();
let currentWebDirHandle: FileSystemDirectoryHandle | null = null;

async function invokeTauri<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(cmd, args);
}

export async function openFileDialog(): Promise<{
  path: string;
  name: string;
  content: string;
  webHandle?: unknown;
} | null> {
  if (isTauri()) {
    const res = await invokeTauri<{ path: string; name: string; content: string } | null>(
      'open_file_dialog'
    );
    return res;
  }

  // Browser File System Access API fallback
  if ('showOpenFilePicker' in window) {
    try {
      const [handle] = await (window as unknown as {
        showOpenFilePicker: (opts: unknown) => Promise<FileSystemFileHandle[]>;
      }).showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'Markdown & Flowchart Files',
            accept: {
              'text/markdown': ['.md', '.markdown', '.txt'],
              'text/plain': ['.mmd', '.mermaid'],
            },
          },
        ],
      });
      const file = await handle.getFile();
      const content = await file.text();
      return {
        path: file.name,
        name: file.name,
        content,
        webHandle: handle,
      };
    } catch {
      return null;
    }
  }

  // Classic <input type="file"> fallback
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.md,.markdown,.mmd,.mermaid,.txt';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const content = await file.text();
      resolve({ path: file.name, name: file.name, content });
    };
    input.click();
  });
}

async function readWebDirectory(
  dirHandle: FileSystemDirectoryHandle,
  prefix = ''
): Promise<FileNode[]> {
  const nodes: FileNode[] = [];
  for await (const [name, handle] of (
    dirHandle as unknown as AsyncIterable<[string, FileSystemHandle]>
  )) {
    if (name.startsWith('.') || name === 'node_modules') continue;
    const path = prefix ? `${prefix}/${name}` : name;
    if (handle.kind === 'directory') {
      const children = await readWebDirectory(handle as FileSystemDirectoryHandle, path);
      if (children.length > 0 || name === 'assets') {
        nodes.push({ name, path, isDir: true, children, webHandle: handle });
      }
    } else if (isSupportedDocFile(name)) {
      nodes.push({ name, path, isDir: false, webHandle: handle });
    }
  }
  return nodes.sort((a, b) => {
    if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export async function openFolderDialog(): Promise<{
  rootPath: string;
  rootName: string;
  tree: FileNode[];
} | null> {
  if (isTauri()) {
    return invokeTauri<{ rootPath: string; rootName: string; tree: FileNode[] } | null>(
      'open_folder_dialog'
    );
  }

  if ('showDirectoryPicker' in window) {
    try {
      const dirHandle = await (window as unknown as {
        showDirectoryPicker: (opts?: unknown) => Promise<FileSystemDirectoryHandle>;
      }).showDirectoryPicker({ mode: 'readwrite' });
      currentWebDirHandle = dirHandle;
      const tree = await readWebDirectory(dirHandle);
      return {
        rootPath: dirHandle.name,
        rootName: dirHandle.name,
        tree,
      };
    } catch {
      return null;
    }
  }
  return null;
}

export async function readFileContent(path: string, webHandle?: unknown): Promise<string> {
  if (isTauri()) {
    return invokeTauri<string>('read_text_file', { path });
  }
  if (webHandle && typeof (webHandle as FileSystemFileHandle).getFile === 'function') {
    const file = await (webHandle as FileSystemFileHandle).getFile();
    return file.text();
  }
  throw new Error('Cannot read file outside Tauri without a file handle.');
}

export async function saveFileContent(
  path: string | null,
  content: string,
  suggestedName: string,
  webHandle?: unknown
): Promise<{ path: string; name: string; webHandle?: unknown } | null> {
  if (isTauri()) {
    if (path) {
      await invokeTauri<void>('write_text_file', { path, content });
      const name = path.split(/[\\/]/).pop() || suggestedName;
      return { path, name };
    }
    return invokeTauri<{ path: string; name: string } | null>('save_file_dialog', {
      content,
      suggestedName,
    });
  }

  if (webHandle && typeof (webHandle as FileSystemFileHandle).createWritable === 'function') {
    const writable = await (webHandle as FileSystemFileHandle).createWritable();
    await writable.write(content);
    await writable.close();
    const name = (webHandle as FileSystemFileHandle).name;
    return { path: path || name, name, webHandle };
  }

  if ('showSaveFilePicker' in window) {
    try {
      const handle = await (window as unknown as {
        showSaveFilePicker: (opts: unknown) => Promise<FileSystemFileHandle>;
      }).showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: 'Markdown / Flowchart',
            accept: { 'text/markdown': ['.md', '.mmd', '.mermaid', '.txt'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return { path: handle.name, name: handle.name, webHandle: handle };
    } catch {
      return null;
    }
  }

  // Fallback browser download
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  a.click();
  URL.revokeObjectURL(url);
  return { path: suggestedName, name: suggestedName };
}

export async function saveImageAsset(docPath: string | null, rawFile: File): Promise<string> {
  const file = await compressImageIfNeeded(rawFile);
  const ext = file.name?.split('.').pop() || 'png';
  const fileName = `img_${Date.now()}.${ext}`;
  const relPath = `assets/${fileName}`;

  if (isTauri() && docPath) {
    const buffer = await file.arrayBuffer();
    const bytes = Array.from(new Uint8Array(buffer));
    await invokeTauri<string>('save_image_asset', {
      docPath,
      fileName,
      bytes,
    });
    return relPath;
  }

  if (currentWebDirHandle) {
    try {
      const assetsDir = await currentWebDirHandle.getDirectoryHandle('assets', { create: true });
      const fileHandle = await assetsDir.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(file);
      await writable.close();
      const objUrl = URL.createObjectURL(file);
      webAssetUrls.set(relPath, objUrl);
      return relPath;
    } catch {
      // fall through to data URL
    }
  }

  // Pure memory fallback: store object URL keyed by relPath and also return relPath
  const objUrl = URL.createObjectURL(file);
  webAssetUrls.set(relPath, objUrl);
  return relPath;
}

export function resolveImageSrc(docPath: string | null, src: string): string {
  if (!src) return src;
  if (
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('data:') ||
    src.startsWith('blob:') ||
    src.startsWith('asset:')
  ) {
    return src;
  }

  if (webAssetUrls.has(src)) {
    return webAssetUrls.get(src)!;
  }

  if (isTauri() && docPath) {
    // Tauri convertFileSrc is resolved synchronously if global __TAURI_INTERNALS__ is present
    const sep = docPath.includes('\\') ? '\\' : '/';
    const dir = docPath.substring(0, docPath.lastIndexOf(sep));
    const cleanRel = src.replace(/^\.\//, '').replace(/\//g, sep);
    const fullPath = `${dir}${sep}${cleanRel}`;
    try {
      const internals = (
        window as unknown as {
          __TAURI_INTERNALS__?: { convertFileSrc?: (p: string) => string };
        }
      ).__TAURI_INTERNALS__;
      if (internals?.convertFileSrc) {
        return internals.convertFileSrc(fullPath);
      }
    } catch {
      // ignore
    }
  }

  return src;
}

export async function searchWorkspace(
  rootPath: string | null,
  tree: FileNode[],
  query: string
): Promise<SearchMatch[]> {
  const q = query.trim();
  if (!q) return [];

  if (isTauri() && rootPath) {
    return invokeTauri<SearchMatch[]>('search_workspace', { rootPath, query: q });
  }

  // Web fallback: traverse tree and search handles
  const results: SearchMatch[] = [];
  const lowerQ = q.toLowerCase();

  async function walk(nodes: FileNode[]) {
    for (const node of nodes) {
      if (node.isDir && node.children) {
        await walk(node.children);
      } else if (!node.isDir && node.webHandle) {
        try {
          const text = await readFileContent(node.path, node.webHandle);
          const lines = text.split(/\r?\n/);
          lines.forEach((lineText, idx) => {
            if (lineText.toLowerCase().includes(lowerQ)) {
              results.push({
                filePath: node.path,
                fileName: node.name,
                line: idx + 1,
                preview: lineText.trim().slice(0, 140),
              });
            }
          });
        } catch {
          // ignore unreadable files
        }
      }
    }
  }

  await walk(tree);
  return results.slice(0, 200);
}

export async function createFileInWorkspace(
  rootPath: string | null,
  fileName: string
): Promise<{ path: string; name: string; webHandle?: unknown } | null> {
  if (isTauri() && rootPath) {
    const sep = rootPath.includes('\\') ? '\\' : '/';
    const fullPath = `${rootPath}${sep}${fileName}`;
    await invokeTauri<void>('write_text_file', { path: fullPath, content: '' });
    return { path: fullPath, name: fileName };
  }

  if (currentWebDirHandle) {
    const handle = await currentWebDirHandle.getFileHandle(fileName, { create: true });
    return { path: fileName, name: fileName, webHandle: handle };
  }
  return null;
}

export async function exportHtmlFile(suggestedName: string, htmlContent: string): Promise<void> {
  if (isTauri()) {
    await invokeTauri('save_file_dialog', {
      content: htmlContent,
      suggestedName,
    });
    return;
  }
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  a.click();
  URL.revokeObjectURL(url);
}

export async function buildDiskDocIndex(
  refresh: boolean,
  fileTree: FileNode[],
  openTabs: EditorTab[]
): Promise<DiskDocEntry[]> {
  if (isTauri()) {
    return invokeTauri<DiskDocEntry[]>('build_disk_doc_index', { refresh });
  }

  const map = new Map<string, DiskDocEntry>();
  for (const t of openTabs) {
    const key = t.path || `tab://${t.id}`;
    map.set(key, { path: key, name: t.title });
  }
  function walk(nodes: FileNode[]) {
    for (const n of nodes) {
      if (n.isDir && n.children) walk(n.children);
      else if (!n.isDir) {
        map.set(n.path, { path: n.path, name: n.name });
      }
    }
  }
  walk(fileTree);
  return Array.from(map.values());
}

export async function searchDiskContent(
  query: string,
  fileTree: FileNode[],
  openTabs: EditorTab[]
): Promise<SearchMatch[]> {
  const q = query.trim();
  if (!q) return [];

  if (isTauri()) {
    return invokeTauri<SearchMatch[]>('search_disk_content', { query: q });
  }

  const results: SearchMatch[] = [];
  const lowerQ = q.toLowerCase();
  const seen = new Set<string>();

  for (const t of openTabs) {
    const key = t.path || `tab://${t.id}`;
    seen.add(key);
    const lines = t.content.split(/\r?\n/);
    lines.forEach((lineText, idx) => {
      if (lineText.toLowerCase().includes(lowerQ)) {
        results.push({
          filePath: key,
          fileName: t.title,
          line: idx + 1,
          preview: lineText.trim().slice(0, 140),
        });
      }
    });
  }

  async function walk(nodes: FileNode[]) {
    for (const n of nodes) {
      if (n.isDir && n.children) {
        await walk(n.children);
      } else if (!n.isDir && n.webHandle && !seen.has(n.path)) {
        try {
          const text = await readFileContent(n.path, n.webHandle);
          const lines = text.split(/\r?\n/);
          lines.forEach((lineText, idx) => {
            if (lineText.toLowerCase().includes(lowerQ)) {
              results.push({
                filePath: n.path,
                fileName: n.name,
                line: idx + 1,
                preview: lineText.trim().slice(0, 140),
              });
            }
          });
        } catch {
          // ignore
        }
      }
    }
  }
  await walk(fileTree);
  return results.slice(0, 120);
}
