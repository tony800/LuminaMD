import { FolderOpen, Clock, FileText } from 'lucide-react';
import { FlowchartIcon, MarkdownIcon, WhiteboardIcon } from './Icons';
import { useEditorStore } from '../store/useEditorStore';
import { openFileDialog, openFolderDialog, readFileContent } from '../platform/bridge';
import { useI18n } from '../i18n';

export function WelcomeView() {
  const { createNewTab, openDocumentTab, setWorkspace, recentItems } = useEditorStore();
  const { t } = useI18n();

  const handleOpenFile = async () => {
    const res = await openFileDialog();
    if (res) {
      openDocumentTab({
        path: res.path,
        title: res.name,
        content: res.content,
        webHandle: res.webHandle,
      });
    }
  };

  const handleOpenFolder = async () => {
    const res = await openFolderDialog();
    if (res) {
      setWorkspace(res.rootPath, res.rootName, res.tree);
    }
  };

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        color: 'var(--text-primary)',
      }}
    >
      <div style={{ maxWidth: 520, width: '100%' }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, margin: '0 0 8px', letterSpacing: '-0.02em' }}>
          LuminaMD
        </h1>
        <p style={{ margin: '0 0 24px', color: 'var(--text-secondary)', fontSize: 14 }}>
          {t.welcome.subtitle}
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 28 }}>
          <button
            onClick={() => createNewTab('markdown')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              textAlign: 'left',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <MarkdownIcon size={18} style={{ color: 'var(--accent)' }} />
            <span>{t.welcome.newDoc}</span>
          </button>

          <button
            onClick={() => createNewTab('mermaid')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              textAlign: 'left',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <FlowchartIcon size={18} style={{ color: 'var(--accent)' }} />
            <span>{t.welcome.newFlow}</span>
          </button>

          <button
            onClick={() => createNewTab('excalidraw')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              textAlign: 'left',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <WhiteboardIcon size={18} style={{ color: 'var(--accent)' }} />
            <span>{t.welcome.newBoard}</span>
          </button>

          <button
            onClick={handleOpenFile}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              textAlign: 'left',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <FileText size={18} style={{ color: 'var(--text-secondary)' }} />
            <span>{t.welcome.openFile}</span>
          </button>

          <button
            onClick={handleOpenFolder}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 10,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              textAlign: 'left',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <FolderOpen size={18} style={{ color: 'var(--text-secondary)' }} />
            <span>{t.welcome.openFolder}</span>
          </button>
        </div>

        {recentItems.length > 0 && (
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--text-muted)',
                marginBottom: 8,
              }}
            >
              <Clock size={13} />
              <span>{t.welcome.recentTitle}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {recentItems.slice(0, 6).map((item) => (
                <div
                  key={item.path}
                  onClick={async () => {
                    if (!item.isDir) {
                      try {
                        const content = await readFileContent(item.path);
                        openDocumentTab({
                          path: item.path,
                          title: item.name,
                          content,
                        });
                      } catch {
                        // In web mode, file handles aren't persisted across reloads
                        void handleOpenFile();
                      }
                    } else {
                      void handleOpenFolder();
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 10px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--bg-hover)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                    {item.name}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: 'var(--text-muted)',
                      maxWidth: 260,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.path}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
