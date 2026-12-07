import React, { useState, useEffect, useMemo, useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    Settings as SettingsIcon,
    Key,
    Palette,
    Server,
    Eye,
    EyeOff,
    RefreshCw,
    RotateCcw,
    Search,
    X,
    Sun,
    Monitor,
    Circle,
    Layers,
    Sliders,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Button, Input, Label, Select } from '../components/ui';
import { checkBackendHealth } from '../services/agentApiService';
import { AGENT_REGISTRY } from '../services/agentRegistry';
import { useSettings, AppSettings } from '../contexts/SettingsContext';
import { useToast } from '../components/Toast';
import { cn } from '../lib/utils';
import { SettingsSidebar } from '../components/ui/SettingsSidebar';
import { SettingsMobileNav } from '../components/ui/SettingsMobileNav';

const DARK_THEMES = [
    {
        value: 'dark-standard',
        label: 'Κλασικό',
        desc: 'Ουδέτερη σκούρα επιφάνεια',
        icon: Circle,
        color: 'text-muted-foreground',
    },
    {
        value: 'dark-brand',
        label: 'Έμφαση',
        desc: 'Σκούρο φόντο με τόνο μάρκας',
        icon: Layers,
        color: 'text-sky-600 dark:text-sky-400',
    },
    {
        value: 'dark-hybrid',
        label: 'Υβριδικό',
        desc: 'Ουδέτερο φόντο, ήπιοι τόνοι',
        icon: Sliders,
        color: 'text-emerald-600 dark:text-emerald-400',
    },
] as const;

const SETTINGS_SECTIONS = [
    {
        id: 'api',
        label: 'API και Μοντέλα',
        icon: <Key className="w-4 h-4" />,
        description: 'Πάροχος AI, κλειδιά API και μοντέλα',
    },
    {
        id: 'backend',
        label: 'Τοπικός Server',
        icon: <Server className="w-4 h-4" />,
        description: 'Διεύθυνση backend και κατάσταση σύνδεσης',
    },
    {
        id: 'appearance',
        label: 'Εμφάνιση',
        icon: <Palette className="w-4 h-4" />,
        description: 'Φωτεινό ή σκούρο θέμα',
    },
    {
        id: 'defaults',
        label: 'Προεπιλογές',
        icon: <SettingsIcon className="w-4 h-4" />,
        description: 'Βαθμίδα, δυσκολία και αυτοματισμοί',
    },
] as const;

type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id'];

interface SectionProps {
    settings: AppSettings;
    updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

function APISection({ settings, updateSetting }: SectionProps) {
    const idPrefix = useId();
    const [showGeminiKey, setShowGeminiKey] = useState(false);
    const [showOpenaiKey, setShowOpenaiKey] = useState(false);
    const [showOpenrouterKey, setShowOpenrouterKey] = useState(false);
    const [showNvidiaKey, setShowNvidiaKey] = useState(false);
    const [availableModels, setAvailableModels] = useState<string[]>([]);
    const [loadingModels, setLoadingModels] = useState(false);
    const [openrouterModels, setOpenrouterModels] = useState<string[]>([]);
    const [loadingOpenrouterModels, setLoadingOpenrouterModels] = useState(false);
    const [openrouterSearch, setOpenrouterSearch] = useState('');

    const filteredOpenrouterModels = useMemo(() => {
        if (!openrouterSearch.trim()) return openrouterModels;
        const q = openrouterSearch.toLowerCase();
        return openrouterModels.filter(m => m.toLowerCase().includes(q));
    }, [openrouterModels, openrouterSearch]);

    useEffect(() => {
        if (!settings.geminiApiKey) {
            setAvailableModels([]);
            return;
        }
        let cancelled = false;
        setLoadingModels(true);
        import('../services/geminiService')
            .then(mod => mod.listAvailableModels())
            .then(models => {
                if (cancelled) return;
                const unique = models.filter(m => !['gemini-2.5-flash', 'gemini-2.5-pro'].includes(m));
                setAvailableModels(unique);
            })
            .catch(() => {
                if (!cancelled) setAvailableModels([]);
            })
            .finally(() => {
                if (!cancelled) setLoadingModels(false);
            });
        return () => {
            cancelled = true;
        };
    }, [settings.geminiApiKey]);

    useEffect(() => {
        if (!settings.openrouterApiKey) {
            setOpenrouterModels([]);
            return;
        }
        let cancelled = false;
        setLoadingOpenrouterModels(true);
        fetch('https://openrouter.ai/api/v1/models', {
            headers: { Authorization: `Bearer ${settings.openrouterApiKey}` },
        })
            .then(res => res.json())
            .then(data => {
                if (!cancelled && data.data) {
                    setOpenrouterModels(data.data.map((m: { id: string }) => m.id));
                }
            })
            .catch(() => {
                if (!cancelled) setOpenrouterModels([]);
            })
            .finally(() => {
                if (!cancelled) setLoadingOpenrouterModels(false);
            });
        return () => {
            cancelled = true;
        };
    }, [settings.openrouterApiKey]);

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-md bg-primary/10 text-primary">
                        <Key className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                        <CardTitle className="text-lg">API και Μοντέλα</CardTitle>
                        <CardDescription>Προεπιλεγμένος πάροχος AI, κλειδιά API και μοντέλα</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="space-y-2">
                    <Label htmlFor={`${idPrefix}-provider`}>Πάροχος AI</Label>
                    <Select
                        id={`${idPrefix}-provider`}
                        value={settings.provider}
                        onChange={(e) => updateSetting('provider', e.target.value as AppSettings['provider'])}
                    >
                        <option value="gemini">Google Gemini (τοπικός server ή άμεσο API)</option>
                        <option value="openrouter">OpenRouter (Claude, GPT, Llama)</option>
                        <option value="nvidia">NVIDIA NIM (Nemotron, Llama)</option>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                        {settings.provider === 'openrouter'
                            ? 'Οι δημιουργίες θα χρησιμοποιούν το κλειδί OpenRouter και το επιλεγμένο μοντέλο.'
                            : settings.provider === 'nvidia'
                                ? 'Οι δημιουργίες θα χρησιμοποιούν το κλειδί NVIDIA NIM και το επιλεγμένο μοντέλο.'
                                : 'Οι δημιουργίες θα χρησιμοποιούν τον τοπικό server Python ή το Gemini API όταν ο server είναι εκτός σύνδεσης.'}
                    </p>
                </div>

                {/* Gemini */}
                <div className="space-y-4 pt-4 border-t border-border">
                    <div className="space-y-2">
                        <Label htmlFor={`${idPrefix}-gemini-key`}>Κλειδί API Gemini</Label>
                        <div className="relative">
                            <Input
                                id={`${idPrefix}-gemini-key`}
                                type={showGeminiKey ? 'text' : 'password'}
                                placeholder="AIza..."
                                value={settings.geminiApiKey}
                                onChange={(e) => updateSetting('geminiApiKey', e.target.value)}
                                className="pr-10"
                                autoComplete="off"
                            />
                            <button
                                type="button"
                                onClick={() => setShowGeminiKey(!showGeminiKey)}
                                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center rounded text-muted-foreground hover:text-foreground"
                                aria-label={showGeminiKey ? 'Απόκρυψη κλειδιού API Gemini' : 'Εμφάνιση κλειδιού API Gemini'}
                                aria-pressed={showGeminiKey}
                            >
                                {showGeminiKey ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                            </button>
                        </div>

                        <div className="pt-2 space-y-1.5">
                            <Label htmlFor={`${idPrefix}-gemini-model`}>Μοντέλο Gemini</Label>
                            <Select
                                id={`${idPrefix}-gemini-model`}
                                value={settings.geminiModel}
                                onChange={(e) => updateSetting('geminiModel', e.target.value)}
                                disabled={!settings.geminiApiKey}
                            >
                                <option value="gemini-2.5-flash">gemini-2.5-flash (Προεπιλογή)</option>
                                <option value="gemini-2.5-pro">gemini-2.5-pro (Σύνθετος συλλογισμός)</option>
                                {availableModels.map(m => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </Select>
                            <p className="text-xs text-muted-foreground">
                                {loadingModels ? 'Φόρτωση μοντέλων...' : 'Επιλέξτε το μοντέλο Gemini για παραγωγή.'}
                            </p>
                        </div>

                        <p className="text-xs text-muted-foreground">
                            Έκδοση κλειδιού από το{' '}
                            <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                                Google AI Studio
                            </a>.
                        </p>
                    </div>
                </div>

                {/* OpenAI */}
                <div className="space-y-4 pt-4 border-t border-border">
                    <div className="space-y-2">
                        <Label htmlFor={`${idPrefix}-openai-key`}>
                            Κλειδί API OpenAI <span className="text-muted-foreground text-xs font-normal">(προαιρετικό)</span>
                        </Label>
                        <div className="relative">
                            <Input
                                id={`${idPrefix}-openai-key`}
                                type={showOpenaiKey ? 'text' : 'password'}
                                placeholder="sk-..."
                                value={settings.openaiApiKey}
                                onChange={(e) => updateSetting('openaiApiKey', e.target.value)}
                                className="pr-10"
                                autoComplete="off"
                            />
                            <button
                                type="button"
                                onClick={() => setShowOpenaiKey(!showOpenaiKey)}
                                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center rounded text-muted-foreground hover:text-foreground"
                                aria-label={showOpenaiKey ? 'Απόκρυψη κλειδιού API OpenAI' : 'Εμφάνιση κλειδιού API OpenAI'}
                                aria-pressed={showOpenaiKey}
                            >
                                {showOpenaiKey ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                            </button>
                        </div>
                    </div>
                </div>

                {/* OpenRouter */}
                <div className="space-y-4 pt-4 border-t border-border">
                    <div className="space-y-2">
                        <Label htmlFor={`${idPrefix}-openrouter-key`}>
                            Κλειδί API OpenRouter <span className="text-muted-foreground text-xs font-normal">(προαιρετικό)</span>
                        </Label>
                        <div className="relative">
                            <Input
                                id={`${idPrefix}-openrouter-key`}
                                type={showOpenrouterKey ? 'text' : 'password'}
                                placeholder="sk-or-v1-..."
                                value={settings.openrouterApiKey}
                                onChange={(e) => updateSetting('openrouterApiKey', e.target.value)}
                                className="pr-10"
                                autoComplete="off"
                            />
                            <button
                                type="button"
                                onClick={() => setShowOpenrouterKey(!showOpenrouterKey)}
                                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center rounded text-muted-foreground hover:text-foreground"
                                aria-label={showOpenrouterKey ? 'Απόκρυψη κλειδιού API OpenRouter' : 'Εμφάνιση κλειδιού API OpenRouter'}
                                aria-pressed={showOpenrouterKey}
                            >
                                {showOpenrouterKey ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                            </button>
                        </div>

                        <div className="pt-2 space-y-2">
                            <Label htmlFor={`${idPrefix}-openrouter-search`}>Μοντέλο OpenRouter</Label>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" aria-hidden="true" />
                                <Input
                                    id={`${idPrefix}-openrouter-search`}
                                    type="search"
                                    placeholder="Αναζήτηση μοντέλου (π.χ. claude, gpt, llama)"
                                    value={openrouterSearch}
                                    onChange={(e) => setOpenrouterSearch(e.target.value)}
                                    className="pl-10 pr-10"
                                />
                                {openrouterSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setOpenrouterSearch('')}
                                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center rounded text-muted-foreground hover:text-foreground"
                                        aria-label="Καθαρισμός αναζήτησης"
                                    >
                                        <X className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                )}
                            </div>

                            <Select
                                id={`${idPrefix}-openrouter-model`}
                                aria-label="Επιλογή μοντέλου OpenRouter"
                                value={settings.openrouterModel}
                                onChange={(e) => updateSetting('openrouterModel', e.target.value)}
                                disabled={!settings.openrouterApiKey}
                            >
                                <option value="anthropic/claude-3.5-sonnet">Claude 3.5 Sonnet (Anthropic)</option>
                                <option value="anthropic/claude-3.5-haiku">Claude 3.5 Haiku (Anthropic)</option>
                                <option value="openai/gpt-4o">GPT-4o (OpenAI)</option>
                                <option value="openai/gpt-4o-mini">GPT-4o Mini (OpenAI)</option>
                                <option value="google/gemini-2.0-flash-exp">Gemini 2.0 Flash (Google)</option>
                                <option value="meta-llama/llama-3.1-405b-instruct">Llama 3.1 405B (Meta)</option>
                                <option value="mistralai/mistral-large-2411">Mistral Large (Mistral AI)</option>
                                {filteredOpenrouterModels.map(m => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </Select>
                            <p className="text-xs text-muted-foreground">
                                {loadingOpenrouterModels
                                    ? 'Φόρτωση μοντέλων...'
                                    : filteredOpenrouterModels.length !== openrouterModels.length
                                        ? `Εμφανίζονται ${filteredOpenrouterModels.length} από ${openrouterModels.length} μοντέλα.`
                                        : 'Επιλέξτε το μοντέλο OpenRouter για παραγωγή.'}
                            </p>
                        </div>

                        <p className="text-xs text-muted-foreground">
                            Έκδοση κλειδιού από το{' '}
                            <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                                OpenRouter
                            </a>.
                        </p>
                    </div>
                </div>

                {/* NVIDIA NIM */}
                <div className="space-y-4 pt-4 border-t border-border">
                    <div className="space-y-2">
                        <Label htmlFor={`${idPrefix}-nvidia-key`}>
                            Κλειδί API NVIDIA NIM <span className="text-muted-foreground text-xs font-normal">(προαιρετικό)</span>
                        </Label>
                        <div className="relative">
                            <Input
                                id={`${idPrefix}-nvidia-key`}
                                type={showNvidiaKey ? 'text' : 'password'}
                                placeholder="nvapi-..."
                                value={settings.nvidiaApiKey}
                                onChange={(e) => updateSetting('nvidiaApiKey', e.target.value)}
                                className="pr-10"
                                autoComplete="off"
                            />
                            <button
                                type="button"
                                onClick={() => setShowNvidiaKey(!showNvidiaKey)}
                                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center rounded text-muted-foreground hover:text-foreground"
                                aria-label={showNvidiaKey ? 'Απόκρυψη κλειδιού API NVIDIA' : 'Εμφάνιση κλειδιού API NVIDIA'}
                                aria-pressed={showNvidiaKey}
                            >
                                {showNvidiaKey ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                            </button>
                        </div>

                        <div className="pt-2 space-y-1.5">
                            <Label htmlFor={`${idPrefix}-nvidia-model`}>Μοντέλο NVIDIA NIM</Label>
                            <Select
                                id={`${idPrefix}-nvidia-model`}
                                value={settings.nvidiaModel}
                                onChange={(e) => updateSetting('nvidiaModel', e.target.value)}
                                disabled={!settings.nvidiaApiKey}
                            >
                                <option value="nvidia/nemotron-3-ultra-550b-a55b">Nemotron 3 Ultra (550B)</option>
                                <option value="nvidia/nemotron-3-super-120b-a12b">Nemotron 3 Super (120B)</option>
                                <option value="nvidia/nemotron-3-nano-30b-a3b">Nemotron 3 Nano (30B)</option>
                                <option value="nvidia/nemotron-3.5-super-vl">Nemotron 3.5 Super VL</option>
                                <option value="nvidia/nemotron-3.5-lightning">Nemotron 3.5 Lightning</option>
                                <option value="nvidia/nemotron-4-340b-instruct">Nemotron 4 340B Instruct</option>
                                <option value="meta-llama/llama-3.1-405b-instruct">Llama 3.1 405B (Meta)</option>
                                <option value="meta-llama/llama-3.3-70b-instruct">Llama 3.3 70B (Meta)</option>
                                <option value="mistralai/mistral-large">Mistral Large</option>
                                <option value="google/gemma-2-27b-it">Gemma 2 27B (Google)</option>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                                Επιλέξτε το μοντέλο NVIDIA NIM για παραγωγή.
                            </p>
                        </div>

                        <p className="text-xs text-muted-foreground">
                            Έκδοση κλειδιού από το{' '}
                            <a href="https://build.nvidia.com/explore/discover" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                                NVIDIA Build
                            </a>.
                        </p>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

function BackendSection({ settings, updateSetting }: SectionProps) {
    const backendUrlId = useId();
    const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');

    useEffect(() => {
        checkBackendHealth().then(online => setBackendStatus(online ? 'online' : 'offline'));
    }, []);

    const checkBackend = () => {
        setBackendStatus('checking');
        checkBackendHealth().then(online => setBackendStatus(online ? 'online' : 'offline'));
    };

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-md bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                        <Server className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                        <CardTitle className="text-lg">Τοπικός Server</CardTitle>
                        <CardDescription>Τοπικός server Python (FastAPI) για {AGENT_REGISTRY.length} εργαλεία</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor={backendUrlId}>Διεύθυνση Server</Label>
                    <Input
                        id={backendUrlId}
                        placeholder="http://localhost:8000"
                        value={settings.backendUrl}
                        onChange={(e) => updateSetting('backendUrl', e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                    <div
                        role="status"
                        className={cn(
                            'flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium',
                            backendStatus === 'online' && 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
                            backendStatus === 'offline' && 'bg-red-500/10 text-red-700 dark:text-red-400',
                            backendStatus === 'checking' && 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                        )}
                    >
                        <span
                            aria-hidden="true"
                            className={cn(
                                'w-2 h-2 rounded-md',
                                backendStatus === 'online' && 'bg-emerald-500',
                                backendStatus === 'offline' && 'bg-red-500',
                                backendStatus === 'checking' && 'bg-amber-500'
                            )}
                        />
                        {backendStatus === 'online'
                            ? 'Συνδεδεμένος'
                            : backendStatus === 'offline'
                                ? 'Εκτός σύνδεσης (χρήση άμεσου API)'
                                : 'Έλεγχος σύνδεσης...'}
                    </div>
                    <Button variant="outline" size="sm" onClick={checkBackend} disabled={backendStatus === 'checking'} className="gap-1.5 text-xs">
                        <RefreshCw className={cn('w-4 h-4', backendStatus === 'checking' && 'animate-spin')} aria-hidden="true" />
                        Έλεγχος
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}

function AppearanceSection({ settings, updateSetting }: SectionProps) {
    return (
        <Card>
            <CardHeader>
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400">
                        <Palette className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                        <CardTitle className="text-lg">Εμφάνιση</CardTitle>
                        <CardDescription>Επιλέξτε θέμα φωτεινότητας. Οι αλλαγές εφαρμόζονται αμέσως.</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                <fieldset className="space-y-3">
                    <legend className="text-sm font-medium">Θέμα</legend>

                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Φωτεινό θέμα ή θέμα συστήματος">
                        {(['light', 'system'] as const).map(t => (
                            <label
                                key={t}
                                className={cn(
                                    'flex min-h-11 items-center justify-center gap-2 p-3 rounded-md border text-sm font-medium transition-colors text-center cursor-pointer focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
                                    settings.theme === t
                                        ? 'border-primary bg-primary/10 text-primary'
                                        : 'border-border bg-secondary/30 text-muted-foreground hover:text-foreground hover:border-primary/50'
                                )}
                            >
                                <input
                                    type="radio"
                                    name="theme"
                                    value={t}
                                    checked={settings.theme === t}
                                    onChange={() => updateSetting('theme', t)}
                                    className="sr-only"
                                />
                                {t === 'light' && <Sun className="w-4 h-4" aria-hidden="true" />}
                                {t === 'system' && <Monitor className="w-4 h-4" aria-hidden="true" />}
                                <span>{t === 'light' ? 'Φωτεινό' : 'Συστήματος'}</span>
                            </label>
                        ))}
                    </div>

                    <div className="space-y-2 pt-1">
                        <p className="text-xs text-muted-foreground font-medium">Σκούρες παραλλαγές</p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Σκούρο θέμα">
                            {DARK_THEMES.map(t => (
                                <label
                                    key={t.value}
                                    className={cn(
                                        'flex flex-col items-center justify-center gap-1 p-3 rounded-md border text-xs transition-colors text-center cursor-pointer min-h-11 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
                                        settings.theme === t.value
                                            ? 'border-primary bg-primary/10 text-primary'
                                            : 'border-border bg-secondary/30 text-muted-foreground hover:text-foreground hover:border-primary/50'
                                    )}
                                >
                                    <input
                                        type="radio"
                                        name="theme"
                                        value={t.value}
                                        checked={settings.theme === t.value}
                                        onChange={() => updateSetting('theme', t.value)}
                                        className="sr-only"
                                    />
                                    <t.icon className={cn('w-4 h-4 mb-0.5', t.color)} aria-hidden="true" />
                                    <span className="font-medium text-sm">{t.label}</span>
                                    <span className="text-xs text-muted-foreground">{t.desc}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                </fieldset>

                <div className="pt-4 border-t border-border">
                    <div className="flex items-center justify-between gap-4 p-3 rounded-md border border-border bg-secondary/20">
                        <div>
                            <p className="text-sm font-medium">Γλώσσα διεπαφής</p>
                            <p className="text-xs text-muted-foreground">Όλες οι ενότητες της εφαρμογής προβάλλονται στα Ελληνικά.</p>
                        </div>
                        <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-secondary text-secondary-foreground shrink-0">
                            Ελληνικά
                        </span>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

function DefaultsSection({ settings, updateSetting }: SectionProps) {
    const idPrefix = useId();
    const toggles: { key: 'autoSave' | 'showSolutions' | 'enableTimeCal'; label: string; desc: string }[] = [
        { key: 'autoSave', label: 'Αυτόματη αποθήκευση', desc: 'Αποθήκευση στη βιβλιοθήκη μετά τη δημιουργία' },
        { key: 'showSolutions', label: 'Εμφάνιση λύσεων', desc: 'Προεπιλογή εμφάνισης λύσεων στα νέα φυλλάδια' },
        { key: 'enableTimeCal', label: 'Εκτίμηση χρόνου', desc: 'Αυτόματος υπολογισμός χρόνου ανά άσκηση' },
    ];

    return (
        <Card>
            <CardHeader>
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-md bg-primary/10 text-primary">
                        <SettingsIcon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                        <CardTitle className="text-lg">Προεπιλογές</CardTitle>
                        <CardDescription>Προεπιλεγμένη βαθμίδα, δυσκολία και επιλογές παραγωγής</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor={`${idPrefix}-grade`}>Βαθμίδα</Label>
                        <Select
                            id={`${idPrefix}-grade`}
                            value={settings.defaultGradeLevel}
                            onChange={(e) => updateSetting('defaultGradeLevel', e.target.value)}
                        >
                            <option value="Α' Γυμνασίου">Α' Γυμνασίου</option>
                            <option value="Β' Γυμνασίου">Β' Γυμνασίου</option>
                            <option value="Γ' Γυμνασίου">Γ' Γυμνασίου</option>
                            <option value="Α' Λυκείου">Α' Λυκείου</option>
                            <option value="Β' Λυκείου">Β' Λυκείου</option>
                            <option value="Γ' Λυκείου">Γ' Λυκείου</option>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor={`${idPrefix}-difficulty`}>Δυσκολία</Label>
                        <Select
                            id={`${idPrefix}-difficulty`}
                            value={settings.defaultDifficulty}
                            onChange={(e) => updateSetting('defaultDifficulty', e.target.value as AppSettings['defaultDifficulty'])}
                        >
                            <option value="easy">Εύκολο</option>
                            <option value="medium">Μέτριο</option>
                            <option value="hard">Δύσκολο</option>
                        </Select>
                    </div>
                </div>

                <div className="space-y-2.5 pt-4 border-t border-border">
                    {toggles.map(toggle => {
                        const labelId = `${idPrefix}-${toggle.key}-label`;
                        const descId = `${idPrefix}-${toggle.key}-desc`;
                        const isChecked = settings[toggle.key];
                        return (
                            <div key={toggle.key} className="flex items-center justify-between gap-4 p-3 rounded-md border border-border bg-secondary/20">
                                <div>
                                    <p id={labelId} className="text-sm font-medium">{toggle.label}</p>
                                    <p id={descId} className="text-xs text-muted-foreground">{toggle.desc}</p>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={isChecked}
                                    aria-labelledby={labelId}
                                    aria-describedby={descId}
                                    onClick={() => updateSetting(toggle.key, !isChecked)}
                                    className={cn(
                                        'relative inline-flex items-center shrink-0 w-11 h-6 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                                        isChecked ? 'bg-primary' : 'bg-secondary border border-border'
                                    )}
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'inline-block w-5 h-5 rounded-md bg-white shadow-sm transition-transform duration-150',
                                            isChecked ? 'translate-x-[22px]' : 'translate-x-0.5'
                                        )}
                                    />
                                </button>
                            </div>
                        );
                    })}
                </div>
            </CardContent>
        </Card>
    );
}

const Settings: React.FC = () => {
    const { settings, updateSetting, resetSettings } = useSettings();
    const { toast } = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const [confirmReset, setConfirmReset] = useState(false);

    const requestedSection = searchParams.get('section');
    const isValidSection = (val: string | null): val is SettingsSectionId =>
        SETTINGS_SECTIONS.some(s => s.id === val);

    const [activeSection, setActiveSection] = useState<SettingsSectionId>(
        isValidSection(requestedSection) ? requestedSection : SETTINGS_SECTIONS[0].id
    );

    useEffect(() => {
        if (isValidSection(requestedSection)) {
            setActiveSection(requestedSection);
        }
    }, [requestedSection]);

    const handleSelectSection = (id: string) => {
        if (!isValidSection(id)) return;
        setActiveSection(id);
        setSearchParams({ section: id }, { replace: true });
    };

    const handleResetConfirm = () => {
        resetSettings();
        setConfirmReset(false);
        toast('Οι ρυθμίσεις επαναφέρθηκαν στις προεπιλογές.', 'info');
    };

    const renderSection = () => {
        switch (activeSection) {
            case 'api':
                return <APISection settings={settings} updateSetting={updateSetting} />;
            case 'backend':
                return <BackendSection settings={settings} updateSetting={updateSetting} />;
            case 'appearance':
                return <AppearanceSection settings={settings} updateSetting={updateSetting} />;
            case 'defaults':
                return <DefaultsSection settings={settings} updateSetting={updateSetting} />;
            default:
                return <APISection settings={settings} updateSetting={updateSetting} />;
        }
    };

    return (
        <div className="p-6 lg:p-8 max-w-[1200px] mx-auto">
            {/* Header */}
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6 lg:mb-8">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-medium tracking-tight">Ρυθμίσεις</h1>
                    <p className="text-sm text-muted-foreground mt-1">Οι αλλαγές αποθηκεύονται αυτόματα τοπικά.</p>
                </div>
                {confirmReset ? (
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Επαναφορά όλων;</span>
                        <Button variant="destructive" size="sm" onClick={handleResetConfirm}>
                            Επιβεβαίωση
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setConfirmReset(false)}>
                            Ακύρωση
                        </Button>
                    </div>
                ) : (
                    <Button variant="outline" size="sm" onClick={() => setConfirmReset(true)} className="gap-2 self-start sm:self-auto">
                        <RotateCcw className="w-4 h-4" aria-hidden="true" /> Επαναφορά
                    </Button>
                )}
            </header>

            <SettingsMobileNav
                items={SETTINGS_SECTIONS}
                activeId={activeSection}
                onSelect={handleSelectSection}
            />

            <div className="flex gap-8">
                <SettingsSidebar
                    items={SETTINGS_SECTIONS}
                    activeId={activeSection}
                    onSelect={handleSelectSection}
                />

                <div className="flex-1 min-w-0 lg:max-w-[700px]">
                    {renderSection()}
                </div>
            </div>
        </div>
    );
};

export default Settings;
