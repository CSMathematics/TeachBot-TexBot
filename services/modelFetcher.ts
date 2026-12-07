/**
 * Dynamic Model Fetcher — Fetches available models from each provider's API.
 * Replaces static catalog with live data from provider endpoints.
 */

import { readSettings, getApiKey } from './geminiService';

export interface FetchedModel {
  id: string;
  displayName: string;
  provider: 'gemini' | 'openrouter' | 'nvidia';
  // Optional metadata (not all providers return this)
  capabilities?: string[];
  contextWindow?: number;
  costTier?: 'free' | 'low' | 'medium' | 'high' | 'premium';
  speedTier?: 'fast' | 'balanced' | 'slow';
  description?: string;
  // Raw provider data for advanced use
  raw?: unknown;
}

/** Normalize provider model ID to display name */
function prettifyModelName(id: string): string {
  return id
    .split('/')
    .pop()
    ?.replace(/[-_]/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase()) || id;
}

/** Fetch Google Gemini models */
export async function fetchGeminiModels(): Promise<FetchedModel[]> {
  const key = getApiKey();
  if (!key) return [];

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`
    );
    if (!response.ok) throw new Error(response.statusText);
    const data = await response.json();
    
    return data.models
      .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m: any) => ({
        id: m.name.replace('models/', ''),
        displayName: prettifyModelName(m.name),
        provider: 'gemini' as const,
        capabilities: ['generateContent'],
        raw: m,
      }));
  } catch (e) {
    console.error('Failed to fetch Gemini models:', e);
    return [];
  }
}

/** Fetch OpenRouter models */
export async function fetchOpenRouterModels(): Promise<FetchedModel[]> {
  const settings = readSettings();
  const key = settings.openrouterApiKey;
  if (!key) return [];

  try {
    const response = await fetch('https://openrouter.ai/api/v1/models', {
      headers: { 'Authorization': `Bearer ${key}` },
    });
    if (!response.ok) throw new Error(response.statusText);
    const data = await response.json();
    
    return data.data
      .map((m: any) => ({
        id: m.id,
        displayName: prettifyModelName(m.id),
        provider: 'openrouter' as const,
        contextWindow: m.context_length,
        // OpenRouter doesn't provide standardized capabilities, 
        // we infer from model ID
        raw: m,
      }))
      .sort((a: FetchedModel, b: FetchedModel) => 
        a.displayName.localeCompare(b.displayName)
      );
  } catch (e) {
    console.error('Failed to fetch OpenRouter models:', e);
    return [];
  }
}

/** Fetch NVIDIA NIM models */
export async function fetchNvidiaModels(): Promise<FetchedModel[]> {
  const settings = readSettings();
  const key = settings.nvidiaApiKey;
  if (!key) return [];

  // NVIDIA doesn't have a public models listing endpoint for NIM
  // We'll return a curated list based on what's typically available
  // In production, this could be replaced with actual API if available
  const knownModels: FetchedModel[] = [
    { id: 'nvidia/nemotron-3-ultra-550b-a55b', displayName: 'Nemotron 3 Ultra', provider: 'nvidia', contextWindow: 128000 },
    { id: 'nvidia/nemotron-3.5-super-vl-120b-a12b', displayName: 'Nemotron 3.5 Super VL', provider: 'nvidia', contextWindow: 128000 },
    { id: 'nvidia/nemotron-3.5-lightning-120b-a12b', displayName: 'Nemotron 3.5 Lightning', provider: 'nvidia', contextWindow: 128000 },
    { id: 'nvidia/nemotron-4-340b-instruct', displayName: 'Nemotron 4 340B Instruct', provider: 'nvidia', contextWindow: 128000 },
    { id: 'meta-llama/llama-3.1-405b-instruct', displayName: 'Llama 3.1 405B', provider: 'nvidia', contextWindow: 128000 },
    { id: 'meta-llama/llama-3.3-70b-instruct', displayName: 'Llama 3.3 70B', provider: 'nvidia', contextWindow: 128000 },
    { id: 'mistralai/mistral-large', displayName: 'Mistral Large', provider: 'nvidia', contextWindow: 128000 },
    { id: 'google/gemma-2-27b-it', displayName: 'Gemma 2 27B', provider: 'nvidia', contextWindow: 8192 },
  ];

  return knownModels;
}

export type ModelsByProvider = Record<'gemini' | 'openrouter' | 'nvidia', FetchedModel[]>;

interface ModelCacheEntry {
  key: string;
  data: ModelsByProvider;
}

let cachedModels: ModelCacheEntry | null = null;
let inFlightFetch: { key: string; promise: Promise<ModelsByProvider> } | null = null;

function getProviderKeyFingerprint(): string {
  const settings = readSettings();
  const geminiKey = getApiKey() || '';
  const openrouterKey = settings.openrouterApiKey || '';
  const nvidiaKey = settings.nvidiaApiKey || '';
  return `${geminiKey}::${openrouterKey}::${nvidiaKey}`;
}

/** Synchronously return cached models if API keys match, or null if not yet loaded. */
export function getCachedAllModels(): ModelsByProvider | null {
  if (!cachedModels) return null;
  if (cachedModels.key !== getProviderKeyFingerprint()) {
    cachedModels = null;
    return null;
  }
  return cachedModels.data;
}

/** Clear cached models (useful when credentials change or in tests). */
export function clearModelCache(): void {
  cachedModels = null;
  inFlightFetch = null;
}

/** Fetch all models from all configured providers (cached per API-key set unless forceRefresh is true). */
export async function fetchAllModels(options?: { forceRefresh?: boolean }): Promise<ModelsByProvider> {
  const fingerprint = getProviderKeyFingerprint();

  if (!options?.forceRefresh) {
    if (cachedModels && cachedModels.key === fingerprint) {
      return cachedModels.data;
    }
    if (inFlightFetch && inFlightFetch.key === fingerprint) {
      return inFlightFetch.promise;
    }
  }

  const settings = readSettings();
  const providers: ('gemini' | 'openrouter' | 'nvidia')[] = [];

  if (settings.geminiApiKey || getApiKey()) providers.push('gemini');
  if (settings.openrouterApiKey) providers.push('openrouter');
  if (settings.nvidiaApiKey) providers.push('nvidia');

  const promise = (async (): Promise<ModelsByProvider> => {
    const empty: ModelsByProvider = { gemini: [], openrouter: [], nvidia: [] };
    if (providers.length === 0) {
      cachedModels = { key: fingerprint, data: empty };
      return empty;
    }

    const results = await Promise.allSettled(
      providers.map(p => {
        switch (p) {
          case 'gemini': return fetchGeminiModels();
          case 'openrouter': return fetchOpenRouterModels();
          case 'nvidia': return fetchNvidiaModels();
        }
      })
    );

    const resolved: ModelsByProvider = { ...empty };
    providers.forEach((provider, idx) => {
      const res = results[idx];
      if (res?.status === 'fulfilled') {
        resolved[provider] = res.value;
      }
    });

    cachedModels = { key: fingerprint, data: resolved };
    return resolved;
  })().finally(() => {
    if (inFlightFetch?.key === fingerprint) {
      inFlightFetch = null;
    }
  });

  inFlightFetch = { key: fingerprint, promise };
  return promise;
}

/** Search/filter models locally */
export function searchModels(
  models: FetchedModel[], 
  query: string
): FetchedModel[] {
  if (!query.trim()) return models;
  const q = query.toLowerCase();
  return models.filter(m => 
    m.displayName.toLowerCase().includes(q) ||
    m.id.toLowerCase().includes(q)
  );
}