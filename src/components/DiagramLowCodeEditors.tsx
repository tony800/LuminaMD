import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronDown, Plus, Trash2, X } from 'lucide-react';
import { GanttStartPicker } from './DatePickerInput';
import { getLocale, useI18n } from '../i18n';

interface SelectOption {
  value: string;
  label: string;
}

function CustomSelect({
  value,
  options,
  onChange,
  width,
  flex,
  title,
}: {
  value: string;
  options: SelectOption[];
  onChange: (val: string) => void;
  width?: number;
  flex?: number;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [popupPos, setPopupPos] = useState<{
    left: number;
    minWidth: number;
    top?: number;
    bottom?: number;
  }>({ left: 0, minWidth: 76, top: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  const toggleOpen = () => {
    if (!open && wrapRef.current) {
      const rect = wrapRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < 185 && rect.top > spaceBelow;
      setPopupPos(
        openUp
          ? {
              left: rect.left,
              minWidth: rect.width,
              bottom: window.innerHeight - rect.top + 4,
            }
          : {
              left: rect.left,
              minWidth: rect.width,
              top: rect.bottom + 4,
            }
      );
    }
    setOpen((v) => !v);
  };

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  return (
    <div
      ref={wrapRef}
      style={{
        position: 'relative',
        width,
        flex,
        minWidth: 0,
        flexShrink: width ? 0 : 1,
      }}
    >
      <button
        type="button"
        onClick={toggleOpen}
        title={title}
        style={{
          width: '100%',
          height: 26,
          padding: '0 7px',
          borderRadius: 5,
          border: `1px solid ${open ? 'var(--accent)' : 'var(--border-subtle)'}`,
          background: 'var(--bg-app)',
          color: 'var(--text-primary)',
          fontSize: 12,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 4,
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span
          style={{
            flex: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {current ? current.label : value}
        </span>
        <ChevronDown size={12} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
      </button>

      {open && (
        <div
          style={{
            position: 'fixed',
            left: popupPos.left,
            top: popupPos.top,
            bottom: popupPos.bottom,
            minWidth: popupPos.minWidth,
            zIndex: 130,
            padding: 4,
            borderRadius: 8,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
            maxHeight: 180,
            overflowY: 'auto',
          }}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <div
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '5px 8px',
                  borderRadius: 6,
                  fontSize: 12,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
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
                <span>{opt.label}</span>
                {active && <Check size={12} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ==========================================
// 1. Gantt Task Schedule Table Editor
// ==========================================
export interface GanttTaskRow {
  id: string;
  section: string;
  name: string;
  status: 'done' | 'active' | 'todo';
  start: string;
  duration: string;
}

export interface ParsedGantt {
  title: string;
  dateFormat: string;
  tasks: GanttTaskRow[];
}

export function parseGanttCode(code: string): ParsedGantt {
  const lines = code.split(/\r?\n/).map((l) => l.trim());
  let title = getLocale() === 'zh-CN' ? '项目排期' : 'Project Schedule';
  let dateFormat = 'YYYY-MM-DD';
  let currentSection = getLocale() === 'zh-CN' ? '默认阶段' : 'Phase 1';
  const tasks: GanttTaskRow[] = [];

  for (const line of lines) {
    if (!line || line.startsWith('%%') || /^gantt$/i.test(line)) continue;
    if (/^title\s+/i.test(line)) {
      title = line.replace(/^title\s+/i, '').trim();
    } else if (/^dateFormat\s+/i.test(line)) {
      dateFormat = line.replace(/^dateFormat\s+/i, '').trim();
    } else if (/^section\s+/i.test(line)) {
      currentSection = line.replace(/^section\s+/i, '').trim();
    } else if (line.includes(':')) {
      const colonIdx = line.indexOf(':');
      const name = line.slice(0, colonIdx).trim();
      const rest = line
        .slice(colonIdx + 1)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      let status: 'done' | 'active' | 'todo' = 'todo';
      let id = `t${tasks.length + 1}`;
      const remaining: string[] = [];

      for (const token of rest) {
        if (token === 'done') status = 'done';
        else if (token === 'active') status = 'active';
        else if (token === 'crit') continue;
        else remaining.push(token);
      }

      let start = '2026-01-01';
      let duration = '3d';
      if (remaining.length >= 3) {
        id = remaining[0];
        start = remaining[1];
        duration = remaining[2];
      } else if (remaining.length === 2) {
        if (/^\d+[dwmh]$/.test(remaining[1])) {
          start = remaining[0];
          duration = remaining[1];
        } else {
          id = remaining[0];
          start = remaining[1];
        }
      } else if (remaining.length === 1) {
        duration = remaining[0];
      }

      tasks.push({
        id,
        section: currentSection,
        name,
        status,
        start,
        duration,
      });
    }
  }

  return { title, dateFormat, tasks };
}

export function serializeGanttCode(data: ParsedGantt): string {
  const lines: string[] = ['gantt'];
  if (data.title.trim()) lines.push(`    title ${data.title.trim()}`);
  lines.push(`    dateFormat  ${data.dateFormat || 'YYYY-MM-DD'}`);

  let lastSection = '';
  data.tasks.forEach((t, idx) => {
    const sec = t.section.trim() || (getLocale() === 'zh-CN' ? '默认阶段' : 'Phase 1');
    if (sec !== lastSection) {
      lines.push(`    section ${sec}`);
      lastSection = sec;
    }
    const statusPrefix = t.status === 'done' ? 'done, ' : t.status === 'active' ? 'active, ' : '';
    const taskId = t.id || `t${idx + 1}`;
    const start = t.start.trim() || '2026-01-01';
    const dur = t.duration.trim() || '3d';
    lines.push(`    ${t.name || (getLocale() === 'zh-CN' ? '未命名任务' : 'Untitled Task')} :${statusPrefix}${taskId}, ${start}, ${dur}`);
  });

  return lines.join('\n') + '\n';
}

export function GanttTableEditor({
  code,
  onChange,
}: {
  code: string;
  onChange: (next: string) => void;
}) {
  const parsed = parseGanttCode(code);
  const { locale, t, format } = useI18n();
  const isZh = locale === 'zh-CN';

  const update = (next: ParsedGantt) => {
    onChange(serializeGanttCode(next));
  };

  const handleAddTask = () => {
    const idx = parsed.tasks.length + 1;
    const prev = parsed.tasks[parsed.tasks.length - 1];
    const nextTask: GanttTaskRow = {
      id: `t${idx}`,
      section: prev?.section || t.flow.ganttDefaultSection,
      name: format(t.flow.ganttNewTask, { n: idx }),
      status: 'todo',
      start: prev ? `after ${prev.id}` : '2026-01-01',
      duration: '3d',
    };
    update({ ...parsed, tasks: [...parsed.tasks, nextTask] });
  };

  const inputStyle: React.CSSProperties = {
    height: 26,
    padding: '0 7px',
    borderRadius: 5,
    border: '1px solid var(--border-subtle)',
    background: 'var(--bg-app)',
    color: 'var(--text-primary)',
    fontSize: 12,
    outline: 'none',
    minWidth: 0,
  };

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 12, fontSize: 12.5 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          marginBottom: 12,
        }}
      >
        <span style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{t.flow.ganttTitleLabel}</span>
        <input
          type="text"
          value={parsed.title}
          onChange={(e) => update({ ...parsed, title: e.target.value })}
          style={{ ...inputStyle, flex: 1 }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {parsed.tasks.map((task, idx) => (
          <div
            key={`${task.id}-${idx}`}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
              padding: 8,
              borderRadius: 8,
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="text"
                value={task.name}
                onChange={(e) => {
                  const tasks = parsed.tasks.map((t, i) =>
                    i === idx ? { ...t, name: e.target.value } : t
                  );
                  update({ ...parsed, tasks });
                }}
                placeholder={t.flow.ganttTaskName}
                title={t.flow.ganttTaskName}
                style={{ ...inputStyle, flex: 1, fontWeight: 500 }}
              />
              <CustomSelect
                value={task.status}
                width={76}
                title={t.flow.ganttStatus}
                options={[
                  { value: 'todo', label: t.flow.ganttStatusTodo },
                  { value: 'active', label: t.flow.ganttStatusActive },
                  { value: 'done', label: t.flow.ganttStatusDone },
                ]}
                onChange={(val) => {
                  const tasks = parsed.tasks.map((t, i) =>
                    i === idx ? { ...t, status: val as 'done' | 'active' | 'todo' } : t
                  );
                  update({ ...parsed, tasks });
                }}
              />
              <button
                className="icon-btn"
                style={{ color: 'var(--danger)', flexShrink: 0 }}
                onClick={() => {
                  update({ ...parsed, tasks: parsed.tasks.filter((_, i) => i !== idx) });
                }}
                title={t.flow.ganttDeleteTask}
              >
                <Trash2 size={13} />
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <input
                type="text"
                value={task.section}
                onChange={(e) => {
                  const tasks = parsed.tasks.map((t, i) =>
                    i === idx ? { ...t, section: e.target.value } : t
                  );
                  update({ ...parsed, tasks });
                }}
                placeholder={t.flow.ganttSection}
                title={t.flow.ganttSection}
                style={{ ...inputStyle, flex: 1 }}
              />

              <GanttStartPicker
                value={task.start}
                depOptions={parsed.tasks
                  .filter((_, i) => i !== idx)
                  .map((other) => ({ id: other.id, name: other.name }))}
                onChange={(nextStart) => {
                  const tasks = parsed.tasks.map((t, i) =>
                    i === idx ? { ...t, start: nextStart } : t
                  );
                  update({ ...parsed, tasks });
                }}
              />

              <input
                type="text"
                value={task.duration}
                onChange={(e) => {
                  const tasks = parsed.tasks.map((t, i) =>
                    i === idx ? { ...t, duration: e.target.value } : t
                  );
                  update({ ...parsed, tasks });
                }}
                placeholder="3d"
                title={isZh ? '持续时长（如 3d 表示 3 天，1w 表示 1 周）' : 'Duration (e.g. 3d, 1w)'}
                style={{ ...inputStyle, width: 46, flexShrink: 0, textAlign: 'center' }}
              />
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={handleAddTask}
        style={{
          marginTop: 8,
          width: '100%',
          height: 30,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 5,
          borderRadius: 7,
          border: '1px dashed var(--border-strong)',
          background: 'transparent',
          color: 'var(--text-secondary)',
          fontSize: 12,
          cursor: 'pointer',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = 'var(--accent)';
          e.currentTarget.style.color = 'var(--accent)';
          e.currentTarget.style.background = 'var(--accent-soft)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = 'var(--border-strong)';
          e.currentTarget.style.color = 'var(--text-secondary)';
          e.currentTarget.style.background = 'transparent';
        }}
      >
        <Plus size={13} />
        <span>{t.flow.ganttAddTask}</span>
      </button>
    </div>
  );
}

// ==========================================
// 2. Sequence Diagram Dialogue Script Editor
// ==========================================
export interface SeqParticipant {
  id: string;
  alias: string;
}

export interface SeqMessage {
  from: string;
  to: string;
  arrow: '->>' | '-->>' | '->' | '-->';
  text: string;
}

export interface ParsedSequence {
  supported: boolean;
  participants: SeqParticipant[];
  messages: SeqMessage[];
}

export function parseSequenceCode(code: string): ParsedSequence {
  const lines = code
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));

  if (lines.length === 0 || !/^sequenceDiagram$/i.test(lines[0])) {
    return { supported: false, participants: [], messages: [] };
  }

  const pMap = new Map<string, SeqParticipant>();
  const messages: SeqMessage[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^(?:alt|else|opt|loop|par|and|end|rect|note|activate|deactivate)\b/i.test(line)) {
      return { supported: false, participants: [], messages: [] };
    }

    const pMatch = /^participant\s+([A-Za-z0-9_]+)(?:\s+as\s+(.+))?$/i.exec(line);
    if (pMatch) {
      pMap.set(pMatch[1], { id: pMatch[1], alias: (pMatch[2] || pMatch[1]).trim() });
      continue;
    }

    const msgMatch = /^([A-Za-z0-9_]+)\s*(-->>|->>|-->|->)\s*([A-Za-z0-9_]+)\s*:\s*(.*)$/.exec(
      line
    );
    if (msgMatch) {
      const [, from, arrow, to, text] = msgMatch;
      if (!pMap.has(from)) pMap.set(from, { id: from, alias: from });
      if (!pMap.has(to)) pMap.set(to, { id: to, alias: to });
      messages.push({
        from,
        to,
        arrow: arrow as SeqMessage['arrow'],
        text: text.trim(),
      });
    }
  }

  return { supported: true, participants: Array.from(pMap.values()), messages };
}

export function serializeSequenceCode(data: ParsedSequence): string {
  const lines: string[] = ['sequenceDiagram'];
  for (const p of data.participants) {
    if (p.alias && p.alias !== p.id) {
      lines.push(`    participant ${p.id} as ${p.alias}`);
    } else {
      lines.push(`    participant ${p.id}`);
    }
  }
  for (const m of data.messages) {
    lines.push(`    ${m.from}${m.arrow}${m.to}: ${m.text}`);
  }
  return lines.join('\n') + '\n';
}

export function SequenceScriptEditor({
  code,
  onChange,
}: {
  code: string;
  onChange: (next: string) => void;
}) {
  const parsed = parseSequenceCode(code);
  const { locale, t, format } = useI18n();
  const isZh = locale === 'zh-CN';

  if (!parsed.supported) {
    return null;
  }

  const update = (next: ParsedSequence) => {
    onChange(serializeSequenceCode(next));
  };

  const handleAddParticipant = () => {
    let idx = parsed.participants.length + 1;
    while (parsed.participants.some((p) => p.id === `P${idx}`)) idx++;
    const id = `P${idx}`;
    update({
      ...parsed,
      participants: [...parsed.participants, { id, alias: format(t.flow.seqNewParticipant, { n: idx }) }],
    });
  };

  const handleAddMessage = () => {
    if (parsed.participants.length === 0) return;
    const from = parsed.participants[0].id;
    const to = parsed.participants[Math.min(1, parsed.participants.length - 1)].id;
    update({
      ...parsed,
      messages: [...parsed.messages, { from, to, arrow: '->>', text: t.flow.seqDefaultMsg }],
    });
  };

  const moveMsg = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= parsed.messages.length) return;
    const next = [...parsed.messages];
    [next[idx], next[target]] = [next[target], next[idx]];
    update({ ...parsed, messages: next });
  };

  const inputStyle: React.CSSProperties = {
    height: 26,
    padding: '0 7px',
    borderRadius: 5,
    border: '1px solid var(--border-subtle)',
    background: 'var(--bg-app)',
    color: 'var(--text-primary)',
    fontSize: 12,
    outline: 'none',
    minWidth: 0,
  };

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 12, fontSize: 12.5 }}>
      {/* Participants */}
      <div style={{ marginBottom: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 6,
          }}
        >
          <span style={{ fontWeight: 600 }}>{t.flow.seqParticipants} ({parsed.participants.length})</span>
          <button className="icon-btn active" onClick={handleAddParticipant}>
            <Plus size={13} />
            <span>{t.flow.seqAddParticipant}</span>
          </button>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {parsed.participants.map((p) => (
            <span
              key={p.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 8px',
                borderRadius: 999,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                fontSize: 12,
              }}
            >
              <input
                type="text"
                value={p.alias}
                onChange={(e) => {
                  const participants = parsed.participants.map((x) =>
                    x.id === p.id ? { ...x, alias: e.target.value } : x
                  );
                  update({ ...parsed, participants });
                }}
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  color: 'var(--text-primary)',
                  fontSize: 12,
                  width: `${Math.max(3, p.alias.length + 1)}em`,
                  minWidth: 36,
                }}
              />
              {parsed.participants.length > 1 && (
                <X
                  size={11}
                  style={{ cursor: 'pointer', opacity: 0.6 }}
                  onClick={() => {
                    const participants = parsed.participants.filter((x) => x.id !== p.id);
                    const messages = parsed.messages.filter(
                      (m) => m.from !== p.id && m.to !== p.id
                    );
                    update({ ...parsed, participants, messages });
                  }}
                />
              )}
            </span>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 6,
          }}
        >
          <span style={{ fontWeight: 600 }}>{t.flow.seqMessages} ({parsed.messages.length})</span>
          <button className="icon-btn active" onClick={handleAddMessage}>
            <Plus size={13} />
            <span>{t.flow.seqAddMessage}</span>
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {parsed.messages.map((msg, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
                padding: 7,
                borderRadius: 8,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <CustomSelect
                  value={msg.from}
                  flex={1}
                  title={t.flow.seqFrom}
                  options={parsed.participants.map((p) => ({ value: p.id, label: p.alias }))}
                  onChange={(val) => {
                    const messages = parsed.messages.map((m, i) =>
                      i === idx ? { ...m, from: val } : m
                    );
                    update({ ...parsed, messages });
                  }}
                />
                <CustomSelect
                  value={msg.arrow}
                  width={76}
                  title={isZh ? '箭头类型' : 'Arrow'}
                  options={[
                    { value: '->>', label: isZh ? '实线 →' : 'Solid →' },
                    { value: '-->>', label: isZh ? '虚线 ⇢' : 'Dashed ⇢' },
                  ]}
                  onChange={(val) => {
                    const messages = parsed.messages.map((m, i) =>
                      i === idx ? { ...m, arrow: val as SeqMessage['arrow'] } : m
                    );
                    update({ ...parsed, messages });
                  }}
                />
                <CustomSelect
                  value={msg.to}
                  flex={1}
                  title={t.flow.seqTo}
                  options={parsed.participants.map((p) => ({ value: p.id, label: p.alias }))}
                  onChange={(val) => {
                    const messages = parsed.messages.map((m, i) =>
                      i === idx ? { ...m, to: val } : m
                    );
                    update({ ...parsed, messages });
                  }}
                />
                <button className="icon-btn" onClick={() => moveMsg(idx, -1)} title={isZh ? '上移' : 'Move up'}>
                  <ArrowUp size={12} />
                </button>
                <button className="icon-btn" onClick={() => moveMsg(idx, 1)} title={isZh ? '下移' : 'Move down'}>
                  <ArrowDown size={12} />
                </button>
                <button
                  className="icon-btn"
                  style={{ color: 'var(--danger)' }}
                  onClick={() =>
                    update({
                      ...parsed,
                      messages: parsed.messages.filter((_, i) => i !== idx),
                    })
                  }
                  title={isZh ? '删除' : 'Delete'}
                >
                  <Trash2 size={12} />
                </button>
              </div>
              <input
                type="text"
                value={msg.text}
                onChange={(e) => {
                  const messages = parsed.messages.map((m, i) =>
                    i === idx ? { ...m, text: e.target.value } : m
                  );
                  update({ ...parsed, messages });
                }}
                placeholder={t.flow.seqMessageText}
                style={inputStyle}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
