# Πλάνο: Επιλογή AI Model ανά Σελίδα (Per-Page Model Selection)

## 🎯 Στόχος
Επιτρέψω στον χρήστη να επιλέγει το AI model **καθώς βλέπει κάθε σελίδα**, χωρίς να πηγαίνει πίσω στις ρυθμίσεις. Όλα τα διαθέσιμα models (Gemini, OpenRouter, NVIDIA) πρέπει να είναι ενεργά και προσβάσιμα, ώστε να μπορεί να επιλέγει το βέλτιστο ανάλογα με το task.

---

## 📐 Αρχιτεκτονική Λύση

### 1. Επέκταση SettingsContext
Προσθήκη `pageModelOverrides` object που αποθηκεύει την προτίμηση model ανά route.

```typescript
// contexts/SettingsContext.tsx - προσθήκη στο AppSettings interface
interface AppSettings {
    // ... υπάρχοντα πεδία ...
    pageModelOverrides: Record<string, PageModelConfig>; // key = route path
}

interface PageModelConfig {
    provider: 'gemini' | 'openrouter' | 'nvidia';
    model: string;
    // optional: temperature, maxTokens, etc. για advanced users
}
```

### 2. Νέα Utility Function: `getEffectiveModelConfig(pagePath: string)`
Διαβάζει το override για τη συγκεκριμένη σελίδα, αλλιώς επιστρέφει τα global defaults.

```typescript
// lib/modelConfig.ts (νέο αρχείο)
import { useSettings } from '../contexts/SettingsContext';

export function getEffectiveModelConfig(pagePath: string): ModelConfig {
    const { settings } = useSettings(); // ή readSettings() για non-react contexts
    
    const override = settings.pageModelOverrides?.[pagePath];
    if (override) return override;
    
    // Fallback στα global defaults
    return {
        provider: settings.provider,
        model: settings[`${settings.provider}Model` as keyof AppSettings] as string,
    };
}
```

### 3. Τροποποίηση Service Layer
Όλες οι `generate*` functions στο `geminiService.ts` και `agentApiService.ts` να δέχονται optional `modelOverride` parameter.

```typescript
// services/geminiService.ts
export const generateExam = async (
    params: GenerationParams, 
    modelOverride?: ModelConfig
): Promise<Exam> => {
    const provider = modelOverride?.provider || getProvider();
    const model = modelOverride?.model || readSettings()[`${provider}Model`];
    // ... χρήση provider/model αντί για getProvider()
};
```

```typescript
// services/agentApiService.ts - apiCall function
async function apiCall<T>(endpoint: string, body: unknown, modelOverride?: ModelConfig): Promise<T> {
    const provider = modelOverride?.provider || (body as any)?.provider || getProvider();
    const model = modelOverride?.model;
    // Προσθήκη headers για model-specific routing στο backend
    if (model) headers['X-Model'] = model;
    // ...
}
```

---

## 🧩 UI Component: `ModelSelector`

### Χαρακτηριστικά
- **Compact mode** (για header/toolbar) & **Full mode** (για modal/drawer)
- Εμφανίζει **όλα τα διαθέσιμα models** με οπτικά cues (provider color, capabilities)
- **Search/filter** για πολλά models (OpenRouter έχει 200+)
- **Recent/Favorites** section
- **Task-based suggestions** (π.χ. "Καλύτερο για reasoning", "Γρήγορο/Φθηνό")
- Keyboard accessible, screen-reader friendly

### Design — Placement Strategy

| Σελίδα | Τοποθέτηση | Mode |
|--------|------------|------|
| ExamGenerator, WorksheetGenerator, ExerciseCreator | Header toolbar (δεξιά, πριν από το "Δημιουργία") | Compact |
| DocumentBuilder, PresentationCreator, FigureWizard, TableArchitect, PgfplotsSpecialist | Top bar του editor (επόμενο στο template selector) | Compact |
| FlowchartGenerator, MindmapGenerator | Header, δίπλα στο "Regenerate" | Compact |
| SyllabusNew, SyllabusImport, Curriculum, TemplateCurator | Toolbar πάνω στη λίστα/editor | Compact |
| Library, ExerciseBank, BibliographyManager | Δεν χρειάζεται (δεν κάνουν generation) | — |
| Dashboard, AgentHub | Δεν χρειάζεται | — |

### Visual Design (compact mode)

```
┌─────────────────────────────────────────────────────────────┐
│  ╭─────────────────────────────────────────────────────╮   │
│  │ 🤖  Model:  ▼  Nemotron 3 Ultra  (NVIDIA)  ⚡        │   │
│  ╰─────────────────────────────────────────────────────╯   │
└─────────────────────────────────────────────────────────────┘
```

**Dropdown expanded:**
```
┌─────────────────────────────────────────────────────────────┐
│  🔍  Search models...                    [🔖 Favorites]     │
├─────────────────────────────────────────────────────────────┤
│  💡 Suggested for this task:                                  │
│  ┌─ ⭐ Nemotron 3 Ultra      (NVIDIA)  Reasoning, Code  ──┐ │
│  ┌─ ⭐ Claude 3.5 Sonnet     (OpenRouter)  Analysis      ──┐ │
│  ┌─ ⚡ Gemini 2.5 Flash       (Gemini)    Speed, Cost     ──┐ │
├─────────────────────────────────────────────────────────────┤
│  🟢 NVIDIA NIM                                              │
│  ┌─ Nemotron 3 Ultra        550B  Reasoning/Code     ✓    │ │
│  ┌─ Nemotron 3 Super        120B  Balanced                 │ │
│  ┌─ Nemotron 3.5 Lightning       Speed/Reasoning          │ │
│  ┌─ Llama 3.1 405B          405B  General                 │ │
├─────────────────────────────────────────────────────────────┤
│  🟣 OpenRouter  (200+ models)                               │
│  ┌─ Claude 3.5 Sonnet          Analysis/Writing    ★      │ │
│  ┌─ GPT-4o                      Multimodal/Code      ★    │ │
│  ┌─ Llama 3.1 405B             Open/Reasoning              │ │
├─────────────────────────────────────────────────────────────┤
│  🔵 Google Gemini                                           │
│  ┌─ Gemini 2.5 Pro             Reasoning        (default) │ │
│  ┌─ Gemini 2.5 Flash           Speed/Cost        ✓        │ │
└─────────────────────────────────────────────────────────────┘
```

**Color coding per provider:**
- **NVIDIA**: Green (`text-emerald-600`, `bg-emerald-50`)
- **OpenRouter**: Purple (`text-violet-600`, `bg-violet-50`)
- **Gemini**: Blue (`text-sky-600`, `bg-sky-50`)

**Badges:**
- ✓ = Currently selected (global or page override)
- ★ = Recommended for current task type
- ⚡ = Fast/cheap
- 🧠 = Best reasoning
- 💰 = Cost-effective

---

## 🔧 Implementation Steps

### Phase 1: Core Infrastructure (1-2 ώρες)
1. [ ] Δημιουργία `lib/modelConfig.ts` με `getEffectiveModelConfig`, `setPageModelOverride`
2. [ ] Επέκταση `AppSettings` interface στο `SettingsContext.tsx`
3. [ ] Migration logic για existing settings (backwards compatible)
4. [ ] Τροποποίηση `geminiService.ts` & `agentApiService.ts` για `modelOverride` param

### Phase 2: ModelSelector Component (2-3 ώρες)
1. [ ] Δημιουργία `components/ui/ModelSelector.tsx`
2. [ ] Compact mode (trigger button + popover)
3. [ ] Full mode (για settings page αν θέλουμε)
4. [ ] Data: static model catalog με metadata (provider, capabilities, tags)
5. [ ] Search/filter, favorites (localStorage), recent
6. [ ] Task-based recommendations logic

### Phase 3: Integration σε Generator Pages (1-2 ώρες)
Για κάθε σελίδα που κάνει generation:
1. [ ] Import `ModelSelector` και `getEffectiveModelConfig`
2. [ ] Προσθήκη στο header/toolbar (compact mode)
3. [ ] Πέρασμα `modelOverride` στο `generateExam`, `generateExercises`, κ.λπ.
4. [ ] Test με διαφορετικά providers

**Σελίδες προς ενημέρωση:**
- `ExamGenerator.tsx`
- `WorksheetGenerator.tsx`
- `ExerciseCreator.tsx`
- `DocumentBuilder.tsx`
- `PresentationCreator.tsx`
- `FigureWizard.tsx`
- `TableArchitect.tsx`
- `PgfplotsSpecialist.tsx`
- `FlowchartGenerator.tsx`
- `MindmapGenerator.tsx`
- `SyllabusNew.tsx`
- `SyllabusImport.tsx`
- `TemplateCurator.tsx`
- `BibliographyManager.tsx` (αν κάνει generation)

### Phase 4: Polish & UX (1 ώρα)
1. [ ] Persist last used model per page (auto-save on change)
2. [ ] Keyboard navigation (Arrow keys, Enter, Escape)
3. [ ] Tooltips με capabilities/cost info
4. [ ] Loading states όταν.fetch models από API
5. [ ] Empty state handling (no API key configured for provider)
6. [ ] Mobile responsive (full-screen drawer σε mobile)

---

## 📦 Model Catalog Data Structure

```typescript
// lib/modelCatalog.ts
export interface ModelInfo {
    id: string;                    // e.g. "nvidia/nemotron-3-ultra-550b-a55b"
    displayName: string;           // "Nemotron 3 Ultra"
    provider: 'gemini' | 'openrouter' | 'nvidia';
    providerLabel: string;         // "NVIDIA NIM"
    capabilities: ModelCapability[];
    contextWindow: number;         // 128000, 200000, etc.
    costTier: 'free' | 'low' | 'medium' | 'high' | 'premium';
    speedTier: 'fast' | 'balanced' | 'slow';
    tags: string[];                // ['reasoning', 'code', 'multimodal', 'analysis']
    recommendedFor: TaskType[];    // ['exam', 'worksheet', 'flowchart', 'document', 'code']
    deprecated?: boolean;
}

export type ModelCapability = 
    | 'reasoning' | 'code' | 'multimodal' | 'analysis' 
    | 'creative' | 'speed' | 'long-context' | 'function-calling';

export type TaskType = 
    | 'exam' | 'worksheet' | 'exercise' | 'flowchart' 
    | 'mindmap' | 'document' | 'presentation' | 'figure' 
    | 'table' | 'pgfplots' | 'bibliography' | 'syllabus';
```

**Παράδειγμα entries:**
```typescript
export const MODEL_CATALOG: ModelInfo[] = [
    // NVIDIA
    { id: 'nvidia/nemotron-3-ultra-550b-a55b', displayName: 'Nemotron 3 Ultra', provider: 'nvidia', providerLabel: 'NVIDIA NIM', capabilities: ['reasoning', 'code', 'analysis'], contextWindow: 128000, costTier: 'medium', speedTier: 'balanced', tags: ['reasoning', 'code'], recommendedFor: ['exam', 'worksheet', 'flowchart', 'document', 'code'] },
    { id: 'nvidia/nemotron-3.5-lightning', displayName: 'Nemotron 3.5 Lightning', provider: 'nvidia', providerLabel: 'NVIDIA NIM', capabilities: ['speed', 'reasoning'], contextWindow: 128000, costTier: 'low', speedTier: 'fast', tags: ['speed'], recommendedFor: ['exercise', 'worksheet'] },
    
    // OpenRouter (curated top models)
    { id: 'anthropic/claude-3.5-sonnet', displayName: 'Claude 3.5 Sonnet', provider: 'openrouter', providerLabel: 'OpenRouter', capabilities: ['reasoning', 'code', 'analysis', 'creative'], contextWindow: 200000, costTier: 'high', speedTier: 'balanced', tags: ['reasoning', 'analysis', 'writing'], recommendedFor: ['exam', 'document', 'flowchart', 'syllabus'] },
    { id: 'openai/gpt-4o', displayName: 'GPT-4o', provider: 'openrouter', providerLabel: 'OpenRouter', capabilities: ['multimodal', 'code', 'reasoning'], contextWindow: 128000, costTier: 'high', speedTier: 'balanced', tags: ['multimodal', 'code'], recommendedFor: ['figure', 'presentation', 'document'] },
    { id: 'google/gemini-2.0-flash-exp', displayName: 'Gemini 2.0 Flash', provider: 'openrouter', providerLabel: 'OpenRouter', capabilities: ['speed', 'long-context', 'multimodal'], contextWindow: 1000000, costTier: 'low', speedTier: 'fast', tags: ['speed', 'long-context'], recommendedFor: ['worksheet', 'exercise', 'syllabus'] },
    
    // Gemini Direct
    { id: 'gemini-2.5-pro', displayName: 'Gemini 2.5 Pro', provider: 'gemini', providerLabel: 'Google Gemini', capabilities: ['reasoning', 'code', 'long-context'], contextWindow: 2000000, costTier: 'medium', speedTier: 'balanced', tags: ['reasoning', 'long-context'], recommendedFor: ['exam', 'syllabus', 'document'] },
    { id: 'gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', provider: 'gemini', providerLabel: 'Google Gemini', capabilities: ['speed', 'long-context'], contextWindow: 1000000, costTier: 'low', speedTier: 'fast', tags: ['speed'], recommendedFor: ['worksheet', 'exercise'] },
];
```

---

## 🎨 UX Details & Edge Cases

### 1. No API Key Configured
- Models για providers χωρίς API key → **disabled, με tooltip**: "Προσθέστε API key στις ρυθμίσεις για να χρησιμοποιήσετε αυτό το model"
- Show inline link: "[Πρόσθεσε OpenRouter Key](settings?section=api)"

### 2. Backend vs Direct API
- Αν το model χρησιμοποιεί backend (NVIDIA/Gemini + backend online) → badge "🤖 Agent Pipeline"
- Αν χρησιμοποιεί direct API → badge "⚡ Direct API"
- Tooltip εξηγεί τη διαφορά

### 3. Persistence Strategy
- **Page overrides**: Αποθηκεύονται στο `pageModelOverrides` στο localStorage (μέσω SettingsContext)
- **Recent models**: Top 5 हाल ही에 χρησιμοποιημένα, αποθηκεύονται σε ξεχωριστό key `edutex-recent-models`
- **Favorites**: User-clicked ⭐, αποθηκεύονται σε `edutex-favorite-models`

### 4. Keyboard Navigation
```
Tab → Focus ModelSelector trigger
Enter/Space → Open dropdown
↑/↓ → Navigate options
Enter → Select
Escape → Close
/ → Focus search (when open)
```

### 5. Mobile Behavior
- Compact mode → full-screen bottom sheet/drawer
- Search auto-focused
- Swipe down to dismiss

---

## 🔄 Migration Path για Υπάρχοντες Χρήστες

1. **Χωρίς breaking changes**: Το `provider` και `geminiModel`/`openrouterModel`/`nvidiaModel` παραμένουν τα global defaults
2. **Πρώτη φορά που ανοίγει generator page**: Εμφανίζεται subtle toast: *"Μπορείτε τώρα να επιλέγετε model ανά σελίδα από το μενού 🤖 στην κορυφή"*
3. **Settings page**: Νέα καρτέλα "Page Model Defaults" για bulk management (optional, v2)

---

## 📊 Success Metrics

- **Adoption**: % sessions που αλλάζουν model τουλάχιστον 1 φορά
- **Task-model fit**:.users που επιλέγουν "reasoning" models για exams, "speed" για worksheets
- **Reduced settings visits**: Μείωση visits στο Settings > API section κατά >50%
- **Error rate**: Μειωμένα errors από λανθασμένο provider selection

---

## 🚀 Future Enhancements (v2+)

1. **Per-agent model selection**: Διαφορετικό model για Prerequisite Checker vs Exercise Generator vs Solution Writer
2. **Model routing rules**: "Για exams > 5 ερωτήσεις → χρησιμοποιάω Gemini 2.5 Pro, αλλιώς Flash"
3. **Cost tracking**: Εμφάνιση estimated cost_per_generation δίπλα στο model
4. **Benchmark comparison**: Side-by-side output comparison για το ίδιο prompt
5. **Team/shared presets**: Organization-level model preferences

---

## 📁 Files to Create/Modify

### New Files
- `lib/modelConfig.ts` — Core logic για effective model resolution
- `lib/modelCatalog.ts` — Static catalog με metadata
- `components/ui/ModelSelector.tsx` — Το κύριο UI component
- `components/ui/ModelSelectorPopover.tsx` — Popover content (extracted για reuse)

### Modified Files
- `contexts/SettingsContext.tsx` — Add `pageModelOverrides` to state & persistence
- `services/geminiService.ts` — Accept `modelOverride` in all `generate*` functions
- `services/agentApiService.ts` — Pass model via headers/body to backend
- **14 generator pages** — Integrate `ModelSelector` in header, pass override to service calls

---

## ⏱️ Estimated Effort

| Phase | Effort |
|-------|--------|
| Core Infrastructure | ~2h |
| ModelSelector Component | ~3h |
| Page Integrations (14 pages × ~15min) | ~3.5h |
| Polish, Testing, Edge Cases | ~2h |
| **Total** | **~10.5h** |

---

## ✅ Definition of Done

- [ ] User μπορεί να βλέπει το τρέχον model στην κορυφή κάθε generator page
- [ ] Κλικ ανοίγει dropdown με **όλα** τα models (3 providers)
- [ ] Models φαίνονται grouped by provider με color coding
- [ ] Search/filter δουλεύει για OpenRouter (200+ models)
- [ ] Επιλογή model αποθηκεύεται **μόνο για αυτή τη σελίδα**
- [ ] Επιστροφή στο global default αν ξεσεκλέψει το override
- [ ] Disabled state για providers χωρίς API key με helpful tooltip
- [ ] Keyboard accessible, mobile responsive
- [ ] Zero breaking changes για existing users
- [ ] TypeScript strict mode clean