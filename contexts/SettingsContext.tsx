import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

// ─── Types ──────────────────────────────────────────────────────────

export interface PageModelOverride {
    provider: 'gemini' | 'openrouter' | 'nvidia';
    model: string;
    updatedAt: string;
}

export type PageModelOverrides = Record<string, PageModelOverride>;

export interface AppSettings {
    provider: 'gemini' | 'openrouter' | 'nvidia';
    geminiApiKey: string;
    geminiModel: string;
    openaiApiKey: string;
    openrouterApiKey: string;
    openrouterModel: string;
    nvidiaApiKey: string;
    nvidiaModel: string;
    backendUrl: string;
    language: 'el' | 'en';
    theme: 'light' | 'system' | 'dark-standard' | 'dark-brand' | 'dark-hybrid';
    defaultDifficulty: 'easy' | 'medium' | 'hard';
    defaultGradeLevel: string;
    autoSave: boolean;
    showSolutions: boolean;
    enableTimeCal: boolean;
    pageModelOverrides: PageModelOverrides;
}

interface SettingsContextType {
    settings: AppSettings;
    updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
    updateSettings: (partial: Partial<AppSettings>) => void;
    resetSettings: () => void;
    resolvedTheme: 'dark' | 'light';
    // Page model overrides
    getEffectiveModelConfig: (pagePath: string) => ModelConfig;
    setPageModelOverride: (pagePath: string, provider: 'gemini' | 'openrouter' | 'nvidia', model: string) => void;
    clearPageModelOverride: (pagePath: string) => void;
    hasPageOverride: (pagePath: string) => boolean;
}

export interface ModelConfig {
    provider: 'gemini' | 'openrouter' | 'nvidia';
    model: string;
    displayName?: string;
    isOverride?: boolean;
}

// ─── Defaults ───────────────────────────────────────────────────────

const STORAGE_KEY = 'edutex-settings';

export const DEFAULT_SETTINGS: AppSettings = {
    provider: 'gemini',
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
    openaiApiKey: '',
    openrouterApiKey: '',
    openrouterModel: 'anthropic/claude-3.5-sonnet',
    nvidiaApiKey: '',
    nvidiaModel: 'nvidia/nemotron-3-ultra-550b-a55b',
    backendUrl: 'http://localhost:8000',
    language: 'el',
    theme: 'dark-standard',
    defaultDifficulty: 'medium',
    defaultGradeLevel: "Γ' Λυκείου",
    autoSave: true,
    showSolutions: false,
    enableTimeCal: true,
    pageModelOverrides: {},
};

// ─── Context ────────────────────────────────────────────────────────

const SettingsContext = createContext<SettingsContextType | null>(null);

export function useSettings(): SettingsContextType {
    const ctx = useContext(SettingsContext);
    if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
    return ctx;
}

/** Επιστρέφει τα settings ή null όταν ο component δεν βρίσκεται μέσα στον provider */
export function useOptionalSettings(): SettingsContextType | null {
    return useContext(SettingsContext);
}

// ─── Helper: Resolve theme ──────────────────────────────────────────

function getSystemTheme(): 'dark' | 'light' {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
        return 'dark';
    }
    return 'light';
}

function resolveTheme(theme: AppSettings['theme']): 'dark' | 'light' {
    if (theme === 'system') return getSystemTheme();
    if (theme === 'light') return 'light';
    // All dark variants (dark-standard, dark-brand, dark-hybrid, dark) resolve to 'dark'
    return 'dark';
}

function getDarkVariant(theme: AppSettings['theme']): string | null {
    if (theme.startsWith('dark-')) return theme; // 'dark-standard' | 'dark-brand' | 'dark-hybrid'
    if (theme === 'system') return getSystemTheme() === 'dark' ? 'dark-standard' : null;
    return null;
}

// ─── Provider ───────────────────────────────────────────────────────

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [settings, setSettings] = useState<AppSettings>(() => {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
        } catch {
            return DEFAULT_SETTINGS;
        }
    });

    const [resolvedTheme, setResolvedTheme] = useState<'dark' | 'light'>(() => resolveTheme(settings.theme));

    // Apply theme to <html>
    useEffect(() => {
        const resolved = resolveTheme(settings.theme);
        const darkVariant = getDarkVariant(settings.theme);
        setResolvedTheme(resolved);

        const root = document.documentElement;
        // Remove all theme classes
        root.classList.remove('light', 'dark', 'dark-standard', 'dark-brand', 'dark-hybrid');

        if (resolved === 'dark') {
            root.classList.add('dark');
            if (darkVariant) root.classList.add(darkVariant);
        } else {
            root.classList.add('light');
        }
    }, [settings.theme]);

    // Listen for system theme changes when in "system" mode
    useEffect(() => {
        if (settings.theme !== 'system') return;

        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const handler = (e: MediaQueryListEvent) => {
            const next = e.matches ? 'dark' : 'light';
            setResolvedTheme(next);
            const root = document.documentElement;
            root.classList.remove('light', 'dark', 'dark-standard', 'dark-brand', 'dark-hybrid');
            if (next === 'dark') {
                root.classList.add('dark', 'dark-standard');
            } else {
                root.classList.add('light');
            }
        };
        mq.addEventListener('change', handler);
        return () => mq.removeEventListener('change', handler);
    }, [settings.theme]);

    // Apply language to <html lang>
    useEffect(() => {
        document.documentElement.lang = settings.language === 'el' ? 'el' : 'en';
    }, [settings.language]);

    // Persist on change
    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    }, [settings]);

    const updateSetting = useCallback(<K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    }, []);

    const updateSettings = useCallback((partial: Partial<AppSettings>) => {
        setSettings(prev => ({ ...prev, ...partial }));
    }, []);

    const resetSettings = useCallback(() => {
        setSettings(DEFAULT_SETTINGS);
        localStorage.removeItem(STORAGE_KEY);
    }, []);

    // Page model override helpers
    const normalizePath = (path: string): string => {
        if (!path || path === '/') return '/';
        return path.replace(/\/+$/, '').replace(/^\/*/, '/');
    };

    const getModelDisplayName = (provider: 'gemini' | 'openrouter' | 'nvidia', modelId: string): string => {
        // Simple prettification - the ModelSelector will use the catalog for proper names
        return modelId
            .split('/')
            .pop()
            ?.replace(/-/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase()) || modelId;
    };

    const getEffectiveModelConfig = useCallback((pagePath: string): ModelConfig => {
        const normalizedPath = normalizePath(pagePath);
        const override = settings.pageModelOverrides?.[normalizedPath];

        if (override) {
            return {
                provider: override.provider,
                model: override.model,
                displayName: getModelDisplayName(override.provider, override.model),
                isOverride: true,
            };
        }

        // Global default
        const provider = settings.provider;
        const modelKey = `${provider}Model` as keyof AppSettings;
        const model = (settings[modelKey] as string) || 
            (provider === 'gemini' ? 'gemini-2.5-flash' :
             provider === 'openrouter' ? 'anthropic/claude-3.5-sonnet' :
             'nvidia/nemotron-3-ultra-550b-a55b');

        return {
            provider,
            model,
            displayName: getModelDisplayName(provider, model),
            isOverride: false,
        };
    }, [settings]);

    const setPageModelOverride = useCallback((
        pagePath: string,
        provider: 'gemini' | 'openrouter' | 'nvidia',
        model: string
    ) => {
        const normalizedPath = normalizePath(pagePath);
        setSettings(prev => ({
            ...prev,
            pageModelOverrides: {
                ...prev.pageModelOverrides,
                [normalizedPath]: {
                    provider,
                    model,
                    updatedAt: new Date().toISOString(),
                },
            },
        }));
    }, []);

    const clearPageModelOverride = useCallback((pagePath: string) => {
        const normalizedPath = normalizePath(pagePath);
        setSettings(prev => {
            const overrides = { ...prev.pageModelOverrides };
            delete overrides[normalizedPath];
            return { ...prev, pageModelOverrides: overrides };
        });
    }, []);

    const hasPageOverride = useCallback((pagePath: string): boolean => {
        const normalizedPath = normalizePath(pagePath);
        return !!settings.pageModelOverrides?.[normalizedPath];
    }, [settings]);

    const contextValue = useMemo(
        () => ({
            settings,
            updateSetting,
            updateSettings,
            resetSettings,
            resolvedTheme,
            getEffectiveModelConfig,
            setPageModelOverride,
            clearPageModelOverride,
            hasPageOverride,
        }),
        [
            settings,
            updateSetting,
            updateSettings,
            resetSettings,
            resolvedTheme,
            getEffectiveModelConfig,
            setPageModelOverride,
            clearPageModelOverride,
            hasPageOverride,
        ]
    );

    return (
        <SettingsContext.Provider value={contextValue}>
            {children}
        </SettingsContext.Provider>
    );
};
