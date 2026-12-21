import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/themes.css';
import './styles/editor.css';
import { getLocale, initI18n } from './i18n';
import { useEditorStore } from './store/useEditorStore';
import App from './App.tsx';

void initI18n().finally(() => {
  useEditorStore.getState().syncSampleTabsLocale(getLocale());
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
});
