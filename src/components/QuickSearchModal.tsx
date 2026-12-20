import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Search, X } from 'lucide-react';
import { FlowchartIcon, MarkdownIcon, WhiteboardIcon } from './Icons';
import { useEditorStore } from '../store/useEditorStore';
import { buildDiskDocIndex, readFileContent, searchDiskContent } from '../platform/bridge';
import type { DiskDocEntry, SearchMatch } from '../types/editor';
import { useI18n } from '../i18n';

export function QuickSearchModal() {
  const { t } = useI18n();
  const {
    quickSearchOpen,
    setQuickSearchOpen,
    fileTree,
    tabs,
    openDocumentTab,
    setActiveTab,
  } = useEditorStore();

  const [mode, setMode] = useState<'files' | 'content'>('files');
  const [query, setQuery] = useState('');
  const [docIndex, setDocIndex] = useState<DiskDocEntry[]>([]);
  const [indexing, setIndexing] = useState(false);
  const [contentMatches, setContentMatches] = useState<SearchMatch[]>([]);
  const [searchingContent, setSearchingContent] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadIndex = async (refresh = false) => {
    setIndexing(true);
    try {
      const list = await buildDiskDocIndex(refresh, fileTree, tabs);
      setDocIndex(list);
    } catch (err) {
      console.error('Index failed:', err);
    } finally {
      setIndexing(false);
    }
  };

  useEffect(() => {
    if (quickSearchOpen) {
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
      if (docIndex.length === 0) {
        void loadIndex(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickSearchOpen]);

  // Content search with 250ms debounce
  useEffect(() => {
    if (!quickSearchOpen || mode !== 'content') return;
    const q = query.trim();
    if (!q) {
      setContentMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingContent(true);
      try {
        const res = await searchDiskContent(q, fileTree, tabs);
        setContentMatches(res);
        setSelectedIdx(0);
      } finally {
        setSearchingContent(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, mode, quickSearchOpen, fileTree, tabs]);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return docIndex.slice(0, 50);
    return docIndex
      .filter(
        (d) => d.name.toLowerCase().includes(q) || d.path.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [docIndex, query]);

  if (!quickSearchOpen) return null;

  const activeListLength = mode === 'files' ? filteredFiles.length : contentMatches.length;

  const openEntry = async (filePath: string, fileName: string) => {
    if (filePath.startsWith('tab://')) {
      const tabId = filePath.replace('tab://', '');
      setActiveTab(tabId);
      setQuickSearchOpen(false);
      return;
    }
    try {
      const content = await readFileContent(filePath);
      openDocumentTab({ path: filePath, title: fileName, content });
      setQuickSearchOpen(false);
    } catch (err) {
      console.error('Failed to open file:', err);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setQuickSearchOpen(false);
    } else if (e.key === 'ArrowDown' && activeListLength > 0) {
      e.preventDefault();
      setSelectedIdx((i) => (i + 1) % activeListLength);
    } else if (e.key === 'ArrowUp' && activeListLength > 0) {
      e.preventDefault();
      setSelectedIdx((i) => (i - 1 + activeListLength) % activeListLength);
    } else if (e.key === 'Enter' && activeListLength > 0) {
      e.preventDefault();
      if (mode === 'files') {
        const item = filteredFiles[selectedIdx] || filteredFiles[0];
        if (item) void openEntry(item.path, item.name);
      } else {
        const item = contentMatches[selectedIdx] || contentMatches[0];
        if (item) void openEntry(item.filePath, item.fileName);
      }
    }
  };

  const renderIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.endsWith('.mmd') || lower.endsWith('.mermaid')) {
      return <FlowchartIcon size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />;
    }
    if (lower.endsWith('.excalidraw')) {
      return <WhiteboardIcon size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />;
    }
    return <MarkdownIcon size={14} style={{ opacity: 0.75, flexShrink: 0 }} />;
  };

  return (
    <div
      className="no-print"
      onClick={() => setQuickSearchOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        background: 'rgba(0, 0, 0, 0.35)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '12vh',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        style={{
          width: 620,
          maxWidth: '92vw',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-md)',
          overflow: 'hidden',
        }}
      >
        {/* Search Input Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 14px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <Search size={16} style={{ color: 'var(--text-muted)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIdx(0);
            }}
            placeholder={
              mode === 'files'
                ? t.quickSearch.placeholderName
                : t.quickSearch.placeholderContent
            }
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              color: 'var(--text-primary)',
              fontSize: 14,
              outline: 'none',
            }}
          />
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              className={`icon-btn ${mode === 'files' ? 'active' : ''}`}
              onClick={() => {
                setMode('files');
                setSelectedIdx(0);
              }}
            >
              {t.quickSearch.modeName}
            </button>
            <button
              className={`icon-btn ${mode === 'content' ? 'active' : ''}`}
              onClick={() => {
                setMode('content');
                setSelectedIdx(0);
              }}
            >
              {t.quickSearch.modeContent}
            </button>
            <button
              className="icon-btn"
              onClick={() => void loadIndex(true)}
              title={t.quickSearch.rebuildIndex}
            >
              <RefreshCw size={13} className={indexing ? 'spin' : ''} />
            </button>
            <button className="icon-btn" onClick={() => setQuickSearchOpen(false)}>
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Results List */}
        <div style={{ maxHeight: 360, overflowY: 'auto', padding: 6 }}>
          {indexing && mode === 'files' && docIndex.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
              {t.quickSearch.indexing}
            </div>
          ) : mode === 'files' ? (
            filteredFiles.length === 0 ? (
              <div style={{ padding: 20, textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
                {t.quickSearch.noMatch}
              </div>
            ) : (
              filteredFiles.map((item, idx) => (
                <div
                  key={item.path}
                  onClick={() => void openEntry(item.path, item.name)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 8,
                    cursor: 'pointer',
                    background: idx === selectedIdx ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    {renderIcon(item.name)}
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 500,
                        color: idx === selectedIdx ? 'var(--accent)' : 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.name}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: 11.5,
                      color: 'var(--text-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      direction: 'rtl',
                      textAlign: 'left',
                    }}
                  >
                    {item.path}
                  </span>
                </div>
              ))
            )
          ) : searchingContent ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
              {t.quickSearch.searching}
            </div>
          ) : contentMatches.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 12.5, color: 'var(--text-muted)' }}>
              {query.trim() ? t.quickSearch.noMatch : t.quickSearch.placeholderContent}
            </div>
          ) : (
            contentMatches.map((m, idx) => (
              <div
                key={`${m.filePath}-${m.line}-${idx}`}
                onClick={() => void openEntry(m.filePath, m.fileName)}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  cursor: 'pointer',
                  background: idx === selectedIdx ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 550 }}>
                  {renderIcon(m.fileName)}
                  <span style={{ color: idx === selectedIdx ? 'var(--accent)' : 'var(--text-primary)' }}>
                    {m.fileName}
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>:{m.line}</span>
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    marginTop: 2,
                    paddingLeft: 20,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {m.preview}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
