import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, Grid3x3, List, BookOpen, FileText, Download, Copy, Trash2, Plus, X, Archive, MoreHorizontal } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card, CardContent, Button, Input, Select } from '../components/ui';
import PdfPreview from '../components/PdfPreview';
import { cn } from '../lib/utils';
import { generateLatexFromExam } from '../lib/latexGenerator';
import { getLibrary, deleteExam, duplicateExam, saveExam } from '../services/storageService';
import { saveBankExercise, updateBankExerciseFromQuestion } from '../services/exerciseBankStorage';
import { useExamAutosave } from '../hooks/useExamAutosave';
import { TemplateConfig, DEFAULT_TEMPLATE_CONFIG } from '../services/templateService';
import { Exam } from '../types';
import { useToast } from '../components/Toast';

// Gradebook-style difficulty mark: three dots, filled up to the level
const DifficultyMark: React.FC<{ value: number; className?: string }> = ({ value, className }) => {
    const level = value < 33 ? 1 : value < 66 ? 2 : 3;
    const label = level === 1 ? 'Εύκολο' : level === 2 ? 'Μέτριο' : 'Δύσκολο';
    return (
        <span className={cn("inline-flex items-center gap-2 text-xs text-muted-foreground", className)}>
            <span className="flex items-center gap-0.5" aria-hidden="true">
                {[1, 2, 3].map(i => (
                    <span key={i} className={cn("w-1.5 h-1.5 rounded-full", i <= level ? "bg-foreground/60" : "bg-foreground/15")} />
                ))}
            </span>
            {label}
        </span>
    );
};

const Library: React.FC = () => {
    const { toast } = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const [items, setItems] = useState<Exam[]>([]);
    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState<'all' | 'exam' | 'worksheet'>('all');
    const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
    const { status: saveStatus, saveNow } = useExamAutosave(selectedExam);

    const loadLibrary = () => {
        const data = getLibrary();
        setItems(data);
    };

    useEffect(() => {
        loadLibrary();
        window.addEventListener('library-updated', loadLibrary);
        return () => window.removeEventListener('library-updated', loadLibrary);
    }, []);

    const requestedExamId = searchParams.get('id');
    useEffect(() => {
        if (!requestedExamId || selectedExam) return;
        const match = items.find(item => item.id === requestedExamId);
        if (match) {
            setSelectedExam(match);
            setTemplateConfig(match.templateConfig || DEFAULT_TEMPLATE_CONFIG);
        }
    }, [requestedExamId, items, selectedExam]);

    const handleDelete = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        if (confirm('Διαγραφή αυτού του στοιχείου από τη βιβλιοθήκη;')) {
            deleteExam(id);
            if (selectedExam?.id === id) {
                setSelectedExam(null);
            }
            toast('Το στοιχείο διαγράφηκε.', 'success');
        }
    };

    const handleDuplicate = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        duplicateExam(id);
        toast('Δημιουργήθηκε αντίγραφο.', 'success');
    };

    const handleDownload = (e: React.MouseEvent, item: Exam) => {
        e.stopPropagation();
        const latex = generateLatexFromExam(item);
        const blob = new Blob([latex], { type: 'application/x-latex' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const filename = item.title.replace(/[^a-zA-Z0-9\u0370-\u03FF\s-_]/g, '').trim() || 'exam';
        a.download = `${filename}.tex`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleSaveSingleQuestionToBank = async (q: any, updateExisting = false) => {
        try {
            const fallbackSyllabusId = selectedExam?.questions?.find(
                (item: any) => item.syllabusId && item.syllabusId !== 'mock'
            )?.syllabusId;
            const topicId = (q.syllabusId && q.syllabusId !== 'mock' ? q.syllabusId : null)
                || (q.parentId && q.parentId !== 'mock' ? q.parentId : null)
                || fallbackSyllabusId
                || null;

            if (updateExisting && q.bankExerciseId) {
                updateBankExerciseFromQuestion(q.bankExerciseId, q);
                toast('Η συνδεδεμένη άσκηση ενημερώθηκε στην Τράπεζα.', 'success');
                return;
            }

            // “Αποθήκευση ως νέα άσκηση” always creates a fresh bank record —
            // it never overwrites an existing linked exercise.
            const saved = saveBankExercise({
                title: selectedExam?.title ? `Άσκηση από Βιβλιοθήκη (${selectedExam.title})` : 'Άσκηση από Βιβλιοθήκη',
                content: q.content,
                difficulty: q.difficulty === 'Easy' ? 1 : q.difficulty === 'Medium' ? 3 : 5,
                typeId: null,
                hasSolution: !!q.solution,
                solution: q.solution || '',
                tags: Array.isArray(q.tags) ? q.tags : [],
                isPublic: false,
                ownerId: 'user_1',
                topicId,
            });
            if (selectedExam && q.id) {
                const linkedExam = {
                    ...selectedExam,
                    questions: selectedExam.questions.map(question => question.id === q.id
                        ? { ...question, bankExerciseId: saved.id }
                        : question),
                };
                setSelectedExam(linkedExam);
                setItems(prev => prev.map(item => item.id === linkedExam.id ? linkedExam : item));
                saveExam(linkedExam);
            }
            toast(q.bankExerciseId
                ? 'Δημιουργήθηκε νέα άσκηση στην Τράπεζα και το έγγραφο συνδέθηκε με αυτήν.'
                : 'Η άσκηση αποθηκεύτηκε στην Τράπεζα και συνδέθηκε με το έγγραφο.', 'success');
        } catch (e: any) {
            toast(e.message, 'error');
        }
    };

    const filtered = useMemo(() => {
        return items.filter(item => {
            const itemType = item.type || 'exam';
            if (typeFilter !== 'all' && itemType !== typeFilter) return false;

            // Difficulty is stored as a number 0-100; map it to the filter labels
            if (difficultyFilter !== 'all') {
                const diffLabel = item.difficulty < 33 ? 'Εύκολο' : item.difficulty < 66 ? 'Μέτριο' : 'Δύσκολο';
                if (diffLabel !== difficultyFilter) return false;
            }

            if (search.trim()) {
                const q = search.toLowerCase();
                return item.title.toLowerCase().includes(q) ||
                    item.subject.toLowerCase().includes(q) ||
                    (item.tags || []).some(t => t.includes(q));
            }
            return true;
        });
    }, [items, search, typeFilter, difficultyFilter]);

    const examCount = items.filter(i => (i.type || 'exam') === 'exam').length;
    const worksheetCount = items.filter(i => i.type === 'worksheet').length;

    const typeFilters = [
        { key: 'all' as const, label: 'Σύνολο αρχείων', count: items.length, icon: Archive },
        { key: 'exam' as const, label: 'Εξετάσεις', count: examCount, icon: BookOpen },
        { key: 'worksheet' as const, label: 'Φυλλάδια', count: worksheetCount, icon: FileText },
    ];

    const formatDate = (d: string) => {
        try {
            const date = new Date(d);
            return date.toLocaleDateString('el-GR', { day: 'numeric', month: 'short' });
        } catch { return '-'; }
    };

    const [previewWidth, setPreviewWidth] = useState(850);
    const [workspaceWidth, setWorkspaceWidth] = useState(0);
    const [libraryPaneWidth, setLibraryPaneWidth] = useState(0);
    const [isResizing, setIsResizing] = useState(false);
    const workspaceRef = useRef<HTMLDivElement>(null);
    const libraryPaneRef = useRef<HTMLDivElement>(null);
    const [templateConfig, setTemplateConfig] = useState<TemplateConfig>(DEFAULT_TEMPLATE_CONFIG);
    const compactLibrary = libraryPaneWidth > 0 && libraryPaneWidth < 760;
    const minimalLibrary = libraryPaneWidth > 0 && libraryPaneWidth < 520;

    useEffect(() => {
        const workspace = workspaceRef.current;
        const libraryPane = libraryPaneRef.current;
        if (!workspace || !libraryPane || typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(() => {
            setWorkspaceWidth(workspace.clientWidth);
            setLibraryPaneWidth(libraryPane.clientWidth);
        });
        observer.observe(workspace);
        observer.observe(libraryPane);
        setWorkspaceWidth(workspace.clientWidth);
        setLibraryPaneWidth(libraryPane.clientWidth);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (workspaceWidth <= 0) return;
        const maxPreviewWidth = Math.max(320, workspaceWidth - 260);
        setPreviewWidth(current => Math.min(current, maxPreviewWidth));
    }, [workspaceWidth]);

    const startResizing = React.useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        setIsResizing(true);
    }, []);

    const stopResizing = React.useCallback(() => {
        setIsResizing(false);
    }, []);

    const resize = React.useCallback(
        (mouseMoveEvent: MouseEvent) => {
            if (isResizing && workspaceRef.current) {
                const bounds = workspaceRef.current.getBoundingClientRect();
                const newWidth = bounds.right - mouseMoveEvent.clientX;
                const maxPreviewWidth = Math.max(320, bounds.width - 260);
                if (newWidth >= 320 && newWidth <= maxPreviewWidth) {
                    setPreviewWidth(newWidth);
                }
            }
        },
        [isResizing]
    );

    useEffect(() => {
        if (isResizing) {
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
        } else {
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        }

        window.addEventListener("mousemove", resize);
        window.addEventListener("mouseup", stopResizing);
        return () => {
            window.removeEventListener("mousemove", resize);
            window.removeEventListener("mouseup", stopResizing);
        };
    }, [resize, stopResizing, isResizing]);

    const rowActions = (item: Exam, compact = false) => compact ? (
        <details className="group/actions relative shrink-0">
            <summary
                aria-label={`Ενέργειες για ${item.title}`}
                title="Ενέργειες εγγράφου"
                className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden"
            >
                <MoreHorizontal size={18} aria-hidden="true" />
            </summary>
            <div className="absolute right-0 top-full z-30 mt-1 flex gap-1 rounded-lg border border-border bg-popover p-1 shadow-lg">
                <Button type="button" variant="ghost" size="icon" className="h-10 w-10" onClick={(e) => handleDownload(e, item)} aria-label={`Λήψη LaTeX για ${item.title}`} title="Λήψη LaTeX">
                    <Download size={16} aria-hidden="true" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-10 w-10" onClick={(e) => handleDuplicate(e, item.id)} aria-label={`Δημιουργία αντιγράφου για ${item.title}`} title="Δημιουργία αντιγράφου">
                    <Copy size={16} aria-hidden="true" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-10 w-10 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={(e) => handleDelete(e, item.id)} aria-label={`Διαγραφή ${item.title}`} title="Διαγραφή">
                    <Trash2 size={16} aria-hidden="true" />
                </Button>
            </div>
        </details>
    ) : (
        <div className="flex shrink-0 gap-1 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={(e) => handleDownload(e, item)}
                aria-label={`Λήψη LaTeX για ${item.title}`}
                title="Λήψη LaTeX"
            >
                <Download size={16} aria-hidden="true" />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={(e) => handleDuplicate(e, item.id)}
                aria-label={`Δημιουργία αντιγράφου για ${item.title}`}
                title="Δημιουργία αντιγράφου"
            >
                <Copy size={16} aria-hidden="true" />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                onClick={(e) => handleDelete(e, item.id)}
                aria-label={`Διαγραφή ${item.title}`}
                title="Διαγραφή"
            >
                <Trash2 size={16} aria-hidden="true" />
            </Button>
        </div>
    );

    return (
        <div ref={workspaceRef} className={cn(
            "flex h-full w-full min-w-0 overflow-hidden bg-background relative",
            isResizing && "select-none"
        )}>
            <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
                <div
                    ref={libraryPaneRef}
                    className={cn(
                        "mx-auto w-full max-w-[1600px] space-y-6",
                        compactLibrary ? "p-3" : "p-4 sm:p-6 xl:p-8"
                    )}
                >
                    <header className={cn(
                        "flex gap-3",
                        minimalLibrary ? "flex-row items-center justify-between" : compactLibrary ? "flex-col" : "flex-col md:flex-row md:items-center md:justify-between"
                    )}>
                        <div className="min-w-0">
                            <h1 className={cn("font-medium", minimalLibrary ? "text-xl" : compactLibrary ? "text-2xl" : "text-3xl")}>Βιβλιοθήκη</h1>
                            <p className="mt-1 truncate text-sm text-muted-foreground" title={`Ιστορικό εξετάσεων και φυλλαδίων (${items.length} αρχεία)`}>
                                {minimalLibrary ? `${items.length} αρχεία` : `Ιστορικό εξετάσεων και φυλλαδίων (${items.length} αρχεία)`}
                            </p>
                        </div>
                        <div className={cn("flex flex-wrap gap-2", minimalLibrary && "gap-1")}>
                            <Link to="/create">
                                <Button className={cn("gap-2", minimalLibrary && "h-10 w-10 px-0")} aria-label={minimalLibrary ? "Νέα Εξέταση" : undefined} title={minimalLibrary ? "Νέα Εξέταση" : undefined}>
                                    <Plus size={16} aria-hidden="true" />
                                    <span className={minimalLibrary ? "sr-only" : undefined}>Νέα Εξέταση</span>
                                </Button>
                            </Link>
                            <Link to="/worksheet">
                                <Button variant="outline" className={cn("gap-2", minimalLibrary && "h-10 w-10 px-0")} aria-label={minimalLibrary ? "Νέο Φυλλάδιο" : undefined} title={minimalLibrary ? "Νέο Φυλλάδιο" : undefined}>
                                    <FileText size={16} aria-hidden="true" />
                                    <span className={minimalLibrary ? "sr-only" : undefined}>Νέο Φυλλάδιο</span>
                                </Button>
                            </Link>
                        </div>
                    </header>

                    {minimalLibrary ? (
                        <div className="flex max-w-full items-center gap-2 overflow-x-auto pb-1" role="group" aria-label="Φίλτρο τύπου εγγράφου">
                            {typeFilters.map(f => {
                                const active = typeFilter === f.key;
                                const Icon = f.icon;
                                const label = f.key === 'all' ? 'Όλα' : f.key === 'exam' ? 'Εξετάσεις' : 'Φυλλάδια';
                                return (
                                    <button
                                        key={f.key}
                                        type="button"
                                        onClick={() => setTypeFilter(f.key === 'all' ? 'all' : typeFilter === f.key ? 'all' : f.key)}
                                        aria-label={`${f.label}: ${f.count}`}
                                        aria-pressed={active}
                                        className={cn(
                                            "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                            active ? "border-primary/40 bg-accent text-foreground" : "border-border bg-card text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                                        )}
                                    >
                                        <Icon className="h-4 w-4" aria-hidden="true" />
                                        <span>{label}</span>
                                        <span className="tabular-nums">{f.count}</span>
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="grid grid-cols-3 gap-4">
                            {typeFilters.map(f => {
                                const active = typeFilter === f.key;
                                const Icon = f.icon;
                                return (
                                    <button
                                        key={f.key}
                                        type="button"
                                        onClick={() => setTypeFilter(f.key === 'all' ? 'all' : typeFilter === f.key ? 'all' : f.key)}
                                        aria-pressed={active}
                                        className={cn(
                                            "flex min-w-0 items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-4",
                                            active ? "border-foreground/20 bg-accent" : "border-border hover:bg-accent/60"
                                        )}
                                    >
                                        <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded bg-background/60 text-muted-foreground sm:flex">
                                            <Icon className="h-4 w-4" aria-hidden="true" />
                                        </span>
                                        <span className="min-w-0">
                                            <span className="block text-2xl font-medium leading-8 tabular-nums">{f.count}</span>
                                            <span className="block text-xs leading-4 text-muted-foreground">{f.label}</span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    <div className={cn("flex gap-3", compactLibrary ? "flex-col" : "flex-col sm:flex-row sm:items-center sm:justify-between")}>
                        <div className={cn("flex min-w-0 flex-1", minimalLibrary ? "items-center gap-2" : "items-center gap-3")}>
                            <div className={cn("relative min-w-0 flex-1", minimalLibrary ? "max-w-none" : "max-w-sm")}>
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                                <Input
                                    aria-label="Αναζήτηση στη βιβλιοθήκη"
                                    placeholder={minimalLibrary ? "Αναζήτηση…" : "Αναζήτηση"}
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="pl-9"
                                />
                            </div>
                            <Select
                                aria-label="Φίλτρο επιπέδου δυσκολίας"
                                value={difficultyFilter}
                                onChange={(e) => setDifficultyFilter(e.target.value)}
                                className={cn("shrink-0", minimalLibrary ? "w-32" : "w-40")}
                            >
                                <option value="all">Όλα τα επίπεδα</option>
                                <option value="Εύκολο">Εύκολο</option>
                                <option value="Μέτριο">Μέτριο</option>
                                <option value="Δύσκολο">Δύσκολο</option>
                            </Select>
                        </div>

                        <div className={cn("self-start rounded-lg bg-muted p-1", minimalLibrary ? "hidden" : "flex")} role="group" aria-label="Τρόπος προβολής">
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                aria-label="Προβολή πλέγματος"
                                aria-pressed={!minimalLibrary && viewMode === 'grid'}
                                disabled={minimalLibrary}
                                className={cn(
                                    "min-h-10 min-w-10 rounded flex items-center justify-center transition-colors",
                                    !minimalLibrary && viewMode === 'grid' ? "bg-foreground/10 text-foreground" : "text-muted-foreground hover:text-foreground",
                                    minimalLibrary && "cursor-not-allowed opacity-50"
                                )}
                            >
                                <Grid3x3 size={16} aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                aria-label="Προβολή λίστας"
                                aria-pressed={minimalLibrary || viewMode === 'list'}
                                className={cn(
                                    "min-h-10 min-w-10 rounded flex items-center justify-center transition-colors",
                                    minimalLibrary || viewMode === 'list' ? "bg-foreground/10 text-foreground" : "text-muted-foreground hover:text-foreground"
                                )}
                            >
                                <List size={16} aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    {viewMode === 'grid' && !minimalLibrary ? (
                        <div
                            className={cn("grid", compactLibrary ? "gap-2" : "gap-4")}
                            style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${compactLibrary ? '240px' : '280px'}), 1fr))` }}
                        >
                            {filtered.map(item => {
                                const isExam = (item.type || 'exam') === 'exam';

                                return (
                                    <Card
                                        key={item.id}
                                        className={cn(
                                            "group min-w-0 transition-colors border flex flex-col",
                                            selectedExam?.id === item.id ? "border-primary ring-1 ring-primary/30" : "border-border hover:border-foreground/20"
                                        )}
                                    >
                                        <CardContent className={cn("min-w-0 flex flex-1 flex-col", compactLibrary ? "space-y-3 p-3" : "space-y-4 p-5")}>
                                            <div className="flex min-w-0 items-center justify-between gap-2">
                                                <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                                                    {isExam ? (
                                                        <BookOpen className="w-4 h-4" aria-hidden="true" />
                                                    ) : (
                                                        <FileText className="w-4 h-4" aria-hidden="true" />
                                                    )}
                                                    <span className="truncate">{isExam ? 'Εξέταση' : 'Φυλλάδιο'}</span>
                                                </span>
                                                {rowActions(item, compactLibrary)}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => { setSelectedExam(item); setTemplateConfig(item.templateConfig || DEFAULT_TEMPLATE_CONFIG); }}
                                                className="min-w-0 flex-1 space-y-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                <div>
                                                    <h3 className={cn("font-medium leading-snug text-foreground", compactLibrary ? "text-sm line-clamp-2 break-words" : "text-sm line-clamp-2")} title={item.title}>{item.title}</h3>
                                                    <p className="mt-1 truncate text-xs text-muted-foreground" title={item.gradeLevel}>{item.gradeLevel}</p>
                                                </div>

                                                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                    <span className="font-mono tabular-nums">{formatDate(item.createdAt)}</span>
                                                    <span className="font-mono tabular-nums">{item.questions?.length || 0} ερωτήσεις</span>
                                                    <DifficultyMark value={item.difficulty} />
                                                </div>

                                                {(item.tags || []).length > 0 && (
                                                    <div className="flex flex-wrap gap-1">
                                                        {(item.tags || []).slice(0, 3).map(tag => (
                                                            <span key={tag} className="text-xs bg-muted px-2 py-0.5 rounded text-muted-foreground">
                                                                {tag}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </button>

                                            {(item.agents || []).length > 0 && (
                                                <div className="flex items-center justify-between gap-2 pt-3 border-t border-border text-xs text-muted-foreground">
                                                    <span>Επιμέλεια</span>
                                                    <span className="font-mono tabular-nums">{item.agents!.length} {item.agents!.length === 1 ? 'βοηθός' : 'βοηθοί'}</span>
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {filtered.map(item => {
                                const isExam = (item.type || 'exam') === 'exam';

                                return (
                                    <Card
                                        key={item.id}
                                        className={cn(
                                            "group min-w-0 transition-colors border",
                                            selectedExam?.id === item.id ? "border-primary ring-1 ring-primary/30" : "border-border hover:border-foreground/20"
                                        )}
                                    >
                                        <CardContent className={cn("flex min-w-0 items-center", compactLibrary ? "gap-2 p-2" : "gap-4 p-4")}>
                                            <button
                                                type="button"
                                                onClick={() => { setSelectedExam(item); setTemplateConfig(item.templateConfig || DEFAULT_TEMPLATE_CONFIG); }}
                                                className={cn("flex min-w-0 flex-1 text-left rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", compactLibrary ? "items-start gap-2" : "items-center gap-4")}
                                            >
                                                <span className={cn("rounded-md bg-muted text-muted-foreground flex items-center justify-center shrink-0", compactLibrary ? "h-8 w-8" : "h-10 w-10")}>
                                                    {isExam ? <BookOpen className="w-4 h-4" aria-hidden="true" /> : <FileText className="w-4 h-4" aria-hidden="true" />}
                                                </span>

                                                <span className="flex-1 min-w-0">
                                                    <span className={cn("flex min-w-0 gap-x-3 gap-y-1", compactLibrary ? "flex-col items-start" : "items-center")}>
                                                        <span className="min-w-0 truncate text-sm font-medium text-foreground" title={item.title}>{item.title}</span>
                                                        <DifficultyMark value={item.difficulty} className={cn("shrink-0", compactLibrary && "text-[10px] gap-1")} />
                                                    </span>
                                                    <span className={cn("mt-1 flex min-w-0 flex-wrap items-center text-xs text-muted-foreground font-mono tabular-nums", compactLibrary ? "gap-x-2 gap-y-0.5" : "gap-x-3 gap-y-1")}>
                                                        <span className="max-w-full truncate">{item.gradeLevel}</span>
                                                        {!compactLibrary && <span aria-hidden="true">·</span>}
                                                        <span>{(item.questions || []).length} ερωτήσεις</span>
                                                        {!compactLibrary && <span aria-hidden="true">·</span>}
                                                        <span>{formatDate(item.createdAt)}</span>
                                                    </span>
                                                </span>
                                            </button>

                                            {rowActions(item, compactLibrary)}
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}

                    {filtered.length === 0 && (
                        <div className="text-center py-16 text-muted-foreground">
                            <BookOpen className="w-4 h-4 mx-auto mb-4 opacity-60" aria-hidden="true" />
                            <p className="font-medium text-foreground text-sm">Δεν βρέθηκαν αποτελέσματα</p>
                            <p className="text-sm mt-1">Δημιουργήστε νέο διαγώνισμα ή φυλλάδιο για να εμφανιστεί εδώ</p>
                        </div>
                    )}
                </div>
            </div>

            {selectedExam && (
                <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Αλλαγή πλάτους προεπισκόπησης"
                    aria-valuenow={previewWidth}
                    className={cn(
                        "hidden lg:flex w-1 bg-border hover:bg-foreground/20 cursor-col-resize transition-colors z-20 items-center justify-center",
                        isResizing && "bg-primary/60"
                    )}
                    onMouseDown={startResizing}
                >
                    <div className="h-8 w-0.5 bg-muted-foreground/40 rounded-full" />
                </div>
            )}

            {selectedExam && (
                <aside
                    aria-label="Προεπισκόπηση εγγράφου"
                    className="w-full lg:w-[var(--preview-w)] shrink-0 border-l border-border bg-card flex flex-col h-full z-20 absolute inset-0 lg:static"
                    style={{ '--preview-w': `${previewWidth}px` } as React.CSSProperties}
                >
                    <div className="h-14 border-b border-border flex items-center justify-between px-4 bg-card shrink-0">
                        <div className="flex items-center gap-3 overflow-hidden">
                            <span className="text-xs font-mono text-muted-foreground shrink-0">Προεπισκόπηση</span>
                            <h2 className="font-medium truncate text-sm text-foreground" title={selectedExam.title}>{selectedExam.title}</h2>
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            onClick={() => {
                                saveNow();
                                setSelectedExam(null);
                                if (searchParams.has('id')) {
                                    const next = new URLSearchParams(searchParams);
                                    next.delete('id');
                                    setSearchParams(next, { replace: true });
                                }
                            }}
                            aria-label="Κλείσιμο προεπισκόπησης"
                        >
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                    <div className="flex-1 overflow-hidden min-h-0 bg-background">
                        <PdfPreview
                            exam={selectedExam}
                            className="h-full border-0"
                            onExamChange={(updatedExam) => {
                                setSelectedExam(updatedExam);
                                setItems(prev => prev.map(item => item.id === updatedExam.id ? updatedExam : item));
                                if (updatedExam.templateConfig) setTemplateConfig(updatedExam.templateConfig);
                            }}
                            saveStatus={saveStatus}
                            onSave={saveNow}
                            templateConfig={templateConfig}
                            onConfigChange={setTemplateConfig}
                            onSaveQuestion={handleSaveSingleQuestionToBank}
                        />
                    </div>
                </aside>
            )}
        </div>
    );
};

export default Library;