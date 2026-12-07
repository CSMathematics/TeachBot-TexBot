import React, { useState } from 'react';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { ChevronLeft, FilePlus2, RefreshCw, Save, Copy, FileText, Code, Plus, Trash2, ChevronDown, ChevronRight, Settings2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Input, Label, Card, CardContent, Textarea } from '../components/ui';
import TopicSelector from '../components/TopicSelector';
import PrerequisiteChecker from '../components/PrerequisiteChecker';
import { generateExercises } from '../services/geminiService';
import { saveBankExercise } from '../services/exerciseBankStorage';
import { useSettings } from '../contexts/SettingsContext';
import { cn } from '../lib/utils';
import { useToast } from '../components/Toast';
import { ExerciseEditForm } from '../components/ExerciseEditForm';
import { TagInput } from '../components/TagInput';
import LatexRenderer from '../components/LatexRenderer';
import { SplitEditorPreview } from '../components/doc-studio/SplitEditorPreview';
import { useLatexCompile } from '../hooks/useLatexCompile';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';

interface CurrentExercise {
    latex: string;
    solution?: string;
}

const DIFFICULTY_LABELS: Record<'easy' | 'medium' | 'hard' | 'advanced', string> = {
    easy: 'Εύκολο',
    medium: 'Μέτριο',
    hard: 'Δύσκολο',
    advanced: 'Προχωρημένο',
};

const GREEK_SUBQUESTION_LABELS = ['α', 'β', 'γ', 'δ', 'ε', 'στ', 'ζ', 'η', 'θ', 'ι'];

function formatSubquestionLabel(index: number): string {
    return GREEK_SUBQUESTION_LABELS[index] ?? String(index + 1);
}

const ExerciseCreator: React.FC = () => {
    const { getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();

    const modelConfig = getEffectiveModelConfig('/exercise-creator');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    // Editor state
    const [activeTab, setActiveTab] = useState<'preview' | 'code'>('preview');
    const [mobileView, setMobileView] = useState<'settings' | 'preview'>('settings');
    const [loading, setLoading] = useState(false);

    // Compilation state
    const { isCompiling, pdfUrl, compileError, autoCompile, setAutoCompile, compile } = useLatexCompile(false);

    // Generation params
    const [topic, setTopic] = useState('');
    const [manualTopic, setManualTopic] = useState('');
    const [useManualTopic, setUseManualTopic] = useState(false);
    const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);

    const [difficultyStr, setDifficultyStr] = useState<'easy' | 'medium' | 'hard' | 'advanced'>('medium');

    // Options state
    const [extraInstructions, setExtraInstructions] = useState('');
    const [isMultipart, setIsMultipart] = useState(false);
    const [subQuestions, setSubQuestions] = useState<{ id: string; topicPath: string; topicId: string }[]>([]);
    const [singleTopicCount, setSingleTopicCount] = useState(1);
    const [isAdvancedOpen, setIsAdvancedOpen] = useState(true);
    const [isMetaOpen, setIsMetaOpen] = useState(false);

    // Current edit state
    const [exercise, setExercise] = useState<CurrentExercise | null>(null);
    const [editedLatex, setEditedLatex] = useState('');

    // Bank metadata state
    const [metadata, setMetadata] = useState({
        title: '',
        difficulty: 3,
        hasSolution: true,
        solution: '',
        description: '',
        bibliography: '',
        tags: [] as string[],
        isPublic: false,
        topicId: '',
    });
    const [isSaving, setIsSaving] = useState(false);

    const hasTopic = isMultipart ? subQuestions.length > 0 : !!(useManualTopic ? manualTopic : topic)?.trim();

    const handleGenerate = async () => {
        let finalTopicPrompt = '';

        if (isMultipart) {
            if (subQuestions.length === 0) {
                toast('Προσθέστε τουλάχιστον ένα υποερώτημα.', 'error');
                return;
            }
            finalTopicPrompt = `Δημιούργησε μια άσκηση με ${subQuestions.length} υποερωτήματα. Τα υποερωτήματα αφορούν την εξής ύλη:\n` +
                subQuestions.map((sq, i) => `${formatSubquestionLabel(i)}) ${sq.topicPath}`).join('\n');
            if (extraInstructions.trim()) {
                finalTopicPrompt += `\n\nΠρόσθετες Οδηγίες:\n${extraInstructions.trim()}`;
            }
        } else {
            const currentTopic = useManualTopic ? manualTopic : topic;
            if (!currentTopic.trim()) {
                toast('Επιλέξτε ή πληκτρολογήστε θέμα.', 'error');
                return;
            }
            finalTopicPrompt = currentTopic;
            if (singleTopicCount > 1) {
                finalTopicPrompt = `Δημιούργησε μια άσκηση με ${singleTopicCount} υποερωτήματα, όλα πάνω στην εξής ύλη:\n${currentTopic}`;
            }
            if (extraInstructions.trim()) {
                finalTopicPrompt += `\n\nΠρόσθετες Οδηγίες:\n${extraInstructions.trim()}`;
            }
        }

        setLoading(true);

        try {
            const apiResult = await generateExercises({
                topic: finalTopicPrompt,
                difficulty: difficultyStr,
                count: 1,
                mode: 'practice',
            }, modelOverride);

            if (apiResult.exercises && apiResult.exercises.length > 0) {
                const ex = apiResult.exercises[0];
                setExercise({ latex: ex.latex, solution: ex.solution });
                setEditedLatex(ex.latex);
                setIsMetaOpen(true);

                const activeTopic = useManualTopic ? manualTopic.trim() : topic.trim();
                let defaultTitle = 'Νέα Άσκηση';
                let primaryTopicId = '';
                if (!isMultipart && activeTopic) {
                    const shortTopic = activeTopic.split(' - ').pop() || activeTopic;
                    defaultTitle = singleTopicCount > 1
                        ? `Συνδυαστική Άσκηση: ${shortTopic} (${singleTopicCount} ερωτήματα)`
                        : `Άσκηση: ${shortTopic}`;
                    primaryTopicId = useManualTopic ? '' : (selectedNodeIds[0] || '');
                } else if (isMultipart && subQuestions.length > 0) {
                    defaultTitle = `Συνδυαστική Άσκηση (${subQuestions.length} ερωτήματα)`;
                    primaryTopicId = subQuestions[0].topicId;
                }

                setMetadata(prev => ({
                    ...prev,
                    title: defaultTitle,
                    difficulty: difficultyStr === 'easy' ? 2 : difficultyStr === 'medium' ? 3 : difficultyStr === 'hard' ? 4 : 5,
                    hasSolution: !!ex.solution,
                    solution: ex.solution || '',
                    topicId: primaryTopicId,
                }));
            } else {
                toast('Δεν δημιουργήθηκε άσκηση.', 'error');
            }
        } catch (error) {
            console.error(error);
            toast(`Αποτυχία: ${error instanceof Error ? error.message : String(error)}`, 'error');
        } finally {
            setLoading(false);
        }
    };

    const addSubQuestion = () => {
        setSubQuestions([...subQuestions, { id: crypto.randomUUID(), topicPath: '', topicId: '' }]);
    };

    const removeSubQuestion = (id: string) => {
        setSubQuestions(subQuestions.filter(sq => sq.id !== id));
    };

    const updateSubQuestion = (id: string, topicPath: string, topicId: string) => {
        setSubQuestions(prev => prev.map(sq => sq.id === id ? { ...sq, topicPath, topicId } : sq));
    };

    const handleDownloadLatex = () => {
        if (!editedLatex) return;
        const blob = new Blob([editedLatex], { type: 'application/x-latex' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `exercise-${new Date().toISOString().slice(0, 10)}.tex`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        toast('Το αρχείο .tex κατέβηκε.', 'success');
    };

    const handleSaveToBank = async () => {
        if (!editedLatex) return;
        if (!metadata.topicId) {
            toast('Επιλέξτε θεματική ενότητα από την ύλη για να αποθηκεύσετε.', 'error');
            return;
        }

        setIsSaving(true);
        try {
            saveBankExercise({
                content: editedLatex,
                ...metadata,
                ownerId: 'user_1',
            });

            toast('Η άσκηση αποθηκεύτηκε στην Τράπεζα.', 'success');
        } catch (error) {
            toast(error instanceof Error ? error.message : 'Σφάλμα κατά την αποθήκευση.', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background text-foreground lg:flex-row">
            {/* Mobile view switcher */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-3 py-2 lg:hidden">
                <span className="truncate text-sm font-medium">Δημιουργία Άσκησης</span>
                <SegmentedControl
                    ariaLabel="Προβολή"
                    className="shrink-0"
                    value={mobileView}
                    onChange={setMobileView}
                    options={[{ value: 'settings', label: 'Ρυθμίσεις' }, { value: 'preview', label: 'Αποτέλεσμα' }]}
                />
            </div>

            {/* Left Pane: Configuration */}
            <div className={cn('w-full min-h-0 flex-1 border-r border-border bg-card flex-col z-10 overflow-hidden lg:h-full lg:w-[400px] lg:flex-none', mobileView === 'settings' ? 'flex' : 'hidden lg:flex')}>
                <div className="p-4 border-b border-border flex items-center gap-2 flex-none">
                    <Link to="/">
                        <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label="Επιστροφή στην αρχική">
                            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        </Button>
                    </Link>
                    <h1 className="font-medium text-lg">Δημιουργία Άσκησης</h1>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {/* Section 1: Generation Settings */}
                    <div className="border-b border-border">
                        <button
                            type="button"
                            aria-expanded={isAdvancedOpen}
                            onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
                            className="w-full p-4 flex items-center justify-between text-left hover:bg-accent hover:text-accent-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                        >
                            <span className="font-medium text-sm flex items-center gap-2">
                                <Settings2 className="w-4 h-4 text-muted-foreground" aria-hidden="true" /> Ρυθμίσεις Δημιουργίας
                            </span>
                            {isAdvancedOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" aria-hidden="true" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden="true" />}
                        </button>

                        <div className={cn('px-4 pb-6 space-y-6', isAdvancedOpen ? 'block' : 'hidden')}>
                            <SegmentedControl
                                ariaLabel="Δομή άσκησης"
                                fullWidth
                                className="mt-2"
                                value={isMultipart ? 'multipart' : 'single'}
                                onChange={(v) => setIsMultipart(v === 'multipart')}
                                options={[
                                    { value: 'single', label: 'Ενιαίο Θέμα' },
                                    { value: 'multipart', label: 'Υποερωτήματα' },
                                ]}
                            />

                            {!isMultipart ? (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor={useManualTopic ? 'exercise-manual-topic' : undefined} className="text-xs font-medium text-muted-foreground ">Επιλογή Ύλης</Label>
                                        <Button variant="link" size="sm" className="min-h-11 px-2 text-sm text-primary" onClick={() => setUseManualTopic(!useManualTopic)}>
                                            {useManualTopic ? 'Επιλογή από Ύλη' : 'Χειροκίνητη Εισαγωγή'}
                                        </Button>
                                    </div>
                                    {useManualTopic ? (
                                        <Input
                                            id="exercise-manual-topic"
                                            value={manualTopic}
                                            onChange={(e) => setManualTopic(e.target.value)}
                                            placeholder="π.χ. Δευτεροβάθμιες Εξισώσεις"
                                            className="bg-background border-input"
                                        />
                                    ) : (
                                        <div className="bg-background rounded-md">
                                            <TopicSelector
                                                value={topic}
                                                onChange={setTopic}
                                                onSelectedIdsChange={(ids) => {
                                                    setSelectedNodeIds(ids);
                                                    setMetadata(m => ({ ...m, topicId: ids[0] || '' }));
                                                }}
                                                compact
                                            />
                                        </div>
                                    )}
                                    {!useManualTopic && (
                                        <div className="flex justify-end pt-1">
                                            <PrerequisiteChecker selectedNodeIds={selectedNodeIds} />
                                        </div>
                                    )}
                                    <div className="pt-2">
                                        <Label htmlFor="exercise-subquestion-count" className="text-xs font-medium text-muted-foreground mb-2 block">
                                            Πλήθος Υποερωτημάτων
                                        </Label>
                                        <div className="flex items-center gap-3">
                                            <input
                                                id="exercise-subquestion-count"
                                                type="range"
                                                min="1"
                                                max="6"
                                                value={singleTopicCount}
                                                onChange={(e) => setSingleTopicCount(parseInt(e.target.value, 10))}
                                                className="min-h-11 flex-1 bg-transparent cursor-pointer accent-primary"
                                            />
                                            <span className="text-sm font-medium w-7 text-center text-primary bg-primary/10 py-1 rounded-md tabular-nums">
                                                {singleTopicCount}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <Label className="text-xs font-medium text-muted-foreground mb-2 block">Δομή Ερωτημάτων</Label>
                                    {subQuestions.length === 0 && (
                                        <div className="text-xs text-muted-foreground text-center py-4 border border-dashed border-border rounded-md">
                                            Δεν έχουν προστεθεί υποερωτήματα.
                                        </div>
                                    )}
                                    {subQuestions.map((sq, index) => (
                                        <div key={sq.id} className="flex gap-3 items-start bg-muted/40 p-2.5 rounded-md border border-border">
                                            <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-medium shrink-0 mt-0.5">
                                                {formatSubquestionLabel(index)}
                                            </div>
                                            <div className="flex-1 min-w-0 bg-background rounded-md overflow-hidden">
                                                <TopicSelector
                                                    value={sq.topicPath}
                                                    onChange={(val) => updateSubQuestion(sq.id, val, sq.topicId)}
                                                    onSelectedIdsChange={(ids) => updateSubQuestion(sq.id, sq.topicPath, ids[0] || '')}
                                                    compact
                                                />
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="min-h-11 min-w-11 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                                                onClick={() => removeSubQuestion(sq.id)}
                                                aria-label={`Αφαίρεση υποερωτήματος ${index + 1}`}
                                            >
                                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                                            </Button>
                                        </div>
                                    ))}
                                    <Button variant="outline" size="sm" onClick={addSubQuestion} className="min-h-11 w-full border-dashed gap-2 mt-2">
                                        <Plus className="w-4 h-4" aria-hidden="true" /> Προσθήκη Ερωτήματος
                                    </Button>
                                </div>
                            )}

                            {/* Difficulty */}
                            <div className="space-y-3 pt-2">
                                <Label className="text-xs font-medium text-muted-foreground ">Δυσκολία</Label>
                                <SegmentedControl
                                    ariaLabel="Δυσκολία"
                                    fullWidth
                                    value={difficultyStr}
                                    onChange={setDifficultyStr}
                                    options={(['easy', 'medium', 'hard', 'advanced'] as const).map(d => ({ value: d, label: DIFFICULTY_LABELS[d] }))}
                                />
                            </div>

                            {/* Custom Tags */}
                            <TagInput
                                id="exercise-creator-tags"
                                label="Ετικέτες (Tags)"
                                value={metadata.tags}
                                onChange={(tags) => setMetadata(prev => ({ ...prev, tags }))}
                                helperText="Συγχωνεύονται αυτόματα στην άσκηση κατά την αποθήκευση στη βάση."
                                compact
                            />

                            {/* Extra Instructions */}
                            <div className="space-y-2 pt-2">
                                <Label htmlFor="exercise-extra-instructions" className="text-xs font-medium text-muted-foreground ">
                                    Πρόσθετες Οδηγίες
                                </Label>
                                <Textarea
                                    id="exercise-extra-instructions"
                                    className="resize-none text-sm min-h-[80px] bg-background border-input"
                                    placeholder="π.χ. Εφαρμογή στη φυσική ή επίλυση με μέθοδο αντικατάστασης."
                                    value={extraInstructions}
                                    onChange={(e) => setExtraInstructions(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Section 2: Metadata & Save */}
                    <div className="border-b border-border">
                        <button
                            type="button"
                            disabled={!exercise}
                            aria-expanded={exercise ? isMetaOpen : false}
                            onClick={() => setIsMetaOpen(!isMetaOpen)}
                            className="w-full p-4 flex items-center justify-between text-left hover:bg-accent transition-colors disabled:opacity-50 disabled:cursor-not-allowed outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                        >
                            <span className="font-medium text-sm flex items-center gap-2">
                                <Save className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                                Αποθήκευση στην Τράπεζα
                            </span>
                            {isMetaOpen && exercise ? <ChevronDown className="w-4 h-4 text-muted-foreground" aria-hidden="true" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden="true" />}
                        </button>

                        {exercise && isMetaOpen && (
                            <div className="border-t border-border">
                                <ExerciseEditForm exerciseData={metadata} onChange={setMetadata} onSave={handleSaveToBank} isSaving={isSaving} />
                            </div>
                        )}
                    </div>
                </div>

                {/* Sticky footer */}
                <div className="p-4 border-t border-border bg-card flex-none">
                    <Button
                        onClick={() => { setMobileView('preview'); void handleGenerate(); }}
                        disabled={loading || !hasTopic}
                        className="w-full gap-2 h-11 text-sm font-medium"
                    >
                        {loading ? <RefreshCw className="animate-spin h-4 w-4" aria-hidden="true" /> : <FilePlus2 className="h-4 w-4" aria-hidden="true" />}
                        {loading ? 'Δημιουργία...' : 'Δημιουργία Άσκησης'}
                    </Button>
                    {!hasTopic && !loading && (
                        <p className="text-xs text-muted-foreground text-center mt-2" role="status">
                            {isMultipart ? 'Προσθέστε τουλάχιστον ένα υποερώτημα.' : 'Επιλέξτε ύλη ή εισάγετε θέμα για να συνεχίσετε.'}
                        </p>
                    )}
                </div>
            </div>

            {/* Main Content */}
            <div className={cn('min-h-0 min-w-0 flex-1 flex flex-col bg-muted/30', mobileView === 'preview' ? 'flex' : 'hidden lg:flex')}>
                <div className="min-h-14 h-auto border-b border-border bg-card flex flex-wrap items-center justify-between gap-2 px-3 py-2 shrink-0 xl:flex-nowrap xl:px-6">
                    <SegmentedControl
                        ariaLabel="Προβολή αποτελέσματος"
                        className="shrink-0"
                        value={activeTab}
                        onChange={setActiveTab}
                        options={[
                            { value: 'preview', label: 'Προεπισκόπηση', icon: <FileText className="w-4 h-4" aria-hidden="true" /> },
                            { value: 'code', label: 'Επεξεργαστής & PDF', icon: <Code className="w-4 h-4" aria-hidden="true" /> },
                        ]}
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        {exercise && (
                            <Button
                                variant="outline"
                                size="sm"
                                className="gap-2"
                                onClick={async () => {
                                    try {
                                        await navigator.clipboard.writeText(editedLatex);
                                        toast('Αντιγράφηκε.', 'success');
                                    } catch {
                                        toast('Αποτυχία αντιγραφής.', 'error');
                                    }
                                }}
                            >
                                <Copy className="h-4 w-4" aria-hidden="true" /> Αντιγραφή LaTeX
                            </Button>
                        )}
                        <ModelSelector
                            pagePath="/exercise-creator"
                            taskType={getTaskTypeFromPath('/exercise-creator')}
                            compact={true}
                        />
                    </div>
                </div>

                <div className="min-h-0 flex-1 overflow-auto p-4 flex justify-center sm:p-8">
                    {!exercise && !loading && (
                        <div className="flex flex-col items-center justify-center h-full text-muted-foreground max-w-md text-center">
                            <div className="w-14 h-14 rounded-lg border border-border bg-card flex items-center justify-center mb-4">
                                <FileText className="h-4 w-4 opacity-60" aria-hidden="true" />
                            </div>
                            <h2 className="text-lg font-medium text-foreground">Έτοιμο για Δημιουργία</h2>
                            <p className="text-sm mt-2">
                                Ρυθμίστε το θέμα και τη δυσκολία αριστερά και πατήστε Δημιουργία Άσκησης, ή γράψτε δικό σας κώδικα LaTeX στον επεξεργαστή.
                            </p>
                        </div>
                    )}

                    {loading && (
                        <div className="flex flex-col items-center justify-center h-full space-y-4">
                            <div className="w-10 h-10 rounded-full border-2 border-secondary border-t-primary animate-spin" />
                            <p className="text-sm text-muted-foreground font-medium">Δημιουργία άσκησης...</p>
                        </div>
                    )}

                    {exercise && !loading && activeTab === 'preview' && (
                        <Card className="w-full max-w-4xl h-fit max-h-full flex flex-col">
                            <CardContent className="p-8 overflow-y-auto flex-1">
                                <div className="prose dark:prose-invert max-w-none">
                                    <LatexRenderer latex={editedLatex} />
                                </div>
                                {metadata.hasSolution && metadata.solution && (
                                    <div className="mt-8 pt-6 border-t border-border">
                                        <h3 className="text-sm font-medium text-primary mb-4 ">Λύση</h3>
                                        <div className="prose dark:prose-invert max-w-none text-muted-foreground">
                                            <LatexRenderer latex={metadata.solution} />
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {exercise && !loading && activeTab === 'code' && (
                        <div className="w-full max-w-4xl h-full flex flex-col border border-border rounded-md overflow-hidden bg-card">
                            <div className="flex flex-row items-center justify-between p-2 border-b border-border bg-card">
                                <span className="font-medium text-sm px-3">Κώδικας LaTeX</span>
                            </div>
                            <div className="flex-1 overflow-hidden relative">
                                <SplitEditorPreview
                                    code={editedLatex}
                                    onChange={setEditedLatex}
                                    title={metadata.title || 'Άσκηση'}
                                    isCompiling={isCompiling}
                                    onCompile={() => compile([{ name: 'main.tex', content: editedLatex }])}
                                    autoCompile={autoCompile}
                                    setAutoCompile={setAutoCompile}
                                    compileError={compileError}
                                    pdfUrl={pdfUrl}
                                    onDownload={handleDownloadLatex}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ExerciseCreator;
