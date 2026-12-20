<div align="center">
  <img src="./public/favicon.svg" width="84" height="84" alt="LuminaMD Logo" />
  <h1>LuminaMD</h1>
  <p><strong>Lightweight WYSIWYG Markdown, No-Code Diagramming & Whiteboard Desktop Workspace</strong></p>
  <p>轻量级所见即所得 Markdown、零代码流程图与手绘白板桌面工作台</p>
</div>

---

## ✨ Features / 核心特性

- **Live WYSIWYG Markdown (所见即所得)** — Powered by Milkdown & ProseMirror with instant rendering, `/` slash command menu, selection bubble toolbar, floating table controls, and KaTeX math (`$...$` / `$$...$$`).
- **Seamless Source Toggle (源码无缝切换)** — Press `Ctrl + /` to switch between rich editor view and CodeMirror 6 source mode anytime.
- **No-Code Flowcharts & Diagrams (零代码图表工作台)** — Interactive drag-and-drop canvas for Flowcharts & State diagrams (`@xyflow/react`), visual Gantt schedule editor with date/dependency picker, Sequence diagram script builder, and zoomable SVG/PNG export.
- **Built-In Whiteboard (手绘白板)** — Embedded Excalidraw canvas: sketch inline from `/` and insert directly at the cursor, or open standalone `.excalidraw` files.
- **Disk-Wide Search (全盘极速搜索 `Ctrl + P`)** — Concurrent Rust file indexing and full-text content search across `.md`, `.mmd`, `.mermaid`, `.excalidraw`, and `.txt` files.
- **Bilingual & Themes (中英双语 & 4 套主题)** — System-default / installer-selected / in-app switchable Chinese & English UI, plus 4 built-in themes (Minimal Light, Deep Space Dark, Classic Paper, Warm Sepia), Focus Mode, Typewriter Mode, and local draft auto-recovery.

---

## 📦 Download / 下载安装

Download the latest Windows installers or portable executable from [**GitHub Releases**](https://github.com/tony800/LuminaMD/releases):

- `LuminaMD_1.0.0_x64-setup.exe` — Windows NSIS Installer (supports Simplified Chinese / English setup language selection)
- `LuminaMD_1.0.0_x64_en-US.msi` — Windows MSI Installer
- `luminamd.exe` — Portable standalone Windows executable

---

## 🛠️ Development & Build / 本地开发与打包

### Prerequisites
- Node.js 20+
- Rust (`stable-x86_64-pc-windows-msvc` on Windows)
- Windows WebView2 Runtime & Visual Studio Build Tools (C++ workload)

### Commands

```bash
# Install dependencies
npm install

# Run frontend dev server
npm run dev

# Run Tauri desktop app in dev mode
npx tauri dev

# Build production desktop executable & installers
npx tauri build
```

---

## 📄 License

[MIT](./LICENSE)
