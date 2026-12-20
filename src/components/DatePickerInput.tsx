import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, CornerDownRight } from 'lucide-react';
import { useI18n } from '../i18n';

export interface DepOption {
  id: string;
  name: string;
}

interface GanttStartPickerProps {
  value: string; // 'YYYY-MM-DD' or 'after <id>'
  depOptions: DepOption[];
  onChange: (nextValue: string) => void;
}

function parseIsoDate(str: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date(2026, 0, 1);
}

function formatIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function GanttStartPicker({ value, depOptions, onChange }: GanttStartPickerProps) {
  const { locale, t, format } = useI18n();
  const isZh = locale === 'zh-CN';
  const [open, setOpen] = useState(false);
  const [popupPos, setPopupPos] = useState<{
    left: number;
    top?: number;
    bottom?: number;
  }>({ left: 0, top: 0 });
  const isAfter = value.startsWith('after ');
  const afterId = isAfter ? value.replace(/^after\s+/, '').trim() : '';
  const afterTask = depOptions.find((d) => d.id === afterId);

  const [draftDate, setDraftDate] = useState(isAfter ? '2026-01-01' : value);
  const parsed = parseIsoDate(isAfter ? '2026-01-01' : value);
  const [viewYear, setViewYear] = useState(parsed.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed.getMonth());
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAfter) {
      setDraftDate(value);
      const d = parseIsoDate(value);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  }, [value, isAfter]);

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

  const commitDraftDate = () => {
    const trimmed = draftDate.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      onChange(trimmed);
    } else if (!isAfter) {
      setDraftDate(value);
    }
  };

  const firstDay = new Date(viewYear, viewMonth, 1);
  const startWeekday = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const toggleOpen = () => {
    if (!open && wrapRef.current) {
      const rect = wrapRef.current.getBoundingClientRect();
      const popupWidth = 236;
      const estimatedHeight = depOptions.length > 0 ? 370 : 250;
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
      const left = Math.max(8, Math.min(window.innerWidth - popupWidth - 8, rect.right - popupWidth));
      setPopupPos(
        openUp
          ? { left, bottom: window.innerHeight - rect.top + 4 }
          : { left, top: rect.bottom + 4 }
      );
    }
    setOpen((v) => !v);
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: 156, flexShrink: 0 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          height: 26,
          borderRadius: 5,
          border: `1px solid ${open ? 'var(--accent)' : 'var(--border-subtle)'}`,
          background: 'var(--bg-app)',
          paddingRight: 4,
        }}
      >
        {isAfter ? (
          <button
            type="button"
            onClick={toggleOpen}
            title={isZh ? '点击修改开始日期或前置任务' : 'Click to edit start date or dependency'}
            style={{
              flex: 1,
              minWidth: 0,
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '0 6px',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-primary)',
              fontSize: 12,
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            <CornerDownRight size={12} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <span
              style={{
                flex: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {afterTask ? afterTask.name : afterId}
            </span>
            <ChevronDown size={12} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          </button>
        ) : (
          <>
            <input
              type="text"
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
              onBlur={commitDraftDate}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitDraftDate();
              }}
              placeholder="YYYY-MM-DD"
              title={isZh ? '可直接输入日期 (YYYY-MM-DD)，或点击右侧打开日期与前置任务面板' : 'Type YYYY-MM-DD or click to pick date / dependency'}
              style={{
                flex: 1,
                minWidth: 0,
                height: '100%',
                border: 'none',
                outline: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                fontSize: 12,
                padding: '0 6px',
                fontFamily: 'inherit',
              }}
            />
            <button
              type="button"
              onClick={toggleOpen}
              title={isZh ? '选择日期或前置任务' : 'Pick date or dependency'}
              style={{
                border: 'none',
                background: 'transparent',
                color: open ? 'var(--accent)' : 'var(--text-muted)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
                padding: 2,
              }}
            >
              <Calendar size={12} />
              <ChevronDown size={11} />
            </button>
          </>
        )}
      </div>

      {open && (
        <div
          style={{
            position: 'fixed',
            left: popupPos.left,
            top: popupPos.top,
            bottom: popupPos.bottom,
            zIndex: 130,
            width: 236,
            maxHeight: '75vh',
            overflowY: 'auto',
            padding: 10,
            borderRadius: 10,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
            fontSize: 12,
            color: 'var(--text-primary)',
          }}
        >
          {/* Section 1: Chained after another task */}
          {depOptions.length > 0 && (
            <div
              style={{
                marginBottom: 10,
                paddingBottom: 8,
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  marginBottom: 5,
                }}
              >
                {t.flow.ganttAfterTask}
              </div>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                  maxHeight: 116,
                  overflowY: 'auto',
                }}
              >
                {depOptions.map((opt) => {
                  const selected = isAfter && opt.id === afterId;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => {
                        onChange(`after ${opt.id}`);
                        setOpen(false);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 7px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        background: selected ? 'var(--accent-soft)' : 'transparent',
                        color: selected ? 'var(--accent)' : 'var(--text-primary)',
                        fontWeight: selected ? 550 : 400,
                      }}
                      onMouseEnter={(e) => {
                        if (!selected) e.currentTarget.style.background = 'var(--bg-hover)';
                      }}
                      onMouseLeave={(e) => {
                        if (!selected) e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <CornerDownRight size={12} style={{ opacity: 0.7, flexShrink: 0 }} />
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {opt.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section 2: Calendar Date Picker */}
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--text-muted)',
              marginBottom: 6,
            }}
          >
            {isZh ? '或指定开始日期' : 'Or pick start date'}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
            }}
          >
            <button type="button" className="icon-btn" onClick={prevMonth}>
              <ChevronLeft size={14} />
            </button>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              {format(t.datePicker.yearMonth, { year: viewYear, month: viewMonth + 1 })}
            </span>
            <button type="button" className="icon-btn" onClick={nextMonth}>
              <ChevronRight size={14} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 2,
              textAlign: 'center',
              marginBottom: 4,
              color: 'var(--text-muted)',
              fontSize: 11,
            }}
          >
            {t.datePicker.weekdays.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 2,
              textAlign: 'center',
            }}
          >
            {cells.map((day, i) => {
              if (!day) return <span key={`empty-${i}`} />;
              const iso = formatIsoDate(new Date(viewYear, viewMonth, day));
              const isSelected = !isAfter && iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  style={{
                    height: 25,
                    border: 'none',
                    borderRadius: 5,
                    cursor: 'pointer',
                    fontSize: 11.5,
                    background: isSelected ? 'var(--accent)' : 'transparent',
                    color: isSelected ? '#ffffff' : 'var(--text-primary)',
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div
            style={{
              marginTop: 8,
              paddingTop: 6,
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              justifyContent: 'flex-end',
            }}
          >
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                onChange(formatIsoDate(new Date()));
                setOpen(false);
              }}
            >
              {t.datePicker.today}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
