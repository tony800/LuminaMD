import type { ResolvedLocale } from '../i18n';

export const SAMPLE_WELCOME_MD_ZH = `# 欢迎使用 LuminaMD

**LuminaMD** 是一款轻量化、所见即所得的 Markdown、流程图与白板画图工具。

## 核心编辑体验

- **即时渲染（所见即所得）**：支持标题、列表、任务列表、引用、表格与代码块复制。
- **划词气泡栏 & 表格工具**：选中文字自动弹出加粗、斜体、删除线、代码、链接与行内公式工具；光标点进表格自动弹出结构化插行/插列/删除/对齐图标栏。
- **源码模式无缝切换**：按下 \`Ctrl + /\` 即可在所见即所得与源码模式间自由切换。
- **图片自动压缩与本地保存**：直接 \`Ctrl + V\` 粘贴截图，自动轻量压缩并保存至当前文档同级 \`assets/\` 目录。
- **数学公式**：支持行内公式 $E = mc^2$ 与块级公式：

$$
\\int_{-\\infty}^{\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}
$$

## 流程图与零代码画图

- **Markdown 内嵌流程图**：支持 \`mermaid\` 代码块即时渲染，点击卡片右上角可 **交互编辑**、**编辑源码** 或 **导出 SVG / PNG**。
- **独立 \`.mmd\` / \`.mermaid\` 图表工作台**：
  - **流程图 & 状态图**：提供交互式画布，支持拖拽节点、边缘圆点磁吸连线、双击节点/连线原地改字、\`Ctrl + Z\` 撤销与竖向/横向自动排版。
  - **甘特图（排期表）**：提供低代码任务排期表，支持日历选日期与 \`↳\` 前置任务依赖，右侧图表支持滚轮缩放与拖拽平移。
  - **时序图（对话剧本）**：支持添加角色与配置消息流向，自动渲染交互式预览。
- **手绘白板画图**：在空行输入 \`/\` 选择「手绘白板画图」即可在当前文档上方原地浮出画布，画完点「完成插入」直接插入光标处（双击图片可再次修改）；也可从顶部栏打开独立 \`.excalidraw\` 白板图纸。

\`\`\`mermaid
flowchart LR
    A[打开 .md / .mmd / .excalidraw] --> B{文件类型}
    B -->|.md / .markdown| C[所见即所得编辑]
    B -->|.mmd / .mermaid| D[低代码图表工作台]
    B -->|.excalidraw| E[自由手绘白板]
    C --> F[导出 HTML / PDF]
    D --> G[缩放平移 / 导出 SVG & PNG]
\`\`\`

## 效率工具与主题

- **全盘极速搜索（\`Ctrl + P\`）**：快速定位电脑中的文档文件名，或切换「全文内容搜索」跨文档检索正文。
- **智能侧边栏**：左侧支持「文件」「大纲」「搜索」三栏，切换到流程图/白板且停留在「大纲」时自动收起让出画布空间；再次点击当前激活标签也可手动收起。
- **4 套主题 & 写作模式**：点击右上角设置可切换极简亮色、深空暗色、经典纸张、暖色羊皮纸主题，并支持专注模式、打字机模式、本地草稿自动保存与语言切换。

## 常用快捷键

| 功能 | 快捷键 | 说明 |
| :--- | :--- | :--- |
| 全盘搜文件 / 正文 | \`Ctrl + P\` | 跨文档快速跳转与检索 |
| 切换源码模式 | \`Ctrl + /\` | 所见即所得与纯源码互转 |
| 上下移动当前段落 | \`Alt + ↑ / ↓\` | 快速调整文档段落顺序 |
| 保存 / 另存为 | \`Ctrl + S\` / \`Ctrl + Shift + S\` | 保存当前标签页 |
| 文档内查找与替换 | \`Ctrl + F\` / \`Ctrl + H\` | 文档内快速检索与替换 |
| 工作区全局搜索 | \`Ctrl + Shift + F\` | 跨文件正文检索 |
| 折叠左侧边栏 | \`Ctrl + Shift + L\` | 专注写作空间 |

> 提示：在空行输入 \`/\` 可唤起快捷插入菜单（标题、表格、流程图、数学公式、手绘白板等）。
`;

export const SAMPLE_WELCOME_MD_EN = `# Welcome to LuminaMD

**LuminaMD** is a lightweight, live-preview Markdown editor with built-in visual flowcharts and a freeform whiteboard.

## Core Writing Experience

- **Live WYSIWYG Rendering**: Write headings, lists, task lists, blockquotes, tables, and fenced code blocks with instant rendering.
- **Selection Bubble & Table Bar**: Select text to format bold, italic, code, links, or inline math; click inside any table to insert/delete rows & columns or align text.
- **Instant Source Toggle**: Press \`Ctrl + /\` anytime to switch seamlessly between Rich View and Source View.
- **Image Paste & Optimization**: Paste screenshots directly with \`Ctrl + V\` to compress and save them into a sibling \`assets/\` folder.
- **Math Equations**: Supports inline math $E = mc^2$ and display equations:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}
$$

## Flowcharts & No-Code Diagramming

- **Inline Mermaid Diagrams**: Render \`mermaid\` code blocks live; click the top-right actions to **Visual Edit**, **Edit Source**, or **Export SVG / PNG**.
- **Dedicated \`.mmd\` / \`.mermaid\` Workbench**:
  - **Flowcharts & State Diagrams**: Drag nodes, snap-connect edges, double-click to rename, undo with \`Ctrl + Z\`, and auto-layout (LR / TD).
  - **Gantt Schedule Editor**: Manage tasks with visual date pickers and \`↳\` task dependencies while zooming and panning the live chart.
  - **Sequence Diagrams**: Add participants and message flows with live interactive preview.
- **Freeform Whiteboard**: Type \`/\` on an empty line and pick Whiteboard to sketch inline and insert directly at the cursor, or open standalone \`.excalidraw\` files from the top bar.

\`\`\`mermaid
flowchart LR
    A[Open .md / .mmd / .excalidraw] --> B{File Type}
    B -->|.md / .markdown| C[Live Rich Editor]
    B -->|.mmd / .mermaid| D[Visual Diagram Workbench]
    B -->|.excalidraw| E[Freeform Whiteboard]
    C --> F[Export HTML / PDF]
    D --> G[Zoom & Pan / Export SVG & PNG]
\`\`\`

## Productivity & Themes

- **Disk-Wide Search (\`Ctrl + P\`)**: Locate files across your computer by name or switch to **Full-Text Content** search.
- **Smart Sidebar**: Switch between Files, Outline, and Search; automatically collapses when moving to diagram/whiteboard views to maximize canvas space.
- **4 Built-In Themes & Preferences**: Switch between Minimal Light, Deep Space Dark, Classic Paper, and Warm Sepia, plus Focus Mode, Typewriter Mode, and Language Settings.

## Keyboard Shortcuts

| Action | Shortcut | Description |
| :--- | :--- | :--- |
| Disk / Content Search | \`Ctrl + P\` | Jump to any file or search text |
| Toggle Source Mode | \`Ctrl + /\` | Switch between Rich & Source views |
| Move Block Up / Down | \`Alt + ↑ / ↓\` | Reorder paragraphs quickly |
| Save / Save As | \`Ctrl + S\` / \`Ctrl + Shift + S\` | Save the active tab |
| Find & Replace | \`Ctrl + F\` / \`Ctrl + H\` | Search and replace in document |
| Workspace Search | \`Ctrl + Shift + F\` | Search across mounted folder |
| Toggle Sidebar | \`Ctrl + Shift + L\` | Maximize writing focus |

> Tip: Type \`/\` on an empty line to open the quick insert menu for headings, tables, diagrams, math, and whiteboard sketches.
`;

export const SAMPLE_FLOWCHART_MMD_ZH = `flowchart TD
    Start([用户需求输入]) --> Design[详细设计与方案评审]
    Design --> Check{评审通过?}
    Check -->|否| Refine[修订架构与边界] --> Design
    Check -->|是| Phase1[阶段一: 核心编辑体验]
    Phase1 --> Phase2[阶段二: 图片/公式/流程图/导出]
    Phase2 --> Phase3[阶段三: 全局搜索/专注模式/桌面端]
    Phase3 --> Release([打包发布轻量桌面客户端])
`;

export const SAMPLE_FLOWCHART_MMD_EN = `flowchart TD
    Start([User Requirements]) --> Design[Architecture & Design Review]
    Design --> Check{Approved?}
    Check -->|No| Refine[Refine Scope & Edge Cases] --> Design
    Check -->|Yes| Phase1[Phase 1: Core Rich Editor]
    Phase1 --> Phase2[Phase 2: Images, Math, Diagrams & Export]
    Phase2 --> Phase3[Phase 3: Disk Search, Focus Mode & Desktop]
    Phase3 --> Release([Package & Release Desktop Client])
`;

export const SAMPLE_WELCOME_MD = SAMPLE_WELCOME_MD_ZH;
export const SAMPLE_FLOWCHART_MMD = SAMPLE_FLOWCHART_MMD_ZH;

export function getSampleWelcomeMd(locale: ResolvedLocale): string {
  return locale === 'zh-CN' ? SAMPLE_WELCOME_MD_ZH : SAMPLE_WELCOME_MD_EN;
}

export function getSampleFlowchartMmd(locale: ResolvedLocale): string {
  return locale === 'zh-CN' ? SAMPLE_FLOWCHART_MMD_ZH : SAMPLE_FLOWCHART_MMD_EN;
}
