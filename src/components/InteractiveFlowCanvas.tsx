import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Background,
  BaseEdge,
  ConnectionMode,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  getBezierPath,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { LayoutGrid, Maximize2, Plus, Redo2, Trash2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { getLocale, useI18n } from '../i18n';

export type FlowNodeShape = 'rect' | 'round' | 'diamond' | 'circle';

export interface FlowNodeData extends Record<string, unknown> {
  label: string;
  shape: FlowNodeShape;
  direction: 'TD' | 'LR';
  onRename: (id: string, label: string) => void;
  onChangeShape: (id: string, shape: FlowNodeShape) => void;
  onDelete: (id: string) => void;
}

export interface FlowEdgeData extends Record<string, unknown> {
  label: string;
  onRenameEdge: (id: string, label: string) => void;
}

function ShapeMiniIcon({ shape }: { shape: FlowNodeShape }) {
  if (shape === 'round') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="6" width="18" height="12" rx="6" />
      </svg>
    );
  }
  if (shape === 'diamond') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polygon points="12,3 21,12 12,21 3,12" />
      </svg>
    );
  }
  if (shape === 'circle') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="8" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
    </svg>
  );
}

function CustomFlowNode({ id, data, selected }: NodeProps<Node<FlowNodeData>>) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(data.label);

  useEffect(() => {
    setDraft(data.label);
  }, [data.label]);

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim() || id;
    if (trimmed !== data.label) {
      data.onRename(id, trimmed);
    }
  };

  const isLR = data.direction === 'LR';
  const targetPos = isLR ? Position.Left : Position.Top;
  const sourcePos = isLR ? Position.Right : Position.Bottom;
  const auxTargetPos = isLR ? Position.Top : Position.Left;
  const auxSourcePos = isLR ? Position.Bottom : Position.Right;

  const isDiamond = data.shape === 'diamond';
  const isCircle = data.shape === 'circle';
  const isRound = data.shape === 'round';

  const borderColor = selected ? 'var(--accent)' : 'var(--border-strong)';
  const borderWidth = selected ? 2 : 1.5;

  return (
    <div style={{ position: 'relative' }}>
      {selected && !editing && (
        <div
          className="nopan nodrag"
          style={{
            position: 'absolute',
            top: -36,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            padding: '3px 5px',
            borderRadius: 8,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
            zIndex: 20,
            whiteSpace: 'nowrap',
          }}
        >
          {(
            getLocale() === 'zh-CN'
              ? ([
                  ['rect', '流程步骤'],
                  ['round', '开始 / 结束'],
                  ['diamond', '条件判断'],
                  ['circle', '圆形节点'],
                ] as [FlowNodeShape, string][])
              : ([
                  ['rect', 'Step'],
                  ['round', 'Start / End'],
                  ['diamond', 'Decision'],
                  ['circle', 'Circle'],
                ] as [FlowNodeShape, string][])
          ).map(([s, title]) => (
            <button
              key={s}
              type="button"
              title={title}
              onClick={(e) => {
                e.stopPropagation();
                data.onChangeShape(id, s);
              }}
              style={{
                border: 'none',
                borderRadius: 5,
                padding: '3px 5px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: data.shape === s ? 'var(--accent-soft)' : 'transparent',
                color: data.shape === s ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <ShapeMiniIcon shape={s} />
            </button>
          ))}
          <div style={{ width: 1, height: 14, background: 'var(--border-subtle)', margin: '0 2px' }} />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data.onDelete(id);
            }}
            title={getLocale() === 'zh-CN' ? '删除节点' : 'Delete node'}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--danger)',
              cursor: 'pointer',
              display: 'inline-flex',
              padding: 3,
            }}
          >
            <Trash2 size={13} />
          </button>
        </div>
      )}

      <Handle id="t-main" type="target" position={targetPos} />
      <Handle id="t-aux" type="target" position={auxTargetPos} />

      <div
        onDoubleClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        style={{
          position: 'relative',
          minWidth: isDiamond ? 136 : isCircle ? 78 : 116,
          minHeight: isDiamond ? 70 : isCircle ? 78 : 44,
          padding: isDiamond ? '14px 26px' : isCircle ? '10px' : '8px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: isDiamond ? 'transparent' : 'var(--bg-surface)',
          color: 'var(--text-primary)',
          border: isDiamond ? 'none' : `${borderWidth}px solid ${borderColor}`,
          borderRadius: isRound ? 999 : isCircle ? '50%' : 8,
          boxShadow: isDiamond ? 'none' : 'var(--shadow-sm)',
          fontSize: 13,
          fontWeight: 500,
          textAlign: 'center',
          cursor: 'grab',
        }}
      >
        {isDiamond && (
          <svg
            viewBox="0 0 100 60"
            preserveAspectRatio="none"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.08))',
            }}
          >
            <polygon
              points="50,2 98,30 50,58 2,30"
              fill="var(--bg-surface)"
              stroke={borderColor}
              strokeWidth={selected ? '2.8' : '2'}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}

        <div style={{ position: 'relative', zIndex: 1 }}>
          {editing ? (
            <input
              autoFocus
              className="nodrag"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit();
                if (e.key === 'Escape') {
                  setDraft(data.label);
                  setEditing(false);
                }
              }}
              style={{
                width: '100%',
                minWidth: 72,
                border: 'none',
                outline: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                textAlign: 'center',
                fontSize: 13,
              }}
            />
          ) : (
            <span>{data.label}</span>
          )}
        </div>
      </div>

      <Handle id="s-main" type="source" position={sourcePos} />
      <Handle id="s-aux" type="source" position={auxSourcePos} />
    </div>
  );
}

function LabeledFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  style,
  data,
  selected,
}: EdgeProps<Edge<FlowEdgeData>>) {
  const [editing, setEditing] = useState(false);
  const labelText = data?.label || '';
  const [draft, setDraft] = useState(labelText);

  useEffect(() => {
    setDraft(labelText);
  }, [labelText]);

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== labelText) {
      data?.onRenameEdge(id, trimmed);
    }
  };

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: selected ? 'var(--accent)' : undefined,
          strokeWidth: selected ? 2.2 : 1.6,
        }}
      />
      {/* Invisible wide hit path for easy double-click */}
      <path
        d={edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={16}
        style={{ cursor: 'pointer' }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
      />
      {(labelText || editing) && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan"
            onDoubleClick={(e) => {
              e.stopPropagation();
              setEditing(true);
            }}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              background: 'var(--bg-surface)',
              border: `1px solid ${editing ? 'var(--accent)' : 'var(--border-subtle)'}`,
              borderRadius: 6,
              padding: editing ? '2px 4px' : '2px 8px',
              fontSize: 11.5,
              color: 'var(--text-primary)',
              boxShadow: 'var(--shadow-sm)',
              cursor: 'pointer',
            }}
          >
            {editing ? (
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commit();
                  if (e.key === 'Escape') {
                    setDraft(labelText);
                    setEditing(false);
                  }
                }}
                placeholder={getLocale() === 'zh-CN' ? '分支文字' : 'Branch label'}
                style={{
                  width: 72,
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  color: 'var(--text-primary)',
                  fontSize: 11.5,
                  textAlign: 'center',
                }}
              />
            ) : (
              <span>{labelText}</span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const nodeTypes = { flowNode: CustomFlowNode };
const edgeTypes = { labeled: LabeledFlowEdge };

export interface ParsedMermaidFlow {
  supported: boolean;
  diagramKind: 'flowchart' | 'state';
  direction: 'TD' | 'LR';
  nodes: { id: string; label: string; shape: FlowNodeShape }[];
  edges: { id: string; from: string; to: string; label: string }[];
}

export function parseMermaidFlow(code: string): ParsedMermaidFlow {
  const lines = code
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));

  if (lines.length === 0) {
    return { supported: true, diagramKind: 'flowchart', direction: 'TD', nodes: [], edges: [] };
  }

  // Support stateDiagram / stateDiagram-v2
  if (/^stateDiagram(?:-v2)?$/i.test(lines[0])) {
    const nodeMap = new Map<string, { id: string; label: string; shape: FlowNodeShape }>();
    const edges: { id: string; from: string; to: string; label: string }[] = [];
    let direction: 'TD' | 'LR' = 'TD';

    const ensureStateNode = (rawId: string, isSource: boolean): string => {
      if (rawId === '[*]') {
        const id = isSource ? '__START__' : '__END__';
        if (!nodeMap.has(id)) {
          nodeMap.set(id, {
            id,
            label: isSource
              ? getLocale() === 'zh-CN' ? '开始' : 'Start'
              : getLocale() === 'zh-CN' ? '结束' : 'End',
            shape: 'circle',
          });
        }
        return id;
      }
      if (!nodeMap.has(rawId)) {
        nodeMap.set(rawId, { id: rawId, label: rawId, shape: 'round' });
      }
      return rawId;
    };

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^direction\s+LR/i.test(line)) {
        direction = 'LR';
        continue;
      }
      const stateAlias = /^state\s+"([^"]+)"\s+as\s+([A-Za-z0-9_\u4e00-\u9fa5]+)$/i.exec(line);
      if (stateAlias) {
        nodeMap.set(stateAlias[2], { id: stateAlias[2], label: stateAlias[1], shape: 'round' });
        continue;
      }
      const edgeMatch = /^(\[\*\]|[A-Za-z0-9_\u4e00-\u9fa5]+)\s*-->\s*(\[\*\]|[A-Za-z0-9_\u4e00-\u9fa5]+)(?:\s*:\s*(.*))?$/.exec(
        line
      );
      if (edgeMatch) {
        const fromId = ensureStateNode(edgeMatch[1], true);
        const toId = ensureStateNode(edgeMatch[2], false);
        edges.push({
          id: `se_${fromId}_${toId}_${edges.length}`,
          from: fromId,
          to: toId,
          label: (edgeMatch[3] || '').trim(),
        });
      }
    }

    return {
      supported: true,
      diagramKind: 'state',
      direction,
      nodes: Array.from(nodeMap.values()),
      edges,
    };
  }

  const headerMatch = /^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)/i.exec(lines[0]);
  if (!headerMatch) {
    return { supported: false, diagramKind: 'flowchart', direction: 'TD', nodes: [], edges: [] };
  }

  const rawDir = headerMatch[1].toUpperCase();
  const direction: 'TD' | 'LR' = rawDir === 'LR' || rawDir === 'RL' ? 'LR' : 'TD';
  const nodeMap = new Map<string, { id: string; label: string; shape: FlowNodeShape }>();
  const edges: { id: string; from: string; to: string; label: string }[] = [];

  const parseToken = (raw: string) => {
    const t = raw.trim();
    if (!t) return null;
    const roundMatch = /^([A-Za-z0-9_]+)\(\[([^\]]*)\]\)$/.exec(t);
    if (roundMatch) return { id: roundMatch[1], label: roundMatch[2], shape: 'round' as const };
    const circleMatch = /^([A-Za-z0-9_]+)\(\(([^)]*)\)\)$/.exec(t);
    if (circleMatch) return { id: circleMatch[1], label: circleMatch[2], shape: 'circle' as const };
    const diamondMatch = /^([A-Za-z0-9_]+)\{([^}]*)\}$/.exec(t);
    if (diamondMatch)
      return { id: diamondMatch[1], label: diamondMatch[2], shape: 'diamond' as const };
    const rectMatch = /^([A-Za-z0-9_]+)\[([^\]]*)\]$/.exec(t);
    if (rectMatch) return { id: rectMatch[1], label: rectMatch[2], shape: 'rect' as const };
    const parenMatch = /^([A-Za-z0-9_]+)\(([^)]*)\)$/.exec(t);
    if (parenMatch) return { id: parenMatch[1], label: parenMatch[2], shape: 'round' as const };
    const idOnly = /^([A-Za-z0-9_]+)$/.exec(t);
    if (idOnly) return { id: idOnly[1], label: idOnly[1], shape: 'rect' as const };
    return null;
  };

  const upsert = (n: { id: string; label: string; shape: FlowNodeShape }) => {
    const ex = nodeMap.get(n.id);
    if (!ex || (ex.label === ex.id && n.label !== n.id)) {
      nodeMap.set(n.id, n);
    }
  };

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const parts = line.split(/\s*(-->|-\.->|==>)\s*(?:\|([^|]*)\|\s*)?/);
    if (parts.length >= 4) {
      let prev = parts[0];
      const first = parseToken(prev);
      if (first) upsert(first);
      for (let j = 1; j + 2 < parts.length; j += 3) {
        const edgeLabel = (parts[j + 1] || '').trim();
        const next = parts[j + 2];
        const f = parseToken(prev);
        const t = parseToken(next);
        if (f && t) {
          upsert(f);
          upsert(t);
          edges.push({
            id: `e_${f.id}_${t.id}_${edges.length}`,
            from: f.id,
            to: t.id,
            label: edgeLabel,
          });
        }
        prev = next;
      }
    } else {
      const single = parseToken(line);
      if (single) upsert(single);
    }
  }

  return { supported: true, diagramKind: 'flowchart', direction, nodes: Array.from(nodeMap.values()), edges };
}

function serializeToMermaid(
  diagramKind: 'flowchart' | 'state',
  direction: 'TD' | 'LR',
  rfNodes: Node<FlowNodeData>[],
  rfEdges: Edge<FlowEdgeData>[]
): string {
  if (diagramKind === 'state') {
    const lines: string[] = ['stateDiagram-v2'];
    if (direction === 'LR') lines.push('    direction LR');
    for (const n of rfNodes) {
      if (n.id !== '__START__' && n.id !== '__END__' && n.data.label !== n.id) {
        lines.push(`    state "${n.data.label}" as ${n.id}`);
      }
    }
    for (const e of rfEdges) {
      const src = e.source === '__START__' || e.source === '__END__' ? '[*]' : e.source;
      const dst = e.target === '__START__' || e.target === '__END__' ? '[*]' : e.target;
      const rawLbl = (e.data?.label || '').trim();
      lines.push(`    ${src} --> ${dst}${rawLbl ? `: ${rawLbl}` : ''}`);
    }
    return lines.join('\n') + '\n';
  }

  const fmt = (id: string, label: string, shape: FlowNodeShape) => {
    const safe = label.replace(/[\[\]{}()]/g, '') || id;
    if (shape === 'round') return `${id}([${safe}])`;
    if (shape === 'diamond') return `${id}{${safe}}`;
    if (shape === 'circle') return `${id}((${safe}))`;
    return `${id}[${safe}]`;
  };
  const lines: string[] = [`flowchart ${direction}`];
  for (const n of rfNodes) {
    lines.push(`    ${fmt(n.id, n.data.label, n.data.shape)}`);
  }
  for (const e of rfEdges) {
    const rawLbl = e.data?.label || '';
    const lbl = rawLbl.trim() ? `|${rawLbl.trim()}| ` : ' ';
    lines.push(`    ${e.source} -->${lbl}${e.target}`);
  }
  return lines.join('\n') + '\n';
}

/** Cycle-safe topological layered layout for TD / LR */
function computeDagPositions(
  nodeIds: string[],
  edges: { from: string; to: string }[],
  direction: 'TD' | 'LR'
): Map<string, { x: number; y: number }> {
  const adjAll = new Map<string, string[]>();
  const rawInDegree = new Map<string, number>();
  nodeIds.forEach((id) => {
    adjAll.set(id, []);
    rawInDegree.set(id, 0);
  });
  edges.forEach((e) => {
    if (adjAll.has(e.from) && rawInDegree.has(e.to)) {
      adjAll.get(e.from)!.push(e.to);
      rawInDegree.set(e.to, (rawInDegree.get(e.to) || 0) + 1);
    }
  });

  // 1. Remove cycle back-edges using DFS
  const visited = new Set<string>();
  const onStack = new Set<string>();
  const dagAdj = new Map<string, string[]>();
  nodeIds.forEach((id) => dagAdj.set(id, []));

  const dfs = (u: string) => {
    visited.add(u);
    onStack.add(u);
    for (const v of adjAll.get(u) || []) {
      if (onStack.has(v)) {
        // Back-edge (cycle): skip for layering
        continue;
      }
      dagAdj.get(u)!.push(v);
      if (!visited.has(v)) {
        dfs(v);
      }
    }
    onStack.delete(u);
  };

  // Start DFS from root nodes first
  nodeIds
    .filter((id) => (rawInDegree.get(id) || 0) === 0)
    .forEach((id) => {
      if (!visited.has(id)) dfs(id);
    });
  nodeIds.forEach((id) => {
    if (!visited.has(id)) dfs(id);
  });

  // 2. Longest-path layering on the acyclic DAG
  const dagIn = new Map<string, number>();
  nodeIds.forEach((id) => dagIn.set(id, 0));
  dagAdj.forEach((children) => {
    children.forEach((c) => dagIn.set(c, (dagIn.get(c) || 0) + 1));
  });

  const level = new Map<string, number>();
  const queue: string[] = [];
  nodeIds.forEach((id) => {
    if ((dagIn.get(id) || 0) === 0) {
      level.set(id, 0);
      queue.push(id);
    }
  });

  let head = 0;
  while (head < queue.length) {
    const u = queue[head++];
    const lv = level.get(u) || 0;
    for (const v of dagAdj.get(u) || []) {
      level.set(v, Math.max(level.get(v) || 0, lv + 1));
      const rem = (dagIn.get(v) || 1) - 1;
      dagIn.set(v, rem);
      if (rem === 0) queue.push(v);
    }
  }
  nodeIds.forEach((id) => {
    if (!level.has(id)) level.set(id, 0);
  });

  // 3. Group by level and assign clean coordinates
  const groups = new Map<number, string[]>();
  nodeIds.forEach((id) => {
    const lv = level.get(id) || 0;
    if (!groups.has(lv)) groups.set(lv, []);
    groups.get(lv)!.push(id);
  });

  const posMap = new Map<string, { x: number; y: number }>();
  groups.forEach((ids, lv) => {
    const total = ids.length;
    ids.forEach((id, idx) => {
      const offset = (idx - (total - 1) / 2) * (direction === 'TD' ? 230 : 120);
      if (direction === 'TD') {
        posMap.set(id, { x: 320 + offset, y: 50 + lv * 125 });
      } else {
        posMap.set(id, { x: 60 + lv * 240, y: 240 + offset });
      }
    });
  });
  return posMap;
}

function ChineseFlowControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  return (
    <Panel
      position="bottom-left"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        padding: 4,
        borderRadius: 8,
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-strong)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <button className="icon-btn" onClick={() => void zoomIn()} title={getLocale() === 'zh-CN' ? '放大画布' : 'Zoom in'}>
        <ZoomIn size={14} />
      </button>
      <button className="icon-btn" onClick={() => void zoomOut()} title={getLocale() === 'zh-CN' ? '缩小画布' : 'Zoom out'}>
        <ZoomOut size={14} />
      </button>
      <button className="icon-btn" onClick={() => void fitView({ padding: 0.25, maxZoom: 1 })} title={getLocale() === 'zh-CN' ? '适应画布大小' : 'Fit view'}>
        <Maximize2 size={14} />
      </button>
    </Panel>
  );
}

interface InteractiveFlowCanvasProps {
  code: string;
  onChangeCode: (nextCode: string) => void;
  isDark: boolean;
}

export default function InteractiveFlowCanvas(props: InteractiveFlowCanvasProps) {
  return (
    <ReactFlowProvider>
      <InteractiveFlowCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

function InteractiveFlowCanvasInner({
  code,
  onChangeCode,
  isDark,
}: InteractiveFlowCanvasProps) {
  const { locale, t, format } = useI18n();
  const isZh = locale === 'zh-CN';
  const parsed = parseMermaidFlow(code);
  const [direction, setDirection] = useState<'TD' | 'LR'>(parsed.direction);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<FlowNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge<FlowEdgeData>>([]);

  // Always keep fresh refs so node/edge callbacks never read stale closures
  const nodesRef = useRef<Node<FlowNodeData>[]>([]);
  const edgesRef = useRef<Edge<FlowEdgeData>[]>([]);
  const dirRef = useRef<'TD' | 'LR'>(direction);
  const kindRef = useRef<'flowchart' | 'state'>(parsed.diagramKind);
  nodesRef.current = nodes;
  edgesRef.current = edges;
  dirRef.current = direction;
  kindRef.current = parsed.diagramKind;

  const { fitView } = useReactFlow();

  // Lightweight Undo/Redo history stack (up to 50 snapshots)
  const historyRef = useRef<{ past: string[]; future: string[] }>({ past: [], future: [] });
  const lastCommittedCodeRef = useRef<string>(code);
  const [, setHistoryTick] = useState(0);

  const syncBack = useCallback(
    (
      nextNodes: Node<FlowNodeData>[],
      nextEdges: Edge<FlowEdgeData>[],
      dir = dirRef.current,
      recordHistory = true
    ) => {
      const nextCode = serializeToMermaid(kindRef.current, dir, nextNodes, nextEdges);
      if (recordHistory && nextCode !== lastCommittedCodeRef.current) {
        historyRef.current.past = [
          ...historyRef.current.past.slice(-49),
          lastCommittedCodeRef.current,
        ];
        historyRef.current.future = [];
        setHistoryTick((t) => t + 1);
      }
      lastCommittedCodeRef.current = nextCode;
      onChangeCode(nextCode);
    },
    [onChangeCode]
  );

  const handleUndo = useCallback(() => {
    const past = historyRef.current.past;
    if (past.length === 0) return;
    const prevCode = past[past.length - 1];
    historyRef.current.past = past.slice(0, -1);
    historyRef.current.future = [lastCommittedCodeRef.current, ...historyRef.current.future.slice(0, 49)];
    lastCommittedCodeRef.current = prevCode;
    setHistoryTick((t) => t + 1);
    onChangeCode(prevCode);
  }, [onChangeCode]);

  const handleRedo = useCallback(() => {
    const future = historyRef.current.future;
    if (future.length === 0) return;
    const nextCode = future[0];
    historyRef.current.future = future.slice(1);
    historyRef.current.past = [...historyRef.current.past.slice(-49), lastCommittedCodeRef.current];
    lastCommittedCodeRef.current = nextCode;
    setHistoryTick((t) => t + 1);
    onChangeCode(nextCode);
  }, [onChangeCode]);

  // Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z shortcuts when not editing text inside an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleRename = useCallback(
    (id: string, label: string) => {
      const nextNodes = nodesRef.current.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, label } } : n
      );
      setNodes(nextNodes);
      syncBack(nextNodes, edgesRef.current);
    },
    [setNodes, syncBack]
  );

  const handleChangeShape = useCallback(
    (id: string, shape: FlowNodeShape) => {
      const nextNodes = nodesRef.current.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, shape } } : n
      );
      setNodes(nextNodes);
      syncBack(nextNodes, edgesRef.current);
    },
    [setNodes, syncBack]
  );

  const handleDeleteNode = useCallback(
    (id: string) => {
      const nextNodes = nodesRef.current.filter((n) => n.id !== id);
      const nextEdges = edgesRef.current.filter((e) => e.source !== id && e.target !== id);
      setNodes(nextNodes);
      setEdges(nextEdges);
      syncBack(nextNodes, nextEdges);
    },
    [setEdges, setNodes, syncBack]
  );

  const handleRenameEdge = useCallback(
    (edgeId: string, label: string) => {
      const nextEdges = edgesRef.current.map((e) =>
        e.id === edgeId ? { ...e, data: { ...e.data, label, onRenameEdge: handleRenameEdge } } : e
      );
      setEdges(nextEdges);
      syncBack(nodesRef.current, nextEdges);
    },
    [setEdges, syncBack]
  );

  // Preserve custom handle anchors (e.g. right-dot to left-dot) across Mermaid serialization
  const edgeHandlesRef = useRef<
    Map<string, { sourceHandle?: string | null; targetHandle?: string | null }>
  >(new Map());

  // Hydrate from Mermaid code; compute DAG layout on initial load or direction change
  const prevDirRef = useRef<'TD' | 'LR' | null>(null);
  useEffect(() => {
    const p = parseMermaidFlow(code);
    if (!p.supported) return;
    const dirChanged = prevDirRef.current !== null && prevDirRef.current !== p.direction;
    prevDirRef.current = p.direction;
    setDirection(p.direction);

    const posMap = new Map(nodesRef.current.map((n) => [n.id, n.position]));
    const needAutoLayout = dirChanged || posMap.size === 0;
    const dagPos = needAutoLayout
      ? computeDagPositions(
          p.nodes.map((n) => n.id),
          p.edges,
          p.direction
        )
      : null;

    setNodes(
      p.nodes.map((n, idx) => ({
        id: n.id,
        type: 'flowNode',
        position:
          (dagPos ? dagPos.get(n.id) : posMap.get(n.id)) ||
          (p.direction === 'LR'
            ? { x: 80 + idx * 210, y: 200 }
            : { x: 260, y: 60 + idx * 115 }),
        data: {
          label: n.label,
          shape: n.shape,
          direction: p.direction,
          onRename: handleRename,
          onChangeShape: handleChangeShape,
          onDelete: handleDeleteNode,
        },
      }))
    );

    setEdges(
      p.edges.map((e) => {
        const savedHandles = edgeHandlesRef.current.get(`${e.from}::${e.to}`);
        return {
          id: e.id,
          type: 'labeled',
          source: e.from,
          target: e.to,
          sourceHandle: dirChanged ? undefined : savedHandles?.sourceHandle ?? undefined,
          targetHandle: dirChanged ? undefined : savedHandles?.targetHandle ?? undefined,
          markerEnd: { type: MarkerType.ArrowClosed },
          data: {
            label: e.label,
            onRenameEdge: handleRenameEdge,
          },
        };
      })
    );

    if (dirChanged) {
      setTimeout(() => void fitView({ padding: 0.25, maxZoom: 1, duration: 220 }), 30);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const applyDirectionAndLayout = (nextDir: 'TD' | 'LR') => {
    edgeHandlesRef.current.clear();
    setDirection(nextDir);
    dirRef.current = nextDir;
    const currNodes = nodesRef.current;
    const currEdges = edgesRef.current;
    const dagPos = computeDagPositions(
      currNodes.map((n) => n.id),
      currEdges.map((e) => ({ from: e.source, to: e.target })),
      nextDir
    );
    const nextNodes = currNodes.map((n) => ({
      ...n,
      position: dagPos.get(n.id) || n.position,
      data: { ...n.data, direction: nextDir },
    }));
    setNodes(nextNodes);
    syncBack(nextNodes, currEdges, nextDir);
    setTimeout(() => void fitView({ padding: 0.25, maxZoom: 1, duration: 220 }), 30);
  };

  const onConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target) {
        edgeHandlesRef.current.set(`${connection.source}::${connection.target}`, {
          sourceHandle: connection.sourceHandle,
          targetHandle: connection.targetHandle,
        });
      }
      const nextEdges = addEdge(
        {
          ...connection,
          type: 'labeled',
          markerEnd: { type: MarkerType.ArrowClosed },
          data: { label: '', onRenameEdge: handleRenameEdge },
        },
        edgesRef.current
      );
      setEdges(nextEdges);
      syncBack(nodesRef.current, nextEdges);
    },
    [handleRenameEdge, setEdges, syncBack]
  );

  const handleAddNode = () => {
    const currNodes = nodesRef.current;
    let idx = currNodes.length + 1;
    while (currNodes.some((n) => n.id === `N${idx}`)) idx++;
    const id = `N${idx}`;

    // Place new node following current direction (below in TD, right in LR)
    const lastNode = currNodes[currNodes.length - 1];
    const position = lastNode
      ? direction === 'TD'
        ? { x: lastNode.position.x, y: lastNode.position.y + 115 }
        : { x: lastNode.position.x + 210, y: lastNode.position.y }
      : { x: 260, y: 80 };

    const newNode: Node<FlowNodeData> = {
      id,
      type: 'flowNode',
      position,
      data: {
        label: format(t.flow.newNodeDefault, { n: idx }),
        shape: 'rect',
        direction,
        onRename: handleRename,
        onChangeShape: handleChangeShape,
        onDelete: handleDeleteNode,
      },
    };
    const nextNodes = [...currNodes, newNode];
    setNodes(nextNodes);
    syncBack(nextNodes, edgesRef.current);
  };

  if (!parsed.supported) {
    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          fontSize: 13,
          padding: 24,
        }}
      >
        {t.flow.advancedNotice}
      </div>
    );
  }

  return (
    <div style={{ flex: 1, position: 'relative', width: '100%', height: '100%' }}>
      {/* Minimal Clean Canvas Pill */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 6px',
          borderRadius: 8,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
          boxShadow: 'var(--shadow-sm)',
          fontSize: 12,
        }}
      >
        <button className="icon-btn active" onClick={handleAddNode} title={isZh ? '添加节点' : 'Add node'}>
          <Plus size={13} />
          <span>{isZh ? '节点' : 'Node'}</span>
        </button>
        <div style={{ width: 1, height: 14, background: 'var(--border-subtle)', margin: '0 2px' }} />
        <button
          className={`icon-btn ${direction === 'TD' ? 'active' : ''}`}
          onClick={() => applyDirectionAndLayout('TD')}
          title={t.flow.directionTD}
        >
          {isZh ? '竖向' : 'TD'}
        </button>
        <button
          className={`icon-btn ${direction === 'LR' ? 'active' : ''}`}
          onClick={() => applyDirectionAndLayout('LR')}
          title={t.flow.directionLR}
        >
          {isZh ? '横向' : 'LR'}
        </button>
        <button
          className="icon-btn"
          onClick={() => applyDirectionAndLayout(direction)}
          title={t.flow.autoLayout}
        >
          <LayoutGrid size={13} />
        </button>
        <div style={{ width: 1, height: 14, background: 'var(--border-subtle)', margin: '0 2px' }} />
        <button
          className="icon-btn"
          disabled={historyRef.current.past.length === 0}
          onClick={handleUndo}
          title={t.flow.undo}
          style={{ opacity: historyRef.current.past.length === 0 ? 0.38 : 1 }}
        >
          <Undo2 size={13} />
        </button>
        <button
          className="icon-btn"
          disabled={historyRef.current.future.length === 0}
          onClick={handleRedo}
          title={t.flow.redo}
          style={{ opacity: historyRef.current.future.length === 0 ? 0.38 : 1 }}
        >
          <Redo2 size={13} />
        </button>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        connectionMode={ConnectionMode.Loose}
        connectionRadius={22}
        onEdgesDelete={(deleted) => {
          const delIds = new Set(deleted.map((d) => d.id));
          const nextEdges = edgesRef.current.filter((e) => !delIds.has(e.id));
          syncBack(nodesRef.current, nextEdges);
        }}
        onNodesDelete={(deleted) => {
          const delIds = new Set(deleted.map((d) => d.id));
          const nextNodes = nodesRef.current.filter((n) => !delIds.has(n.id));
          const nextEdges = edgesRef.current.filter(
            (e) => !delIds.has(e.source) && !delIds.has(e.target)
          );
          syncBack(nextNodes, nextEdges);
        }}
        className={isDark ? 'dark' : 'light'}
        style={{ background: 'var(--bg-app)' }}
        fitView
        fitViewOptions={{ padding: 0.25, maxZoom: 1 }}
        deleteKeyCode={['Delete', 'Backspace']}
      >
        <Background gap={18} size={1} />
        <ChineseFlowControls />
      </ReactFlow>
    </div>
  );
}
