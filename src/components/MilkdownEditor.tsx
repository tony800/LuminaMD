import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { getDict, getLocale, useI18n, type ResolvedLocale } from '../i18n';
import {
  Editor,
  defaultValueCtx,
  editorViewCtx,
  rootCtx,
} from '@milkdown/core';
import {
  codeBlockSchema,
  commonmark,
  imageSchema,
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleLinkCommand,
  toggleStrongCommand,
} from '@milkdown/preset-commonmark';
import {
  addColAfterCommand,
  addColBeforeCommand,
  addRowAfterCommand,
  addRowBeforeCommand,
  deleteSelectedCellsCommand,
  gfm,
  selectColCommand,
  selectRowCommand,
  setAlignCommand,
  toggleStrikethroughCommand,
} from '@milkdown/preset-gfm';
import { history } from '@milkdown/plugin-history';
import { clipboard } from '@milkdown/plugin-clipboard';
import { listener, listenerCtx } from '@milkdown/plugin-listener';
import { indent } from '@milkdown/plugin-indent';
import { trailing } from '@milkdown/plugin-trailing';
import { $prose, $view, callCommand, replaceAll } from '@milkdown/utils';
import { Plugin, PluginKey, TextSelection } from '@milkdown/prose/state';
import { Decoration, DecorationSet } from '@milkdown/prose/view';
import type { Node as ProseNode } from '@milkdown/prose/model';
import katex from 'katex';
import 'katex/dist/katex.min.css';

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  X,
} from 'lucide-react';
import { ZoomableSvgPreview } from './ZoomableSvgPreview';
import {
  ColDeleteIcon,
  ColInsertLeftIcon,
  ColInsertRightIcon,
  RowDeleteIcon,
  RowInsertAboveIcon,
  RowInsertBelowIcon,
} from './Icons';

const ExcalidrawModalCanvas = lazy(() => import('./ExcalidrawWorkbench'));
import { resolveImageSrc, saveImageAsset } from '../platform/bridge';
import {
  downloadPngFromSvg,
  downloadSvg,
  renderMermaidSvg,
} from './MermaidRenderer';

interface SlashCommandItem {
  id: string;
  label: string;
  hint: string;
  markdown: string;
}

function getSlashItems(locale: ResolvedLocale): SlashCommandItem[] {
  if (locale === 'zh-CN') {
    return [
      { id: 'h1', label: '一级标题', hint: '# 标题', markdown: '# ' },
      { id: 'h2', label: '二级标题', hint: '## 标题', markdown: '## ' },
      { id: 'h3', label: '三级标题', hint: '### 标题', markdown: '### ' },
      { id: 'ul', label: '无序列表', hint: '- 列表项', markdown: '- ' },
      { id: 'task', label: '任务列表', hint: '- [ ] 待办', markdown: '- [ ] ' },
      { id: 'quote', label: '引用块', hint: '> 引用', markdown: '> ' },
      {
        id: 'table',
        label: '表格',
        hint: '3×3 表格',
        markdown: '| 列 1 | 列 2 | 列 3 |\n| :--- | :--- | :--- |\n| 内容 | 内容 | 内容 |\n',
      },
      {
        id: 'mermaid',
        label: 'Mermaid 流程图',
        hint: '文本生成流程图',
        markdown: '```mermaid\nflowchart TD\n    A[开始] --> B[处理]\n    B --> C[结束]\n```\n',
      },
      {
        id: 'excalidraw',
        label: '手绘白板画图 (Excalidraw)',
        hint: '打开零代码拖拽画布',
        markdown: '__OPEN_EXCALIDRAW__',
      },
      {
        id: 'math',
        label: '数学公式块',
        hint: '$$ LaTeX $$',
        markdown: '$$\nE = mc^2\n$$\n',
      },
      { id: 'code', label: '代码块', hint: '``` 代码', markdown: '```ts\n\n```\n' },
      { id: 'hr', label: '分割线', hint: '---', markdown: '---\n' },
    ];
  }
  return [
    { id: 'h1', label: 'Heading 1', hint: '# Title', markdown: '# ' },
    { id: 'h2', label: 'Heading 2', hint: '## Title', markdown: '## ' },
    { id: 'h3', label: 'Heading 3', hint: '### Title', markdown: '### ' },
    { id: 'ul', label: 'Bullet List', hint: '- Item', markdown: '- ' },
    { id: 'task', label: 'Task List', hint: '- [ ] Todo', markdown: '- [ ] ' },
    { id: 'quote', label: 'Blockquote', hint: '> Quote', markdown: '> ' },
    {
      id: 'table',
      label: 'Table',
      hint: '3×3 Table',
      markdown: '| Col 1 | Col 2 | Col 3 |\n| :--- | :--- | :--- |\n| Cell | Cell | Cell |\n',
    },
    {
      id: 'mermaid',
      label: 'Mermaid Flowchart',
      hint: 'Diagram from text',
      markdown: '```mermaid\nflowchart TD\n    A[Start] --> B[Process]\n    B --> C[End]\n```\n',
    },
    {
      id: 'excalidraw',
      label: 'Whiteboard Sketch (Excalidraw)',
      hint: 'Open freeform canvas',
      markdown: '__OPEN_EXCALIDRAW__',
    },
    {
      id: 'math',
      label: 'Math Block',
      hint: '$$ LaTeX $$',
      markdown: '$$\nE = mc^2\n$$\n',
    },
    { id: 'code', label: 'Code Block', hint: '``` Code', markdown: '```ts\n\n```\n' },
    { id: 'hr', label: 'Divider', hint: '---', markdown: '---\n' },
  ];
}

/** KaTeX live preview decoration plugin for $...$ and $$...$$ */
const katexPluginKey = new PluginKey('luminamd-katex');

function createKatexProsePlugin() {
  return $prose(() => {
    return new Plugin({
      key: katexPluginKey,
      props: {
        decorations(state) {
          const decorations: Decoration[] = [];
          const { selection, doc } = state;
          const cursorPos = selection.from;

          doc.descendants((node, pos) => {
            // Paragraph-level block math: $$\n...\n$$ (handles soft/hard breaks inside paragraph)
            if (node.type.name === 'paragraph') {
              const fullText = node.textBetween(0, node.content.size, '\n', '\n').trim();
              if (fullText.startsWith('$$') && fullText.endsWith('$$') && fullText.length > 4) {
                const start = pos;
                const end = pos + node.nodeSize;
                if (cursorPos >= start && cursorPos <= end) {
                  return false;
                }
                const formula = fullText.slice(2, -2).trim();
                if (formula) {
                  try {
                    const html = katex.renderToString(formula, {
                      displayMode: true,
                      throwOnError: false,
                    });
                    decorations.push(
                      Decoration.node(start, end, {
                        class: 'katex-source-hidden',
                        style: 'display:none;',
                      })
                    );
                    decorations.push(
                      Decoration.widget(
                        end,
                        () => {
                          const div = document.createElement('div');
                          div.className = 'katex-rendered-block';
                          div.innerHTML = html;
                          return div;
                        },
                        { side: 1 }
                      )
                    );
                    return false;
                  } catch {
                    // ignore
                  }
                }
              }
            }

            if (!node.isText || !node.text) return;
            const text = node.text;

            // Single-line block $$...$$ inside text node
            const blockRegex = /\$\$([\s\S]+?)\$\$/g;
            let match: RegExpExecArray | null;
            const occupiedRanges: [number, number][] = [];

            while ((match = blockRegex.exec(text)) !== null) {
              const start = pos + match.index;
              const end = start + match[0].length;
              occupiedRanges.push([start, end]);
              if (cursorPos >= start && cursorPos <= end) continue;
              const formula = match[1].trim();
              if (!formula) continue;
              try {
                const html = katex.renderToString(formula, {
                  displayMode: true,
                  throwOnError: false,
                });
                decorations.push(
                  Decoration.inline(start, end, {
                    class: 'katex-source-hidden',
                    style: 'display:none;',
                  })
                );
                decorations.push(
                  Decoration.widget(
                    end,
                    () => {
                      const span = document.createElement('div');
                      span.className = 'katex-rendered-block';
                      span.innerHTML = html;
                      return span;
                    },
                    { side: 1 }
                  )
                );
              } catch {
                // ignore parse error
              }
            }

            // Inline $...$
            const inlineRegex = /(?<!\$)\$(?!\$)([^$\n]+?)(?<!\$)\$(?!\$)/g;
            while ((match = inlineRegex.exec(text)) !== null) {
              const start = pos + match.index;
              const end = start + match[0].length;
              if (occupiedRanges.some(([s, e]) => start >= s && end <= e)) continue;
              if (cursorPos >= start && cursorPos <= end) continue;
              const formula = match[1].trim();
              if (!formula) continue;
              try {
                const html = katex.renderToString(formula, {
                  displayMode: false,
                  throwOnError: false,
                });
                decorations.push(
                  Decoration.inline(start, end, {
                    style: 'display:none;',
                  })
                );
                decorations.push(
                  Decoration.widget(
                    end,
                    () => {
                      const span = document.createElement('span');
                      span.className = 'katex-rendered-inline';
                      span.innerHTML = html;
                      return span;
                    },
                    { side: 1 }
                  )
                );
              } catch {
                // ignore
              }
            }
          });

          return DecorationSet.create(doc, decorations);
        },
      },
    });
  });
}

interface MilkdownEditorProps {
  tabId: string;
  docPath: string | null;
  value: string;
  onChange: (markdown: string) => void;
  isDark: boolean;
  focusMode: boolean;
  typewriterMode: boolean;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
}

export function MilkdownEditor({
  tabId,
  docPath,
  value,
  onChange,
  isDark,
  focusMode,
  typewriterMode,
  scrollContainerRef,
}: MilkdownEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const docPathRef = useRef(docPath);
  docPathRef.current = docPath;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;
  const typewriterModeRef = useRef(typewriterMode);
  typewriterModeRef.current = typewriterMode;

  const lastEmittedRef = useRef(value);
  const isComposingRef = useRef(false);

  const [slashState, setSlashState] = useState<{
    open: boolean;
    top: number;
    left: number;
    query: string;
    selectedIndex: number;
    from: number;
    to: number;
  }>({
    open: false,
    top: 0,
    left: 0,
    query: '',
    selectedIndex: 0,
    from: 0,
    to: 0,
  });

  const [bubbleState, setBubbleState] = useState<{
    open: boolean;
    top: number;
    left: number;
  }>({ open: false, top: 0, left: 0 });

  const [tableBarState, setTableBarState] = useState<{
    open: boolean;
    top: number;
    left: number;
    rowIndex: number;
    colIndex: number;
  }>({ open: false, top: 0, left: 0, rowIndex: 0, colIndex: 0 });

  const [whiteboardModal, setWhiteboardModal] = useState<{
    open: boolean;
    insertPos: number | null;
    editingRawSrc: string | null;
    initialJson: string;
  }>({ open: false, insertPos: null, editingRawSrc: null, initialJson: '{}' });

  const [mermaidZoomSvg, setMermaidZoomSvg] = useState<string | null>(null);
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';

  const filteredSlashItems = getSlashItems(locale).filter(
    (item) =>
      !slashState.query ||
      item.label.toLowerCase().includes(slashState.query.toLowerCase()) ||
      item.id.toLowerCase().includes(slashState.query.toLowerCase())
  );

  const applySlashItem = (item: SlashCommandItem) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      const { state } = view;
      const tr = state.tr.delete(slashState.from, slashState.to);
      view.dispatch(tr);

      if (item.markdown === '__OPEN_EXCALIDRAW__') {
        setWhiteboardModal({
          open: true,
          insertPos: slashState.from,
          editingRawSrc: null,
          initialJson: '{}',
        });
        return;
      }

      const nextState = view.state;
      const insertTr = nextState.tr.insertText(item.markdown, slashState.from);
      view.dispatch(insertTr);
      view.focus();
    });
    setSlashState((s) => ({ ...s, open: false }));
  };

  // Resolve local relative images in DOM
  const refreshImages = () => {
    const root = hostRef.current;
    if (!root) return;
    const imgs = root.querySelectorAll('img');
    imgs.forEach((img) => {
      const raw = img.getAttribute('data-raw-src') || img.getAttribute('src') || '';
      if (!img.getAttribute('data-raw-src') && raw) {
        img.setAttribute('data-raw-src', raw);
      }
      const resolved = resolveImageSrc(docPathRef.current, raw);
      if (resolved && img.src !== resolved) {
        img.src = resolved;
      }
    });
  };

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let destroyed = false;

    // Custom CodeBlock NodeView (supports Mermaid live diagram + normal code block copy)
    const customCodeBlockView = $view(codeBlockSchema.node, () => {
      return (initialNode, view, getPos) => {
        let currentNode: ProseNode = initialNode;
        const dom = document.createElement('div');
        const isMermaid = () =>
          String(currentNode.attrs.language || '').toLowerCase() === 'mermaid';

        // Wrapper elements
        const card = document.createElement('div');
        dom.appendChild(card);

        let contentDOM: HTMLElement = document.createElement('code');
        let preEl = document.createElement('pre');
        preEl.appendChild(contentDOM);

        // Mermaid elements
        let mermaidEditing = false;
        let lastSvg = '';
        let renderCounter = 0;

        const header = document.createElement('div');
        header.className = 'mermaid-block-header';
        header.contentEditable = 'false';

        const titleSpan = document.createElement('span');
        const actionsDiv = document.createElement('div');
        actionsDiv.style.display = 'flex';
        actionsDiv.style.gap = '6px';
        actionsDiv.style.alignItems = 'center';

        const canvasDiv = document.createElement('div');
        canvasDiv.className = 'mermaid-block-canvas';
        canvasDiv.contentEditable = 'false';

        const errorDiv = document.createElement('div');
        errorDiv.className = 'mermaid-error-banner';
        errorDiv.contentEditable = 'false';
        errorDiv.style.display = 'none';

        const codeWrapper = document.createElement('div');
        codeWrapper.style.borderTop = '1px solid var(--border-subtle)';
        codeWrapper.appendChild(preEl);

        header.appendChild(titleSpan);
        header.appendChild(actionsDiv);

        const renderMermaidContent = async () => {
          if (!isMermaid()) return;
          const code = currentNode.textContent;
          const myRender = ++renderCounter;
          const res = await renderMermaidSvg(
            code,
            `milk_mmd_${tabId}_${myRender}_${Date.now()}`,
            isDarkRef.current
          );
          if (destroyed || myRender !== renderCounter) return;
          if (res.error) {
            errorDiv.style.display = 'block';
            errorDiv.textContent = res.error;
          } else {
            errorDiv.style.display = 'none';
            lastSvg = res.svg;
            canvasDiv.innerHTML = res.svg;
          }
        };

        const syncLayout = () => {
          actionsDiv.innerHTML = '';
          card.innerHTML = '';

          if (isMermaid()) {
            const d = getDict();
            const zh = getLocale() === 'zh-CN';
            card.className = 'mermaid-block-card';
            titleSpan.textContent = zh ? 'Mermaid 流程图' : 'Mermaid Diagram';

            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = 'icon-btn';
            toggleBtn.title = d.editor.mermaidEditSource;
            toggleBtn.textContent = mermaidEditing
              ? zh ? '收起源码' : 'Hide Source'
              : d.editor.mermaidEditSource;
            toggleBtn.onmousedown = (e) => {
              e.preventDefault();
              e.stopPropagation();
            };
            toggleBtn.onclick = (e) => {
              e.preventDefault();
              e.stopPropagation();
              mermaidEditing = !mermaidEditing;
              codeWrapper.style.display = mermaidEditing ? 'block' : 'none';
              toggleBtn.textContent = mermaidEditing
                ? getLocale() === 'zh-CN' ? '收起源码' : 'Hide Source'
                : getDict().editor.mermaidEditSource;
              if (mermaidEditing) {
                toggleBtn.classList.add('active');
              } else {
                toggleBtn.classList.remove('active');
              }
            };

            const svgBtn = document.createElement('button');
            svgBtn.type = 'button';
            svgBtn.className = 'icon-btn';
            svgBtn.textContent = d.editor.mermaidExportSvg;
            svgBtn.title = d.editor.mermaidExportSvg;
            svgBtn.onmousedown = (e) => {
              e.preventDefault();
              e.stopPropagation();
            };
            svgBtn.onclick = (e) => {
              e.preventDefault();
              e.stopPropagation();
              if (lastSvg) downloadSvg(lastSvg, 'flowchart.svg');
            };

            const pngBtn = document.createElement('button');
            pngBtn.type = 'button';
            pngBtn.className = 'icon-btn';
            pngBtn.textContent = d.editor.mermaidExportPng;
            pngBtn.title = d.editor.mermaidExportPng;
            pngBtn.onmousedown = (e) => {
              e.preventDefault();
              e.stopPropagation();
            };
            pngBtn.onclick = (e) => {
              e.preventDefault();
              e.stopPropagation();
              if (lastSvg) downloadPngFromSvg(lastSvg, 'flowchart.png', isDarkRef.current);
            };

            const zoomBtn = document.createElement('button');
            zoomBtn.type = 'button';
            zoomBtn.className = 'icon-btn';
            zoomBtn.textContent = zh ? '放大预览' : 'Zoom';
            zoomBtn.title = zh ? '在大窗口中缩放和平移查看此流程图' : 'Zoom and pan diagram in modal';
            zoomBtn.onmousedown = (e) => {
              e.preventDefault();
              e.stopPropagation();
            };
            zoomBtn.onclick = (e) => {
              e.preventDefault();
              e.stopPropagation();
              if (lastSvg) setMermaidZoomSvg(lastSvg);
            };

            actionsDiv.appendChild(toggleBtn);
            actionsDiv.appendChild(zoomBtn);
            actionsDiv.appendChild(svgBtn);
            actionsDiv.appendChild(pngBtn);

            codeWrapper.style.display = mermaidEditing ? 'block' : 'none';
            card.appendChild(header);
            card.appendChild(canvasDiv);
            card.appendChild(errorDiv);
            card.appendChild(codeWrapper);
            void renderMermaidContent();
          } else {
            card.className = 'code-block-card';
            card.style.position = 'relative';
            const lang = currentNode.attrs.language || 'text';
            const badge = document.createElement('div');
            badge.style.cssText =
              'position:absolute;top:6px;right:10px;display:flex;gap:6px;align-items:center;z-index:2;';
            const langTag = document.createElement('span');
            langTag.textContent = lang;
            langTag.style.cssText =
              'font-size:11px;color:var(--text-muted);text-transform:uppercase;';
            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className = 'icon-btn';
            copyBtn.textContent = getLocale() === 'zh-CN' ? '复制' : 'Copy';
            copyBtn.style.fontSize = '11px';
            copyBtn.onclick = (e) => {
              e.preventDefault();
              e.stopPropagation();
              void navigator.clipboard.writeText(currentNode.textContent);
              copyBtn.textContent = getLocale() === 'zh-CN' ? '已复制' : 'Copied';
              setTimeout(() => {
                copyBtn.textContent = getLocale() === 'zh-CN' ? '复制' : 'Copy';
              }, 1400);
            };
            badge.appendChild(langTag);
            badge.appendChild(copyBtn);

            codeWrapper.style.display = 'block';
            card.appendChild(badge);
            card.appendChild(codeWrapper);
          }

          // Keep unused params referenced cleanly
          void view;
          void getPos;
        };

        syncLayout();

        return {
          dom,
          contentDOM,
          update(updatedNode) {
            if (updatedNode.type !== currentNode.type) return false;
            const langChanged = updatedNode.attrs.language !== currentNode.attrs.language;
            const textChanged = updatedNode.textContent !== currentNode.textContent;
            currentNode = updatedNode;
            if (langChanged) {
              syncLayout();
            } else if (textChanged && isMermaid()) {
              void renderMermaidContent();
            }
            return true;
          },
          stopEvent(event) {
            // Allow clicking header buttons without ProseMirror stealing focus
            const target = event.target as HTMLElement | null;
            if (target && target.closest('.mermaid-block-header, button')) {
              return true;
            }
            return false;
          },
          ignoreMutation(mutation) {
            if (!contentDOM.contains(mutation.target)) {
              return true;
            }
            return false;
          },
        };
      };
    });

    // Clipboard image paste + Alt+Up/Down block move + Bubble/Table/Focus/Typewriter plugin
    const uxProsePlugin = $prose(() => {
      return new Plugin({
        props: {
          handleKeyDown(view, event) {
            if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
              const { state } = view;
              const { $from } = state.selection;
              if ($from.depth < 1) return false;
              const topIdx = $from.index(0);
              const dir = event.key === 'ArrowUp' ? -1 : 1;
              const targetIdx = topIdx + dir;
              if (targetIdx < 0 || targetIdx >= state.doc.childCount) return false;

              event.preventDefault();
              const currNode = state.doc.child(topIdx);
              const swapNode = state.doc.child(targetIdx);
              const currStart = $from.before(1);
              const swapStart =
                dir === -1
                  ? currStart - swapNode.nodeSize
                  : currStart + currNode.nodeSize;

              const tr = state.tr;
              if (dir === -1) {
                tr.replaceWith(swapStart, currStart + currNode.nodeSize, [currNode, swapNode]);
                const newPos = Math.min(swapStart + 1, tr.doc.content.size);
                tr.setSelection(TextSelection.near(tr.doc.resolve(newPos)));
              } else {
                tr.replaceWith(currStart, swapStart + swapNode.nodeSize, [swapNode, currNode]);
                const newPos = Math.min(
                  currStart + swapNode.nodeSize + 1,
                  tr.doc.content.size
                );
                tr.setSelection(TextSelection.near(tr.doc.resolve(newPos)));
              }
              view.dispatch(tr.scrollIntoView());
              return true;
            }
            return false;
          },
          handleDOMEvents: {
            dblclick(_view, event) {
              const target = event.target as HTMLElement | null;
              if (target && target.tagName === 'IMG') {
                const rawSrc =
                  target.getAttribute('data-raw-src') || target.getAttribute('src') || '';
                try {
                  const savedJson = localStorage.getItem(`luminamd_wb_${rawSrc}`);
                  if (savedJson) {
                    event.preventDefault();
                    setWhiteboardModal({
                      open: true,
                      insertPos: null,
                      editingRawSrc: rawSrc,
                      initialJson: savedJson,
                    });
                    return true;
                  }
                } catch {
                  // ignore
                }
              }
              return false;
            },
            compositionstart() {
              isComposingRef.current = true;
              return false;
            },
            compositionend() {
              isComposingRef.current = false;
              return false;
            },
            paste(view, event) {
              const items = event.clipboardData?.files;
              if (!items || items.length === 0) return false;
              const imgFile = Array.from(items).find((f) => f.type.startsWith('image/'));
              if (!imgFile) return false;

              event.preventDefault();
              void saveImageAsset(docPathRef.current, imgFile).then((relPath) => {
                if (destroyed) return;
                const imgType = imageSchema.type(editorRef.current!.ctx);
                const node = imgType.create({ src: relPath, alt: 'image' });
                const tr = view.state.tr.replaceSelectionWith(node);
                view.dispatch(tr);
                setTimeout(refreshImages, 30);
              });
              return true;
            },
          },
        },
        view(editorView) {
          const updateUX = () => {
            if (destroyed) return;
            refreshImages();

            // Focus mode active block class
            const rootDom = editorView.dom;
            rootDom.querySelectorAll('.is-active-block').forEach((el) => {
              el.classList.remove('is-active-block');
            });

            if (focusModeRef.current || typewriterModeRef.current) {
              try {
                const { from } = editorView.state.selection;
                const domAtPos = editorView.domAtPos(from);
                let el: HTMLElement | null =
                  domAtPos.node instanceof HTMLElement
                    ? domAtPos.node
                    : domAtPos.node.parentElement;
                while (el && el.parentElement !== rootDom) {
                  el = el.parentElement;
                }
                if (el && el.parentElement === rootDom) {
                  el.classList.add('is-active-block');
                }

                if (typewriterModeRef.current && scrollContainerRef.current) {
                  const coords = editorView.coordsAtPos(from);
                  const containerRect = scrollContainerRef.current.getBoundingClientRect();
                  const targetY = containerRect.top + containerRect.height * 0.45;
                  const delta = coords.top - targetY;
                  if (Math.abs(delta) > 28) {
                    scrollContainerRef.current.scrollBy({ top: delta, behavior: 'smooth' });
                  }
                }
              } catch {
                // ignore out of bounds selection
              }
            }

            // Bubble Menu (non-empty text selection outside code blocks)
            try {
              const { selection } = editorView.state;
              const hostRect = container.getBoundingClientRect();
              if (!selection.empty && !isComposingRef.current) {
                const { $from } = selection;
                const inCode = $from.parent.type.name === 'code_block';
                if (!inCode) {
                  const startCoords = editorView.coordsAtPos(selection.from);
                  const endCoords = editorView.coordsAtPos(selection.to);
                  const midLeft = (startCoords.left + endCoords.left) / 2 - hostRect.left;
                  setBubbleState({
                    open: true,
                    top: Math.max(4, startCoords.top - hostRect.top - 42),
                    left: Math.max(12, Math.min(hostRect.width - 240, midLeft - 110)),
                  });
                } else {
                  setBubbleState((b) => (b.open ? { ...b, open: false } : b));
                }
              } else {
                setBubbleState((b) => (b.open ? { ...b, open: false } : b));
              }

              // Table Visual Toolbar detection
              const { $from } = selection;
              let tableDepth = -1;
              let rowIndex = 0;
              let colIndex = 0;
              for (let d = $from.depth; d > 0; d--) {
                const nodeName = $from.node(d).type.name;
                if (nodeName === 'table_row' || nodeName === 'table_header_row') {
                  colIndex = $from.index(d);
                } else if (nodeName === 'table') {
                  tableDepth = d;
                  rowIndex = $from.index(d);
                  break;
                }
              }
              if (tableDepth > 0) {
                const tablePos = $from.before(tableDepth);
                const tableDom = editorView.nodeDOM(tablePos) as HTMLElement | null;
                if (tableDom) {
                  const tRect = tableDom.getBoundingClientRect();
                  const rawTop = tRect.top - hostRect.top - 36;
                  const safeTop = rawTop < 6 ? Math.max(4, tRect.top - hostRect.top + 4) : rawTop;
                  const safeLeft =
                    rawTop < 6
                      ? Math.max(0, tRect.right - hostRect.left - 280)
                      : Math.max(0, tRect.left - hostRect.left);
                  setTableBarState({
                    open: true,
                    top: safeTop,
                    left: safeLeft,
                    rowIndex,
                    colIndex,
                  });
                }
              } else {
                setTableBarState((t) => (t.open ? { ...t, open: false } : t));
              }
            } catch {
              // ignore
            }

            // Slash menu detection (skip IME composition)
            if (!isComposingRef.current) {
              try {
                const { selection } = editorView.state;
                if (selection.empty) {
                  const $pos = selection.$from;
                  const textBefore = $pos.parent.textBetween(0, $pos.parentOffset, undefined, '\ufffc');
                  const match = /^\/([a-zA-Z0-9\u4e00-\u9fa5]*)$/.exec(textBefore);
                  if (match && $pos.parent.type.name === 'paragraph') {
                    const coords = editorView.coordsAtPos(selection.from);
                    const hostRect = container.getBoundingClientRect();
                    setSlashState({
                      open: true,
                      top: coords.bottom - hostRect.top + 6,
                      left: coords.left - hostRect.left,
                      query: match[1] || '',
                      selectedIndex: 0,
                      from: selection.from - textBefore.length,
                      to: selection.from,
                    });
                    return;
                  }
                }
              } catch {
                // ignore
              }
            }
            setSlashState((prev) => (prev.open ? { ...prev, open: false } : prev));
          };

          return {
            update: updateUX,
          };
        },
      });
    });

    const editor = Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, container);
        ctx.set(defaultValueCtx, value);
        ctx.get(listenerCtx).markdownUpdated((_ctx, markdown, prevMarkdown) => {
          if (markdown !== prevMarkdown) {
            lastEmittedRef.current = markdown;
            onChangeRef.current(markdown);
          }
        });
      })
      .use(commonmark)
      .use(gfm)
      .use(history)
      .use(clipboard)
      .use(listener)
      .use(indent)
      .use(trailing)
      .use(customCodeBlockView)
      .use(createKatexProsePlugin())
      .use(uxProsePlugin);

    void editor.create().then((instance) => {
      if (destroyed) {
        void instance.destroy();
        return;
      }
      editorRef.current = instance;
      lastEmittedRef.current = value;
      setTimeout(refreshImages, 40);
    });

    return () => {
      destroyed = true;
      if (editorRef.current) {
        void editorRef.current.destroy();
        editorRef.current = null;
      }
    };
    // Recreate editor when switching tabId or theme (so Mermaid SVGs match dark/light)
  }, [tabId, isDark]);

  // Sync external markdown updates (e.g., from Source Mode or Find & Replace)
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    if (value !== lastEmittedRef.current) {
      lastEmittedRef.current = value;
      editor.action(replaceAll(value));
      setTimeout(refreshImages, 40);
    }
  }, [value]);

  // Outline click-to-scroll listener
  useEffect(() => {
    const handleScrollToHeading = (e: Event) => {
      const detail = (e as CustomEvent<{ text: string }>).detail;
      const root = hostRef.current;
      if (!root || !detail?.text) return;
      const headings = Array.from(root.querySelectorAll('h1, h2, h3, h4, h5, h6'));
      const target = headings.find(
        (h) => h.textContent?.trim().toLowerCase() === detail.text.trim().toLowerCase()
      );
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    window.addEventListener('luminamd:scroll-heading', handleScrollToHeading);
    return () => window.removeEventListener('luminamd:scroll-heading', handleScrollToHeading);
  }, []);

  // Keyboard navigation for Slash menu
  const handleKeyDownCapture = (e: React.KeyboardEvent) => {
    if (!slashState.open || filteredSlashItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSlashState((s) => ({
        ...s,
        selectedIndex: (s.selectedIndex + 1) % filteredSlashItems.length,
      }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSlashState((s) => ({
        ...s,
        selectedIndex:
          (s.selectedIndex - 1 + filteredSlashItems.length) % filteredSlashItems.length,
      }));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = filteredSlashItems[slashState.selectedIndex] || filteredSlashItems[0];
      if (item) applySlashItem(item);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setSlashState((s) => ({ ...s, open: false }));
    }
  };

  const runBubbleAction = (type: 'bold' | 'italic' | 'strike' | 'code' | 'link' | 'math') => {
    const editor = editorRef.current;
    if (!editor) return;
    if (type === 'bold') editor.action(callCommand(toggleStrongCommand.key));
    else if (type === 'italic') editor.action(callCommand(toggleEmphasisCommand.key));
    else if (type === 'strike') editor.action(callCommand(toggleStrikethroughCommand.key));
    else if (type === 'code') editor.action(callCommand(toggleInlineCodeCommand.key));
    else if (type === 'link') {
      const href = window.prompt(isZh ? '输入链接地址 (URL)：' : 'Enter link URL:', 'https://');
      if (href) editor.action(callCommand(toggleLinkCommand.key, { href }));
    } else if (type === 'math') {
      editor.action((ctx) => {
        const view = ctx.get(editorViewCtx);
        const { from, to } = view.state.selection;
        const selected = view.state.doc.textBetween(from, to);
        view.dispatch(view.state.tr.insertText(`$${selected}$`, from, to));
      });
    }
  };

  const runTableAction = (
    action:
      | 'row-before'
      | 'row-after'
      | 'col-before'
      | 'col-after'
      | 'del-row'
      | 'del-col'
      | 'align-left'
      | 'align-center'
      | 'align-right'
  ) => {
    const editor = editorRef.current;
    if (!editor) return;
    if (action === 'row-before') editor.action(callCommand(addRowBeforeCommand.key));
    else if (action === 'row-after') editor.action(callCommand(addRowAfterCommand.key));
    else if (action === 'col-before') editor.action(callCommand(addColBeforeCommand.key));
    else if (action === 'col-after') editor.action(callCommand(addColAfterCommand.key));
    else if (action === 'align-left') editor.action(callCommand(setAlignCommand.key, 'left'));
    else if (action === 'align-center') editor.action(callCommand(setAlignCommand.key, 'center'));
    else if (action === 'align-right') editor.action(callCommand(setAlignCommand.key, 'right'));
    else if (action === 'del-row') {
      editor.action(callCommand(selectRowCommand.key, { index: tableBarState.rowIndex }));
      editor.action(callCommand(deleteSelectedCellsCommand.key));
    } else if (action === 'del-col') {
      editor.action(callCommand(selectColCommand.key, { index: tableBarState.colIndex }));
      editor.action(callCommand(deleteSelectedCellsCommand.key));
    }
  };

  return (
    <div
      style={{ position: 'relative', width: '100%' }}
      onKeyDownCapture={handleKeyDownCapture}
    >
      <div ref={hostRef} className="milkdown" />

      {/* Bubble Menu on Text Selection */}
      {bubbleState.open && (
        <div
          className="no-print"
          style={{
            position: 'absolute',
            top: bubbleState.top,
            left: bubbleState.left,
            zIndex: 65,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            padding: '4px 6px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <button
            className="icon-btn"
            style={{ fontWeight: 700, minWidth: 26 }}
            onMouseDown={(e) => {
              e.preventDefault();
              runBubbleAction('bold');
            }}
            title={isZh ? '加粗' : 'Bold'}
          >
            B
          </button>
          <button
            className="icon-btn"
            style={{ fontStyle: 'italic', minWidth: 26 }}
            onMouseDown={(e) => {
              e.preventDefault();
              runBubbleAction('italic');
            }}
            title={isZh ? '斜体' : 'Italic'}
          >
            I
          </button>
          <button
            className="icon-btn"
            style={{ textDecoration: 'line-through', minWidth: 26 }}
            onMouseDown={(e) => {
              e.preventDefault();
              runBubbleAction('strike');
            }}
            title={isZh ? '删除线' : 'Strikethrough'}
          >
            S
          </button>
          <button
            className="icon-btn"
            style={{ fontFamily: 'monospace', fontSize: 11 }}
            onMouseDown={(e) => {
              e.preventDefault();
              runBubbleAction('code');
            }}
            title={isZh ? '行内代码' : 'Inline Code'}
          >
            {'</>'}
          </button>
          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runBubbleAction('link');
            }}
            title={isZh ? '插入链接' : 'Insert Link'}
          >
            {isZh ? '链接' : 'Link'}
          </button>
          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runBubbleAction('math');
            }}
            title={isZh ? '转为行内公式 ($...$)' : 'Inline Math ($...$)'}
          >
            ∑
          </button>
        </div>
      )}

      {/* Table Visual Toolbar (Pure Structural Icons) */}
      {tableBarState.open && !bubbleState.open && (
        <div
          className="no-print"
          style={{
            position: 'absolute',
            top: tableBarState.top,
            left: tableBarState.left,
            zIndex: 62,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            padding: '4px 6px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runTableAction('row-before');
            }}
            title={t.editor.tableAddRowAbove}
          >
            <RowInsertAboveIcon size={15} />
          </button>
          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runTableAction('row-after');
            }}
            title={t.editor.tableAddRowBelow}
          >
            <RowInsertBelowIcon size={15} />
          </button>
          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runTableAction('del-row');
            }}
            title={t.editor.tableDeleteRow}
          >
            <RowDeleteIcon size={15} />
          </button>

          <div style={{ width: 1, height: 15, background: 'var(--border-subtle)', margin: '0 3px' }} />

          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runTableAction('col-before');
            }}
            title={t.editor.tableAddColLeft}
          >
            <ColInsertLeftIcon size={15} />
          </button>
          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runTableAction('col-after');
            }}
            title={t.editor.tableAddColRight}
          >
            <ColInsertRightIcon size={15} />
          </button>
          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runTableAction('del-col');
            }}
            title={t.editor.tableDeleteCol}
          >
            <ColDeleteIcon size={15} />
          </button>

          <div style={{ width: 1, height: 15, background: 'var(--border-subtle)', margin: '0 3px' }} />

          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runTableAction('align-left');
            }}
            title={t.editor.tableAlignLeft}
          >
            <AlignLeft size={14} />
          </button>
          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runTableAction('align-center');
            }}
            title={t.editor.tableAlignCenter}
          >
            <AlignCenter size={14} />
          </button>
          <button
            className="icon-btn"
            onMouseDown={(e) => {
              e.preventDefault();
              runTableAction('align-right');
            }}
            title={t.editor.tableAlignRight}
          >
            <AlignRight size={14} />
          </button>
        </div>
      )}

      {slashState.open && filteredSlashItems.length > 0 && (
        <div
          className="slash-menu no-print"
          style={{ top: slashState.top, left: slashState.left }}
        >
          {filteredSlashItems.map((item, idx) => (
            <div
              key={item.id}
              className={`slash-item ${idx === slashState.selectedIndex ? 'selected' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault();
                applySlashItem(item);
              }}
            >
              <span style={{ flex: 1, fontWeight: 500 }}>{item.label}</span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.hint}</span>
            </div>
          ))}
        </div>
      )}

      {/* Immersive Centered Whiteboard Modal (preserves underlying Markdown context) */}
      {whiteboardModal.open && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 120,
            background: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: '88vw',
              height: '86vh',
              borderRadius: 14,
              overflow: 'hidden',
              border: '1px solid var(--border-strong)',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.35)',
              background: 'var(--bg-app)',
              display: 'flex',
            }}
          >
            <Suspense
              fallback={
                <div style={{ margin: 'auto', color: 'var(--text-muted)', fontSize: 13 }}>
                  {isZh ? '正在加载白板画布...' : 'Loading whiteboard...'}
                </div>
              }
            >
              <ExcalidrawModalCanvas
                value={whiteboardModal.initialJson}
                isDark={isDark}
                mode="modal"
                onCancelModal={() =>
                  setWhiteboardModal({
                    open: false,
                    insertPos: null,
                    editingRawSrc: null,
                    initialJson: '{}',
                  })
                }
                onConfirmInsert={async ({ pngBlob, sceneJson }) => {
                  const fileName = `whiteboard_${Date.now()}.png`;
                  const file = new File([pngBlob], fileName, { type: 'image/png' });
                  const relPath = await saveImageAsset(docPathRef.current, file);
                  try {
                    localStorage.setItem(`luminamd_wb_${relPath}`, sceneJson);
                  } catch {
                    // ignore storage quota
                  }

                  const editor = editorRef.current;
                  if (editor) {
                    editor.action((ctx) => {
                      const view = ctx.get(editorViewCtx);
                      const imgType = imageSchema.type(ctx);
                      if (whiteboardModal.editingRawSrc) {
                        // Update existing whiteboard image src in place
                        let replaced = false;
                        view.state.doc.descendants((node, pos) => {
                          if (
                            !replaced &&
                            node.type === imgType &&
                            node.attrs.src === whiteboardModal.editingRawSrc
                          ) {
                            const tr = view.state.tr.setNodeMarkup(pos, undefined, {
                              ...node.attrs,
                              src: relPath,
                            });
                            view.dispatch(tr);
                            replaced = true;
                          }
                        });
                      } else {
                        const pos =
                          whiteboardModal.insertPos ?? view.state.selection.from;
                        const node = imgType.create({ src: relPath, alt: 'whiteboard' });
                        const tr = view.state.tr.insert(
                          Math.min(pos, view.state.doc.content.size),
                          node
                        );
                        view.dispatch(tr);
                      }
                      view.focus();
                    });
                    setTimeout(refreshImages, 40);
                  }
                  setWhiteboardModal({
                    open: false,
                    insertPos: null,
                    editingRawSrc: null,
                    initialJson: '{}',
                  });
                }}
              />
            </Suspense>
          </div>
        </div>
      )}

      {/* Enlarged Mermaid Diagram Modal */}
      {mermaidZoomSvg && (
        <div
          className="no-print"
          onClick={() => setMermaidZoomSvg(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 120,
            background: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '86vw',
              height: '82vh',
              borderRadius: 14,
              overflow: 'hidden',
              border: '1px solid var(--border-strong)',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.35)',
              background: 'var(--bg-app)',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
            }}
          >
            <button
              className="icon-btn"
              onClick={() => setMermaidZoomSvg(null)}
              title={t.findReplace.close}
              style={{
                position: 'absolute',
                top: 12,
                right: 12,
                zIndex: 20,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <X size={15} />
            </button>
            <ZoomableSvgPreview svg={mermaidZoomSvg} error={null} />
          </div>
        </div>
      )}
    </div>
  );
}
