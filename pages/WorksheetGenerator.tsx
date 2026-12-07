import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { ChevronLeft, ChevronDown, FilePlus2, RefreshCw, Save, Download, Copy, Clock, BookOpen, Lightbulb, AlertTriangle, Stethoscope, Wrench, CheckSquare, GitBranch, Bot, FileText } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Input, Label, Card, CardHeader, CardTitle, CardContent, Dialog, DialogContent } from '../components/ui';
import AgentCard from '../components/AgentCard';
import PdfPreview from '../components/PdfPreview';
import DifficultySlider from '../components/DifficultySlider';
import TimeCalibration from '../components/TimeCalibration';
import TopicSelector from '../components/TopicSelector';
import { Agent, AgentStatus, AgentDomain, Exam, Question, ExerciseResult, FlowchartData, SectionExerciseCount, ExerciseType, DifficultyDistribution } from '../types';
import PrerequisiteChecker from '../components/PrerequisiteChecker';
import SectionExerciseList, { resolveSyllabusNodes, syncSectionExerciseCounts } from '../components/SectionExerciseList';
import ExerciseTypeSelector from '../components/ExerciseTypeSelector';
import DifficultyDistributionSelector from '../components/DifficultyDistributionSelector';
import { apiGenerateFlowchart } from '../services/agentApiService';
import { SplitEditorPreview } from '../components/doc-studio/SplitEditorPreview';
import { useLatexCompile } from '../hooks/useLatexCompile';
import { useSettings } from '../contexts/SettingsContext';
import { cn, toDifficulty, toStringArray } from '../lib/utils';
import TemplateConfigurator from '../components/TemplateConfigurator';
import LatexFixer from '../components/LatexFixer';
import MermaidChart from '../components/MermaidChart';
import { useGeneratorPipeline } from '../hooks/useGeneratorPipeline';
import { useToast } from '../components/Toast';
import { ExerciseBankModal } from '../components/ExerciseBankModal';
import { BankExercise, saveBankExercise, mergeTags, updateBankExerciseFromQuestion } from '../services/exerciseBankStorage';
import { TagInput } from '../components/TagInput';
import { generateExercises } from '../services/geminiService';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';

const WorksheetGenerator: React.FC = () => {
    const { settings, getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();
    const [searchParams] = useSearchParams();
    const initialStyle = searchParams.get('style') || 'scientific';

    const modelConfig = getEffectiveModelConfig('/worksheet');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [result, setResult] = useState<{ id: string; exercises: ExerciseResult[]; count: number; creationMetadata?: Exam['creationMetadata']; createdAt?: string; templateConfig?: Exam['templateConfig'] } | null>(null);
    const [mobileView, setMobileView] = useState<'settings' | 'preview'>('settings');

    const { isCompiling, pdfUrl, compileError, autoCompile, setAutoCompile, compile } = useLatexCompile(false);
    const [latexCode, setLatexCode] = useState('');

    // Params
    const [mode, setMode] = useState<'practice' | 'remedial'>('practice');
    const [mistakes, setMistakes] = useState('');
    const [includeSolutions, setIncludeSolutions] = useState(settings.showSolutions);

    const [topic, setTopic] = useState('');
    const [manualTopic, setManualTopic] = useState('');
    const [useManualTopic, setUseManualTopic] = useState(false);
    const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);

    const [grade, setGrade] = useState(settings.defaultGradeLevel);
    const [customTags, setCustomTags] = useState<string[]>([]);
    const effectiveGrade = useManualTopic ? settings.defaultGradeLevel : (grade || settings.defaultGradeLevel);
    const [difficulty, setDifficulty] = useState(50);
    const [difficultyMode, setDifficultyMode] = useState<'simple' | 'advanced'>('simple');
    const [difficultyDist, setDifficultyDist] = useState<DifficultyDistribution>({ easy: 30, medium: 50, hard: 20 });

    const [exerciseCount, setExerciseCount] = useState(5);
    const [duration, setDuration] = useState(45);
    const [includeHints, setIncludeHints] = useState(false);
    const [includePitfalls, setIncludePitfalls] = useState(false);
    const [exerciseTypes, setExerciseTypes] = useState<ExerciseType[]>([]);
    const [flowchartData, setFlowchartData] = useState<FlowchartData | null>(null);
    const [flowchartLoading, setFlowchartLoading] = useState(false);

    const [exerciseCountMode, setExerciseCountMode] = useState<'global' | 'per-section'>('global');
    const [sectionExerciseCounts, setSectionExerciseCounts] = useState<SectionExerciseCount[]>([]);
    const [bankModalOpen, setBankModalOpen] = useState(false);

    const handleAddFromBank = (ex: BankExercise) => {
        const newEx: ExerciseResult = {
            latex: ex.content,
            metadata: { difficulty: toDifficulty(ex.difficulty), tags: toStringArray(ex.tags) },
            solution: ex.solution,
            bankExerciseId: ex.id,
        };

        if (result) {
            setResult({ ...result, exercises: [...result.exercises, newEx], count: result.count + 1 });
        } else {
            setResult({ id: crypto.randomUUID(), exercises: [newEx], count: 1 });
            pipeline.setActiveTab('preview');
        }
    };

    const getActiveAgents = useCallback((): Agent[] => {
        const base: Agent[] = [];

        if (mode === 'remedial') {
            base.push({ id: 'mistake-analyzer', name: 'Mistake Analyzer', role: 'Ανάλυση λαθών', description: 'Εντοπισμός αδυναμιών', status: AgentStatus.IDLE, icon: 'Stethoscope', domain: AgentDomain.EDUCATION });
        }

        base.push({ id: 'exercise-generator', name: 'Exercise Generator', role: 'Δημιουργία ασκήσεων', description: 'Σύνταξη ασκήσεων εξάσκησης', status: AgentStatus.IDLE, icon: 'Bot', domain: AgentDomain.EDUCATION });

        if (includeSolutions) {
            base.push({ id: 'solution-writer', name: 'Solution Writer', role: 'Συγγραφή λύσεων', description: 'Αναλυτικές λύσεις', status: AgentStatus.IDLE, icon: 'CheckCircle', domain: AgentDomain.EDUCATION });
        }

        if (includeHints || mode === 'remedial') {
            base.push({ id: 'hint-generator', name: 'Hint Generator', role: 'Υποδείξεις', description: 'Σταδιακές υποδείξεις', status: AgentStatus.IDLE, icon: 'Lightbulb', domain: AgentDomain.EDUCATION });
        }

        if (includePitfalls || mode === 'remedial') {
            base.push({ id: 'pitfall-detector', name: 'Pitfall Detector', role: 'Κοινά λάθη', description: 'Επισήμανση συχνών λαθών', status: AgentStatus.IDLE, icon: 'AlertTriangle', domain: AgentDomain.EDUCATION });
        }

        base.push({ id: 'difficulty-calibrator', name: 'Difficulty Calibrator', role: 'Βαθμονόμηση', description: 'Ισορροπία δυσκολίας', status: AgentStatus.IDLE, icon: 'Gauge', domain: AgentDomain.EDUCATION });

        return base;
    }, [mode, includeSolutions, includeHints, includePitfalls]);

    const pipeline = useGeneratorPipeline(getActiveAgents, { style: initialStyle });
    const { loading, activeTab, agents, templateConfig, fixerOpen, getLatexSource: getPipelineLatexSource, setAgents } = pipeline;

    useEffect(() => {
        if (!loading) {
            setAgents(getActiveAgents());
        }
    }, [getActiveAgents, loading, setAgents]);

    const [agentsOpen, setAgentsOpen] = useState(false);
    const agentsRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (loading) {
            setAgentsOpen(true);
            agentsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }, [loading]);

    const hasTopic = (exerciseCountMode === 'per-section' && sectionExerciseCounts.length > 0)
        || !!(useManualTopic ? manualTopic : topic)?.trim();

    const resolveFlowchartTopic = () => {
        if (exerciseCountMode === 'per-section' && sectionExerciseCounts.length > 0) {
            return sectionExerciseCounts.map(s => s.nodeName).join(', ');
        }
        return useManualTopic ? manualTopic : topic;
    };

    const handleGenerate = async () => {
        const currentAgents = pipeline.startAgentPipeline(getActiveAgents);
        setResult(null);

        const currentTopic = useManualTopic ? manualTopic : topic;
        const mistakeList = mode === 'remedial' ? mistakes.split('\n').filter(Boolean) : undefined;
        const selectedTypes = exerciseTypes.length > 0 ? exerciseTypes : undefined;
        const selectedTopics = exerciseCountMode === 'per-section' && sectionExerciseCounts.length > 0
            ? sectionExerciseCounts.map(section => ({ id: section.nodeId, name: section.nodeName, parentName: section.parentName }))
            : resolveSyllabusNodes(selectedNodeIds).map(node => ({ id: node.nodeId, name: node.nodeName, parentName: node.parentName }));
        const creationMetadata: NonNullable<Exam['creationMetadata']> = {
            source: 'worksheet-generator',
            topic: currentTopic,
            selectedTopics,
            generationMode: mode,
            countMode: exerciseCountMode,
            questionCount: exerciseCountMode === 'per-section' && sectionExerciseCounts.length > 0
                ? sectionExerciseCounts.reduce((sum, section) => sum + section.count, 0)
                : exerciseCount,
            gradeLevel: effectiveGrade,
            difficulty,
            durationMinutes: duration,
            difficultyMode,
            difficultyDistribution: difficultyMode === 'advanced' ? difficultyDist : undefined,
            exerciseTypes: selectedTypes,
            options: { solutions: includeSolutions, hints: includeHints || mode === 'remedial', pitfalls: includePitfalls },
        };

        try {
            if (mode === 'remedial') {
                pipeline.markAgent('mistake-analyzer', AgentStatus.COMPLETED);
            }
            pipeline.markAgent('exercise-generator', AgentStatus.WORKING);

            const diffLabel = difficulty < 25 ? 'easy' : difficulty < 50 ? 'medium' : difficulty < 75 ? 'hard' : 'advanced';

            if (exerciseCountMode === 'per-section' && sectionExerciseCounts.length > 0) {
                const allExercises: ExerciseResult[] = [];

                for (const sec of sectionExerciseCounts) {
                    const sectionTopic = sec.parentName ? `${sec.parentName}: ${sec.nodeName}` : sec.nodeName;
                    const apiResult = await generateExercises({
                        topic: sectionTopic,
                        difficulty: diffLabel,
                        count: sec.count,
                        mode,
                        mistakes: mistakeList,
                        exerciseTypes: selectedTypes,
                    }, modelOverride);

                    if (apiResult.exercises?.length > 0) {
                        apiResult.exercises.forEach(ex => { ex.topicId = sec.nodeId; });
                        allExercises.push(...apiResult.exercises);
                    }
                }

                if (allExercises.length === 0) {
                    toast('Δεν δημιουργήθηκαν ασκήσεις. Δοκιμάστε ξανά.', 'error');
                    throw new Error('Δεν επιστράφηκαν ασκήσεις');
                }

                setResult({ id: crypto.randomUUID(), exercises: allExercises, count: allExercises.length, creationMetadata, createdAt: new Date().toISOString(), templateConfig: { ...pipeline.templateConfig } });
            } else if (exerciseCountMode === 'global' && difficultyMode === 'advanced') {
                const countEasy = Math.round(exerciseCount * (difficultyDist.easy / 100));
                const countMedium = Math.round(exerciseCount * (difficultyDist.medium / 100));
                const countHard = Math.max(0, exerciseCount - countEasy - countMedium);

                const requests: { diff: string; count: number }[] = [];
                if (countEasy > 0) requests.push({ diff: 'easy', count: countEasy });
                if (countMedium > 0) requests.push({ diff: 'medium', count: countMedium });
                if (countHard > 0) requests.push({ diff: 'hard', count: countHard });

                const results = await Promise.all(requests.map(req => generateExercises({
                    topic: currentTopic,
                    difficulty: req.diff,
                    count: req.count,
                    mode,
                    mistakes: mistakeList,
                    exerciseTypes: selectedTypes,
                }, modelOverride)));

                const allExercises = results.flatMap(r => r.exercises || []);
                allExercises.forEach(ex => { ex.topicId = selectedNodeIds[0] || 'mock'; });
                setResult({ id: crypto.randomUUID(), exercises: allExercises, count: allExercises.length, creationMetadata, createdAt: new Date().toISOString(), templateConfig: { ...pipeline.templateConfig } });
            } else {
                const apiResult = await generateExercises({
                    topic: currentTopic,
                    difficulty: diffLabel,
                    count: exerciseCount,
                    mode,
                    mistakes: mistakeList,
                    exerciseTypes: selectedTypes,
                }, modelOverride);
                const exercises = apiResult.exercises || [];
                exercises.forEach(ex => { ex.topicId = selectedNodeIds[0] || 'mock'; });
                setResult({ id: crypto.randomUUID(), exercises, count: exercises.length, creationMetadata, createdAt: new Date().toISOString(), templateConfig: { ...pipeline.templateConfig } });
            }

            currentAgents.forEach(agent => {
                pipeline.markAgent(agent.id, AgentStatus.COMPLETED);
            });
        } catch (error) {
            console.error(error);
            pipeline.markAllAgentsError();
            toast(`Αποτυχία δημιουργίας: ${error instanceof Error ? error.message : String(error)}`, 'error');
        } finally {
            pipeline.setLoading(false);
        }
    };

    const mockExam: Exam | null = useMemo(() => {
        if (!result) return null;
        const activeTopic = result.creationMetadata?.topic || (useManualTopic ? manualTopic : topic);
        const activeMode = result.creationMetadata?.generationMode || mode;
        return {
            id: result.id,
            title: activeMode === 'remedial' ? `Ενισχυτική Διδασκαλία: ${activeTopic}` : `Φυλλάδιο: ${activeTopic}`,
            subject: activeTopic,
            gradeLevel: effectiveGrade,
            difficulty: difficulty < 25 ? 1 : difficulty < 50 ? 2 : difficulty < 75 ? 3 : 4,
            durationMinutes: duration,
            createdAt: result.createdAt || new Date().toISOString(),
            tags: customTags,
            templateConfig: result.templateConfig || { ...pipeline.templateConfig },
            creationMetadata: result.creationMetadata,
            questions: result.exercises.map((ex, i) => ({
                id: `q${i + 1}`,
                syllabusId: ex.topicId || selectedNodeIds[0] || '',
                parentId: null,
                nodeType: 'PARAGRAPH',
                orderIndex: i,
                type: 'exercise',
                bankExerciseId: ex.bankExerciseId,
                content: ex.latex || `Άσκηση ${i + 1}`,
                difficulty: toDifficulty(ex.metadata?.difficulty),
                points: 10,
                solution: ex.solution || '',
                tags: mergeTags(toStringArray(ex.metadata?.tags), customTags),
            })),
        };
    }, [result, mode, useManualTopic, manualTopic, topic, effectiveGrade, difficulty, duration, selectedNodeIds, customTags, pipeline.templateConfig]);

    useEffect(() => {
        if (mockExam) {
            setLatexCode(getPipelineLatexSource(mockExam));
        }
    }, [mockExam, templateConfig, getPipelineLatexSource]);

    const handleExamChange = (newExam: Exam) => {
        if (!result) return;
        const updatedExercises: ExerciseResult[] = newExam.questions.map(q => ({
            latex: q.content,
            metadata: { difficulty: q.difficulty, tags: q.tags },
            solution: q.solution,
            topicId: q.syllabusId,
            bankExerciseId: q.bankExerciseId,
        }));
        setCustomTags(newExam.tags || []);
        setResult({
            ...result,
            exercises: updatedExercises,
            count: updatedExercises.length,
            creationMetadata: newExam.creationMetadata || result.creationMetadata,
            createdAt: newExam.createdAt || result.createdAt,
            templateConfig: newExam.templateConfig || result.templateConfig,
        });
    };

    const handleDownloadSource = () => {
        pipeline.handleDownloadSource(mockExam, 'worksheet');
        toast('Το αρχείο .tex κατέβηκε.', 'success');
    };

    const handleSaveSingleQuestionToBank = async (q: Question, updateExisting = false) => {
        try {
            if (updateExisting && q.bankExerciseId) {
                updateBankExerciseFromQuestion(q.bankExerciseId, q);
                toast('Η συνδεδεμένη άσκηση ενημερώθηκε στην Τράπεζα.', 'success');
                return;
            }
            saveBankExercise({
                title: 'Άσκηση από Φυλλάδιο',
                content: q.content,
                difficulty: q.difficulty === 'Easy' ? 1 : q.difficulty === 'Medium' ? 3 : 5,
                typeId: null,
                hasSolution: !!q.solution,
                solution: q.solution || '',
                tags: mergeTags(toStringArray(q.tags), customTags),
                isPublic: false,
                ownerId: 'user_1',
                topicId: q.syllabusId && q.syllabusId !== 'mock' ? q.syllabusId : (selectedNodeIds[0] || null),
            });
            toast('Η άσκηση αποθηκεύτηκε στην Τράπεζα.', 'success');
        } catch (e) {
            toast(e instanceof Error ? e.message : String(e), 'error');
        }
    };

    const handleSaveAllQuestionsToBank = async () => {
        if (!mockExam || mockExam.questions.length === 0) return;
        try {
            let successCount = 0;
            const sourceLabel = exerciseCountMode === 'per-section' ? 'Πολλαπλές Ενότητες' : (useManualTopic ? manualTopic : topic);
            for (const q of mockExam.questions) {
                saveBankExercise({
                    title: `Άσκηση από Φυλλάδιο (${sourceLabel})`,
                    content: q.content,
                    difficulty: q.difficulty === 'Easy' ? 1 : q.difficulty === 'Medium' ? 3 : 5,
                    typeId: null,
                    hasSolution: !!q.solution,
                    solution: q.solution || '',
                    tags: mergeTags(toStringArray(q.tags), customTags),
                    isPublic: false,
                    ownerId: 'user_1',
                    topicId: q.syllabusId && q.syllabusId !== 'mock' ? q.syllabusId : (selectedNodeIds[0] || null),
                });
                successCount++;
            }
            toast(`Αποθηκεύτηκαν ${successCount} ασκήσεις στην Τράπεζα.`, 'success');
        } catch {
            toast('Σφάλμα κατά τη μαζική αποθήκευση.', 'error');
        }
    };

    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden bg-background text-foreground lg:flex-row">
            {/* Mobile view switcher */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-3 py-2 lg:hidden">
                <span className="truncate text-sm font-medium">Δημιουργία Φυλλαδίου</span>
                <SegmentedControl
                    ariaLabel="Προβολή"
                    className="shrink-0"
                    value={mobileView}
                    onChange={setMobileView}
                    options={[{ value: 'settings', label: 'Ρυθμίσεις' }, { value: 'preview', label: 'Αποτέλεσμα' }]}
                />
            </div>

            {/* Left Pane: Configuration */}
            <div className={cn('w-full min-h-0 flex-1 border-r border-border bg-card flex-col z-10 lg:h-full lg:w-[400px] lg:flex-none', mobileView === 'settings' ? 'flex' : 'hidden lg:flex')}>
                <div className="p-4 border-b border-border flex items-center gap-2">
                    <Link to="/">
                        <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label="Επιστροφή στην αρχική">
                            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        </Button>
                    </Link>
                    <h1 className="font-medium text-lg">Δημιουργία Φυλλαδίου</h1>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* Mode Selection */}
                    <SegmentedControl
                        ariaLabel="Τύπος φυλλαδίου"
                        fullWidth
                        value={mode}
                        onChange={setMode}
                        options={[
                            { value: 'practice', label: 'Εξάσκηση' },
                            { value: 'remedial', label: 'Ενισχυτική', activeClassName: 'text-destructive' },
                        ]}
                    />

                    <div className="space-y-4">
                        {mode === 'remedial' && (
                            <div className="space-y-2">
                                <Label htmlFor="worksheet-mistakes" className="text-destructive flex items-center gap-2">
                                    <Stethoscope className="w-4 h-4" aria-hidden="true" />
                                    Ανάλυση Λαθών / Αδυναμίες
                                </Label>
                                <textarea
                                    id="worksheet-mistakes"
                                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 min-h-[80px]"
                                    placeholder="π.χ. λάθη πρόσημου, αδυναμία στις ταυτότητες"
                                    value={mistakes}
                                    onChange={(e) => setMistakes(e.target.value)}
                                />
                            </div>
                        )}

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor={useManualTopic ? 'worksheet-manual-topic' : undefined}>Θέμα</Label>
                                <Button
                                    variant="link"
                                    size="sm"
                                    className="min-h-11 px-2 text-sm"
                                    onClick={() => setUseManualTopic(!useManualTopic)}
                                >
                                    {useManualTopic ? 'Επιλογή από Ύλη' : 'Χειροκίνητη Εισαγωγή'}
                                </Button>
                            </div>

                            {useManualTopic ? (
                                <Input
                                    id="worksheet-manual-topic"
                                    value={manualTopic}
                                    onChange={(e) => setManualTopic(e.target.value)}
                                    placeholder="π.χ. Δευτεροβάθμιες Εξισώσεις"
                                />
                            ) : (
                                <TopicSelector
                                    value={topic}
                                    onChange={setTopic}
                                    onGradeLevelChange={(gl) => setGrade(gl)}
                                    onSelectedIdsChange={(ids) => {
                                        setSelectedNodeIds(ids);
                                        const resolved = resolveSyllabusNodes(ids);
                                        setSectionExerciseCounts(prev => syncSectionExerciseCounts(prev, resolved));
                                    }}
                                    compact
                                />
                            )}

                            {!useManualTopic && (
                                <div className="flex justify-end pt-1">
                                    <PrerequisiteChecker selectedNodeIds={selectedNodeIds} />
                                </div>
                            )}

                            {(useManualTopic ? manualTopic : topic) && (
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2" title={useManualTopic ? manualTopic : topic}>
                                    Επιλεγμένο: {useManualTopic ? manualTopic : topic}
                                </p>
                            )}
                        </div>

                        {/* Custom Tags */}
                        <TagInput
                            id="worksheet-custom-tags"
                            label="Ετικέτες (Tags)"
                            value={customTags}
                            onChange={setCustomTags}
                            helperText="Συγχωνεύονται αυτόματα στις ασκήσεις κατά την αποθήκευση στη βάση."
                            compact
                        />

                        {/* Exercise Count */}
                        <div className="space-y-2">
                            <SegmentedControl
                                ariaLabel="Τρόπος πλήθους ασκήσεων"
                                fullWidth
                                value={exerciseCountMode}
                                onChange={(m) => {
                                    setExerciseCountMode(m);
                                    if (m === 'per-section') {
                                        const resolved = resolveSyllabusNodes(selectedNodeIds);
                                        setSectionExerciseCounts(prev => syncSectionExerciseCounts(prev, resolved));
                                    }
                                }}
                                options={[{ value: 'global', label: 'Συνολικό πλήθος' }, { value: 'per-section', label: 'Ανά ενότητα' }]}
                            />

                            {exerciseCountMode === 'global' && (
                                <div className="space-y-1">
                                    <Label htmlFor="worksheet-exercise-count">Ασκήσεις ({exerciseCount})</Label>
                                    <Input
                                        id="worksheet-exercise-count"
                                        type="number"
                                        min={1}
                                        max={20}
                                        value={exerciseCount}
                                        onChange={(e) => setExerciseCount(Number(e.target.value))}
                                    />
                                </div>
                            )}

                            {exerciseCountMode === 'per-section' && (
                                <SectionExerciseList
                                    selectedNodeIds={selectedNodeIds}
                                    items={sectionExerciseCounts}
                                    onChange={setSectionExerciseCounts}
                                />
                            )}
                        </div>

                        {/* Difficulty */}
                        <div className="space-y-2 pt-1">
                            <div className="flex items-center justify-between">
                                <Label>Δυσκολία</Label>
                                <SegmentedControl
                                    ariaLabel="Τρόπος δυσκολίας"
                                    value={difficultyMode}
                                    onChange={setDifficultyMode}
                                    options={[{ value: 'simple', label: 'Απλός' }, { value: 'advanced', label: 'Σύνθετος' }]}
                                />
                            </div>

                            {difficultyMode === 'simple' ? (
                                <DifficultySlider value={difficulty} onChange={setDifficulty} showDistribution={true} />
                            ) : (
                                <DifficultyDistributionSelector value={difficultyDist} onChange={setDifficultyDist} />
                            )}
                        </div>

                        {/* Exercise Types */}
                        <ExerciseTypeSelector selected={exerciseTypes} onChange={setExerciseTypes} compact />

                        {/* Duration */}
                        <div className="space-y-2">
                            <Label htmlFor="worksheet-duration">Διάρκεια</Label>
                            <div className="flex items-center gap-2">
                                <Input
                                    id="worksheet-duration"
                                    type="number"
                                    min={15}
                                    max={120}
                                    step={5}
                                    value={duration}
                                    onChange={(e) => setDuration(Number(e.target.value))}
                                    className="w-full"
                                />
                                <span className="text-xs text-muted-foreground whitespace-nowrap">λεπτά</span>
                            </div>
                        </div>

                        {/* Options */}
                        <div className="space-y-2 pt-2 border-t border-border">
                            <Label className="text-muted-foreground text-xs font-medium">Επιλογές</Label>

                            <label className="flex min-h-10 items-center gap-2.5 cursor-pointer group">
                                <input type="checkbox" checked={includeSolutions} onChange={(e) => setIncludeSolutions(e.target.checked)} className="accent-primary w-4 h-4" />
                                <CheckSquare size={14} className="text-muted-foreground" aria-hidden="true" />
                                <span className="text-sm group-hover:text-foreground text-muted-foreground transition-colors">Λύσεις</span>
                            </label>

                            <label className="flex min-h-10 items-center gap-2.5 cursor-pointer group">
                                <input type="checkbox" checked={includeHints} onChange={(e) => setIncludeHints(e.target.checked)} className="accent-primary w-4 h-4" />
                                <Lightbulb size={14} className="text-muted-foreground" aria-hidden="true" />
                                <span className="text-sm group-hover:text-foreground text-muted-foreground transition-colors">Υποδείξεις</span>
                            </label>

                            <label className="flex min-h-10 items-center gap-2.5 cursor-pointer group">
                                <input type="checkbox" checked={includePitfalls} onChange={(e) => setIncludePitfalls(e.target.checked)} className="accent-primary w-4 h-4" />
                                <AlertTriangle size={14} className="text-muted-foreground" aria-hidden="true" />
                                <span className="text-sm group-hover:text-foreground text-muted-foreground transition-colors">Κοινά Λάθη</span>
                            </label>
                        </div>
                    </div>

                    {/* Template Configurator */}
                    <div className="pt-3 border-t border-border">
                        <TemplateConfigurator config={templateConfig} onChange={pipeline.setTemplateConfig} />
                    </div>

                    <div className="space-y-2 pt-3 border-t border-border" ref={agentsRef}>
                        <button
                            type="button"
                            onClick={() => setAgentsOpen(!agentsOpen)}
                            aria-expanded={agentsOpen}
                            className="flex min-h-10 items-center justify-between w-full group"
                        >
                            <span className="text-muted-foreground text-xs font-medium flex items-center gap-1.5">
                                <Bot size={12} aria-hidden="true" /> Στάδια Δημιουργίας
                            </span>
                            <span className="flex items-center gap-2">
                                {!agentsOpen && <span className="text-xs text-muted-foreground">{agents.length} βήματα</span>}
                                <ChevronDown size={14} className={cn('text-muted-foreground transition-transform', agentsOpen && 'rotate-180')} aria-hidden="true" />
                            </span>
                        </button>
                        {agentsOpen && (
                            <div className="grid gap-2">
                                {agents.map(agent => <AgentCard key={agent.id} agent={agent} />)}
                            </div>
                        )}
                    </div>
                </div>

                <div className="p-4 border-t border-border bg-card space-y-2.5">
                    <Button
                        onClick={() => { setMobileView('preview'); void handleGenerate(); }}
                        disabled={loading || !hasTopic}
                        className="w-full gap-2 h-11 text-sm font-medium"
                    >
                        {loading ? <RefreshCw className="animate-spin h-4 w-4" aria-hidden="true" /> : <FilePlus2 className="h-4 w-4" aria-hidden="true" />}
                        {loading ? 'Δημιουργία...' : 'Δημιουργία Φυλλαδίου'}
                    </Button>
                    {!hasTopic && !loading && (
                        <p className="text-xs text-muted-foreground text-center" role="status">
                            Επιλέξτε ύλη ή εισάγετε θέμα για να συνεχίσετε.
                        </p>
                    )}
                    <Button
                        variant="outline"
                        onClick={() => setBankModalOpen(true)}
                        className="w-full gap-2 h-10 text-sm"
                    >
                        <BookOpen className="h-4 w-4" aria-hidden="true" />
                        Προσθήκη από Τράπεζα
                    </Button>
                </div>
            </div>

            <ExerciseBankModal
                open={bankModalOpen}
                onOpenChange={setBankModalOpen}
                onSelect={handleAddFromBank}
            />

            {/* Main Content */}
            <div className={cn('min-h-0 min-w-0 flex-1 flex flex-col bg-muted/30', mobileView === 'preview' ? 'flex' : 'hidden lg:flex')}>
                <div className="min-h-14 h-auto border-b border-border bg-card flex flex-wrap items-center justify-between gap-2 px-3 py-2 xl:flex-nowrap xl:px-6">
                    <SegmentedControl
                        ariaLabel="Προβολή αποτελέσματος"
                        className="shrink-0"
                        value={activeTab}
                        onChange={async (tab) => {
                            pipeline.setActiveTab(tab);
                            if (tab === 'flowchart' && !flowchartData && !flowchartLoading) {
                                setFlowchartLoading(true);
                                try {
                                    const data = await apiGenerateFlowchart({ topic: resolveFlowchartTopic(), depth: 2 });
                                    setFlowchartData(data);
                                } catch (err) {
                                    console.error('Flowchart generation failed:', err);
                                    toast('Αποτυχία δημιουργίας διαγράμματος ροής.', 'error');
                                } finally {
                                    setFlowchartLoading(false);
                                }
                            }
                        }}
                        options={[
                            { value: 'preview', label: 'Προεπισκόπηση' },
                            { value: 'code', label: 'Επεξεργαστής & PDF' },
                            { value: 'time', label: 'Χρόνος', icon: <Clock size={13} aria-hidden="true" /> },
                            { value: 'flowchart', label: 'Διάγραμμα Ροής', icon: <GitBranch size={13} aria-hidden="true" /> },
                        ]}
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                        <ModelSelector
                            pagePath="/worksheet"
                            taskType={getTaskTypeFromPath('/worksheet')}
                            compact={true}
                        />
                        <Button
                            variant="outline"
                            size="sm"
                            className="gap-2"
                            disabled={!result}
                            onClick={() => {
                                if (mockExam) {
                                    const completedAgentIds = agents.filter(a => a.status === AgentStatus.COMPLETED).map(a => a.id);
                                    const extraData = {
                                        type: 'worksheet' as const,
                                        templateConfig: mockExam.templateConfig,
                                        tags: mockExam.tags || [],
                                        creationMetadata: mockExam.creationMetadata,
                                        agents: completedAgentIds,
                                        difficulty,
                                    };
                                    if (pipeline.handleSave(mockExam, extraData)) {
                                        toast('Το φυλλάδιο αποθηκεύτηκε στη βιβλιοθήκη.', 'success');
                                    }
                                }
                            }}
                        >
                            <Save className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> Αποθήκευση
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            className="gap-2"
                            disabled={!mockExam || mockExam.questions.length === 0}
                            onClick={handleSaveAllQuestionsToBank}
                        >
                            <BookOpen className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> Αποθήκευση στην Τράπεζα
                        </Button>
                        <Button size="sm" className="gap-2" disabled={!result} onClick={handleDownloadSource}>
                            <Download className="h-4 w-4" aria-hidden="true" /> Εξαγωγή LaTeX
                        </Button>
                    </div>
                </div>

                <div className="min-h-0 flex-1 overflow-auto p-4 flex justify-center sm:p-8">
                    {!result && !loading && (
                        <div className="flex flex-col items-center justify-center h-full text-muted-foreground max-w-md text-center">
                            <div className="w-14 h-14 rounded-lg border border-border bg-card flex items-center justify-center mb-4">
                                <FileText className="h-4 w-4 opacity-60" aria-hidden="true" />
                            </div>
                            <h2 className="text-lg font-medium text-foreground">Έτοιμο για Δημιουργία</h2>
                            <p className="text-sm mt-2">
                                Επιλέξτε ύλη, πλήθος ασκήσεων και δυσκολία από τις ρυθμίσεις και πατήστε Δημιουργία Φυλλαδίου.
                            </p>
                        </div>
                    )}

                    {loading && !result && (
                        <div className="flex flex-col items-center justify-center h-full space-y-4">
                            <div className="w-10 h-10 rounded-full border-2 border-secondary border-t-primary animate-spin" />
                            <p className="text-sm text-muted-foreground font-medium">Δημιουργία φυλλαδίου...</p>
                        </div>
                    )}

                    {mockExam && activeTab === 'preview' && (
                        <PdfPreview
                            exam={mockExam}
                            onExamChange={handleExamChange}
                            templateConfig={templateConfig}
                            onConfigChange={(config) => {
                                pipeline.setTemplateConfig(config);
                                if (result) setResult(prev => prev ? { ...prev, templateConfig: config } : prev);
                            }}
                            onSaveQuestion={handleSaveSingleQuestionToBank}
                        />
                    )}

                    {result && activeTab === 'code' && (
                        <div className="w-full h-full bg-card border border-border rounded-md overflow-hidden flex flex-col">
                            <div className="flex flex-row items-center justify-between p-2 border-b border-border bg-card">
                                <span className="font-medium text-sm px-3">Κώδικας LaTeX</span>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-2"
                                        onClick={async () => {
                                            if (await pipeline.handleCopyLatex(mockExam!)) {
                                                toast('Αντιγράφηκε.', 'success');
                                            }
                                        }}
                                    >
                                        <Copy size={16} aria-hidden="true" /> Αντιγραφή
                                    </Button>
                                    <Button variant="outline" size="sm" className="gap-2" onClick={() => pipeline.setFixerOpen(true)}>
                                        <Wrench size={16} aria-hidden="true" /> Διόρθωση
                                    </Button>
                                </div>
                            </div>
                            <div className="flex-1 overflow-hidden relative">
                                <SplitEditorPreview
                                    code={latexCode}
                                    onChange={setLatexCode}
                                    title={mockExam?.title}
                                    isCompiling={isCompiling}
                                    onCompile={() => compile([{ name: 'main.tex', content: latexCode }])}
                                    autoCompile={autoCompile}
                                    setAutoCompile={setAutoCompile}
                                    compileError={compileError}
                                    pdfUrl={pdfUrl}
                                    onDownload={handleDownloadSource}
                                />
                            </div>
                            <Dialog open={fixerOpen} onOpenChange={pipeline.setFixerOpen}>
                                <DialogContent className="max-w-4xl">
                                    <LatexFixer code={latexCode} />
                                </DialogContent>
                            </Dialog>
                        </div>
                    )}

                    {mockExam && activeTab === 'time' && (
                        <Card className="w-full max-w-2xl h-fit">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <Clock className="w-4 h-4" aria-hidden="true" /> Εκτίμηση Χρόνου
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <TimeCalibration questions={mockExam.questions} totalMinutes={duration} />
                            </CardContent>
                        </Card>
                    )}

                    {mockExam && activeTab === 'flowchart' && (
                        <Card className="w-full max-w-4xl h-fit">
                            <CardHeader className="flex flex-row items-center justify-between py-4 border-b border-border">
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <GitBranch className="w-4 h-4" aria-hidden="true" /> Διάγραμμα Επίλυσης
                                </CardTitle>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={async () => {
                                        setFlowchartData(null);
                                        setFlowchartLoading(true);
                                        try {
                                            const data = await apiGenerateFlowchart({ topic: resolveFlowchartTopic(), depth: 2 });
                                            setFlowchartData(data);
                                        } catch (err) {
                                            console.error(err);
                                            toast('Αποτυχία δημιουργίας διαγράμματος ροής.', 'error');
                                        } finally {
                                            setFlowchartLoading(false);
                                        }
                                    }}
                                >
                                    <RefreshCw className={cn('w-4 h-4 mr-2', flowchartLoading && 'animate-spin')} aria-hidden="true" /> Επαναδημιουργία
                                </Button>
                            </CardHeader>
                            <CardContent className="p-6 bg-muted/30">
                                {flowchartLoading && (
                                    <div className="flex items-center justify-center py-16">
                                        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                                    </div>
                                )}
                                {!flowchartLoading && flowchartData?.mermaid && (
                                    <MermaidChart chart={flowchartData.mermaid} className="w-full" />
                                )}
                                {!flowchartLoading && flowchartData?.steps?.length > 0 && (
                                    <div className="mt-6 border-t border-border pt-4 space-y-2">
                                        <h3 className="text-sm font-medium text-muted-foreground">Βήματα Επίλυσης</h3>
                                        {flowchartData.steps.map((step, i) => (
                                            <div key={`${step.label}-${i}`} className="flex gap-2 items-start text-sm">
                                                <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-medium flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                                                <div>
                                                    <span className="font-medium">{step.label}</span>
                                                    {step.description && <span className="text-muted-foreground">: {step.description}</span>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {!flowchartLoading && !flowchartData && (
                                    <div className="text-center py-16 text-muted-foreground">
                                        <GitBranch className="w-4 h-4 mx-auto mb-3 opacity-20" aria-hidden="true" />
                                        <p>Δεν ήταν δυνατή η δημιουργία του διαγράμματος. Πατήστε Επαναδημιουργία για νέα προσπάθεια.</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    );
};

export default WorksheetGenerator;
