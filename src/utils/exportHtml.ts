import { getLocale } from '../i18n';

export function buildStandaloneHtml(title: string, bodyHtml: string): string {
  const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lang = getLocale();
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
  <style>
    body {
      margin: 0;
      padding: 48px 24px;
      background: #ffffff;
      color: #1e293b;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      line-height: 1.75;
    }
    .container {
      max-width: 780px;
      margin: 0 auto;
    }
    h1, h2 {
      border-bottom: 1px solid rgba(15, 23, 42, 0.08);
      padding-bottom: 0.3em;
    }
    code {
      font-family: Consolas, "JetBrains Mono", monospace;
      background: #f6f8fa;
      padding: 0.15em 0.4em;
      border-radius: 4px;
      font-size: 0.88em;
    }
    pre {
      background: #f6f8fa;
      padding: 14px 16px;
      border-radius: 8px;
      overflow-x: auto;
    }
    pre code { background: transparent; padding: 0; }
    blockquote {
      margin: 1em 0;
      padding: 0.45em 1em;
      border-left: 3.5px solid #2563eb;
      background: #f8fafc;
      color: #475569;
    }
    table {
      border-collapse: collapse;
      width: 100%;
      margin: 1.2em 0;
    }
    th, td {
      border: 1px solid rgba(15, 23, 42, 0.12);
      padding: 8px 12px;
      text-align: left;
    }
    th { background: #f8fafc; }
    img { max-width: 100%; border-radius: 6px; }
    .mermaid-block-header, button { display: none !important; }
    .mermaid-block-canvas { display: flex; justify-content: center; margin: 1.2em 0; }
  </style>
</head>
<body>
  <div class="container">
    ${bodyHtml}
  </div>
</body>
</html>`;
}
