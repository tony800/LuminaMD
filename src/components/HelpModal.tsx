import { useState } from 'react';
import { BookOpen, FileText, Keyboard, Workflow, X } from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { getSampleFlowchartMmd, getSampleWelcomeMd } from '../platform/samples';
import { useI18n } from '../i18n';

type HelpTab = 'writing' | 'drawing' | 'shortcuts';

export function HelpModal() {
  const { helpOpen, setHelpOpen, openDocumentTab } = useEditorStore();
  const [activeTab, setActiveTab] = useState<HelpTab>('writing');
  const { locale, t } = useI18n();
  const isZh = locale === 'zh-CN';

  if (!helpOpen) return null;

  const cardStyle: React.CSSProperties = {
    padding: '12px 14px',
    borderRadius: 10,
    background: 'var(--bg-sidebar)',
    border: '1px solid var(--border-subtle)',
  };

  const kbdStyle: React.CSSProperties = {
    display: 'inline-block',
    padding: '1px 6px',
    borderRadius: 4,
    background: 'var(--bg-surface)',
    border: '1px solid var(--border-strong)',
    fontSize: 11.5,
    fontFamily: 'monospace',
    color: 'var(--text-primary)',
  };

  const shortcutGroups: { title: string; items: [string, string][] }[] = isZh
    ? [
        {
          title: '写作与排版',
          items: [
            ['唤起快捷插入菜单', '/（空行输入）'],
            ['切换源码 / 预览', 'Ctrl + /'],
            ['上下移动当前段落', 'Alt + ↑ / ↓'],
            ['文档内查找 / 替换', 'Ctrl + F / Ctrl + H'],
          ],
        },
        {
          title: '文件与极速搜索',
          items: [
            ['极速找文件 / 搜正文', 'Ctrl + P'],
            ['打开文件夹内全局搜索', 'Ctrl + Shift + F'],
            ['保存 / 另存为', 'Ctrl + S / Ctrl + Shift + S'],
            ['新建 / 打开 / 关闭标签', 'Ctrl + N / O / W'],
            ['折叠或展开左侧边栏', 'Ctrl + Shift + L'],
          ],
        },
        {
          title: '画图与图表',
          items: [
            ['流程图画布撤销 / 重做', 'Ctrl + Z / Ctrl + Y'],
            ['白板锁定连续绘制', 'Q'],
            ['白板常用图形', 'R 矩形 · D 菱形 · O 圆 · A 箭头 · T 文字'],
            ['打开本使用指南', 'F1'],
          ],
        },
      ]
    : [
        {
          title: 'Writing & Formatting',
          items: [
            ['Open Quick Insert Menu', '/ (on empty line)'],
            ['Toggle Source / Rich View', 'Ctrl + /'],
            ['Move Paragraph Up / Down', 'Alt + ↑ / ↓'],
            ['Find / Replace in Document', 'Ctrl + F / Ctrl + H'],
          ],
        },
        {
          title: 'Files & Quick Search',
          items: [
            ['Disk Search (Name / Content)', 'Ctrl + P'],
            ['Workspace Content Search', 'Ctrl + Shift + F'],
            ['Save / Save As', 'Ctrl + S / Ctrl + Shift + S'],
            ['New / Open / Close Tab', 'Ctrl + N / O / W'],
            ['Toggle Left Sidebar', 'Ctrl + Shift + L'],
          ],
        },
        {
          title: 'Diagrams & Whiteboard',
          items: [
            ['Flowchart Undo / Redo', 'Ctrl + Z / Ctrl + Y'],
            ['Lock Continuous Drawing', 'Q'],
            ['Whiteboard Shapes', 'R Rect · D Diamond · O Circle · A Arrow · T Text'],
            ['Open User Guide', 'F1'],
          ],
        },
      ];

  return (
    <div
      className="no-print"
      onClick={() => setHelpOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        background: 'rgba(0, 0, 0, 0.4)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 620,
          maxWidth: '94vw',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-md)',
          color: 'var(--text-primary)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={16} style={{ color: 'var(--accent)' }} />
            <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 600 }}>{t.help.title}</h3>
          </div>
          <button className="icon-btn" onClick={() => setHelpOpen(false)} title={t.findReplace.close}>
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 6,
            padding: '8px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-sidebar)',
          }}
        >
          <button
            className={`icon-btn ${activeTab === 'writing' ? 'active' : ''}`}
            onClick={() => setActiveTab('writing')}
          >
            <FileText size={13} />
            <span>{isZh ? '日常写作' : 'Writing'}</span>
          </button>
          <button
            className={`icon-btn ${activeTab === 'drawing' ? 'active' : ''}`}
            onClick={() => setActiveTab('drawing')}
          >
            <Workflow size={13} />
            <span>{isZh ? '画流程图与白板' : 'Diagrams & Whiteboard'}</span>
          </button>
          <button
            className={`icon-btn ${activeTab === 'shortcuts' ? 'active' : ''}`}
            onClick={() => setActiveTab('shortcuts')}
          >
            <Keyboard size={13} />
            <span>{isZh ? '效率与快捷键' : 'Shortcuts'}</span>
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', fontSize: 13, lineHeight: 1.7 }}>
          {activeTab === 'writing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {isZh ? (
                <>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>1. 直接打字就能排版</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      不用分栏预览，输入 <code># 标题</code>、<code>- 列表</code>、<code>- [ ] 待办</code>、<code>&gt; 引用</code> 或 <code>$公式$</code> 后会立刻变成最终排版效果；想看原始标记时，按 <span style={kbdStyle}>Ctrl + /</span> 随时切换。
                    </div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>2. 记不住语法？按一下 / 就够了</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      在空行输入 <span style={kbdStyle}>/</span>，就能直接点选插入标题、表格、流程图、数学公式或手绘白板。
                    </div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>3. 改文字格式和表格，直接用鼠标点</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      • <b>改文字</b>：鼠标选中任意一段话，上方会自动浮出加粗、斜体、链接、行内代码与公式按钮。<br />
                      • <b>改表格</b>：光标点进表格里，上方会浮出纯图标操作条，直接增删行/列或调整对齐。<br />
                      • <b>调顺序</b>：按 <span style={kbdStyle}>Alt + ↑ / ↓</span> 可以把当前段落快速上移或下移。
                    </div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>4. 贴截图、自动保护草稿与导出</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      • 截图后直接 <span style={kbdStyle}>Ctrl + V</span> 粘贴，图片会自动压缩并存到同级 <code>assets/</code> 文件夹。<br />
                      • <b>防丢稿保护</b>：所有编辑内容都会实时存入本地草稿箱；已关联本地路径的文件还会在停笔 1.5 秒后自动保存。<br />
                      • 点击右上角 <b>导出</b> 图标，可以另存为、导出网页（HTML）或打印为 PDF。
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>1. Live WYSIWYG Formatting</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      Type <code># Heading</code>, <code>- List</code>, <code>- [ ] Task</code>, <code>&gt; Quote</code>, or <code>$Math$</code> and see it render inline immediately. Press <span style={kbdStyle}>Ctrl + /</span> anytime to view raw source.
                    </div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>2. Slash Menu for Quick Blocks</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      Type <span style={kbdStyle}>/</span> on an empty line to insert headings, tables, flowcharts, math blocks, or a whiteboard sketch.
                    </div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>3. Selection Toolbar & Table Controls</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      • <b>Text</b>: Select text to reveal bold, italic, link, inline code, and math actions.<br />
                      • <b>Tables</b>: Click inside any table to reveal row/column and alignment controls.<br />
                      • <b>Reorder</b>: Press <span style={kbdStyle}>Alt + ↑ / ↓</span> to move the active paragraph up or down.
                    </div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>4. Screenshots, Draft Recovery & Export</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      • Paste screenshots via <span style={kbdStyle}>Ctrl + V</span> to compress and save into sibling <code>assets/</code>.<br />
                      • <b>Draft Protection</b>: Edits are saved to local drafts automatically; linked files auto-save after 1.5s of idle.<br />
                      • Use the top-right <b>Export</b> menu for Save As, HTML export, or PDF print.
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'drawing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {isZh ? (
                <>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>场景一：想在文章里随手画张示意图</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      在文档空行输入 <span style={kbdStyle}>/</span> 选择<b>「手绘白板画图」</b>，画布会在当前文档上方直接浮出：<br />
                      • 用鼠标拖拽画框、箭头、写文字；按一下 <span style={kbdStyle}>Q</span> 可以连续画多个图形。<br />
                      • 画完点右上角<b>「完成」</b>，图片会自动插回刚才的光标位置。<br />
                      • 以后想修改时，<b>双击文档里的这张图片</b>就能再次打开画布继续改。
                    </div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>场景二：想画规范的流程图、甘特图或时序图</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      点击左上角<b>流程图图标</b>新建图纸，或直接在文章里插入流程图卡片：<br />
                      • <b>流程图 / 状态图</b>：在画布上点「+ 节点」，双击节点改名字，选中节点可换形状（矩形/圆角/判断/圆形），拖节点边缘圆点就能连线，双击连线可写分支文字。<br />
                      • <b>甘特图（排期表）</b>：在左侧任务卡片里直接填阶段、选日期（或选接在哪个任务后面）和天数，右侧甘特图实时生成。<br />
                      • <b>时序图（对话剧本）</b>：在左侧添加角色并按顺序选发送方、接收方和消息内容即可生成。<br />
                      • 右侧图表均支持滚轮放大缩小与鼠标拖拽查看细节。
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>Scenario 1: Sketching Inside a Markdown Doc</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      Type <span style={kbdStyle}>/</span> on an empty line and choose <b>Whiteboard</b>:<br />
                      • Draw boxes, arrows, and labels; press <span style={kbdStyle}>Q</span> to keep drawing shapes continuously.<br />
                      • Click <b>Insert</b> in the top-right to embed the diagram at your cursor.<br />
                      • <b>Double-click the embedded image</b> anytime later to reopen and edit it.
                    </div>
                  </div>
                  <div style={cardStyle}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>Scenario 2: Flowcharts, Gantt & Sequence Diagrams</div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      Click the <b>Flowchart icon</b> in the top bar or edit any Mermaid block inline:<br />
                      • <b>Flowchart / State</b>: Add nodes, double-click to rename, drag edge handles to connect, double-click edges to add branch labels.<br />
                      • <b>Gantt Schedule</b>: Fill in sections, dates (or task dependencies), and durations on the left to update the chart live.<br />
                      • <b>Sequence Script</b>: Add participants and message flows in order for instant rendering.<br />
                      • All previews support mouse-wheel zoom and pan.
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'shortcuts' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={cardStyle}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>
                  {isZh ? '快速找文件 & 智能侧边栏' : 'Quick Disk Search & Smart Sidebar'}
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {isZh ? (
                    <>
                      • 按 <span style={kbdStyle}>Ctrl + P</span> 随时唤起极速搜索框：默认搜文件名，切到<b>「搜正文」</b>可以直接搜所有文档里的具体句子。<br />
                      • 左侧边栏有「文件」「大纲」「搜索」三栏；当你切到流程图或白板时，如果边栏停在「大纲」，它会自动收起把空间让给画布，切回文章时再自动恢复。
                    </>
                  ) : (
                    <>
                      • Press <span style={kbdStyle}>Ctrl + P</span> for quick search: search file names by default, or switch to <b>Full-Text Content</b> to search inside documents.<br />
                      • The sidebar switches between Files, Outline, and Search, and auto-collapses during diagram editing to give you full canvas width.
                    </>
                  )}
                </div>
              </div>

              {shortcutGroups.map((group) => (
                <div key={group.title} style={cardStyle}>
                  <div style={{ fontWeight: 600, marginBottom: 8 }}>{group.title}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {group.items.map(([label, keys]) => (
                      <div
                        key={label}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          fontSize: 12.5,
                        }}
                      >
                        <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                        <span style={kbdStyle}>{keys}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 18px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-sidebar)',
            fontSize: 12,
          }}
        >
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="icon-btn"
              style={{ border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)' }}
              onClick={() => {
                openDocumentTab({
                  path: null,
                  title: t.app.welcomeTitle,
                  content: getSampleWelcomeMd(locale),
                });
                setHelpOpen(false);
              }}
            >
              {isZh ? '打开示例文档' : 'Open Welcome Doc'}
            </button>
            <button
              className="icon-btn"
              style={{ border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)' }}
              onClick={() => {
                openDocumentTab({
                  path: null,
                  title: t.app.sampleFlowTitle,
                  content: getSampleFlowchartMmd(locale),
                });
                setHelpOpen(false);
              }}
            >
              {isZh ? '打开示例流程图' : 'Open Sample Flowchart'}
            </button>
          </div>
          <button
            className="icon-btn active"
            style={{ padding: '0 14px' }}
            onClick={() => setHelpOpen(false)}
          >
            {t.help.close}
          </button>
        </div>
      </div>
    </div>
  );
}
