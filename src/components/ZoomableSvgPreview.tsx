import { useCallback, useRef, useState } from 'react';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useI18n } from '../i18n';

interface ZoomableSvgPreviewProps {
  svg: string;
  error: string | null;
  emptyHint?: string;
}

export function ZoomableSvgPreview({
  svg,
  error,
  emptyHint,
}: ZoomableSvgPreviewProps) {
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';
  const resolvedEmptyHint =
    emptyHint ??
    (isZh ? '输入 Mermaid 语法或使用左侧编辑器即可实时预览' : 'Enter Mermaid syntax or use the left editor to preview live');
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const draggingRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const handleReset = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setScale((s) => Math.max(0.25, Math.min(4, Number((s * factor).toFixed(2)))));
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    draggingRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingRef.current) return;
    setOffset({
      x: draggingRef.current.origX + (e.clientX - draggingRef.current.startX),
      y: draggingRef.current.origY + (e.clientY - draggingRef.current.startY),
    });
  };

  const handleMouseUp = () => {
    draggingRef.current = null;
  };

  return (
    <div
      className="mermaid-split-preview"
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{
        flex: 1,
        position: 'relative',
        overflow: 'hidden',
        cursor: draggingRef.current ? 'grabbing' : 'grab',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 28,
        backgroundColor: 'var(--bg-app)',
        backgroundImage: 'radial-gradient(var(--border-subtle) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {svg ? (
        <div
          className="mermaid-svg-stage"
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transformOrigin: 'center center',
            transition: draggingRef.current ? 'none' : 'transform 0.08s ease-out',
            userSelect: 'none',
            pointerEvents: 'none',
          }}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          {error ? (isZh ? '等待修正图表语法...' : 'Waiting for valid diagram syntax...') : resolvedEmptyHint}
        </div>
      )}

      {/* Bottom-left Floating Zoom Controls (matches InteractiveFlowCanvas) */}
      <div
        className="no-print"
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: 14,
          bottom: 14,
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 2,
          padding: 4,
          borderRadius: 8,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <button
          className="icon-btn"
          onClick={() => setScale((s) => Math.min(4, Number((s + 0.2).toFixed(2))))}
          title={t.editor.zoomIn}
        >
          <ZoomIn size={14} />
        </button>
        <span style={{ fontSize: 10.5, color: 'var(--text-muted)', padding: '1px 0' }}>
          {Math.round(scale * 100)}%
        </span>
        <button
          className="icon-btn"
          onClick={() => setScale((s) => Math.max(0.25, Number((s - 0.2).toFixed(2))))}
          title={t.editor.zoomOut}
        >
          <ZoomOut size={14} />
        </button>
        <button className="icon-btn" onClick={handleReset} title={t.editor.zoomReset}>
          <RotateCcw size={13} />
        </button>
        <button
          className="icon-btn"
          onClick={() => {
            setScale(1.35);
            setOffset({ x: 0, y: 0 });
          }}
          title={t.editor.fitView}
        >
          <Maximize2 size={13} />
        </button>
      </div>
    </div>
  );
}
