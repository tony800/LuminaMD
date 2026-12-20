import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Replace, X } from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { useI18n } from '../i18n';

export function FindReplaceBar() {
  const { findOpen, findReplaceMode, setFindOpen, tabs, activeTabId, updateTabContent } =
    useEditorStore();
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId);

  useEffect(() => {
    if (findOpen) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [findOpen]);

  const matchCount = useMemo(() => {
    if (!query || !activeTab) return 0;
    const content = activeTab.content;
    const flags = caseSensitive ? 'g' : 'gi';
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = content.match(new RegExp(escaped, flags));
    return matches ? matches.length : 0;
  }, [query, activeTab?.content, caseSensitive]);

  useEffect(() => {
    if (currentIdx >= matchCount) setCurrentIdx(0);
  }, [matchCount, currentIdx]);

  if (!findOpen || !activeTab) return null;

  const handleFindNext = (forward = true) => {
    if (!query || matchCount === 0) return;
    // Use browser native window.find for smooth visual scroll/selection in WYSIWYG DOM
    const win = window as unknown as {
      find?: (
        aString: string,
        aCaseSensitive?: boolean,
        aBackwards?: boolean,
        aWrapAround?: boolean
      ) => boolean;
    };
    if (typeof win.find === 'function') {
      win.find(query, caseSensitive, !forward, true);
    }
    setCurrentIdx((idx) =>
      forward ? (idx + 1) % matchCount : (idx - 1 + matchCount) % matchCount
    );
  };

  const handleReplaceOne = () => {
    if (!query || matchCount === 0) return;
    const flags = caseSensitive ? '' : 'i';
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const next = activeTab.content.replace(new RegExp(escaped, flags), replaceText);
    updateTabContent(activeTab.id, next);
  };

  const handleReplaceAll = () => {
    if (!query || matchCount === 0) return;
    const flags = caseSensitive ? 'g' : 'gi';
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const next = activeTab.content.replace(new RegExp(escaped, flags), replaceText);
    updateTabContent(activeTab.id, next);
  };

  return (
    <div
      className="find-bar no-print"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setFindOpen(false);
      }}
      style={{
        position: 'absolute',
        top: 12,
        right: 24,
        zIndex: 55,
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-strong)',
        borderRadius: 10,
        boxShadow: 'var(--shadow-md)',
        padding: '8px 10px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        minWidth: 320,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleFindNext(!e.shiftKey);
            }
          }}
          placeholder={t.findReplace.findPlaceholder}
          style={{
            flex: 1,
            height: 26,
            padding: '0 8px',
            borderRadius: 6,
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-app)',
            color: 'var(--text-primary)',
            fontSize: 12.5,
            outline: 'none',
          }}
        />
        <span style={{ fontSize: 11.5, color: 'var(--text-muted)', minWidth: 42, textAlign: 'center' }}>
          {matchCount > 0 ? `${currentIdx + 1}/${matchCount}` : '0/0'}
        </span>
        <button
          className={`icon-btn ${caseSensitive ? 'active' : ''}`}
          onClick={() => setCaseSensitive((v) => !v)}
          title={t.findReplace.caseSensitive}
          style={{ fontWeight: 600, fontSize: 11 }}
        >
          Aa
        </button>
        <button className="icon-btn" onClick={() => handleFindNext(false)} title={t.findReplace.prevMatch}>
          <ChevronUp size={14} />
        </button>
        <button className="icon-btn" onClick={() => handleFindNext(true)} title={t.findReplace.nextMatch}>
          <ChevronDown size={14} />
        </button>
        <button
          className={`icon-btn ${findReplaceMode ? 'active' : ''}`}
          onClick={() => setFindOpen(true, !findReplaceMode)}
          title={t.findReplace.replaceOne}
        >
          <Replace size={13} />
        </button>
        <button className="icon-btn" onClick={() => setFindOpen(false)} title={t.findReplace.close}>
          <X size={14} />
        </button>
      </div>

      {findReplaceMode && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder={t.findReplace.replacePlaceholder}
            style={{
              flex: 1,
              height: 26,
              padding: '0 8px',
              borderRadius: 6,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-app)',
              color: 'var(--text-primary)',
              fontSize: 12.5,
              outline: 'none',
            }}
          />
          <button className="icon-btn" onClick={handleReplaceOne} style={{ fontSize: 11.5 }}>
            {t.findReplace.replaceOne}
          </button>
          <button className="icon-btn" onClick={handleReplaceAll} style={{ fontSize: 11.5 }}>
            {t.findReplace.replaceAll}
          </button>
        </div>
      )}
    </div>
  );
}
