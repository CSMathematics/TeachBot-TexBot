/**
 * Model Configuration Resolution — Core logic for per-page model overrides.
 * 
 * This module provides:
 * - Reading/writing page-specific model overrides from localStorage
 * - Resolving the effective model config for a given page (override > global defaults)
 * - Type-safe interfaces for model configuration
 */

import { AppSettings } from '../contexts/SettingsContext';
import { ModelInfo, getModelById } from './modelCatalog';

// ============================================================================
// Types
// ============================================================================

/** Minimal model configuration needed for generation calls */
export interface ModelConfig {
  provider: 'gemini' | 'openrouter' | 'nvidia';
  model: string;           // Full model ID (e.g., "nvidia/nemotron-3-ultra-550b-a55b")
  displayName?: string;    // Human-readable name for UI
  /** Whether this is a page-specific override (vs global default) */
  isOverride?: boolean;
}

/** Page override stored in settings */
export interface PageModelOverride {
  provider: 'gemini' | 'openrouter' | 'nvidia';
  model: string;
  updatedAt: string;       // ISO timestamp
}

/** All page overrides map */
export type PageModelOverrides = Record<string, PageModelOverride>;

// ============================================================================
// Storage Keys
// ============================================================================

const SETTINGS_KEY = 'edutex-settings';
const RECENT_MODELS_KEY = 'edutex-recent-models';
const FAVORITE_MODELS_KEY = 'edutex-favorite-models';

const MAX_RECENT = 5;
const MAX_FAVORITES = 10;

// ============================================================================
// Settings Access (non-React, for use in services)
// ============================================================================

/** Read raw settings from localStorage (synchronous, no React context) */
export function readRawSettings(): AppSettings | null {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

/** Get global default model config from settings */
export function getGlobalModelConfig(): ModelConfig {
  const settings = readRawSettings();
  if (!settings) {
    return {
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      displayName: 'Gemini 2.5 Flash',
    };
  }

  const provider = settings.provider || 'gemini';
  const modelKey = `${provider}Model` as keyof AppSettings;
  const model = (settings[modelKey] as string) || getDefaultModelForProvider(provider);

  return {
    provider,
    model,
    displayName: getModelDisplayName(provider, model),
    isOverride: false,
  };
}

/** Get default model ID for a provider */
function getDefaultModelForProvider(provider: 'gemini' | 'openrouter' | 'nvidia'): string {
  const defaults: Record<'gemini' | 'openrouter' | 'nvidia', string> = {
    gemini: 'gemini-2.5-flash',
    openrouter: 'anthropic/claude-3.5-sonnet',
    nvidia: 'nvidia/nemotron-3-ultra-550b-a55b',
  };
  return defaults[provider];
}

/** Get display name for a provider+model combo */
function getModelDisplayName(provider: 'gemini' | 'openrouter' | 'nvidia', modelId: string): string {
  const model = getModelById(modelId);
  if (model) return model.displayName;

  // Fallback: prettify model ID
  return modelId
    .split('/')
    .pop()
    ?.replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase()) || modelId;
}

// ============================================================================
// Page Override Resolution
// ============================================================================

/**
 * Get the effective model config for a specific page/path.
 * Priority: page override > global default
 * 
 * @param pagePath - Current route path (e.g., "/create", "/worksheet")
 * @returns ModelConfig with provider, model, displayName, and isOverride flag
 */
export function getEffectiveModelConfig(pagePath: string): ModelConfig {
  const settings = readRawSettings();
  const globalConfig = getGlobalModelConfig();

  if (!settings?.pageModelOverrides) {
    return globalConfig;
  }

  // Normalize path (ensure leading slash, no trailing slash except root)
  const normalizedPath = normalizePath(pagePath);
  const override = settings.pageModelOverrides[normalizedPath];

  if (!override) {
    return globalConfig;
  }

  return {
    provider: override.provider,
    model: override.model,
    displayName: getModelDisplayName(override.provider, override.model),
    isOverride: true,
  };
}

/** Normalize route path for consistent storage keys */
function normalizePath(path: string): string {
  if (!path || path === '/') return '/';
  // Remove trailing slash, ensure leading slash
  return path.replace(/\/+$/, '').replace(/^\/*/, '/');
}

/**
 * Set a page-specific model override.
 * Called when user selects a model in ModelSelector for current page.
 * 
 * @param pagePath - Current route path
 * @param provider - Selected provider
 * @param model - Selected model ID
 */
export function setPageModelOverride(
  pagePath: string,
  provider: 'gemini' | 'openrouter' | 'nvidia',
  model: string
): void {
  const settings = readRawSettings();
  if (!settings) return;

  const normalizedPath = normalizePath(pagePath);
  const overrides: PageModelOverrides = settings.pageModelOverrides || {};

  overrides[normalizedPath] = {
    provider,
    model,
    updatedAt: new Date().toISOString(),
  };

  // Persist
  const updatedSettings = { ...settings, pageModelOverrides: overrides };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(updatedSettings));

  // Dispatch storage event for cross-tab sync
  window.dispatchEvent(new StorageEvent('storage', {
    key: SETTINGS_KEY,
    newValue: JSON.stringify(updatedSettings),
  }));
}

/**
 * Clear a page-specific model override (revert to global default).
 */
export function clearPageModelOverride(pagePath: string): void {
  const settings = readRawSettings();
  if (!settings?.pageModelOverrides) return;

  const normalizedPath = normalizePath(pagePath);
  const overrides = { ...settings.pageModelOverrides };
  delete overrides[normalizedPath];

  const updatedSettings = { ...settings, pageModelOverrides: overrides };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(updatedSettings));

  window.dispatchEvent(new StorageEvent('storage', {
    key: SETTINGS_KEY,
    newValue: JSON.stringify(updatedSettings),
  }));
}

/**
 * Get all page overrides (for Settings page management UI)
 */
export function getAllPageOverrides(): PageModelOverrides {
  const settings = readRawSettings();
  return settings?.pageModelOverrides || {};
}

/**
 * Check if a page has a custom override
 */
export function hasPageOverride(pagePath: string): boolean {
  const settings = readRawSettings();
  if (!settings?.pageModelOverrides) return false;
  const normalizedPath = normalizePath(pagePath);
  return !!settings.pageModelOverrides[normalizedPath];
}

// ============================================================================
// Recent Models (for quick access in ModelSelector)
// ============================================================================

export interface RecentModelEntry {
  provider: 'gemini' | 'openrouter' | 'nvidia';
  model: string;
  displayName: string;
  pagePath: string;       // Where it was used
  usedAt: string;         // ISO timestamp
}

/** Get recent models (most recent first) */
export function getRecentModels(): RecentModelEntry[] {
  try {
    const saved = localStorage.getItem(RECENT_MODELS_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Add a model to recent list */
export function addRecentModel(entry: Omit<RecentModelEntry, 'usedAt'>): void {
  const recent = getRecentModels();
  
  // Remove existing entry for same model (if any)
  const filtered = recent.filter(
    r => !(r.provider === entry.provider && r.model === entry.model)
  );
  
  // Add to front
  const updated = [
    { ...entry, usedAt: new Date().toISOString() },
    ...filtered,
  ].slice(0, MAX_RECENT);

  localStorage.setItem(RECENT_MODELS_KEY, JSON.stringify(updated));
}

/** Clear recent models */
export function clearRecentModels(): void {
  localStorage.removeItem(RECENT_MODELS_KEY);
}

// ============================================================================
// Favorite Models (user-pinned)
// ============================================================================

export interface FavoriteModelEntry {
  provider: 'gemini' | 'openrouter' | 'nvidia';
  model: string;
  displayName: string;
  addedAt: string;
}

/** Get favorite models */
export function getFavoriteModels(): FavoriteModelEntry[] {
  try {
    const saved = localStorage.getItem(FAVORITE_MODELS_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Toggle favorite status */
export function toggleFavoriteModel(
  provider: 'gemini' | 'openrouter' | 'nvidia',
  model: string,
  displayName: string
): boolean {
  const favorites = getFavoriteModels();
  const exists = favorites.some(f => f.provider === provider && f.model === model);

  let updated: FavoriteModelEntry[];
  if (exists) {
    updated = favorites.filter(f => !(f.provider === provider && f.model === model));
  } else {
    updated = [
      { provider, model, displayName, addedAt: new Date().toISOString() },
      ...favorites,
    ].slice(0, MAX_FAVORITES);
  }

  localStorage.setItem(FAVORITE_MODELS_KEY, JSON.stringify(updated));
  return !exists; // Return new favorite state
}

/** Check if model is favorited */
export function isFavoriteModel(provider: string, model: string): boolean {
  const favorites = getFavoriteModels();
  return favorites.some(f => f.provider === provider && f.model === model);
}

// ============================================================================
// Helper: Build ModelConfig from ModelInfo (for ModelSelector)
// ============================================================================

export function modelInfoToConfig(model: ModelInfo): ModelConfig {
  return {
    provider: model.provider,
    model: model.id,
    displayName: model.displayName,
    isOverride: false, // Will be set by caller if needed
  };
}

// ============================================================================
// Validation: Check if provider has valid API key configured
// ============================================================================

export function isProviderConfigured(provider: 'gemini' | 'openrouter' | 'nvidia'): boolean {
  const settings = readRawSettings();
  if (!settings) return false;

  switch (provider) {
    case 'gemini':
      return !!settings.geminiApiKey;
    case 'openrouter':
      return !!settings.openrouterApiKey;
    case 'nvidia':
      return !!settings.nvidiaApiKey;
    default:
      return false;
  }
}

/** Get list of configured providers */
export function getConfiguredProviders(): ('gemini' | 'openrouter' | 'nvidia')[] {
  return ['gemini', 'openrouter', 'nvidia'].filter(isProviderConfigured) as ('gemini' | 'openrouter' | 'nvidia')[];
}

// ============================================================================
// React Hook (for components that need reactive updates)
// ============================================================================

// This will be imported from SettingsContext in components
// export function useEffectiveModelConfig(pagePath: string): ModelConfig { ... }