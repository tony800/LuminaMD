import { Suspense, lazy, useEffect, useId, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  FileCode,
  ImageDown,
  Table2,
  Workflow,
} from 'lucide-react';
import { SourceEditor } from './SourceEditor';
import { downloadPngFromSvg, downloadSvg, renderMermaidSvg } from './MermaidRenderer';
import { ZoomableSvgPreview } from './ZoomableSvgPreview';
import {
  GanttTableEditor,
  SequenceScriptEditor,
  parseSequenceCode,
} from './DiagramLowCodeEditors';
import { useI18n, type ResolvedLocale } from '../i18n';

const InteractiveFlowCanvas = lazy(() => import('./InteractiveFlowCanvas'));

function getMermaidTemplates(locale: ResolvedLocale): { kind: DiagramKind; label: string; code: string }[] {
  if (locale === 'zh-CN') {
    return [
      {
        kind: 'flowchart',
        label: '流程图 (Flowchart)',
        code: `flowchart TD\n    A[开始] --> B{条件判断}\n    B -->|是| C[执行操作]\n    B -->|否| D[跳过]\n    C --> E[结束]\n    D --> E\n`,
      },
      {
        kind: 'state',
        label: '状态图 (State)',
        code: `stateDiagram-v2\n    [*] --> 草稿\n    草稿 --> 评审中: 提交\n    评审中 --> 已发布: 通过\n    评审中 --> 草稿: 退回\n    已发布 --> [*]\n`,
      },
      {
        kind: 'gantt',
        label: '甘特图 (Gantt)',
        code: `gantt\n    title 项目排期\n    dateFormat  YYYY-MM-DD\n    section 设计\n    架构设计 :done, a1, 2026-01-01, 3d\n    section 开发\n    核心实现 :active, a2, after a1, 5d\n`,
      },
      {
        kind: 'sequence',
        label: '时序图 (Sequence)',
        code: `sequenceDiagram\n    participant U as 用户\n    participant App as LuminaMD\n    U->>App: 打开 .mmd 文件\n    App-->>U: 实时渲染交互式流程图\n`,
      },
      {
        kind: 'class',
        label: '类图 (Class)',
        code: `classDiagram\n    class Document {\n        +String title\n        +String content\n        +save()\n    }\n    class Flowchart {\n        +renderSvg()\n        +exportPng()\n    }\n    Document <|-- Flowchart\n`,
      },
    ];
  }
  return [
    {
      kind: 'flowchart',
      label: 'Flowchart',
      code: `flowchart TD\n    A[Start] --> B{Condition}\n    B -->|Yes| C[Run Action]\n    B -->|No| D[Skip]\n    C --> E[End]\n    D --> E\n`,
    },
    {
      kind: 'state',
      label: 'State Diagram',
      code: `stateDiagram-v2\n    [*] --> Draft\n    Draft --> Review: Submit\n    Review --> Published: Approve\n    Review --> Draft: Revise\n    Published --> [*]\n`,
    },
    {
      kind: 'gantt',
      label: 'Gantt Chart',
      code: `gantt\n    title Project Schedule\n    dateFormat  YYYY-MM-DD\n    section Design\n    Architecture :done, a1, 2026-01-01, 3d\n    section Engineering\n    Core Implementation :active, a2, after a1, 5d\n`,
    },
    {
      kind: 'sequence',
      label: 'Sequence Diagram',
      code: `sequenceDiagram\n    participant U as User\n    participant App as LuminaMD\n    U->>App: Open .mmd file\n    App-->>U: Live interactive render\n`,
    },
    {
      kind: 'class',
      label: 'Class Diagram',
      code: `classDiagram\n    class Document {\n        +String title\n        +String content\n        +save()\n    }\n    class Flowchart {\n        +renderSvg()\n        +exportPng()\n    }\n    Document <|-- Flowchart\n`,
    },
  ];
}

type DiagramKind = 'flowchart' | 'state' | 'gantt' | 'sequence' | 'class' | 'other';

function detectDiagramKind(code: string): DiagramKind {
  const trimmed = code.trim().toLowerCase();
  if (trimmed.startsWith('flowchart') || trimmed.startsWith('graph')) return 'flowchart';
  if (trimmed.startsWith('statediagram')) return 'state';
  if (trimmed.startsWith('gantt')) return 'gantt';
  if (trimmed.startsWith('sequencediagram')) return 'sequence';
  if (trimmed.startsWith('classdiagram')) return 'class';
  return 'other';
}

interface FlowchartWorkbenchProps {
  value: string;
  onChange: (val: string) => void;
  isDark: boolean;
  fileName: string;
  viewMode: 'wysiwyg' | 'source';
}

export function FlowchartWorkbench({
  value,
  onChange,
  isDark,
  fileName,
  viewMode,
}: FlowchartWorkbenchProps) {
  const rawId = useId().replace(/:/g, '_');
  const [svg, setSvg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [tplMenuOpen, setTplMenuOpen] = useState(false);
  const tplMenuRef = useRef<HTMLDivElement>(null);

  const kind = detectDiagramKind(value);
  const supportsCanvas = kind === 'flowchart' || kind === 'state';
  const supportsGanttTable = kind === 'gantt';
  const supportsSeqScript = kind === 'sequence' && parseSequenceCode(value).supported;
  const hasLowCode = supportsCanvas || supportsGanttTable || supportsSeqScript;

  const [editMode, setEditMode] = useState<'lowcode' | 'split'>(hasLowCode ? 'lowcode' : 'split');
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);

  useEffect(() => {
    if (!hasLowCode && editMode === 'lowcode') {
      setEditMode('split');
    }
  }, [hasLowCode, editMode]);

  useEffect(() => {
    if (!tplMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (tplMenuRef.current && !tplMenuRef.current.contains(e.target as Node)) {
        setTplMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [tplMenuOpen]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      const res = await renderMermaidSvg(value, `wb_${rawId}_${Date.now()}`, isDark);
      if (cancelled) return;
      if (res.error) {
        setError(res.error);
      } else {
        setError(null);
        setSvg(res.svg);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, isDark, rawId]);

  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';
  const templates = getMermaidTemplates(locale);

  const currentTemplateLabel =
    templates.find((tpl) => tpl.kind === kind)?.label || t.flow.templateLabel;

  const baseName = fileName.replace(/\.(mmd|mermaid)$/i, '') || 'flowchart';

  if (viewMode === 'source') {
    return (
      <div style={{ flex: 1, height: '100%', overflow: 'hidden' }}>
        <SourceEditor value={value} onChange={onChange} isDark={isDark} language="mermaid" />
      </div>
    );
  }

  const isSplitView = !(editMode === 'lowcode' && supportsCanvas);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {/* Clean Diagram Toolbar (perfectly aligned 26px controls) */}
      <div
        className="no-print"
        style={{
          height: 36,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          borderBottom: '1px solid var(--border-subtle)',
          background: 'var(--bg-surface)',
          fontSize: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {hasLowCode && (
            <button
              className={`icon-btn ${editMode === 'lowcode' && leftPanelOpen ? 'active' : ''}`}
              onClick={() => {
                if (editMode === 'lowcode' && !supportsCanvas) {
                  setLeftPanelOpen((v) => !v);
                } else {
                  setEditMode('lowcode');
                  setLeftPanelOpen(true);
                }
              }}
              title={
                supportsCanvas
                  ? t.flow.canvasHint
                  : leftPanelOpen
                  ? isZh ? '点击收起左侧编辑面板' : 'Collapse left editor panel'
                  : isZh ? '点击展开左侧编辑面板' : 'Expand left editor panel'
              }
            >
              {supportsCanvas ? <Workflow size={14} /> : <Table2 size={14} />}
              <span>
                {supportsCanvas
                  ? t.flow.modeInteractive
                  : supportsGanttTable
                  ? t.flow.modeSchedule
                  : t.flow.modeSequence}
              </span>
            </button>
          )}

          <button
            className={`icon-btn ${editMode === 'split' && leftPanelOpen ? 'active' : ''}`}
            onClick={() => {
              if (editMode === 'split') {
                setLeftPanelOpen((v) => !v);
              } else {
                setEditMode('split');
                setLeftPanelOpen(true);
              }
            }}
            title={
              editMode === 'split' && leftPanelOpen
                ? isZh ? '点击收起源码面板' : 'Collapse source panel'
                : isZh ? '左侧源码 + 右侧可缩放预览' : 'Source + zoomable preview'
            }
          >
            <Code2 size={14} />
            <span>{t.flow.modeSource}</span>
          </button>

          {/* Custom Aligned Template Dropdown */}
          <div ref={tplMenuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setTplMenuOpen((v) => !v)}
              style={{
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-app)',
                color: 'var(--text-primary)',
                padding: '0 8px',
                height: 26,
              }}
            >
              <span>{currentTemplateLabel}</span>
              <ChevronDown size={13} style={{ opacity: 0.65 }} />
            </button>

            {tplMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 30,
                  left: 0,
                  zIndex: 70,
                  minWidth: 168,
                  padding: 4,
                  borderRadius: 8,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                {templates.map((tpl) => {
                  const active = tpl.label === currentTemplateLabel;
                  return (
                    <div
                      key={tpl.label}
                      onClick={() => {
                        onChange(tpl.code);
                        const nextKind = detectDiagramKind(tpl.code);
                        const nextHasLowCode =
                          nextKind === 'flowchart' ||
                          nextKind === 'state' ||
                          nextKind === 'gantt' ||
                          (nextKind === 'sequence' && parseSequenceCode(tpl.code).supported);
                        setEditMode(nextHasLowCode ? 'lowcode' : 'split');
                        setLeftPanelOpen(true);
                        setTplMenuOpen(false);
                      }}
                      style={{
                        padding: '6px 10px',
                        borderRadius: 6,
                        fontSize: 12,
                        cursor: 'pointer',
                        background: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--accent)' : 'var(--text-primary)',
                        fontWeight: active ? 550 : 400,
                      }}
                      onMouseEnter={(e) => {
                        if (!active) e.currentTarget.style.background = 'var(--bg-hover)';
                      }}
                      onMouseLeave={(e) => {
                        if (!active) e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      {tpl.label}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            className="icon-btn"
            disabled={!svg}
            onClick={() => svg && downloadSvg(svg, `${baseName}.svg`)}
            title={t.flow.exportSvg}
          >
            <FileCode size={14} />
          </button>
          <button
            className="icon-btn"
            disabled={!svg}
            onClick={() => svg && downloadPngFromSvg(svg, `${baseName}.png`, isDark)}
            title={t.flow.exportPng}
          >
            <ImageDown size={14} />
          </button>
        </div>
      </div>

      {/* Main Diagram Body */}
      {!isSplitView ? (
        <Suspense
          fallback={
            <div style={{ margin: 'auto', color: 'var(--text-muted)', fontSize: 13 }}>
              {isZh ? '正在加载交互式画布...' : 'Loading interactive canvas...'}
            </div>
          }
        >
          <InteractiveFlowCanvas code={value} onChangeCode={onChange} isDark={isDark} />
        </Suspense>
      ) : (
        <div style={{ display: 'flex', flex: 1, minHeight: 0, position: 'relative' }}>
          {leftPanelOpen && (
            <div
              className="no-print"
              style={{
                width: '45%',
                minWidth: 340,
                maxWidth: 580,
                borderRight: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                minHeight: 0,
                background: 'var(--bg-sidebar)',
                overflow: 'hidden',
              }}
            >
              {editMode === 'lowcode' && supportsGanttTable ? (
                <GanttTableEditor code={value} onChange={onChange} />
              ) : editMode === 'lowcode' && supportsSeqScript ? (
                <SequenceScriptEditor code={value} onChange={onChange} />
              ) : (
                <div style={{ flex: 1, minHeight: 0 }}>
                  <SourceEditor
                    value={value}
                    onChange={onChange}
                    isDark={isDark}
                    language="mermaid"
                    padding="16px"
                  />
                </div>
              )}
              {error && <div className="mermaid-error-banner">{error}</div>}
            </div>
          )}

          {/* Right Preview with Sleek Edge Collapse/Expand Pill */}
          <div style={{ flex: 1, position: 'relative', display: 'flex', minWidth: 0 }}>
            <button
              type="button"
              className="no-print"
              onClick={() => setLeftPanelOpen((v) => !v)}
              title={leftPanelOpen ? (isZh ? '收起左侧编辑面板' : 'Collapse left panel') : (isZh ? '展开左侧编辑面板' : 'Expand left panel')}
              style={{
                position: 'absolute',
                left: 0,
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 15,
                width: 16,
                height: 44,
                padding: 0,
                border: '1px solid var(--border-subtle)',
                borderLeft: 'none',
                borderRadius: '0 6px 6px 0',
                background: 'var(--bg-surface)',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              {leftPanelOpen ? <ChevronLeft size={12} /> : <ChevronRight size={12} />}
            </button>
            <ZoomableSvgPreview svg={svg} error={error} />
          </div>
        </div>
      )}
    </div>
  );
}

export default FlowchartWorkbench;
