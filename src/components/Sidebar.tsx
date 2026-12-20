import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FolderOpen,
  ListTree,
  Search,
} from 'lucide-react';
import { FlowchartIcon, MarkdownIcon, WhiteboardIcon } from './Icons';
import { useEditorStore } from '../store/useEditorStore';
import { useI18n } from '../i18n';
import {
  createFileInWorkspace,
  openFolderDialog,
  readFileContent,
  searchWorkspace,
} from '../platform/bridge';
import type { FileNode, SearchMatch } from '../types/editor';

function FileTreeNode({
  node,
  depth,
  activePath,
  onOpenFile,
}: {
  node: FileNode;
  depth: number;
  activePath: string | null;
  onOpenFile: (node: FileNode) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 1);
  const isMmd =
    node.name.toLowerCase().endsWith('.mmd') || node.name.toLowerCase().endsWith('.mermaid');
  const isExcalidraw = node.name.toLowerCase().endsWith('.excalidraw');
  const isActive = !node.isDir && activePath === node.path;

  return (
    <div>
      <div
        onClick={() => {
          if (node.isDir) {
            setExpanded((v) => !v);
          } else {
            onOpenFile(node);
          }
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          paddingLeft: 8 + depth * 14,
          borderRadius: 6,
          cursor: 'pointer',
          fontSize: 12.5,
          background: isActive ? 'var(--accent-soft)' : 'transparent',
          color: isActive ? 'var(--accent)' : 'var(--text-primary)',
        }}
        className="sidebar-node"
      >
        {node.isDir ? (
          expanded ? (
            <ChevronDown size={13} style={{ flexShrink: 0, opacity: 0.65 }} />
          ) : (
            <ChevronRight size={13} style={{ flexShrink: 0, opacity: 0.65 }} />
          )
        ) : isMmd ? (
          <FlowchartIcon size={13} style={{ flexShrink: 0, color: 'var(--accent)' }} />
        ) : isExcalidraw ? (
          <WhiteboardIcon size={13} style={{ flexShrink: 0, color: 'var(--accent)' }} />
        ) : (
          <MarkdownIcon size={13} style={{ flexShrink: 0, opacity: 0.75 }} />
        )}
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {node.name}
        </span>
      </div>
      {node.isDir && expanded && node.children && (
        <div>
          {node.children.map((child) => (
            <FileTreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              activePath={activePath}
              onOpenFile={onOpenFile}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const {
    sidebarOpen,
    sidebarTab,
    sidebarWidth,
    setSidebarOpen,
    setSidebarTab,
    workspaceRootPath,
    workspaceName,
    fileTree,
    setWorkspace,
    outline,
    tabs,
    activeTabId,
    openDocumentTab,
    createNewTab,
  } = useEditorStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';

  if (!sidebarOpen) return null;

  const activeTab = tabs.find((t) => t.id === activeTabId);

  const handleOpenFolder = async () => {
    const res = await openFolderDialog();
    if (res) {
      setWorkspace(res.rootPath, res.rootName, res.tree);
    }
  };

  const handleOpenTreeNode = async (node: FileNode) => {
    if (node.isDir) return;
    try {
      const content = await readFileContent(node.path, node.webHandle);
      openDocumentTab({
        path: node.path,
        title: node.name,
        content,
        webHandle: node.webHandle,
      });
    } catch (err) {
      console.error('Failed to read file:', err);
    }
  };

  const handleNewInWorkspace = async (ext: '.md' | '.mmd') => {
    if (!workspaceRootPath) {
      createNewTab(ext === '.mmd' ? 'mermaid' : 'markdown');
      return;
    }
    const name = window.prompt(
      ext === '.mmd'
        ? isZh ? '输入新流程图文件名：' : 'Enter new flowchart filename:'
        : isZh ? '输入新 Markdown 文件名：' : 'Enter new Markdown filename:',
      ext === '.mmd' ? 'diagram.mmd' : 'note.md'
    );
    if (!name) return;
    const finalName = name.endsWith(ext) ? name : `${name}${ext}`;
    const created = await createFileInWorkspace(workspaceRootPath, finalName);
    if (created) {
      openDocumentTab({
        path: created.path,
        title: created.name,
        content:
          ext === '.mmd'
            ? isZh
              ? 'flowchart TD\n    A[开始] --> B[结束]\n'
              : 'flowchart TD\n    A[Start] --> B[End]\n'
            : '',
        webHandle: created.webHandle,
      });
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const matches = await searchWorkspace(workspaceRootPath, fileTree, searchQuery);
      setSearchResults(matches);
    } finally {
      setSearching(false);
    }
  };

  const findNodeByPath = (nodes: FileNode[], targetPath: string): FileNode | null => {
    for (const n of nodes) {
      if (n.path === targetPath) return n;
      if (n.isDir && n.children) {
        const found = findNodeByPath(n.children, targetPath);
        if (found) return found;
      }
    }
    return null;
  };

  return (
    <aside className="sidebar no-print" style={{ width: sidebarWidth }}>
      <div className="sidebar-tabs">
        <button
          className={`sidebar-tab-btn ${sidebarTab === 'files' ? 'active' : ''}`}
          onClick={() => (sidebarTab === 'files' ? setSidebarOpen(false) : setSidebarTab('files'))}
          title={t.sidebar.tabFiles}
        >
          <FolderOpen size={13} />
          <span>{t.sidebar.tabFiles}</span>
        </button>
        <button
          className={`sidebar-tab-btn ${sidebarTab === 'outline' ? 'active' : ''}`}
          onClick={() =>
            sidebarTab === 'outline' ? setSidebarOpen(false) : setSidebarTab('outline')
          }
          title={t.sidebar.tabOutline}
        >
          <ListTree size={13} />
          <span>{t.sidebar.tabOutline}</span>
        </button>
        <button
          className={`sidebar-tab-btn ${sidebarTab === 'search' ? 'active' : ''}`}
          onClick={() =>
            sidebarTab === 'search' ? setSidebarOpen(false) : setSidebarTab('search')
          }
          title={`${t.sidebar.tabSearch} (Ctrl+Shift+F)`}
        >
          <Search size={13} />
          <span>{t.sidebar.tabSearch}</span>
        </button>
      </div>

      <div className="sidebar-content">
        {sidebarTab === 'files' && (
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px 6px 8px',
                fontSize: 11.5,
                fontWeight: 600,
                color: 'var(--text-secondary)',
              }}
            >
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {workspaceName || t.sidebar.noFolderTitle}
              </span>
              <div style={{ display: 'flex', gap: 2 }}>
                <button
                  className="icon-btn"
                  onClick={() => void handleNewInWorkspace('.md')}
                  title={t.app.newMd}
                >
                  <MarkdownIcon size={13} />
                </button>
                <button
                  className="icon-btn"
                  onClick={() => void handleNewInWorkspace('.mmd')}
                  title={t.app.newFlowchart}
                >
                  <FlowchartIcon size={13} />
                </button>
                <button className="icon-btn" onClick={handleOpenFolder} title={t.app.openFolder}>
                  <FolderOpen size={13} />
                </button>
              </div>
            </div>

            {fileTree.length === 0 ? (
              <div
                style={{
                  padding: '20px 10px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 12,
                }}
              >
                <p style={{ margin: '0 0 10px' }}>{t.sidebar.noFolderDesc}</p>
                <button
                  onClick={handleOpenFolder}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 6,
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {t.sidebar.openFolderBtn}
                </button>
              </div>
            ) : (
              fileTree.map((node) => (
                <FileTreeNode
                  key={node.path}
                  node={node}
                  depth={0}
                  activePath={activeTab?.path || null}
                  onOpenFile={handleOpenTreeNode}
                />
              ))
            )}
          </div>
        )}

        {sidebarTab === 'outline' && (
          <div>
            {outline.length === 0 ? (
              <div
                style={{
                  padding: '20px 10px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 12,
                }}
              >
                {t.sidebar.outlineEmpty}
              </div>
            ) : (
              outline.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent('luminamd:scroll-heading', {
                        detail: { text: item.text },
                      })
                    );
                  }}
                  style={{
                    padding: '5px 8px',
                    paddingLeft: 8 + (item.level - 1) * 12,
                    borderRadius: 6,
                    fontSize: item.level === 1 ? 13 : 12.5,
                    fontWeight: item.level <= 2 ? 550 : 400,
                    color: item.level === 1 ? 'var(--text-primary)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--bg-hover)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  {item.text}
                </div>
              ))
            )}
          </div>
        )}

        {sidebarTab === 'search' && (
          <div>
            <form onSubmit={handleSearch} style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.sidebar.searchPlaceholder}
                style={{
                  flex: 1,
                  height: 28,
                  padding: '0 8px',
                  borderRadius: 6,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-app)',
                  color: 'var(--text-primary)',
                  fontSize: 12,
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                className="icon-btn"
                style={{
                  height: 28,
                  padding: '0 10px',
                  background: 'var(--accent)',
                  color: '#fff',
                }}
              >
                {t.sidebar.tabSearch}
              </button>
            </form>

            {searching && (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: 6 }}>{t.quickSearch.searching}</div>
            )}

            {!searching && searchResults.length === 0 && searchQuery.trim() !== '' && (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: 6 }}>
                {workspaceRootPath ? t.sidebar.searchNoResults : t.sidebar.noFolderTitle}
              </div>
            )}

            {searchResults.map((m, i) => (
              <div
                key={`${m.filePath}-${m.line}-${i}`}
                onClick={async () => {
                  const node = findNodeByPath(fileTree, m.filePath);
                  try {
                    const content = await readFileContent(m.filePath, node?.webHandle);
                    openDocumentTab({
                      path: m.filePath,
                      title: m.fileName,
                      content,
                      webHandle: node?.webHandle,
                    });
                  } catch (err) {
                    console.error(err);
                  }
                }}
                style={{
                  padding: '6px 8px',
                  borderRadius: 6,
                  cursor: 'pointer',
                  marginBottom: 4,
                  border: '1px solid transparent',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--bg-hover)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 550, color: 'var(--text-primary)' }}>
                  {m.fileName} <span style={{ color: 'var(--text-muted)' }}>:{m.line}</span>
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: 'var(--text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginTop: 2,
                  }}
                >
                  {m.preview}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
