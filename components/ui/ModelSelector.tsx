"use client";

import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from 'react';
import {
  ChevronDown, Search, X, Star, Brain, Globe, Cpu,
  ExternalLink, Check, Loader2, RefreshCw
} from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  TaskType,
  PROVIDER_META,
  COST_TIER_LABELS,
  SPEED_TIER_LABELS,
} from '../../lib/modelCatalog';
import {
  ModelConfig,
  getRecentModels,
  addRecentModel,
  getFavoriteModels,
  toggleFavoriteModel,
} from '../../lib/modelConfig';
import { useSettings } from '../../contexts/SettingsContext';
import {
  fetchAllModels,
  getCachedAllModels,
  FetchedModel,
  ModelsByProvider,
  searchModels,
} from '../../services/modelFetcher';
import { getApiKey } from '../../services/geminiService';

// ============================================================================
// Types & Styling Maps
// ============================================================================

export interface ModelSelectorProps {
  /** Current page path (e.g., "/create", "/worksheet") */
  pagePath: string;
  /** Task type for recommendations (optional) */
  taskType?: TaskType;
  /** Compact mode for toolbar/header */
  compact?: boolean;
  /** Custom className */
  className?: string;
  /** Callback when model changes */
  onChange?: (config: ModelConfig) => void;
  /** Placeholder text when no model selected */
  placeholder?: string;
  /** Show provider badges */
  showProviderBadges?: boolean;
  /** Max height of dropdown */
  maxHeight?: string;
}

type ProviderKey = 'gemini' | 'openrouter' | 'nvidia';
type ProviderTab = 'all' | ProviderKey;

const PROVIDER_TAB_ACTIVE: Record<ProviderTab, string> = {
  all: 'bg-primary/10 text-primary',
  nvidia: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  openrouter: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  gemini: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
};

const PROVIDER_BADGE_CLASS: Record<ProviderKey, string> = {
  nvidia: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  openrouter: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  gemini: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
};

const PROVIDER_DOT_CLASS: Record<ProviderKey, string> = {
  nvidia: 'bg-emerald-500',
  openrouter: 'bg-amber-500',
  gemini: 'bg-sky-500',
};

const EMPTY_MODELS: ModelsByProvider = {
  gemini: [],
  openrouter: [],
  nvidia: [],
};

interface ModelWithFlags extends FetchedModel {
  _recent?: boolean;
  _favorite?: boolean;
  _suggested?: boolean;
}

// ============================================================================
// ModelSelectorPopover - Dropdown Content
// ============================================================================

interface ModelSelectorPopoverProps {
  taskType?: TaskType;
  onSelect: (model: FetchedModel) => void;
  onClose: () => void;
  onModelsLoaded?: (data: ModelsByProvider) => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  currentConfig: ModelConfig;
  compact?: boolean;
  maxHeight?: string;
}

function ModelSelectorPopover({
  taskType,
  onSelect,
  onClose,
  onModelsLoaded,
  triggerRef,
  currentConfig,
  compact = false,
  maxHeight = '480px',
}: ModelSelectorPopoverProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeProvider, setActiveProvider] = useState<ProviderTab>('all');
  const [models, setModels] = useState<ModelsByProvider>(() => getCachedAllModels() || EMPTY_MODELS);
  const [loading, setLoading] = useState<boolean>(() => !getCachedAllModels());
  const [refreshing, setRefreshing] = useState(false);
  const [favoriteModels, setFavoriteModels] = useState(() => getFavoriteModels());

  const popoverRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Load once if cache isn't warm yet
  useEffect(() => {
    const cached = getCachedAllModels();
    if (cached) {
      setModels(cached);
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);
    fetchAllModels()
      .then(data => {
        if (!mounted) return;
        setModels(data);
        setLoading(false);
        onModelsLoaded?.(data);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [onModelsLoaded]);

  const handleManualRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const data = await fetchAllModels({ forceRefresh: true });
      setModels(data);
      onModelsLoaded?.(data);
    } finally {
      setRefreshing(false);
    }
  };

  // Position popover accurately relative to trigger button
  const updatePosition = useCallback(() => {
    if (!triggerRef.current || !popoverRef.current) return;
    const triggerRect = triggerRef.current.getBoundingClientRect();
    const popoverRect = popoverRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = triggerRect.left;
    let top = triggerRect.bottom + 4;

    if (left + popoverRect.width > viewportWidth - 16) {
      left = viewportWidth - popoverRect.width - 16;
    }
    if (left < 16) left = 16;

    if (top + popoverRect.height > viewportHeight - 16) {
      const aboveTop = triggerRect.top - popoverRect.height - 4;
      top = aboveTop >= 16 ? aboveTop : Math.max(16, viewportHeight - popoverRect.height - 16);
    }

    popoverRef.current.style.left = `${left}px`;
    popoverRef.current.style.top = `${top}px`;
  }, [triggerRef]);

  useLayoutEffect(() => {
    updatePosition();
  }, [updatePosition, loading, models, activeProvider, searchQuery]);

  useEffect(() => {
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [updatePosition]);

  // Focus search on open
  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  // Escape & arrow navigation
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
        return;
      }

      if (event.key === 'Tab' && popoverRef.current) {
        const focusableElements = popoverRef.current.querySelectorAll(
          'button:not(:disabled), input[type="search"], a[href]'
        );
        const firstElement = focusableElements[0] as HTMLElement | undefined;
        const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement | undefined;

        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement?.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement?.focus();
        }
      }

      if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && popoverRef.current) {
        const menuItems = Array.from(
          popoverRef.current.querySelectorAll('button[role="menuitem"]:not(:disabled)')
        ) as HTMLButtonElement[];
        if (menuItems.length === 0) return;

        const currentIndex = menuItems.indexOf(document.activeElement as HTMLButtonElement);
        if (currentIndex >= 0) {
          event.preventDefault();
          const nextIndex = event.key === 'ArrowDown'
            ? (currentIndex + 1) % menuItems.length
            : (currentIndex - 1 + menuItems.length) % menuItems.length;
          menuItems[nextIndex]?.focus();
        } else if (event.key === 'ArrowDown' && document.activeElement === searchRef.current) {
          event.preventDefault();
          menuItems[0]?.focus();
        }
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const { settings } = useSettings();

  const configuredProviders = useMemo<ProviderKey[]>(() => {
    const active: ProviderKey[] = [];
    if (settings.geminiApiKey || getApiKey()) active.push('gemini');
    if (settings.openrouterApiKey) active.push('openrouter');
    if (settings.nvidiaApiKey) active.push('nvidia');
    return active;
  }, [settings]);

  const recentModels = useMemo(() => getRecentModels(), []);

  // Filter each provider independently so every tab count reflects matching models accurately
  const filteredByProvider = useMemo<ModelsByProvider>(() => ({
    nvidia: searchModels(models.nvidia, searchQuery),
    openrouter: searchModels(models.openrouter, searchQuery),
    gemini: searchModels(models.gemini, searchQuery),
  }), [models, searchQuery]);

  const allFilteredModels = useMemo(() => [
    ...filteredByProvider.nvidia,
    ...filteredByProvider.openrouter,
    ...filteredByProvider.gemini,
  ], [filteredByProvider]);

  const activeModels = activeProvider === 'all'
    ? allFilteredModels
    : filteredByProvider[activeProvider];

  const enrichedModels = useMemo<ModelWithFlags[]>(() => {
    return activeModels.map(model => {
      const isRecent = recentModels.some(r => r.provider === model.provider && r.model === model.id);
      const isFavorite = favoriteModels.some(f => f.provider === model.provider && f.model === model.id);
      const isSuggested = Boolean(
        taskType === 'exam' && model.capabilities?.some(c => c === 'reasoning' || c === 'analysis')
      );
      return { ...model, _recent: isRecent, _favorite: isFavorite, _suggested: isSuggested };
    });
  }, [activeModels, recentModels, favoriteModels, taskType]);

  const handleToggleFavorite = useCallback((provider: ProviderKey, model: string, displayName: string) => {
    toggleFavoriteModel(provider, model, displayName);
    setFavoriteModels(getFavoriteModels());
  }, []);

  const tabItems: { id: ProviderTab; label: string; icon: typeof Globe; count: number }[] = [
    { id: 'all', label: 'Όλα', icon: Globe, count: allFilteredModels.length },
    { id: 'nvidia', label: PROVIDER_META.nvidia.label, icon: Cpu, count: filteredByProvider.nvidia.length },
    { id: 'openrouter', label: PROVIDER_META.openrouter.label, icon: Globe, count: filteredByProvider.openrouter.length },
    { id: 'gemini', label: PROVIDER_META.gemini.label, icon: Brain, count: filteredByProvider.gemini.length },
  ];

  return (
    <div
      ref={popoverRef}
      className={cn(
        "fixed z-50 bg-popover border border-border rounded-lg shadow-lg overflow-hidden flex flex-col",
        compact ? "w-80 sm:w-96" : "w-96"
      )}
      style={{ maxHeight }}
      role="dialog"
      aria-label="Επιλογή μοντέλου AI"
    >
      {/* Header with search, refresh, and provider tabs */}
      <div className="p-2 border-b border-border bg-muted/50 shrink-0">
        <div className="flex items-center gap-1.5 mb-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              placeholder="Αναζήτηση μοντέλου..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-8 py-1.5 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-1 focus:ring-ring"
              aria-label="Αναζήτηση μοντέλου"
              autoComplete="off"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none focus:ring-1 focus:ring-ring rounded"
                aria-label="Καθαρισμός αναζήτησης"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing || loading}
            aria-label="Ανανέωση λίστας μοντέλων"
            title="Ανανέωση λίστας μοντέλων"
            className="p-2 rounded-md border border-input bg-background text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-50"
          >
            <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} aria-hidden="true" />
          </button>
        </div>

        {/* Provider tabs */}
        <div className="flex gap-1 overflow-x-auto pb-0.5" role="tablist" aria-label="Φίλτρο παρόχου">
          {tabItems.map(({ id, label, icon: Icon, count }) => {
            const isAll = id === 'all';
            const isConfigured = isAll || configuredProviders.includes(id as ProviderKey);
            const isActive = activeProvider === id;
            const showDisabled = !isConfigured && !isAll;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`panel-${id}`}
                onClick={() => setActiveProvider(id)}
                disabled={showDisabled}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors min-h-[36px]",
                  isActive
                    ? PROVIDER_TAB_ACTIVE[id]
                    : "text-muted-foreground hover:text-foreground hover:bg-muted",
                  showDisabled && "opacity-40 cursor-not-allowed"
                )}
                title={showDisabled ? 'Απαιτείται API key στις ρυθμίσεις' : undefined}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {isConfigured && (
                  <span className="px-1.5 py-0.5 text-[11px] font-medium bg-background/70 text-foreground/80 rounded-md tabular-nums">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Model list */}
      <div
        id={`panel-${activeProvider}`}
        role="tabpanel"
        className="flex-1 min-h-0 max-h-[360px] overflow-y-auto p-1"
      >
        {loading ? (
          <div className="p-6 text-center text-muted-foreground" role="status">
            <Loader2 className="w-4 h-4 mx-auto mb-2 animate-spin" aria-hidden="true" />
            <p className="text-sm">Φόρτωση μοντέλων...</p>
          </div>
        ) : enrichedModels.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground" role="status">
            <Search className="w-4 h-4 mx-auto mb-2 opacity-30" aria-hidden="true" />
            <p className="text-sm">Δεν βρέθηκαν μοντέλα</p>
            <p className="text-xs mt-1">
              {configuredProviders.length === 0
                ? 'Προσθέστε τουλάχιστον ένα API key στις Ρυθμίσεις.'
                : 'Δοκιμάστε διαφορετική αναζήτηση ή πάροχο.'}
            </p>
          </div>
        ) : (
          <div role="menu" aria-label="Λίστα μοντέλων">
            {enrichedModels.map(model => (
              <ModelOption
                key={`${model.provider}:${model.id}`}
                model={model}
                isSelected={currentConfig.model === model.id && currentConfig.provider === model.provider}
                onSelect={onSelect}
                onToggleFavorite={handleToggleFavorite}
                isFavorite={Boolean(model._favorite)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer: Configure provider link */}
      {configuredProviders.length < 3 && (
        <div className="p-2 border-t border-border bg-muted/50 shrink-0">
          <a
            href="#/settings?section=api"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1.5 text-sm text-primary hover:underline focus:outline-none focus:ring-1 focus:ring-ring rounded"
            onClick={(e) => {
              e.preventDefault();
              window.open('#/settings?section=api', '_blank');
              onClose();
            }}
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            Ρύθμιση API Keys
          </a>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// ModelOption - Compact Individual Model Row
// ============================================================================

interface ModelOptionProps {
  key?: React.Key;
  model: ModelWithFlags;
  isSelected: boolean;
  onSelect: (model: FetchedModel) => void;
  onToggleFavorite: (provider: ProviderKey, model: string, displayName: string) => void;
  isFavorite: boolean;
}

function ModelOption({
  model,
  isSelected,
  onSelect,
  onToggleFavorite,
  isFavorite,
}: ModelOptionProps) {
  const meta = PROVIDER_META[model.provider];
  const costLabel = COST_TIER_LABELS[model.costTier || 'medium'];
  const speedLabel = SPEED_TIER_LABELS[model.speedTier || 'balanced'];

  const tooltip = [
    `Πάροχος: ${meta.label}`,
    model.contextWindow ? `Context: ${(model.contextWindow / 1000).toFixed(0)}k tokens` : null,
    costLabel ? `Κόστος: ${costLabel.label}` : null,
    speedLabel ? `Ταχύτητα: ${speedLabel.label}` : null,
    model.description || null,
  ].filter(Boolean).join('\n');

  return (
    <div
      className={cn(
        "w-full flex items-center gap-1 rounded-md transition-colors",
        isSelected
          ? "bg-primary/10 text-primary border border-primary/20"
          : "text-foreground hover:bg-muted/50"
      )}
    >
      <button
        type="button"
        role="menuitem"
        aria-selected={isSelected}
        onClick={() => onSelect(model)}
        className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left min-h-11 rounded-md focus:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        title={tooltip || undefined}
      >
        <div
          className={cn(
            "w-2 h-2 rounded-full shrink-0",
            PROVIDER_DOT_CLASS[model.provider],
            isSelected && "w-2.5 h-2.5"
          )}
          aria-hidden="true"
        />

        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <span className={cn("font-medium text-sm truncate", isSelected && "text-primary")}>
            {model.displayName}
          </span>
          {isSelected && (
            <Check className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={() => onToggleFavorite(model.provider, model.id, model.displayName)}
        aria-label={isFavorite ? 'Αφαίρεση από τα αγαπημένα' : 'Προσθήκη στα αγαπημένα'}
        aria-pressed={isFavorite}
        className={cn(
          "p-1 rounded hover:bg-muted transition-colors shrink-0 min-h-10 min-w-10 flex items-center justify-center focus:outline-none focus-visible:ring-1 focus-visible:ring-ring",
          isFavorite ? "text-yellow-500" : "text-muted-foreground/50 hover:text-yellow-500"
        )}
      >
        <Star className={cn("w-4 h-4", isFavorite && "fill-current")} aria-hidden="true" />
      </button>
    </div>
  );
}

// ============================================================================
// ModelSelector - Main Component
// ============================================================================

export function ModelSelector({
  pagePath,
  taskType,
  compact = true,
  className,
  onChange,
  placeholder = "Επιλέξτε μοντέλο",
  showProviderBadges = true,
  maxHeight = '480px',
}: ModelSelectorProps) {
  const { settings, getEffectiveModelConfig, setPageModelOverride } = useSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [cachedModels, setCachedModels] = useState<ModelsByProvider | null>(() => getCachedAllModels());
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Preload model list once per API-key set so opening the dropdown is instant
  useEffect(() => {
    let mounted = true;
    const cached = getCachedAllModels();
    if (cached) {
      setCachedModels(cached);
      return;
    }
    fetchAllModels()
      .then(data => {
        if (mounted) setCachedModels(data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [settings.geminiApiKey, settings.openrouterApiKey, settings.nvidiaApiKey]);

  const currentConfig = getEffectiveModelConfig(pagePath);

  const currentModel = useMemo(() => {
    if (!currentConfig.model) return null;
    const matched = cachedModels?.[currentConfig.provider]?.find(m => m.id === currentConfig.model);
    return {
      id: currentConfig.model,
      displayName: matched?.displayName || currentConfig.displayName || currentConfig.model,
      provider: currentConfig.provider,
    };
  }, [currentConfig, cachedModels]);

  const handleSelect = useCallback((model: FetchedModel) => {
    const newConfig: ModelConfig = {
      provider: model.provider,
      model: model.id,
      displayName: model.displayName,
      isOverride: true,
    };

    setPageModelOverride(pagePath, model.provider, model.id);
    addRecentModel({
      provider: model.provider,
      model: model.id,
      displayName: model.displayName,
      pagePath,
    });

    onChange?.(newConfig);
    setIsOpen(false);
    triggerRef.current?.focus();
  }, [pagePath, setPageModelOverride, onChange]);

  const handleTriggerClick = () => {
    setIsOpen(prev => !prev);
  };

  const handleClose = useCallback(() => {
    setIsOpen(false);
    triggerRef.current?.focus();
  }, []);

  if (!isOpen && compact && !currentModel) {
    return (
      <button
        ref={triggerRef}
        type="button"
        onClick={handleTriggerClick}
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-background",
          "text-sm font-medium text-foreground hover:bg-muted transition-colors min-h-[44px]",
          "min-w-[180px] max-w-[280px]",
          className
        )}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label="Επιλογή μοντέλου AI"
      >
        <span className="text-muted-foreground text-xs flex items-center gap-1">
          <Brain className="w-4 h-4" aria-hidden="true" />
          Μοντέλο:
        </span>
        <span className="truncate font-medium">{placeholder}</span>
        <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>
    );
  }

  return (
    <div className={cn("relative inline-block", className)}>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleTriggerClick}
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-background",
          "text-sm font-medium text-foreground hover:bg-muted transition-colors min-h-[44px]",
          compact ? "min-w-[200px] max-w-[300px]" : "w-full",
          isOpen && "ring-2 ring-ring ring-offset-2"
        )}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label="Επιλογή μοντέλου AI"
      >
        {currentModel && showProviderBadges && (
          <span
            className={cn(
              "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0",
              PROVIDER_BADGE_CLASS[currentModel.provider]
            )}
          >
            {currentModel.provider === 'nvidia' && <Cpu className="w-4 h-4" aria-hidden="true" />}
            {currentModel.provider === 'openrouter' && <Globe className="w-4 h-4" aria-hidden="true" />}
            {currentModel.provider === 'gemini' && <Brain className="w-4 h-4" aria-hidden="true" />}
          </span>
        )}

        <span className={cn("truncate flex-1 text-left", !currentModel && "text-muted-foreground")}>
          {currentModel?.displayName || placeholder}
        </span>

        {currentConfig.isOverride && (
          <span className="px-1.5 py-0.5 text-xs font-medium bg-primary/10 text-primary rounded-md">
            Προσαρμοσμένο
          </span>
        )}

        <ChevronDown
          className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", isOpen && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={handleClose}
            aria-hidden="true"
          />
          <ModelSelectorPopover
            taskType={taskType}
            onSelect={handleSelect}
            onClose={handleClose}
            onModelsLoaded={setCachedModels}
            triggerRef={triggerRef}
            currentConfig={currentConfig}
            compact={compact}
            maxHeight={maxHeight}
          />
        </>
      )}
    </div>
  );
}

// ============================================================================
// Export helper to get task type from page path
// ============================================================================

export function getTaskTypeFromPath(path: string): TaskType | undefined {
  const pathMap: Record<string, TaskType> = {
    '/create': 'exam',
    '/worksheet': 'worksheet',
    '/exercise-creator': 'exercise',
    '/flowchart': 'flowchart',
    '/mindmap': 'mindmap',
    '/studio/document': 'document',
    '/studio/presentation': 'presentation',
    '/studio/figure': 'figure',
    '/studio/table': 'table',
    '/studio/pgfplots': 'pgfplots',
    '/studio/bibliography': 'bibliography',
    '/curriculum/new': 'syllabus',
    '/curriculum/import': 'syllabus',
    '/studio/template': 'document',
  };

  for (const [route, task] of Object.entries(pathMap)) {
    if (path === route || path.startsWith(route + '/')) {
      return task;
    }
  }
  return undefined;
}

export default ModelSelector;
