import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { oneDark } from '@codemirror/theme-one-dark';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';

interface SourceEditorProps {
  value: string;
  onChange: (val: string) => void;
  isDark: boolean;
  language?: 'markdown' | 'mermaid';
  padding?: string;
}

export function SourceEditor({
  value,
  onChange,
  isDark,
  language = 'markdown',
  padding = '24px 32px',
}: SourceEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const ignoreExternalRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current) return;

    const extensions = [
      lineNumbers(),
      highlightActiveLine(),
      highlightSelectionMatches(),
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap]),
      EditorView.lineWrapping,
      EditorView.theme({
        '&': {
          height: '100%',
          fontSize: '14px',
          backgroundColor: 'var(--bg-app)',
          color: 'var(--text-primary)',
        },
        '.cm-scroller': {
          fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
          lineHeight: '1.65',
          padding,
        },
        '.cm-gutters': {
          backgroundColor: 'transparent',
          borderRight: '1px solid var(--border-subtle)',
          color: 'var(--text-muted)',
        },
        '.cm-activeLine': {
          backgroundColor: 'var(--bg-hover)',
        },
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          ignoreExternalRef.current = true;
          onChangeRef.current(update.state.doc.toString());
          queueMicrotask(() => {
            ignoreExternalRef.current = false;
          });
        }
      }),
    ];

    if (language === 'markdown') {
      extensions.push(markdown());
    }
    if (isDark) {
      extensions.push(oneDark);
    }

    const state = EditorState.create({
      doc: value,
      extensions,
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Recreate when theme or language changes
  }, [isDark, language]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || ignoreExternalRef.current) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    />
  );
}

export default SourceEditor;
