import { useSyncExternalStore } from 'react';
import { zhCN } from './zh-CN';
import { enUS, type I18nDict } from './en-US';

export type LocaleMode = 'auto' | 'zh-CN' | 'en-US';
export type ResolvedLocale = 'zh-CN' | 'en-US';

const STORAGE_LOCALE_KEY = 'luminamd_locale_mode';
const STORAGE_INSTALLER_SYNC_KEY = 'luminamd_installer_sync_ts';

function detectNavigatorLocale(): ResolvedLocale {
  if (typeof navigator !== 'undefined') {
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('zh')) return 'zh-CN';
  }
  return 'en-US';
}

function loadLocaleMode(): LocaleMode {
  try {
    const val = localStorage.getItem(STORAGE_LOCALE_KEY);
    if (val === 'auto' || val === 'zh-CN' || val === 'en-US') {
      return val;
    }
  } catch {
    // ignore
  }
  return 'auto';
}

let currentMode: LocaleMode = loadLocaleMode();
let systemOrInstallerLocale: ResolvedLocale = detectNavigatorLocale();
const listeners = new Set<() => void>();

function resolveLocale(mode: LocaleMode, fallback: ResolvedLocale): ResolvedLocale {
  return mode === 'auto' ? fallback : mode;
}

let snapshot = {
  mode: currentMode,
  locale: resolveLocale(currentMode, systemOrInstallerLocale),
};

function emitChange() {
  const nextLocale = resolveLocale(currentMode, systemOrInstallerLocale);
  snapshot = { mode: currentMode, locale: nextLocale };
  if (typeof document !== 'undefined') {
    document.documentElement.lang = nextLocale;
    const dict = nextLocale === 'zh-CN' ? zhCN : enUS;
    document.title = dict.app.pageTitle;
  }
  listeners.forEach((fn) => fn());
}

export function setLocaleMode(mode: LocaleMode) {
  currentMode = mode;
  try {
    localStorage.setItem(STORAGE_LOCALE_KEY, mode);
  } catch {
    // ignore
  }
  emitChange();
}

export function getLocale(): ResolvedLocale {
  return snapshot.locale;
}

export function getLocaleMode(): LocaleMode {
  return snapshot.mode;
}

export function getDict(locale: ResolvedLocale = snapshot.locale): I18nDict {
  return locale === 'zh-CN' ? zhCN : enUS;
}

export function formatI18n(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    params[k] !== undefined ? String(params[k]) : `{${k}}`
  );
}

/**
 * Initialize locale from Tauri backend (NSIS installer choice > OS UI language)
 * when user hasn't explicitly overridden it in Settings.
 */
export async function initI18n(): Promise<void> {
  emitChange();
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) {
    return;
  }
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const res = await invoke<{ locale: string; installerMtime: number }>('get_preferred_locale');
    const resolved: ResolvedLocale = res.locale.toLowerCase().startsWith('zh')
      ? 'zh-CN'
      : 'en-US';
    systemOrInstallerLocale = resolved;

    if (res.installerMtime > 0) {
      const mtimeStr = String(res.installerMtime);
      const prevSync = localStorage.getItem(STORAGE_INSTALLER_SYNC_KEY);
      if (prevSync !== mtimeStr) {
        localStorage.setItem(STORAGE_INSTALLER_SYNC_KEY, mtimeStr);
        currentMode = 'auto';
        localStorage.setItem(STORAGE_LOCALE_KEY, 'auto');
      }
    }
    emitChange();
  } catch {
    // ignore in non-Tauri or fallback
  }
}

export function useI18n() {
  const state = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
    () => snapshot
  );
  const dict = state.locale === 'zh-CN' ? zhCN : enUS;
  return {
    mode: state.mode,
    locale: state.locale,
    t: dict,
    setLocaleMode,
    format: formatI18n,
  };
}
