import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Excalidraw, exportToBlob, exportToSvg } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import { Check, Copy, FileCode, ImageDown, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface ExcalidrawWorkbenchProps {
  value: string;
  onChange?: (val: string) => void;
  isDark: boolean;
  fileName?: string;
  mode?: 'standalone' | 'modal';
  onConfirmInsert?: (payload: { pngBlob: Blob; sceneJson: string }) => void;
  onCancelModal?: () => void;
}

export default function ExcalidrawWorkbench({
  value,
  onChange,
  isDark,
  fileName = 'whiteboard',
  mode = 'standalone',
  onConfirmInsert,
  onCancelModal,
}: ExcalidrawWorkbenchProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const apiRef = useRef<any>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';
  const [copied, setCopied] = useState(false);

  const initialData = useMemo(() => {
    const themeVal: 'dark' | 'light' = isDark ? 'dark' : 'light';
    try {
      const parsed = JSON.parse(value || '{}');
      return {
        elements: Array.isArray(parsed.elements) ? parsed.elements : [],
        appState: {
          defaultSidebarDockedPreference: true,
          ...(parsed.appState || {}),
          theme: themeVal,
        },
        files: parsed.files || undefined,
      };
    } catch {
      return {
        elements: [],
        appState: { theme: themeVal, defaultSidebarDockedPreference: true },
      };
    }
    // Parse only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (apiRef.current) {
      apiRef.current.updateScene({
        appState: { theme: isDark ? 'dark' : 'light' },
      });
    }
  }, [isDark]);

  // Import external Excalidraw library from #addLibrary= URL (via BroadcastChannel or event)
  useEffect(() => {
    const importFromUrl = async (libUrl: string) => {
      if (!libUrl || !apiRef.current) return;
      try {
        const resp = await fetch(libUrl);
        if (!resp.ok) return;
        const json = await resp.json();
        const items = json?.libraryItems || json?.library || [];
        if (Array.isArray(items) && items.length > 0) {
          await apiRef.current.updateLibrary({
            libraryItems: items,
            merge: true,
            openLibraryMenu: true,
          });
        }
      } catch (err) {
        console.error('Failed to import Excalidraw library:', err);
      }
    };

    const onEvent = (e: Event) => {
      const url = (e as CustomEvent<{ url: string }>).detail?.url;
      if (url) void importFromUrl(url);
    };
    window.addEventListener('luminamd:import-excalidraw-lib', onEvent);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('luminamd_excalidraw_lib');
      bc.onmessage = (ev) => {
        if (ev.data?.url) {
          void importFromUrl(ev.data.url);
        }
      };
    }

    return () => {
      window.removeEventListener('luminamd:import-excalidraw-lib', onEvent);
      bc?.close();
    };
  }, []);

  // Translate leftover untranslated Excalidraw placeholders & search result counters
  useEffect(() => {
    if (!isZh) return;
    const root = hostRef.current;
    if (!root) return;
    const translateUntranslated = () => {
      const inputs = root.querySelectorAll('input[placeholder]');
      inputs.forEach((el) => {
        const ph = el.getAttribute('placeholder');
        if (ph === 'Find text on canvas...') {
          el.setAttribute('placeholder', '在画布中搜索文字...');
        }
      });
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const txt = node.nodeValue || '';
        const resMatch = /^(\d+)\s*\/\s*(\d+)\s+results?$/i.exec(txt.trim());
        if (resMatch) {
          node.nodeValue = `第 ${resMatch[1]} / ${resMatch[2]} 条结果`;
        }
      }
    };
    translateUntranslated();
    const obs = new MutationObserver(translateUntranslated);
    obs.observe(root, { childList: true, subtree: true, characterData: true });
    return () => obs.disconnect();
  }, [isZh]);

  // Esc to close in modal mode
  useEffect(() => {
    if (mode !== 'modal' || !onCancelModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancelModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onCancelModal]);

  const serializeScene = useCallback(() => {
    if (!apiRef.current) return value || '{}';
    const elements = apiRef.current.getSceneElements();
    const appState = apiRef.current.getAppState();
    const files = apiRef.current.getFiles();
    return JSON.stringify(
      {
        type: 'excalidraw',
        version: 2,
        source: 'LuminaMD',
        elements,
        appState: {
          viewBackgroundColor: appState?.viewBackgroundColor,
          gridSize: appState?.gridSize,
        },
        files,
      },
      null,
      2
    );
  }, [value]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleSceneChange = useCallback(
    (elements: readonly any[], appState: any, files: any) => {
      if (!onChange) return;
      const serialized = JSON.stringify(
        {
          type: 'excalidraw',
          version: 2,
          source: 'LuminaMD',
          elements,
          appState: {
            viewBackgroundColor: appState?.viewBackgroundColor,
            gridSize: appState?.gridSize,
          },
          files,
        },
        null,
        2
      );
      if (serialized !== value) {
        onChange(serialized);
      }
    },
    [onChange, value]
  );

  const baseName = fileName.replace(/\.excalidraw$/i, '') || 'whiteboard';

  const handleExportSvg = async () => {
    if (!apiRef.current) return;
    const svg = await exportToSvg({
      elements: apiRef.current.getSceneElements(),
      appState: apiRef.current.getAppState(),
      files: apiRef.current.getFiles(),
    });
    const str = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([str], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = async () => {
    if (!apiRef.current) return;
    const blob = await exportToBlob({
      elements: apiRef.current.getSceneElements(),
      appState: apiRef.current.getAppState(),
      files: apiRef.current.getFiles(),
      mimeType: 'image/png',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.png`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyPng = async () => {
    if (!apiRef.current) return;
    const blob = await exportToBlob({
      elements: apiRef.current.getSceneElements(),
      appState: apiRef.current.getAppState(),
      files: apiRef.current.getFiles(),
      mimeType: 'image/png',
    });
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback if clipboard write image is restricted
      await handleExportPng();
    }
  };

  const handleCompleteModal = async () => {
    if (!apiRef.current || !onConfirmInsert) return;
    const elements = apiRef.current.getSceneElements();
    if (!elements || elements.length === 0) {
      onCancelModal?.();
      return;
    }
    const pngBlob = await exportToBlob({
      elements,
      appState: apiRef.current.getAppState(),
      files: apiRef.current.getFiles(),
      mimeType: 'image/png',
    });
    const sceneJson = serializeScene();
    onConfirmInsert({ pngBlob, sceneJson });
  };

  const renderTopRightUI = () => {
    const btnBaseStyle: React.CSSProperties = {
      height: 36,
      minWidth: 36,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      padding: '0 10px',
      borderRadius: 8,
      border: '1px solid var(--border-subtle)',
      background: 'var(--bg-surface)',
      color: 'var(--text-primary)',
      cursor: 'pointer',
      boxShadow: 'var(--shadow-sm)',
      fontSize: 12.5,
      fontWeight: 500,
      whiteSpace: 'nowrap',
    };

    if (mode === 'modal') {
      return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={handleCompleteModal}
            title={t.whiteboard.insertToDoc}
            style={{
              ...btnBaseStyle,
              background: 'var(--accent)',
              color: '#ffffff',
              border: 'none',
            }}
          >
            <Check size={15} />
            <span>{t.app.insertFinish}</span>
          </button>
          <button
            type="button"
            onClick={onCancelModal}
            title={t.findReplace.close}
            style={{ ...btnBaseStyle, padding: '0 9px' }}
          >
            <X size={15} />
          </button>
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          type="button"
          onClick={handleCopyPng}
          title={isZh ? '复制图片到剪贴板，可在任意 Markdown 文档中 Ctrl+V 粘贴' : 'Copy PNG to clipboard to paste into Markdown'}
          style={{ ...btnBaseStyle, padding: '0 9px' }}
        >
          {copied ? <Check size={15} style={{ color: 'var(--accent)' }} /> : <Copy size={15} />}
        </button>
        <button
          type="button"
          onClick={handleExportSvg}
          title={t.whiteboard.exportSvg}
          style={{ ...btnBaseStyle, padding: '0 9px' }}
        >
          <FileCode size={15} />
        </button>
        <button
          type="button"
          onClick={handleExportPng}
          title={t.whiteboard.exportPng}
          style={{ ...btnBaseStyle, padding: '0 9px' }}
        >
          <ImageDown size={15} />
        </button>
      </div>
    );
  };

  return (
    <div
      ref={hostRef}
      style={{ flex: 1, minHeight: 0, width: '100%', height: '100%', position: 'relative' }}
    >
      <Excalidraw
        excalidrawAPI={(api) => {
          apiRef.current = api;
        }}
        initialData={initialData}
        onChange={handleSceneChange}
        theme={isDark ? 'dark' : 'light'}
        langCode={isZh ? 'zh-CN' : 'en'}
        libraryReturnUrl={typeof window !== 'undefined' ? window.location.origin : undefined}
        renderTopRightUI={renderTopRightUI}
      />
    </div>
  );
}
