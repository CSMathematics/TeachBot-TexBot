/**
 * Model Catalog — Static metadata for all supported AI models.
 * Used by ModelSelector for display, filtering, and task-based recommendations.
 */

export type ModelCapability =
  | 'reasoning'
  | 'code'
  | 'multimodal'
  | 'analysis'
  | 'creative'
  | 'speed'
  | 'long-context'
  | 'function-calling'
  | 'multilingual';

export type TaskType =
  | 'exam'
  | 'worksheet'
  | 'exercise'
  | 'flowchart'
  | 'mindmap'
  | 'document'
  | 'presentation'
  | 'figure'
  | 'table'
  | 'pgfplots'
  | 'bibliography'
  | 'syllabus'
  | 'code'
  | 'general';

export type CostTier = 'free' | 'low' | 'medium' | 'high' | 'premium';
export type SpeedTier = 'fast' | 'balanced' | 'slow';

export interface ModelInfo {
  id: string;                    // API model ID (e.g., "nvidia/nemotron-3-ultra-550b-a55b")
  displayName: string;           // Human-readable name
  provider: 'gemini' | 'openrouter' | 'nvidia';
  providerLabel: string;         // Display label for provider group
  capabilities: ModelCapability[];
  contextWindow: number;         // Token context window
  costTier: CostTier;
  speedTier: SpeedTier;
  tags: string[];                // Searchable tags
  recommendedFor: TaskType[];    // Tasks this model excels at
  deprecated?: boolean;
  description?: string;          // Optional longer description
}

/** Provider metadata for grouping/display */
export const PROVIDER_META: Record<'gemini' | 'openrouter' | 'nvidia', {
  label: string;
  color: string;           // Tailwind color class (e.g., 'emerald', 'violet', 'sky')
  bgColor: string;         // Tailwind bg class (e.g., 'bg-emerald-50')
  icon: string;            // Lucide icon name (for reference)
  description: string;
}> = {
  gemini: {
    label: 'Google Gemini',
    color: 'sky',
    bgColor: 'bg-sky-50 dark:bg-sky-900/20',
    icon: 'Brain',
    description: 'Google\'s native models — best integration, long context, cost-effective',
  },
  openrouter: {
    label: 'OpenRouter',
    color: 'violet',
    bgColor: 'bg-violet-50 dark:bg-violet-900/20',
    icon: 'Globe',
    description: '200+ models from Anthropic, OpenAI, Meta, Google, Mistral — one key',
  },
  nvidia: {
    label: 'NVIDIA NIM',
    color: 'emerald',
    bgColor: 'bg-emerald-50 dark:bg-emerald-900/20',
    icon: 'Cpu',
    description: 'NVIDIA-optimized models (Nemotron, Llama, Gemma) — great for reasoning/code',
  },
};

/** Cost tier display helpers */
export const COST_TIER_LABELS: Record<CostTier, { label: string; color: string }> = {
  free: { label: 'Δωρεάν', color: 'text-emerald-600 dark:text-emerald-400' },
  low: { label: 'Χαμηλό', color: 'text-green-600 dark:text-green-400' },
  medium: { label: 'Μέσο', color: 'text-amber-600 dark:text-amber-400' },
  high: { label: 'Υψηλό', color: 'text-orange-600 dark:text-orange-400' },
  premium: { label: 'Premium', color: 'text-red-600 dark:text-red-400' },
};

/** Speed tier display helpers */
export const SPEED_TIER_LABELS: Record<SpeedTier, { label: string; color: string }> = {
  fast: { label: 'Γρήγορο', color: 'text-emerald-600 dark:text-emerald-400' },
  balanced: { label: 'Ισορροπημένο', color: 'text-blue-600 dark:text-blue-400' },
  slow: { label: 'Αργότερο', color: 'text-amber-600 dark:text-amber-400' },
};

/** Capability icons/labels (Lucide icon names for consistency) */
export const CAPABILITY_LABELS: Record<ModelCapability, { label: string; icon: string }> = {
  reasoning: { label: 'Reasoning', icon: 'Brain' },
  code: { label: 'Code', icon: 'FileText' },
  multimodal: { label: 'Multimodal', icon: 'Image' },
  analysis: { label: 'Analysis', icon: 'BarChart' },
  creative: { label: 'Creative', icon: 'Sparkles' },
  speed: { label: 'Speed', icon: 'Zap' },
  'long-context': { label: 'Long Context', icon: 'FileText' },
  'function-calling': { label: 'Function Calling', icon: 'Settings' },
  multilingual: { label: 'Multilingual', icon: 'Globe' },
};

/** Task type labels (Greek) */
export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  exam: 'Διαγώνισμα',
  worksheet: 'Φυλλάδιο',
  exercise: 'Ασκήσεις',
  flowchart: 'Flowchart',
  mindmap: 'Mindmap',
  document: 'Έγγραφο',
  presentation: 'Παρουσίαση',
  figure: 'Σχήματα',
  table: 'Πίνακες',
  pgfplots: 'PGFPlots',
  bibliography: 'Βιβλιογραφία',
  syllabus: 'Πρόγραμμα Σπουδών',
  code: 'Κώδικας',
  general: 'Γενικά',
};

/**
 * Curated model catalog.
 * Includes top models from each provider — not exhaustive for OpenRouter (200+ models).
 * Users can search/fetch full list at runtime via OpenRouter API.
 */
export const MODEL_CATALOG: ModelInfo[] = [
  // ==================== NVIDIA NIM ====================
  {
    id: 'nvidia/nemotron-3-ultra-550b-a55b',
    displayName: 'Nemotron 3 Ultra',
    provider: 'nvidia',
    providerLabel: 'NVIDIA NIM',
    capabilities: ['reasoning', 'code', 'analysis'],
    contextWindow: 128000,
    costTier: 'medium',
    speedTier: 'balanced',
    tags: ['reasoning', 'code', 'flagship'],
    recommendedFor: ['exam', 'worksheet', 'flowchart', 'document', 'code', 'syllabus'],
    description: 'NVIDIA\'s flagship 550B model — best for complex reasoning, code generation, and multi-step problem solving',
  },
  {
    id: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    displayName: 'Nemotron 3.5 Super VL',
    provider: 'nvidia',
    providerLabel: 'NVIDIA NIM',
    capabilities: ['reasoning', 'code', 'multimodal', 'analysis'],
    contextWindow: 128000,
    costTier: 'medium',
    speedTier: 'balanced',
    tags: ['reasoning', 'multimodal', 'vision', 'new'],
    recommendedFor: ['figure', 'presentation', 'document', 'exam', 'code'],
    description: 'Vision-language model — understands images, diagrams, charts; great for figure/presentation generation',
  },
  {
    id: 'nvidia/nemotron-3.5-lightning-120b-a12b',
    displayName: 'Nemotron 3.5 Lightning',
    provider: 'nvidia',
    providerLabel: 'NVIDIA NIM',
    capabilities: ['speed', 'reasoning', 'code'],
    contextWindow: 128000,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['speed', 'reasoning', 'efficient'],
    recommendedFor: ['worksheet', 'exercise', 'flowchart', 'mindmap'],
    description: 'Optimized for speed — 2-3x faster than Ultra, great for high-volume generation',
  },
  {
    id: 'nvidia/nemotron-4-340b-instruct',
    displayName: 'Nemotron 4 340B Instruct',
    provider: 'nvidia',
    providerLabel: 'NVIDIA NIM',
    capabilities: ['reasoning', 'code', 'analysis'],
    contextWindow: 128000,
    costTier: 'medium',
    speedTier: 'balanced',
    tags: ['reasoning', 'code', 'new'],
    recommendedFor: ['exam', 'document', 'code', 'syllabus'],
    description: 'Latest Nemotron generation — improved instruction following and reasoning',
  },
  {
    id: 'meta-llama/llama-3.1-405b-instruct',
    displayName: 'Llama 3.1 405B',
    provider: 'nvidia',
    providerLabel: 'NVIDIA NIM',
    capabilities: ['reasoning', 'code', 'analysis', 'long-context'],
    contextWindow: 128000,
    costTier: 'high',
    speedTier: 'slow',
    tags: ['reasoning', 'open-weight', 'large'],
    recommendedFor: ['exam', 'document', 'syllabus', 'code'],
    description: 'Meta\'s largest open model — exceptional reasoning, long context via NVIDIA optimization',
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct',
    displayName: 'Llama 3.3 70B',
    provider: 'nvidia',
    providerLabel: 'NVIDIA NIM',
    capabilities: ['reasoning', 'code', 'analysis', 'speed'],
    contextWindow: 128000,
    costTier: 'medium',
    speedTier: 'fast',
    tags: ['reasoning', 'open-weight', 'efficient'],
    recommendedFor: ['worksheet', 'exercise', 'flowchart', 'code'],
    description: 'Best balance of quality/speed in Llama family — great for production workloads',
  },
  {
    id: 'mistralai/mistral-large',
    displayName: 'Mistral Large',
    provider: 'nvidia',
    providerLabel: 'NVIDIA NIM',
    capabilities: ['reasoning', 'code', 'multimodal', 'analysis', 'function-calling'],
    contextWindow: 128000,
    costTier: 'medium',
    speedTier: 'balanced',
    tags: ['reasoning', 'function-calling', 'multilingual'],
    recommendedFor: ['document', 'code', 'syllabus', 'bibliography'],
    description: 'Strong function calling, multilingual — good for structured document generation',
  },
  {
    id: 'google/gemma-2-27b-it',
    displayName: 'Gemma 2 27B',
    provider: 'nvidia',
    providerLabel: 'NVIDIA NIM',
    capabilities: ['speed', 'reasoning', 'code'],
    contextWindow: 8192,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['speed', 'open-weight', 'efficient'],
    recommendedFor: ['exercise', 'worksheet', 'mindmap'],
    description: 'Lightweight, fast — good for simple exercises and quick iterations',
  },

  // ==================== OPENROUTER (Curated Top Models) ====================
  // Anthropic
  {
    id: 'anthropic/claude-3.5-sonnet',
    displayName: 'Claude 3.5 Sonnet',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'code', 'analysis', 'creative', 'long-context'],
    contextWindow: 200000,
    costTier: 'high',
    speedTier: 'balanced',
    tags: ['reasoning', 'analysis', 'writing', 'flagship', 'anthropic'],
    recommendedFor: ['exam', 'document', 'flowchart', 'syllabus', 'presentation', 'code'],
    description: 'Best all-rounder for complex reasoning, analysis, and structured writing',
  },
  {
    id: 'anthropic/claude-3.5-haiku',
    displayName: 'Claude 3.5 Haiku',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['speed', 'reasoning', 'code', 'analysis'],
    contextWindow: 200000,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['speed', 'reasoning', 'anthropic'],
    recommendedFor: ['worksheet', 'exercise', 'flowchart', 'mindmap', 'bibliography'],
    description: 'Fast, cost-effective Claude — great for high-volume simpler tasks',
  },
  {
    id: 'anthropic/claude-3-opus',
    displayName: 'Claude 3 Opus',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'code', 'analysis', 'creative', 'long-context'],
    contextWindow: 200000,
    costTier: 'premium',
    speedTier: 'slow',
    tags: ['reasoning', 'flagship', 'anthropic'],
    recommendedFor: ['exam', 'document', 'syllabus'],
    description: 'Previous flagship — still excellent for deepest reasoning tasks',
  },

  // OpenAI
  {
    id: 'openai/gpt-4o',
    displayName: 'GPT-4o',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['multimodal', 'code', 'reasoning', 'analysis', 'function-calling', 'speed'],
    contextWindow: 128000,
    costTier: 'high',
    speedTier: 'fast',
    tags: ['multimodal', 'code', 'flagship', 'openai'],
    recommendedFor: ['figure', 'presentation', 'document', 'code', 'exam'],
    description: 'Multimodal flagship — understands images, generates code, fast inference',
  },
  {
    id: 'openai/gpt-4o-mini',
    displayName: 'GPT-4o Mini',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['multimodal', 'code', 'reasoning', 'speed'],
    contextWindow: 128000,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['speed', 'multimodal', 'cost-effective', 'openai'],
    recommendedFor: ['worksheet', 'exercise', 'flowchart', 'mindmap', 'table'],
    description: 'Cheap, fast, multimodal — ideal for bulk generation',
  },
  {
    id: 'openai/o1-preview',
    displayName: 'o1 Preview',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'code', 'analysis'],
    contextWindow: 128000,
    costTier: 'premium',
    speedTier: 'slow',
    tags: ['reasoning', 'thinking', 'openai', 'new'],
    recommendedFor: ['exam', 'document', 'code', 'syllabus'],
    description: 'Reasoning model with chain-of-thought — best for hardest math/proof problems',
  },
  {
    id: 'openai/o1-mini',
    displayName: 'o1 Mini',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'code', 'analysis'],
    contextWindow: 128000,
    costTier: 'high',
    speedTier: 'balanced',
    tags: ['reasoning', 'thinking', 'openai', 'cost-effective'],
    recommendedFor: ['exam', 'code', 'flowchart'],
    description: 'Smaller, cheaper o1 — strong reasoning for STEM tasks',
  },

  // Google (via OpenRouter)
  {
    id: 'google/gemini-2.0-flash-exp',
    displayName: 'Gemini 2.0 Flash (Experimental)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['speed', 'long-context', 'multimodal', 'code'],
    contextWindow: 1000000,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['speed', 'long-context', 'multimodal', 'google', 'experimental'],
    recommendedFor: ['worksheet', 'exercise', 'syllabus', 'mindmap', 'bibliography'],
    description: '1M context, very fast, multimodal — experimental but powerful',
  },
  {
    id: 'google/gemini-1.5-pro',
    displayName: 'Gemini 1.5 Pro',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'long-context', 'multimodal', 'code', 'analysis'],
    contextWindow: 2000000,
    costTier: 'medium',
    speedTier: 'balanced',
    tags: ['long-context', 'multimodal', 'google'],
    recommendedFor: ['document', 'syllabus', 'presentation', 'bibliography'],
    description: '2M context window — can process entire textbooks/papers at once',
  },
  {
    id: 'google/gemini-1.5-flash',
    displayName: 'Gemini 1.5 Flash',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['speed', 'long-context', 'multimodal'],
    contextWindow: 1000000,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['speed', 'long-context', 'google'],
    recommendedFor: ['worksheet', 'exercise', 'mindmap', 'bibliography'],
    description: 'Fast, 1M context, cheap — great for processing large syllabi',
  },

  // Meta (via OpenRouter)
  {
    id: 'meta-llama/llama-3.1-405b-instruct',
    displayName: 'Llama 3.1 405B (OpenRouter)',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'code', 'analysis', 'long-context'],
    contextWindow: 128000,
    costTier: 'high',
    speedTier: 'slow',
    tags: ['reasoning', 'open-weight', 'large'],
    recommendedFor: ['exam', 'document', 'syllabus'],
    description: 'Same model as NVIDIA but via OpenRouter — different pricing/rate limits',
  },
  {
    id: 'meta-llama/llama-3.1-70b-instruct',
    displayName: 'Llama 3.1 70B',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'code', 'analysis', 'speed'],
    contextWindow: 128000,
    costTier: 'medium',
    speedTier: 'fast',
    tags: ['reasoning', 'open-weight', 'balanced'],
    recommendedFor: ['worksheet', 'exercise', 'flowchart', 'code'],
    description: 'Solid open model, good price/performance',
  },
  {
    id: 'meta-llama/llama-3.1-8b-instruct',
    displayName: 'Llama 3.1 8B',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['speed', 'code'],
    contextWindow: 128000,
    costTier: 'free',
    speedTier: 'fast',
    tags: ['speed', 'open-weight', 'free', 'small'],
    recommendedFor: ['exercise', 'mindmap', 'table'],
    description: 'Free tier on OpenRouter — good for simple tasks',
  },

  // Mistral (via OpenRouter)
  {
    id: 'mistralai/mistral-large-2411',
    displayName: 'Mistral Large 2',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'code', 'multilingual', 'function-calling', 'analysis'],
    contextWindow: 128000,
    costTier: 'medium',
    speedTier: 'balanced',
    tags: ['reasoning', 'function-calling', 'multilingual', 'mistral'],
    recommendedFor: ['document', 'code', 'syllabus', 'bibliography'],
    description: 'Excellent function calling, strong multilingual (including Greek)',
  },
  {
    id: 'mistralai/mistral-nemo',
    displayName: 'Mistral Nemo',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['speed', 'reasoning', 'code', 'multilingual'],
    contextWindow: 128000,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['speed', 'multilingual', 'mistral'],
    recommendedFor: ['worksheet', 'exercise', 'flowchart', 'mindmap'],
    description: 'Fast, multilingual 12B model — good Greek support',
  },

  // Other notable
  {
    id: 'qwen/qwen-2.5-72b-instruct',
    displayName: 'Qwen 2.5 72B',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'code', 'multilingual', 'analysis'],
    contextWindow: 128000,
    costTier: 'low',
    speedTier: 'balanced',
    tags: ['reasoning', 'code', 'multilingual', 'qwen'],
    recommendedFor: ['exam', 'worksheet', 'code', 'document'],
    description: 'Strong Chinese/English, good at code and math reasoning',
  },
  {
    id: 'deepseek/deepseek-chat',
    displayName: 'DeepSeek V3',
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    capabilities: ['reasoning', 'code', 'analysis', 'speed'],
    contextWindow: 128000,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['reasoning', 'code', 'cost-effective', 'deepseek'],
    recommendedFor: ['exam', 'worksheet', 'code', 'flowchart'],
    description: 'Excellent code/math reasoning at very low cost',
  },

  // ==================== GOOGLE GEMINI (Direct API) ====================
  {
    id: 'gemini-2.5-pro',
    displayName: 'Gemini 2.5 Pro',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    capabilities: ['reasoning', 'code', 'long-context', 'analysis'],
    contextWindow: 2000000,
    costTier: 'medium',
    speedTier: 'balanced',
    tags: ['reasoning', 'long-context', 'flagship', 'google'],
    recommendedFor: ['exam', 'syllabus', 'document', 'presentation', 'bibliography'],
    description: 'Google\'s best reasoning model — 2M context, excellent for complex educational content',
  },
  {
    id: 'gemini-2.5-flash',
    displayName: 'Gemini 2.5 Flash',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    capabilities: ['speed', 'long-context', 'code', 'multimodal'],
    contextWindow: 1000000,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['speed', 'long-context', 'multimodal', 'default'],
    recommendedFor: ['worksheet', 'exercise', 'flowchart', 'mindmap', 'table', 'figure'],
    description: 'Default for EduTeX — fast, 1M context, great price/performance, multimodal',
  },
  {
    id: 'gemini-2.5-flash-lite',
    displayName: 'Gemini 2.5 Flash-Lite',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    capabilities: ['speed', 'long-context'],
    contextWindow: 1000000,
    costTier: 'free',
    speedTier: 'fast',
    tags: ['speed', 'free', 'google'],
    recommendedFor: ['exercise', 'mindmap', 'table'],
    description: 'Free tier — good for simple, high-volume tasks',
  },
  {
    id: 'gemini-1.5-pro',
    displayName: 'Gemini 1.5 Pro',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    capabilities: ['reasoning', 'long-context', 'multimodal', 'code'],
    contextWindow: 2000000,
    costTier: 'medium',
    speedTier: 'balanced',
    tags: ['reasoning', 'long-context', 'multimodal', 'legacy'],
    recommendedFor: ['document', 'syllabus', 'presentation', 'bibliography'],
    description: 'Previous generation — still excellent 2M context',
  },
  {
    id: 'gemini-1.5-flash',
    displayName: 'Gemini 1.5 Flash',
    provider: 'gemini',
    providerLabel: 'Google Gemini',
    capabilities: ['speed', 'long-context', 'multimodal'],
    contextWindow: 1000000,
    costTier: 'low',
    speedTier: 'fast',
    tags: ['speed', 'long-context', 'legacy'],
    recommendedFor: ['worksheet', 'exercise', 'mindmap', 'bibliography'],
    description: 'Previous generation Flash — fast and cheap',
  },
];

/**
 * Get models filtered by provider
 */
export function getModelsByProvider(provider: 'gemini' | 'openrouter' | 'nvidia'): ModelInfo[] {
  return MODEL_CATALOG.filter(m => m.provider === provider && !m.deprecated);
}

/**
 * Get models recommended for a specific task
 */
export function getModelsForTask(task: TaskType): ModelInfo[] {
  return MODEL_CATALOG
    .filter(m => m.recommendedFor.includes(task) && !m.deprecated)
    .sort((a, b) => {
      // Prioritize: recommended flag > speed > cost
      const aRec = a.tags.includes('flagship') ? 0 : 1;
      const bRec = b.tags.includes('flagship') ? 0 : 1;
      if (aRec !== bRec) return aRec - bRec;
      // Fast models first for generation tasks
      const speedOrder: Record<SpeedTier, number> = { fast: 0, balanced: 1, slow: 2 };
      return speedOrder[a.speedTier] - speedOrder[b.speedTier];
    });
}

/**
 * Get model by ID
 */
export function getModelById(id: string): ModelInfo | undefined {
  return MODEL_CATALOG.find(m => m.id === id);
}

/**
 * Get default model for a provider (first non-deprecated)
 */
export function getDefaultModelForProvider(provider: 'gemini' | 'openrouter' | 'nvidia'): ModelInfo | undefined {
  return getModelsByProvider(provider)[0];
}

/**
 * Search models by query (name, tags, capabilities)
 */
export function searchModels(query: string): ModelInfo[] {
  const q = query.toLowerCase().trim();
  if (!q) return MODEL_CATALOG.filter(m => !m.deprecated);

  return MODEL_CATALOG
    .filter(m => !m.deprecated && (
      m.displayName.toLowerCase().includes(q) ||
      m.id.toLowerCase().includes(q) ||
      m.tags.some(t => t.toLowerCase().includes(q)) ||
      m.capabilities.some(c => c.toLowerCase().includes(q)) ||
      m.providerLabel.toLowerCase().includes(q)
    ))
    .sort((a, b) => {
      // Exact name match first
      const aExact = a.displayName.toLowerCase() === q;
      const bExact = b.displayName.toLowerCase() === q;
      if (aExact !== bExact) return aExact ? -1 : 1;
      // Then starts with
      const aStarts = a.displayName.toLowerCase().startsWith(q);
      const bStarts = b.displayName.toLowerCase().startsWith(q);
      if (aStarts !== bStarts) return aStarts ? -1 : 1;
      // Then flagship
      const aFlag = a.tags.includes('flagship');
      const bFlag = b.tags.includes('flagship');
      if (aFlag !== bFlag) return aFlag ? -1 : 1;
      return 0;
    });
}