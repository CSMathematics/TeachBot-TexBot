import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Brain, Sparkles, AlertCircle, CheckCircle, FileText, ChevronRight } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Label, Select } from '../components/ui';
import FileUploadZone from '../components/FileUploadZone';
import type { ParsedFile } from '../services/fileParser';
import { generateSyllabusFromContent, SyllabusGenerationParams, SyllabusGenerationResult } from '../services/geminiService';
import { getExerciseTypes } from '../services/syllabusService';
import { saveSyllabus, saveSyllabusTree } from '../services/syllabusStorage';
import { ExerciseType } from '../types';
import { useUser } from '../contexts/UserContext';
import { useToast } from '../components/Toast';
import { cn } from '../lib/utils';
import { useSettings } from '../contexts/SettingsContext';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';

type ImportStep = 'upload' | 'configure' | 'generating' | 'review' | 'complete';

const SyllabusImport: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useUser();
    const { toast } = useToast();
    const { getEffectiveModelConfig } = useSettings();

    const modelConfig = getEffectiveModelConfig('/curriculum/import');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [step, setStep] = useState<ImportStep>('upload');
    const [parsedFile, setParsedFile] = useState<ParsedFile | null>(null);
    const [exerciseTypes, setExerciseTypes] = useState<ExerciseType[]>([]);
    const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
    const [gradeLevel, setGradeLevel] = useState("Γ' Λυκείου");
    const [subject, setSubject] = useState('Μαθηματικά');
    const [language, setLanguage] = useState<'el' | 'en'>('el');
    const [generationResult, setGenerationResult] = useState<SyllabusGenerationResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    React.useEffect(() => {
        const loadTypes = async () => {
            try {
                const types = await getExerciseTypes();
                setExerciseTypes(types);
                setSelectedTypes(types.map(t => t.id));
            } catch (err) {
                console.error('Failed to load exercise types:', err);
            }
        };
        loadTypes();
    }, []);

    const handleFileParsed = useCallback((parsed: ParsedFile) => {
        setParsedFile(parsed);
        setError(null);
        setStep('configure');
    }, []);

    const handleFileError = useCallback((err: string) => {
        setError(err);
    }, []);

    const handleGenerate = useCallback(async () => {
        if (!parsedFile || !user?.id) return;

        setLoading(true);
        setError(null);

        try {
            const params: SyllabusGenerationParams = {
                content: parsedFile.text,
                exerciseTypes: exerciseTypes.filter(t => selectedTypes.includes(t.id)),
                gradeLevel,
                subject,
                language
            };

            const result = await generateSyllabusFromContent(params, modelOverride);
            setGenerationResult(result);
            setStep('review');
        } catch (err) {
            console.error('Generation failed:', err);
            setError(err instanceof Error ? err.message : 'Αποτυχία δημιουργίας ύλης.');
        } finally {
            setLoading(false);
        }
    }, [parsedFile, selectedTypes, gradeLevel, subject, language, exerciseTypes, user?.id]);

    const handleSave = useCallback(async () => {
        if (!generationResult || !user?.id) return;

        setLoading(true);
        try {
            const syllabusId = crypto.randomUUID();
            const syllabus = {
                id: syllabusId,
                name: parsedFile?.metadata.fileName.replace(/\.[^/.]+$/, '') || 'Εισαγόμενη ύλη',
                type: 'PERSONAL' as const,
                description: `Εισαγωγή από ${parsedFile?.metadata.fileName}`,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                ownerId: user.id,
                orgId: null
            };

            saveSyllabus(syllabus);

            const tree = generationResult.fields.map(field => ({
                ...field,
                syllabusId
            }));

            saveSyllabusTree(syllabusId, tree);

            toast('Η ύλη αποθηκεύτηκε.', 'success');
            navigate(`/curriculum/editor?id=${syllabusId}`);
        } catch (err) {
            console.error('Save failed:', err);
            toast('Αποτυχία αποθήκευσης.', 'error');
        } finally {
            setLoading(false);
        }
    }, [generationResult, parsedFile, user, navigate, toast]);

    const gradeOptions = [
        "Α' Γυμνασίου", "Β' Γυμνασίου", "Γ' Γυμνασίου",
        "Α' Λυκείου", "Β' Λυκείου", "Γ' Λυκείου"
    ];

    const renderStep = () => {
        switch (step) {
            case 'upload':
                return (
                    <Card className="max-w-2xl mx-auto">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <FileText className="w-4 h-4" aria-hidden="true" />
                                Μεταφόρτωση αρχείου ύλης
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <FileUploadZone
                                onFileParsed={handleFileParsed}
                                onError={handleFileError}
                                acceptedTypes={['.pdf', '.docx', '.txt', '.json']}
                                maxSizeMB={10}
                            />
                            <p className="text-xs text-muted-foreground text-center mt-4">
                                Το αρχείο αναλύεται τοπικά για κεφάλαια, λίστες και πίνακες πριν την παραγωγή δομής.
                            </p>
                        </CardContent>
                    </Card>
                );

            case 'configure':
                return (
                    <div className="max-w-3xl mx-auto space-y-6">
                        <Card>
                            <CardHeader>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <CardTitle>Ρυθμίσεις ανάλυσης</CardTitle>
                                    <div className="flex items-center gap-2">
                                        <ModelSelector
                                            pagePath="/curriculum/import"
                                            taskType={getTaskTypeFromPath('/curriculum/import')}
                                            compact={true}
                                        />
                                        <Button type="button" variant="ghost" size="sm" onClick={() => setStep('upload')}>
                                            <ArrowLeft className="w-4 h-4 mr-1" aria-hidden="true" />
                                            Αλλαγή αρχείου
                                        </Button>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="p-3 bg-muted/50 rounded border border-border">
                                    <p className="font-medium text-sm">{parsedFile?.metadata.fileName}</p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {parsedFile?.metadata.wordCount} λέξεις · {parsedFile?.structure.headings.length} επικεφαλίδες · {parsedFile?.structure.lists.length} λίστες
                                    </p>
                                </div>

                                <div className="grid gap-4 md:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label htmlFor="import-grade">Βαθμίδα</Label>
                                        <Select id="import-grade" value={gradeLevel} onChange={e => setGradeLevel(e.target.value)}>
                                            {gradeOptions.map(g => <option key={g} value={g}>{g}</option>)}
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="import-subject">Μάθημα</Label>
                                        <Select id="import-subject" value={subject} onChange={e => setSubject(e.target.value)}>
                                            <option value="Μαθηματικά">Μαθηματικά</option>
                                            <option value="Φυσική">Φυσική</option>
                                            <option value="Χημεία">Χημεία</option>
                                            <option value="Βιολογία">Βιολογία</option>
                                        </Select>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="import-language">Γλώσσα αποτελέσματος</Label>
                                    <Select id="import-language" value={language} onChange={e => setLanguage(e.target.value as 'el' | 'en')}>
                                        <option value="el">Ελληνικά</option>
                                        <option value="en">English</option>
                                    </Select>
                                </div>

                                <div className="space-y-2">
                                    <Label>Μορφές ασκήσεων</Label>
                                    <div className="max-h-60 overflow-y-auto space-y-2 border border-border rounded p-3">
                                        {exerciseTypes.map(t => (
                                            <label key={t.id} className="flex items-center gap-2.5 py-1 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedTypes.includes(t.id)}
                                                    onChange={e => setSelectedTypes(prev => e.target.checked ? [...prev, t.id] : prev.filter(id => id !== t.id))}
                                                    className="accent-primary w-4 h-4 rounded border-border"
                                                />
                                                <span className="text-sm">{t.name}</span>
                                                {t.description && <span className="text-xs text-muted-foreground ml-auto">{t.description}</span>}
                                            </label>
                                        ))}
                                        {exerciseTypes.length === 0 && (
                                            <p className="text-sm text-muted-foreground">Δεν υπάρχουν διαθέσιμες μορφές ασκήσεων.</p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex gap-3 pt-4">
                                    <Button type="button" variant="outline" onClick={() => setStep('upload')}>
                                        <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" />
                                        Πίσω
                                    </Button>
                                    <Button type="button" onClick={handleGenerate} disabled={loading || selectedTypes.length === 0} className="flex-1">
                                        {loading ? (
                                            <>
                                                <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                                                Ανάλυση κειμένου...
                                            </>
                                        ) : (
                                            <>
                                                <Brain className="w-4 h-4 mr-2" aria-hidden="true" />
                                                Δημιουργία δομής με AI
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                );

            case 'generating':
                return (
                    <Card className="max-w-xl mx-auto">
                        <CardContent className="py-12 text-center space-y-4">
                            <Loader2 className="w-4 h-4 animate-spin text-primary mx-auto" aria-hidden="true" />
                            <div>
                                <h3 className="text-lg font-medium">Δημιουργία ύλης με AI...</h3>
                                <p className="text-sm text-muted-foreground mt-1">Ανάλυση υλικού και αντιστοίχιση ασκήσεων.</p>
                            </div>
                        </CardContent>
                    </Card>
                );

            case 'review':
                return (
                    <div className="max-w-3xl mx-auto space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" />
                                    Επισκόπηση παραγόμενης ύλης
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                                    <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                                        <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        <span className="font-medium text-sm">Η δομή της ύλης ολοκληρώθηκε.</span>
                                    </div>
                                </div>

                                <div className="max-h-96 overflow-y-auto space-y-4">
                                    {generationResult?.fields.map(field => (
                                        <div key={field.Id} className="border border-border rounded-lg p-4 space-y-2">
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium">{field.Name}</span>
                                                <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary">Πεδίο</span>
                                            </div>
                                            {field.Description && <p className="text-sm text-muted-foreground">{field.Description}</p>}
                                            {field.children?.map(chapter => (
                                                <div key={chapter.Id} className="ml-4 border-l-2 border-border pl-4 py-2 space-y-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium text-sm">{chapter.Name}</span>
                                                        <span className="text-xs px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-400">Κεφάλαιο</span>
                                                    </div>
                                                    {chapter.children?.map(section => (
                                                        <div key={section.Id} className="ml-4 border-l border-border pl-3 py-1 space-y-1">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-sm">{section.Name}</span>
                                                                <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">Ενότητα</span>
                                                            </div>
                                                            {section.children?.map(para => (
                                                                <div key={para.Id} className="ml-4 pl-2 border-l border-border py-1 flex items-center gap-2">
                                                                    <span className="text-sm text-muted-foreground">{para.Name}</span>
                                                                    <span className={cn(
                                                                        "text-xs px-1.5 py-0.5 rounded",
                                                                        para.contentType === 'METHODOLOGY'
                                                                            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                                                            : 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400'
                                                                    )}>
                                                                        {para.contentType === 'METHODOLOGY' ? 'Μεθοδολογία' : 'Θεωρία'}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ))}
                                                </div>
                                            ))}
                                        </div>
                                    ))}
                                </div>

                                {(generationResult?.exerciseTypeMappings?.length ?? 0) > 0 && (
                                    <div className="p-3 bg-muted/50 rounded border border-border">
                                        <h4 className="font-medium text-sm mb-2">Αντιστοίχιση μορφών ασκήσεων</h4>
                                        <ul className="space-y-1 text-sm">
                                            {generationResult!.exerciseTypeMappings.map((m, i) => (
                                                <li key={i} className="flex items-center gap-2">
                                                    <span>{m.sourceName}</span>
                                                    <ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                                                    <span className={cn(
                                                        "px-1.5 py-0.5 rounded text-xs",
                                                        m.isNew
                                                            ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                                            : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                                    )}>
                                                        {m.isNew ? 'Νέα μορφή' : 'Υπάρχει ήδη'}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                <div className="flex gap-3 pt-4">
                                    <Button type="button" variant="outline" onClick={() => setStep('configure')}>
                                        <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" />
                                        Αλλαγές
                                    </Button>
                                    <Button type="button" onClick={handleSave} disabled={loading} className="flex-1">
                                        {loading ? (
                                            <>
                                                <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                                                Αποθήκευση...
                                            </>
                                        ) : (
                                            <>
                                                <CheckCircle className="w-4 h-4 mr-2" aria-hidden="true" />
                                                Αποθήκευση και άνοιγμα επεξεργαστή
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                );

            case 'complete':
                return (
                    <Card className="max-w-xl mx-auto">
                        <CardContent className="py-12 text-center space-y-4">
                            <CheckCircle className="w-14 h-14 text-emerald-600 dark:text-emerald-400 mx-auto" aria-hidden="true" />
                            <h3 className="text-xl font-medium">Η ύλη αποθηκεύτηκε.</h3>
                            <p className="text-muted-foreground text-sm">Μετάβαση στον επεξεργαστή ύλης...</p>
                        </CardContent>
                    </Card>
                );

            default:
                return null;
        }
    };

    return (
        <div className="p-4 sm:p-8 max-w-[1600px] mx-auto">
            <header className="mb-8">
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate('/curriculum')}
                    className="-ml-2 mb-3 text-muted-foreground gap-1.5"
                >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Πίσω στη διαχείριση ύλης
                </Button>
                <h1 className="text-3xl font-medium tracking-tight">Εισαγωγή ύλης από αρχείο</h1>
                <p className="text-muted-foreground text-sm mt-1">
                    Ανεβάστε αρχείο (PDF, DOCX, TXT, JSON) για αυτόματη εξαγωγή ενοτήτων και κεφαλαίων.
                </p>
            </header>

            {error && (
                <div className="mb-6 flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                </div>
            )}

            {renderStep()}
        </div>
    );
};

export default SyllabusImport;
