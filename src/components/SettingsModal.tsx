import { Upload, X } from 'lucide-react';
import { useEditorStore } from '../store/useEditorStore';
import { getLocale, useI18n, type LocaleMode } from '../i18n';
import type { ThemeId } from '../types/editor';

export function SettingsModal() {
  const { settingsOpen, setSettingsOpen, theme, setTheme, typography, updateTypography, syncSampleTabsLocale } =
    useEditorStore();
  const { t, mode, setLocaleMode } = useI18n();

  if (!settingsOpen) return null;

  const themes: { id: ThemeId; name: string; desc: string; swatch: string }[] = [
    { id: 'antigravity-light', name: t.settings.themeLightName, desc: t.settings.themeLightDesc, swatch: '#ffffff' },
    { id: 'antigravity-dark', name: t.settings.themeDarkName, desc: t.settings.themeDarkDesc, swatch: '#0d1117' },
    { id: 'typora-classic', name: t.settings.themeClassicName, desc: t.settings.themeClassicDesc, swatch: '#fdfdfd' },
    { id: 'warm-sepia', name: t.settings.themeSepiaName, desc: t.settings.themeSepiaDesc, swatch: '#fbf5e9' },
  ];

  const langOptions: { id: LocaleMode; label: string }[] = [
    { id: 'auto', label: t.settings.languageAuto },
    { id: 'zh-CN', label: t.settings.languageZh },
    { id: 'en-US', label: t.settings.languageEn },
  ];

  const handleLanguageChange = (nextMode: LocaleMode) => {
    setLocaleMode(nextMode);
    syncSampleTabsLocale(getLocale());
  };

  const handleImportCss = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.css';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const css = await file.text();
      updateTypography({ customCss: css });
    };
    input.click();
  };

  return (
    <div
      className="no-print"
      onClick={() => setSettingsOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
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
          width: 520,
          maxWidth: '100%',
          maxHeight: '85vh',
          overflowY: 'auto',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-strong)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-md)',
          padding: 20,
          color: 'var(--text-primary)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{t.settings.title}</h3>
          <button className="icon-btn" onClick={() => setSettingsOpen(false)}>
            <X size={16} />
          </button>
        </div>

        {/* Language */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>{t.settings.languageLabel}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 8 }}>
            {t.settings.languageDesc}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {langOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleLanguageChange(opt.id)}
                style={{
                  padding: '7px 10px',
                  borderRadius: 8,
                  border:
                    mode === opt.id
                      ? '1.5px solid var(--accent)'
                      : '1px solid var(--border-subtle)',
                  background: mode === opt.id ? 'var(--accent-soft)' : 'var(--bg-app)',
                  color: mode === opt.id ? 'var(--accent)' : 'var(--text-primary)',
                  fontSize: 12.5,
                  fontWeight: mode === opt.id ? 600 : 500,
                  cursor: 'pointer',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Themes */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>{t.settings.themeLabel}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {themes.map((item) => (
              <div
                key={item.id}
                onClick={() => setTheme(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 10px',
                  borderRadius: 8,
                  border:
                    theme === item.id
                      ? '1.5px solid var(--accent)'
                      : '1px solid var(--border-subtle)',
                  background: theme === item.id ? 'var(--accent-soft)' : 'var(--bg-app)',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 6,
                    background: item.swatch,
                    border: '1px solid var(--border-strong)',
                    flexShrink: 0,
                  }}
                />
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 550 }}>{item.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Typography Sliders */}
        <div style={{ display: 'grid', gap: 12, marginBottom: 18 }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span>{t.settings.fontSize}</span>
              <span style={{ color: 'var(--text-secondary)' }}>{typography.fontSize}px</span>
            </div>
            <input
              type="range"
              min={13}
              max={22}
              value={typography.fontSize}
              onChange={(e) => updateTypography({ fontSize: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span>{t.settings.lineHeight}</span>
              <span style={{ color: 'var(--text-secondary)' }}>{typography.lineHeight}</span>
            </div>
            <input
              type="range"
              min={1.4}
              max={2.2}
              step={0.05}
              value={typography.lineHeight}
              onChange={(e) => updateTypography({ lineHeight: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
              <span>{t.settings.maxWidth}</span>
              <span style={{ color: 'var(--text-secondary)' }}>
                {typography.maxWidth >= 1400 ? '100%' : `${typography.maxWidth}px`}
              </span>
            </div>
            <input
              type="range"
              min={640}
              max={1400}
              step={20}
              value={typography.maxWidth}
              onChange={(e) => updateTypography({ maxWidth: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        {/* Writing Modes */}
        <div style={{ display: 'grid', gap: 8, marginBottom: 18, fontSize: 13 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={typography.focusMode}
              onChange={(e) => updateTypography({ focusMode: e.target.checked })}
            />
            <span>{t.settings.focusMode}</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={typography.typewriterMode}
              onChange={(e) => updateTypography({ typewriterMode: e.target.checked })}
            />
            <span>{t.settings.typewriterMode}</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={typography.showStatusBar}
              onChange={(e) => updateTypography({ showStatusBar: e.target.checked })}
            />
            <span>{t.settings.showStatusBar}</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={typography.autoSave}
              onChange={(e) => updateTypography({ autoSave: e.target.checked })}
            />
            <span>{t.settings.autoSave}</span>
          </label>
        </div>

        {/* Custom CSS */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
            }}
          >
            <span style={{ fontSize: 12.5, fontWeight: 600 }}>{t.settings.customCssLabel}</span>
            <button className="icon-btn" onClick={handleImportCss}>
              <Upload size={13} />
              <span>{t.settings.importCss}</span>
            </button>
          </div>
          <textarea
            value={typography.customCss}
            onChange={(e) => updateTypography({ customCss: e.target.value })}
            placeholder={t.settings.customCssPlaceholder}
            rows={4}
            style={{
              width: '100%',
              padding: 8,
              borderRadius: 8,
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-app)',
              color: 'var(--text-primary)',
              fontFamily: 'monospace',
              fontSize: 12,
              resize: 'vertical',
            }}
          />
        </div>
      </div>
    </div>
  );
}
