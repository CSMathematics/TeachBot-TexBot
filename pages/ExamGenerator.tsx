import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { generateExam } from '../services/geminiService';
import { Exam, Question, FlowchartData, Agent, AgentStatus, AgentDomain, QuestionTopic, ExerciseType, DifficultyDistribution } from '../types';
import AgentCard from '../components/AgentCard';
import TemplateConfigurator from '../components/TemplateConfigurator';
import DifficultySlider from '../components/DifficultySlider';
import TimeCalibration from '../components/TimeCalibration';
import TopicSelector from '../components/TopicSelector';
import QuestionTopicList from '../components/QuestionTopicList';
import { resolveSyllabusNodes } from '../components/SectionExerciseList';
import PrerequisiteChecker from '../components/PrerequisiteChecker';
import LatexFixer from '../components/LatexFixer';
import { Save, Download, ChevronLeft, ChevronDown, RefreshCw, FilePlus2, Copy, Clock, Wrench, GitBranch, BookOpen, Bot, ClipboardList, Layers, GraduationCap, FileText } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Input, Label, Card, CardHeader, CardTitle, CardContent, Dialog, DialogContent } from '../components/ui';
import PdfPreview from '../components/PdfPreview';
import { SplitEditorPreview } from '../components/doc-studio/SplitEditorPreview';
import { useLatexCompile } from '../hooks/useLatexCompile';
import ExerciseTypeSelector from '../components/ExerciseTypeSelector';
import MermaidChart from '../components/MermaidChart';
import { apiGenerateFlowchart } from '../services/agentApiService';
import DifficultyDistributionSelector from '../components/DifficultyDistributionSelector';
import { cn, toDifficulty, toStringArray } from '../lib/utils';
import { useGeneratorPipeline } from '../hooks/useGeneratorPipeline';
import { useSettings } from '../contexts/SettingsContext';
import { useToast } from '../components/Toast';
import { ExerciseBankModal } from '../components/ExerciseBankModal';
import { BankExercise, saveBankExercise, mergeTags, updateBankExerciseFromQuestion } from '../services/exerciseBankStorage';
import { TagInput } from '../components/TagInput';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';

const ExamGenerator: React.FC = () => {
  const { settings, getEffectiveModelConfig } = useSettings();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const initialStyle = searchParams.get('style') || 'scientific';

  const modelConfig = getEffectiveModelConfig('/create');
  const modelOverride: ModelConfig = {
    provider: modelConfig.provider,
    model: modelConfig.model,
  };

  const [exam, setExam] = useState<Exam | null>(null);
  const [mobileView, setMobileView] = useState<'settings' | 'preview'>('settings');

  const { isCompiling, pdfUrl, compileError, autoCompile, setAutoCompile, compile } = useLatexCompile(false);
  const [latexCode, setLatexCode] = useState('');

  // Topic & generation params
  const [topic, setTopic] = useState('');
  const [manualTopic, setManualTopic] = useState('');
  const [useManualTopic, setUseManualTopic] = useState(false);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);

  const [topicMode, setTopicMode] = useState<'global' | 'per-question'>('global');
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [questionTopics, setQuestionTopics] = useState<QuestionTopic[]>([
    { id: crypto.randomUUID(), topic: '', selectedNodeIds: [] },
  ]);

  const aggregatedNodeIds = useMemo(() => {
    if (topicMode === 'global') return selectedNodeIds;
    return questionTopics.flatMap(q => q.selectedNodeIds);
  }, [topicMode, selectedNodeIds, questionTopics]);

  const [grade, setGrade] = useState(settings.defaultGradeLevel);
  const [customTags, setCustomTags] = useState<string[]>([]);
  const effectiveGrade = useManualTopic ? settings.defaultGradeLevel : (grade || settings.defaultGradeLevel);
  const [difficulty, setDifficulty] = useState(50);
  const [difficultyMode, setDifficultyMode] = useState<'simple' | 'advanced'>('simple');
  const [difficultyDist, setDifficultyDist] = useState<DifficultyDistribution>({ easy: 30, medium: 50, hard: 20 });

  const [duration, setDuration] = useState(120);
  const [questionCount, setQuestionCount] = useState(3);
  const [includeVariants, setIncludeVariants] = useState(false);
  const [includeSolutions] = useState(true);
  const [includeRubric, setIncludeRubric] = useState(false);
  const [includeMultiMethod, setIncludeMultiMethod] = useState(false);
  const [style, setStyle] = useState<'standard' | 'panhellenic'>('standard');
  const [exerciseTypes, setExerciseTypes] = useState<ExerciseType[]>([]);
  const [flowchartData, setFlowchartData] = useState<FlowchartData | null>(null);
  const [flowchartLoading, setFlowchartLoading] = useState(false);

  // Active generation steps based on selected options
  const getActiveAgents = useCallback((): Agent[] => {
    const base: Agent[] = [
      { id: 'prerequisite-checker', name: 'Prerequisite Checker', role: 'Έλεγχος προαπαιτούμενων', description: 'Επαλήθευση προαπαιτούμενης ύλης', status: AgentStatus.IDLE, icon: 'ListChecks', domain: AgentDomain.EDUCATION },
      { id: 'exercise-generator', name: 'Exercise Generator', role: 'Σύνταξη θεμάτων', description: 'Δημιουργία ασκήσεων', status: AgentStatus.IDLE, icon: 'Bot', domain: AgentDomain.EDUCATION },
    ];

    if (includeSolutions) {
      base.push({ id: 'solution-writer', name: 'Solution Writer', role: 'Συγγραφή λύσεων', description: 'Αναλυτικές λύσεις', status: AgentStatus.IDLE, icon: 'CheckCircle', domain: AgentDomain.EDUCATION });
    }

    base.push({ id: 'difficulty-calibrator', name: 'Difficulty Calibrator', role: 'Βαθμονόμηση δυσκολίας', description: 'Έλεγχος ισορροπίας', status: AgentStatus.IDLE, icon: 'Gauge', domain: AgentDomain.EDUCATION });

    if (includeVariants) {
      base.push({ id: 'isomorphic-generator', name: 'Variant Generator', role: 'Δημιουργία παραλλαγών', description: 'Ομάδες Α και Β', status: AgentStatus.IDLE, icon: 'Copy', domain: AgentDomain.EDUCATION });
    }

    if (includeRubric) {
      base.push({ id: 'rubric-designer', name: 'Rubric Designer', role: 'Κριτήρια βαθμολόγησης', description: 'Κατανομή μονάδων', status: AgentStatus.IDLE, icon: 'ClipboardCheck', domain: AgentDomain.EDUCATION });
    }

    if (includeMultiMethod) {
      base.push({ id: 'multi-method-solver', name: 'Multi-Method Solver', role: 'Εναλλακτικές μέθοδοι', description: 'Πολλαπλοί τρόποι επίλυσης', status: AgentStatus.IDLE, icon: 'GitBranch', domain: AgentDomain.EDUCATION });
    }

    if (style === 'panhellenic') {
      base.push({ id: 'panhellenic-formatter', name: 'Panhellenic Formatter', role: 'Μορφή Πανελληνίων', description: 'Δομή θεμάτων Α-Δ', status: AgentStatus.IDLE, icon: 'GraduationCap', domain: AgentDomain.EDUCATION });
    }

    return base;
  }, [includeSolutions, includeVariants, includeRubric, includeMultiMethod, style]);

  const pipeline = useGeneratorPipeline(getActiveAgents, { style: initialStyle });
  const { loading, activeTab, agents, templateConfig, fixerOpen, getLatexSource: getPipelineLatexSource, setAgents } = pipeline;

  // Keep step list synchronized with selected options when idle
  useEffect(() => {
    if (!loading) {
      setAgents(getActiveAgents());
    }
  }, [getActiveAgents, loading, setAgents]);

  // Step status panel: collapsed by default, auto-expands during generation
  const [agentsOpen, setAgentsOpen] = useState(false);
  const agentsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (loading) {
      setAgentsOpen(true);
      agentsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [loading]);

  // Update LaTeX source when exam or template changes
  useEffect(() => {
    if (exam) {
      setLatexCode(getPipelineLatexSource(exam));
    }
  }, [exam, templateConfig, getPipelineLatexSource]);

  const handleAddFromBank = (ex: BankExercise) => {
    const newQuestion = {
      id: crypto.randomUUID(),
      bankExerciseId: ex.id,
      syllabusId: ex.topicId || '',
      parentId: null,
      nodeType: 'PARAGRAPH',
      orderIndex: exam ? exam.questions.length : 0,
      type: 'exercise',
      content: ex.content,
      difficulty: toDifficulty(ex.difficulty),
      points: 10,
      solution: ex.solution || '',
      tags: toStringArray(ex.tags),
    };
    if (exam) {
      setExam({ ...exam, questions: [...exam.questions, newQuestion] });
    } else {
      setExam({
        id: crypto.randomUUID(),
        title: 'Διαγώνισμα: Επιλεγμένες Ασκήσεις',
        createdAt: new Date().toISOString(),
        subject: 'Μαθηματικά',
        gradeLevel: effectiveGrade,
        difficulty: 3,
        durationMinutes: duration,
        questions: [newQuestion],
      });
      pipeline.setActiveTab('preview');
    }
  };

  const resolveFlowchartTopic = () => {
    if (topicMode === 'per-question') {
      const joined = questionTopics.map(qt => qt.topic.trim()).filter(Boolean).join(', ');
      return joined || topic;
    }
    return useManualTopic ? manualTopic : topic;
  };

  const handleGenerateExam = async () => {
    const currentAgents = pipeline.startAgentPipeline(getActiveAgents);
    setExam(null);

    const currentTopic = useManualTopic ? manualTopic : topic;

    const baseParams = {
      gradeLevel: effectiveGrade,
      difficulty,
      difficultyDistribution: difficultyMode === 'advanced' ? difficultyDist : undefined,
      includeSolutions,
      includeVariants,
      includeRubric,
      includeMultiMethod,
      style,
      templateStyle: templateConfig.style as 'classic' | 'modern' | 'scientific',
      mainColor: templateConfig.mainColor,
      exerciseTypes: exerciseTypes.length > 0 ? exerciseTypes : undefined,
    };

    const creationMetadata = {
      source: 'exam-generator' as const,
      topic: currentTopic,
      selectedTopics: topicMode === 'per-question'
        ? questionTopics.filter(item => item.topic.trim()).map(item => ({ name: item.topic, id: item.selectedNodeIds[0] }))
        : resolveSyllabusNodes(aggregatedNodeIds).map(node => ({ id: node.nodeId, name: node.nodeName, parentName: node.parentName })),
      generationMode: topicMode,
      questionCount: topicMode === 'per-question' ? questionTopics.filter(item => item.topic.trim()).length : questionCount,
      gradeLevel: effectiveGrade,
      difficulty,
      durationMinutes: duration,
      difficultyMode,
      difficultyDistribution: difficultyMode === 'advanced' ? difficultyDist : undefined,
      exerciseTypes: exerciseTypes.length ? exerciseTypes : undefined,
      options: { solutions: includeSolutions, variants: includeVariants, rubric: includeRubric, multiMethod: includeMultiMethod },
      examStyle: style,
    };

    try {
      pipeline.markAgent('prerequisite-checker', AgentStatus.COMPLETED);
      pipeline.markAgent('exercise-generator', AgentStatus.WORKING);

      if (topicMode === 'per-question' && questionTopics.length > 0) {
        const validTopics = questionTopics.filter(qt => qt.topic && qt.topic.trim() !== '');
        if (validTopics.length === 0) {
          toast('Επιλέξτε ύλη για τουλάχιστον ένα θέμα.', 'warning');
          throw new Error('Δεν επιλέχθηκαν θέματα');
        }

        const allQuestions: Exam['questions'] = [];
        let firstResult: Exam | null = null;

        for (const qt of validTopics) {
          const questionGrade = qt.gradeLevel || effectiveGrade;
          const result = await generateExam({
            ...baseParams,
            gradeLevel: questionGrade,
            topic: qt.topic,
            questionCount: 1,
          }, modelOverride);

          if (!firstResult) firstResult = result;
          if (result?.questions?.length > 0) {
            result.questions.forEach(q => {
              q.syllabusId = qt.selectedNodeIds[0] || '';
              q.tags = mergeTags(toStringArray(q.tags), customTags);
            });
            allQuestions.push(...result.questions);
          }
        }

        if (allQuestions.length === 0) {
          toast('Δεν δημιουργήθηκαν θέματα. Δοκιμάστε ξανά.', 'error');
        }

        const mergedExam: Exam = {
          ...(firstResult || {} as Exam),
          id: crypto.randomUUID(),
          title: 'Διαγώνισμα: Πολλαπλές Ενότητες',
          questions: allQuestions,
          tags: mergeTags(firstResult?.tags, customTags),
          createdAt: new Date().toISOString(),
          type: 'exam',
          durationMinutes: duration,
          gradeLevel: effectiveGrade,
          subject: currentTopic,
          difficulty,
          templateConfig: { ...templateConfig },
          creationMetadata,
        };

        setExam(mergedExam);
      } else {
        const generatedExam = await generateExam({
          ...baseParams,
          topic: currentTopic,
          questionCount,
        }, modelOverride);

        if (generatedExam?.questions?.length > 0) {
          generatedExam.questions.forEach(q => {
            q.syllabusId = selectedNodeIds[0] || '';
            q.tags = mergeTags(toStringArray(q.tags), customTags);
          });
        }
        if (generatedExam) {
          generatedExam.tags = mergeTags(generatedExam.tags, customTags);
          generatedExam.type = 'exam';
          generatedExam.durationMinutes = duration;
          generatedExam.templateConfig = { ...templateConfig };
          generatedExam.creationMetadata = creationMetadata;
        }

        if (!generatedExam || !generatedExam.questions || generatedExam.questions.length === 0) {
          toast('Δεν επιστράφηκαν θέματα για το διαγώνισμα.', 'warning');
        }

        setExam(generatedExam);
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

  const hasTopic = topicMode === 'per-question'
    ? questionTopics.some(qt => qt.topic?.trim())
    : !!(useManualTopic ? manualTopic : topic)?.trim();

  const handleDownloadSource = () => {
    pipeline.handleDownloadSource(exam, 'exam');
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
        title: 'Άσκηση από Διαγώνισμα',
        content: q.content,
        difficulty: q.difficulty === 'Easy' ? 1 : q.difficulty === 'Medium' ? 3 : 5,
        typeId: null,
        hasSolution: !!q.solution,
        solution: q.solution || '',
        tags: mergeTags(toStringArray(q.tags), customTags),
        isPublic: false,
        ownerId: 'user_1',
        topicId: q.syllabusId && q.syllabusId !== 'mock' ? q.syllabusId : (aggregatedNodeIds[0] || null),
      });
      toast('Η άσκηση αποθηκεύτηκε στην Τράπεζα.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error');
    }
  };

  const handleSaveAllQuestionsToBank = async () => {
    if (!exam || exam.questions.length === 0) return;
    try {
      let successCount = 0;
      const sourceLabel = topicMode === 'per-question' ? 'Πολλαπλές Ενότητες' : (useManualTopic ? manualTopic : topic);
      for (const q of exam.questions) {
        saveBankExercise({
          title: `Άσκηση από Διαγώνισμα (${sourceLabel})`,
          content: q.content,
          difficulty: q.difficulty === 'Easy' ? 1 : q.difficulty === 'Medium' ? 3 : 5,
          typeId: null,
          hasSolution: !!q.solution,
          solution: q.solution || '',
          tags: mergeTags(toStringArray(q.tags), customTags),
          isPublic: false,
          ownerId: 'user_1',
          topicId: q.syllabusId && q.syllabusId !== 'mock' ? q.syllabusId : (aggregatedNodeIds[0] || null),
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
        <span className="truncate text-sm font-medium">Δημιουργία Διαγωνίσματος</span>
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
          <h1 className="font-medium text-lg">Δημιουργία Διαγωνίσματος</h1>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="space-y-4">
            {/* Topic Mode Toggle */}
            <div className="space-y-2">
              <Label>Λειτουργία Θεμάτων</Label>
              <SegmentedControl
                ariaLabel="Λειτουργία θεμάτων"
                fullWidth
                value={topicMode}
                onChange={(mode) => {
                  setTopicMode(mode);
                  if (mode === 'per-question' && (questionTopics.length === 0 || (questionTopics.length === 1 && !questionTopics[0].topic))) {
                    setQuestionTopics(Array.from({ length: questionCount }, () => ({
                      id: crypto.randomUUID(),
                      topic: '',
                      selectedNodeIds: [],
                    })));
                  }
                }}
                options={[{ value: 'global', label: 'Για όλο το διαγώνισμα' }, { value: 'per-question', label: 'Ανά θέμα' }]}
              />
            </div>

            {/* Topic Selection */}
            <div className="space-y-2">
              {topicMode === 'global' && (
                <>
                  <div className="flex items-center justify-between">
                    <Label htmlFor={useManualTopic ? 'exam-manual-topic' : undefined}>Θέμα Εξέτασης</Label>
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
                      id="exam-manual-topic"
                      value={manualTopic}
                      onChange={(e) => setManualTopic(e.target.value)}
                      placeholder="π.χ. Παράγωγοι και Εφαρμογές"
                    />
                  ) : (
                    <TopicSelector
                      value={topic}
                      onChange={setTopic}
                      onGradeLevelChange={(gl) => setGrade(gl)}
                      onSelectedIdsChange={setSelectedNodeIds}
                      compact
                    />
                  )}

                  {(useManualTopic ? manualTopic : topic) && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2" title={useManualTopic ? manualTopic : topic}>
                      Επιλεγμένο: {useManualTopic ? manualTopic : topic}
                    </p>
                  )}
                </>
              )}

              {topicMode === 'per-question' && (
                <QuestionTopicList
                  items={questionTopics}
                  onChange={setQuestionTopics}
                  onGradeLevelChange={(gl) => setGrade(gl)}
                />
              )}

              <div className="flex justify-end pt-1">
                <PrerequisiteChecker selectedNodeIds={aggregatedNodeIds} />
              </div>
            </div>

            {/* Custom Tags */}
            <TagInput
              id="exam-custom-tags"
              label="Ετικέτες (Tags)"
              value={customTags}
              onChange={setCustomTags}
              helperText="Συγχωνεύονται αυτόματα στις ασκήσεις κατά την αποθήκευση στη βάση."
              compact
            />

            {/* Question Count */}
            {topicMode === 'global' && (
              <div className="space-y-2">
                <Label htmlFor="exam-question-count">Πλήθος Θεμάτων ({questionCount})</Label>
                <div className="flex items-center gap-4">
                  <input
                    id="exam-question-count"
                    aria-label="Πλήθος θεμάτων"
                    type="range"
                    min="1"
                    max="6"
                    step="1"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="flex-1 min-h-11 accent-primary bg-transparent cursor-pointer"
                  />
                  <span className="text-sm font-medium w-5 text-center tabular-nums">{questionCount}</span>
                </div>
              </div>
            )}
            {topicMode === 'per-question' && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium">Πλήθος Θεμάτων:</span>
                <span className="text-foreground font-medium tabular-nums">{questionTopics.length}</span>
                <span>(διαχείριση από τη λίστα παραπάνω)</span>
              </div>
            )}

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
                <DifficultySlider value={difficulty} onChange={setDifficulty} />
              ) : (
                <DifficultyDistributionSelector value={difficultyDist} onChange={setDifficultyDist} />
              )}
            </div>

            {/* Exercise Types */}
            <ExerciseTypeSelector selected={exerciseTypes} onChange={setExerciseTypes} compact />

            {/* Duration */}
            <div className="space-y-2">
              <Label htmlFor="exam-duration">Διάρκεια</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="exam-duration"
                  type="number"
                  min={30}
                  max={180}
                  step={15}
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
                <input
                  type="checkbox"
                  checked={includeVariants}
                  onChange={(e) => setIncludeVariants(e.target.checked)}
                  className="accent-primary w-4 h-4 rounded border-input"
                />
                <Copy size={14} className="text-muted-foreground" aria-hidden="true" />
                <span className="text-sm group-hover:text-foreground text-muted-foreground transition-colors">Παραλλαγές (Ομάδες Α/Β)</span>
              </label>

              <label className="flex min-h-10 items-center gap-2.5 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={includeRubric}
                  onChange={(e) => setIncludeRubric(e.target.checked)}
                  className="accent-primary w-4 h-4 rounded border-input"
                />
                <ClipboardList size={14} className="text-muted-foreground" aria-hidden="true" />
                <span className="text-sm group-hover:text-foreground text-muted-foreground transition-colors">Οδηγός Βαθμολόγησης</span>
              </label>

              <label className="flex min-h-10 items-center gap-2.5 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={includeMultiMethod}
                  onChange={(e) => setIncludeMultiMethod(e.target.checked)}
                  className="accent-primary w-4 h-4 rounded border-input"
                />
                <Layers size={14} className="text-muted-foreground" aria-hidden="true" />
                <span className="text-sm group-hover:text-foreground text-muted-foreground transition-colors">Πολλαπλές Μέθοδοι</span>
              </label>

              <label className="flex min-h-10 items-center gap-2.5 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={style === 'panhellenic'}
                  onChange={(e) => setStyle(e.target.checked ? 'panhellenic' : 'standard')}
                  className="accent-primary w-4 h-4 rounded border-input"
                />
                <GraduationCap size={14} className="text-muted-foreground" aria-hidden="true" />
                <span className="text-sm group-hover:text-foreground text-muted-foreground transition-colors">Πανελλήνιο Πρότυπο</span>
              </label>
            </div>

            {/* Template Configurator */}
            <TemplateConfigurator config={templateConfig} onChange={pipeline.setTemplateConfig} />
          </div>

          {/* Pipeline Stages */}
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
            onClick={() => { setMobileView('preview'); void handleGenerateExam(); }}
            disabled={loading || !hasTopic}
            className="w-full gap-2 h-11 text-sm font-medium"
          >
            {loading ? <RefreshCw className="animate-spin h-4 w-4" aria-hidden="true" /> : <FilePlus2 className="h-4 w-4" aria-hidden="true" />}
            {loading ? 'Δημιουργία...' : 'Δημιουργία Διαγωνίσματος'}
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

      {/* Main Content Area */}
      <div className={cn('min-h-0 min-w-0 flex-1 flex flex-col bg-muted/30', mobileView === 'preview' ? 'flex' : 'hidden lg:flex')}>
        {/* Header */}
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
              pagePath="/create"
              taskType={getTaskTypeFromPath('/create')}
              compact={true}
            />
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              disabled={!exam}
              onClick={() => {
                if (exam && pipeline.handleSave(exam, { tags: exam.tags || [] })) {
                  toast('Το διαγώνισμα αποθηκεύτηκε στη βιβλιοθήκη.', 'success');
                }
              }}
            >
              <Save className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> Αποθήκευση
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              disabled={!exam || exam.questions.length === 0}
              onClick={handleSaveAllQuestionsToBank}
            >
              <BookOpen className="h-4 w-4 text-muted-foreground" aria-hidden="true" /> Αποθήκευση στην Τράπεζα
            </Button>
            <Button size="sm" className="gap-2" disabled={!exam} onClick={handleDownloadSource}>
              <Download className="h-4 w-4" aria-hidden="true" /> Εξαγωγή LaTeX
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-auto p-4 flex justify-center sm:p-8">
          {!exam && !loading && (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground max-w-md text-center">
              <div className="w-14 h-14 rounded-lg border border-border bg-card flex items-center justify-center mb-4">
                <FileText className="h-4 w-4 opacity-60" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-medium text-foreground">Έτοιμο για Δημιουργία</h2>
              <p className="text-sm mt-2">
                Επιλέξτε ύλη, δυσκολία και πλήθος θεμάτων από τις ρυθμίσεις και πατήστε Δημιουργία Διαγωνίσματος.
              </p>
            </div>
          )}

          {loading && !exam && (
            <div className="flex flex-col items-center justify-center h-full space-y-4">
              <div className="w-10 h-10 rounded-full border-2 border-secondary border-t-primary animate-spin" />
              <p className="text-sm text-muted-foreground font-medium">Δημιουργία διαγωνίσματος...</p>
            </div>
          )}

          {exam && activeTab === 'code' && (
            <div className="w-full h-full bg-card border border-border rounded-md overflow-hidden flex flex-col">
              <div className="flex flex-row items-center justify-between p-2 border-b border-border bg-card">
                <span className="font-medium text-sm px-3">Κώδικας LaTeX</span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={async () => {
                      if (await pipeline.handleCopyLatex(exam)) {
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
                  title={exam.title}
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

          {exam && activeTab === 'preview' && (
            <PdfPreview
              exam={exam}
              onExamChange={(updatedExam) => {
                setExam(updatedExam);
                setCustomTags(updatedExam.tags || []);
                if (updatedExam.templateConfig) pipeline.setTemplateConfig(updatedExam.templateConfig);
              }}
              templateConfig={templateConfig}
              onConfigChange={(config) => {
                pipeline.setTemplateConfig(config);
                if (exam) setExam({ ...exam, templateConfig: config });
              }}
              onSaveQuestion={handleSaveSingleQuestionToBank}
            />
          )}

          {exam && activeTab === 'time' && (
            <Card className="w-full max-w-2xl h-fit">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Clock className="w-4 h-4" aria-hidden="true" /> Ανάλυση Χρόνου
                </CardTitle>
              </CardHeader>
              <CardContent>
                <TimeCalibration questions={exam.questions} totalMinutes={duration} />
              </CardContent>
            </Card>
          )}

          {exam && activeTab === 'flowchart' && (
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

export default ExamGenerator;
