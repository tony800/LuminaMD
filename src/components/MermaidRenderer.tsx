import { useEffect, useId, useState } from 'react';
import { useI18n } from '../i18n';

type MermaidModule = typeof import('mermaid');
let mermaidModulePromise: Promise<MermaidModule> | null = null;
let lastInitializedTheme: string | null = null;

async function getMermaid() {
  if (!mermaidModulePromise) {
    mermaidModulePromise = import('mermaid');
  }
  const mod = await mermaidModulePromise;
  return mod.default;
}

export async function ensureMermaidInit(isDark: boolean) {
  const mermaid = await getMermaid();
  const targetTheme = isDark ? 'antigravity-dark' : 'antigravity-light';
  if (lastInitializedTheme !== targetTheme) {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      securityLevel: 'loose',
      fontFamily:
        '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
      themeVariables: isDark
        ? {
            darkMode: true,
            background: '#0d1117',
            primaryColor: '#161b22',
            primaryTextColor: '#e6edf3',
            primaryBorderColor: '#30363d',
            lineColor: '#58a6ff',
            secondaryColor: '#1f2937',
            secondaryTextColor: '#e6edf3',
            secondaryBorderColor: '#30363d',
            tertiaryColor: '#13171e',
            tertiaryTextColor: '#9da7b3',
            tertiaryBorderColor: '#21262d',
            noteBkgColor: '#161b22',
            noteTextColor: '#e6edf3',
            noteBorderColor: '#58a6ff',
            actorBkg: '#161b22',
            actorBorder: '#58a6ff',
            actorTextColor: '#e6edf3',
            signalColor: '#e6edf3',
            signalTextColor: '#e6edf3',
            taskBkgColor: '#2563eb',
            taskBorderColor: '#58a6ff',
            taskTextColor: '#ffffff',
            activeTaskBkgColor: '#3b82f6',
            activeTaskBorderColor: '#93c5fd',
            doneTaskBkgColor: '#1e293b',
            doneTaskBorderColor: '#475569',
            gridColor: '#21262d',
            fontSize: '13.5px',
          }
        : {
            darkMode: false,
            background: '#ffffff',
            primaryColor: '#f8fafc',
            primaryTextColor: '#1e293b',
            primaryBorderColor: '#cbd5e1',
            lineColor: '#2563eb',
            secondaryColor: '#eff6ff',
            secondaryTextColor: '#1e293b',
            secondaryBorderColor: '#93c5fd',
            tertiaryColor: '#f1f5f9',
            tertiaryTextColor: '#475569',
            tertiaryBorderColor: '#e2e8f0',
            noteBkgColor: '#eff6ff',
            noteTextColor: '#1e293b',
            noteBorderColor: '#2563eb',
            actorBkg: '#f8fafc',
            actorBorder: '#2563eb',
            actorTextColor: '#1e293b',
            signalColor: '#334155',
            signalTextColor: '#1e293b',
            taskBkgColor: '#2563eb',
            taskBorderColor: '#1d4ed8',
            taskTextColor: '#ffffff',
            activeTaskBkgColor: '#3b82f6',
            activeTaskBorderColor: '#2563eb',
            doneTaskBkgColor: '#cbd5e1',
            doneTaskBorderColor: '#94a3b8',
            gridColor: '#e2e8f0',
            fontSize: '13.5px',
          },
    });
    lastInitializedTheme = targetTheme;
  }
  return mermaid;
}

export async function renderMermaidSvg(
  code: string,
  uniqueId: string,
  isDark: boolean
): Promise<{ svg: string; error: string | null }> {
  const trimmed = code.trim();
  if (!trimmed) {
    return { svg: '', error: null };
  }
  try {
    const mermaid = await ensureMermaidInit(isDark);
    await mermaid.parse(trimmed);
    const { svg } = await mermaid.render(uniqueId, trimmed);
    return { svg, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { svg: '', error: msg };
  }
}

export function downloadSvg(svg: string, fileName = 'diagram.svg') {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadPngFromSvg(svg: string, fileName = 'diagram.png', isDark = false) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svg, 'image/svg+xml');
  const svgEl = doc.documentElement;
  const viewBox = svgEl.getAttribute('viewBox')?.split(/\s+/).map(Number);
  let width = parseFloat(svgEl.getAttribute('width') || '0');
  let height = parseFloat(svgEl.getAttribute('height') || '0');
  if ((!width || !height) && viewBox && viewBox.length === 4) {
    width = viewBox[2];
    height = viewBox[3];
  }
  width = Math.max(width || 800, 200);
  height = Math.max(height || 600, 150);

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = isDark ? '#0d1117' : '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const img = new Image();
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve, reject) => {
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return resolve();
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(pngUrl);
        resolve();
      }, 'image/png');
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

interface MermaidPreviewProps {
  code: string;
  isDark: boolean;
  onSvgReady?: (svg: string) => void;
}

export function MermaidPreview({ code, isDark, onSvgReady }: MermaidPreviewProps) {
  const rawId = useId().replace(/:/g, '_');
  const { locale } = useI18n();
  const isZh = locale === 'zh-CN';
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      const renderId = `mmd_${rawId}_${Date.now()}`;
      const res = await renderMermaidSvg(code, renderId, isDark);
      if (cancelled) return;
      if (res.error) {
        setError(res.error);
      } else {
        setError(null);
        setSvg(res.svg);
        onSvgReady?.(res.svg);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, isDark, rawId, onSvgReady]);

  return (
    <div style={{ width: '100%' }}>
      {svg ? (
        <div
          className="mermaid-block-canvas"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="mermaid-block-canvas" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          {error
            ? isZh ? '流程图语法待完善...' : 'Diagram syntax incomplete...'
            : isZh ? '空流程图' : 'Empty diagram'}
        </div>
      )}
      {error && <div className="mermaid-error-banner">{error}</div>}
    </div>
  );
}
