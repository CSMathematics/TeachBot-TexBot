import React, { useState, useEffect } from 'react';
import { Button, Badge, Select } from './ui';
import { Search, Loader2, AlertCircle, LayoutGrid, List, X, ExternalLink, Calendar, Tag, Book, BarChart, ArrowUp, ArrowDown, Copy, Check, Trash2 } from 'lucide-react';
import LatexRenderer from './LatexRenderer';
import { listBankExercises, recordBankExerciseUsage, deleteBankExercise } from '../services/exerciseBankStorage';
import { useToast } from './Toast';

interface ExerciseBankViewProps {
    onSelect?: (exercise: any) => void;
    embedded?: boolean;
    initialFilterTag?: string;
}

type SortCol = 'title' | 'subject' | 'chapter' | 'section' | 'paragraph' | 'tags' | 'difficulty' | 'type' | 'curriculum' | 'createdAt';

const textCollator = new Intl.Collator('el', { numeric: true, sensitivity: 'base' });

export function ExerciseBankView({ onSelect, embedded = false, initialFilterTag }: ExerciseBankViewProps) {
    const { toast } = useToast();
    const [activeTab, setActiveTab] = useState<'my' | 'public'>('my');
    const [exercises, setExercises] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
    const [selectedExercise, setSelectedExercise] = useState<any | null>(null);

    const [filterTitle, setFilterTitle] = useState('');
    const [filterSubject, setFilterSubject] = useState('');
    const [filterChapter, setFilterChapter] = useState('');
    const [filterSection, setFilterSection] = useState('');
    const [filterParagraph, setFilterParagraph] = useState('');
    const [filterDifficulty, setFilterDifficulty] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterCurriculum, setFilterCurriculum] = useState('');
    const [filterTag, setFilterTag] = useState('');
    const [selectedFilterTags, setSelectedFilterTags] = useState<string[]>(() =>
        initialFilterTag ? [initialFilterTag] : []
    );

    useEffect(() => {
        if (initialFilterTag) {
            setSelectedFilterTags([initialFilterTag]);
        }
    }, [initialFilterTag]);

    const [sortCol, setSortCol] = useState<SortCol>('title');
    const [sortDesc, setSortDesc] = useState(false);

    const fetchExercises = async () => {
        setLoading(true);
        setError(null);
        setSelectedExercise(null);
        try {
            const data = activeTab === 'public'
                ? listBankExercises({ isPublic: true })
                : listBankExercises({ ownerId: 'user_1' });
            setExercises(data);
        } catch (err: any) {
            setError(err?.message || 'Σφάλμα κατά τη φόρτωση των ασκήσεων.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchExercises();
        const handleUpdate = () => fetchExercises();
        window.addEventListener('exercise-bank-updated', handleUpdate);
        window.addEventListener('syllabus-updated', handleUpdate);
        return () => {
            window.removeEventListener('exercise-bank-updated', handleUpdate);
            window.removeEventListener('syllabus-updated', handleUpdate);
        };
    }, [activeTab]);

    const handleSelectAction = async (ex: any) => {
        try {
            recordBankExerciseUsage(ex.id);
        } finally {
            if (onSelect) {
                onSelect(ex);
            }
        }
    };

    const handleCopyLatex = async (ex: any) => {
        try {
            await navigator.clipboard.writeText(ex.content || '');
            setCopiedId(ex.id);
            toast('Ο κώδικας LaTeX αντιγράφηκε.', 'success');
            setTimeout(() => setCopiedId(prev => (prev === ex.id ? null : prev)), 2000);
        } catch {
            toast('Αποτυχία αντιγραφής στο πρόχειρο.', 'error');
        }
    };

    const handleDeleteExercise = (ex: any) => {
        if (!confirm(`Διαγραφή της άσκησης «${ex.title || 'Χωρίς τίτλο'}» από την Τράπεζα;`)) return;
        try {
            deleteBankExercise(ex.id);
            if (selectedExercise?.id === ex.id) {
                setSelectedExercise(null);
            }
            toast('Η άσκηση διαγράφηκε από την Τράπεζα.', 'success');
        } catch {
            toast('Αποτυχία διαγραφής άσκησης.', 'error');
        }
    };

    const getExerciseTypeLabel = (ex: any) => {
        if (ex.typeId) return ex.typeId;
        return ex.hasSolution ? 'Με λύση' : 'Άσκηση';
    };

    const availableTags = React.useMemo(() => {
        const seen = new Map<string, string>();
        for (const ex of exercises) {
            for (const raw of ex.tags || []) {
                if (typeof raw !== 'string') continue;
                const trimmed = raw.trim();
                if (!trimmed) continue;
                const key = trimmed.toLowerCase();
                if (!seen.has(key)) seen.set(key, trimmed);
            }
        }
        return Array.from(seen.values()).sort((a, b) => textCollator.compare(a, b));
    }, [exercises]);

    const toggleFilterTag = (tag: string) => {
        const key = tag.toLowerCase();
        setSelectedFilterTags(prev =>
            prev.some(t => t.toLowerCase() === key)
                ? prev.filter(t => t.toLowerCase() !== key)
                : [...prev, tag]
        );
    };

    const filteredAndSortedExercises = exercises
        .filter(ex => {
            const matchTitle = !filterTitle || (ex.title || '').toLowerCase().includes(filterTitle.toLowerCase());
            const matchSubject = !filterSubject || (ex.topic?.subject?.title || '').toLowerCase().includes(filterSubject.toLowerCase());
            const matchChapter = !filterChapter || (ex.topic?.chapter?.title || '').toLowerCase().includes(filterChapter.toLowerCase());
            const matchSection = !filterSection || (ex.topic?.section?.title || '').toLowerCase().includes(filterSection.toLowerCase());
            const matchParagraph = !filterParagraph || (ex.topic?.paragraph?.title || '').toLowerCase().includes(filterParagraph.toLowerCase());
            const matchCurriculum = !filterCurriculum || (ex.topic?.curriculum?.title || '').toLowerCase().includes(filterCurriculum.toLowerCase());
            const matchDiff = !filterDifficulty || String(ex.difficulty) === filterDifficulty;
            const matchType = !filterType || getExerciseTypeLabel(ex).toLowerCase().includes(filterType.toLowerCase());
            const exTagsLower = (ex.tags || []).map((t: string) => String(t).toLowerCase());
            const matchTagText = !filterTag || exTagsLower.some((t: string) => t.includes(filterTag.toLowerCase()));
            const matchTagChips = selectedFilterTags.length === 0 || selectedFilterTags.every(sel => exTagsLower.includes(sel.toLowerCase()));

            return matchTitle && matchSubject && matchChapter && matchSection && matchParagraph && matchDiff && matchType && matchCurriculum && matchTagText && matchTagChips;
        })
        .sort((a, b) => {
            if (sortCol === 'difficulty') {
                const diff = (a.difficulty || 0) - (b.difficulty || 0);
                return sortDesc ? -diff : diff;
            }
            if (sortCol === 'createdAt') {
                const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                const diff = (Number.isNaN(timeA) ? 0 : timeA) - (Number.isNaN(timeB) ? 0 : timeB);
                return sortDesc ? -diff : diff;
            }

            let valA = '';
            let valB = '';
            if (sortCol === 'title') { valA = a.title || ''; valB = b.title || ''; }
            if (sortCol === 'subject') { valA = a.topic?.subject?.title || ''; valB = b.topic?.subject?.title || ''; }
            if (sortCol === 'chapter') { valA = a.topic?.chapter?.title || ''; valB = b.topic?.chapter?.title || ''; }
            if (sortCol === 'section') { valA = a.topic?.section?.title || ''; valB = b.topic?.section?.title || ''; }
            if (sortCol === 'paragraph') { valA = a.topic?.paragraph?.title || ''; valB = b.topic?.paragraph?.title || ''; }
            if (sortCol === 'tags') { valA = (a.tags || []).join(', '); valB = (b.tags || []).join(', '); }
            if (sortCol === 'curriculum') { valA = a.topic?.curriculum?.title || ''; valB = b.topic?.curriculum?.title || ''; }
            if (sortCol === 'type') { valA = getExerciseTypeLabel(a); valB = getExerciseTypeLabel(b); }

            const cmp = textCollator.compare(valA, valB);
            return sortDesc ? -cmp : cmp;
        });

    const toggleSort = (col: SortCol) => {
        if (sortCol === col) setSortDesc(!sortDesc);
        else { setSortCol(col); setSortDesc(false); }
    };

    const hasActiveFilters = Boolean(
        filterTitle || filterSubject || filterChapter || filterSection || filterParagraph || filterDifficulty || filterType || filterCurriculum || filterTag || selectedFilterTags.length > 0
    );

    const clearFilters = () => {
        setFilterTitle('');
        setFilterSubject('');
        setFilterChapter('');
        setFilterSection('');
        setFilterParagraph('');
        setFilterDifficulty('');
        setFilterType('');
        setFilterCurriculum('');
        setFilterTag('');
        setSelectedFilterTags([]);
    };

    const renderSortIcon = (col: SortCol) => {
        if (sortCol !== col) return null;
        return sortDesc
            ? <ArrowDown className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />
            : <ArrowUp className="w-4 h-4 shrink-0 text-primary" aria-hidden="true" />;
    };

    const countLabel = filteredAndSortedExercises.length === 1 ? '1 άσκηση' : `${filteredAndSortedExercises.length} ασκήσεις`;

    return (
        <div className="flex flex-1 overflow-hidden h-full bg-background text-foreground relative">
            <div className="flex-1 flex flex-col overflow-hidden min-w-0">
                <div className="px-4 sm:px-6 py-3 border-b border-border bg-card flex flex-wrap justify-between items-center gap-3 shrink-0">
                    <div className="flex items-center gap-3">
                        <Select
                            aria-label="Συλλογή ασκήσεων"
                            className="h-9 w-44"
                            value={activeTab}
                            onChange={(e) => setActiveTab(e.target.value as 'my' | 'public')}
                        >
                            <option value="my">Οι ασκήσεις μου</option>
                            <option value="public">Δημόσιες ασκήσεις</option>
                        </Select>
                        <Badge variant="secondary" className="text-xs font-medium">
                            {countLabel}
                        </Badge>
                        {hasActiveFilters && (
                            <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="h-8 text-xs">
                                Καθαρισμός φίλτρων
                            </Button>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex bg-muted p-1 rounded-md border border-border" role="group" aria-label="Τρόπος προβολής">
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                aria-label="Προβολή λίστας"
                                aria-pressed={viewMode === 'list'}
                                className={`min-h-8 min-w-8 p-1.5 rounded flex items-center justify-center transition-colors ${viewMode === 'list' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                <List className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                aria-label="Προβολή πλέγματος"
                                aria-pressed={viewMode === 'grid'}
                                className={`min-h-8 min-w-8 p-1.5 rounded flex items-center justify-center transition-colors ${viewMode === 'grid' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                </div>

                {availableTags.length > 0 && (
                    <div className="px-4 sm:px-6 py-2 border-b border-border bg-card/50 flex flex-wrap items-center gap-1.5 shrink-0" role="group" aria-label="Φίλτρο ετικετών">
                        <span className="text-xs text-muted-foreground mr-1 inline-flex items-center gap-1">
                            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                            Ετικέτες:
                        </span>
                        {availableTags.map(tag => {
                            const active = selectedFilterTags.some(t => t.toLowerCase() === tag.toLowerCase());
                            return (
                                <button
                                    key={tag}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => toggleFilterTag(tag)}
                                    className={`px-2 py-0.5 rounded-md text-xs border transition-colors ${
                                        active
                                            ? 'bg-primary text-primary-foreground border-primary'
                                            : 'bg-background text-muted-foreground border-border hover:text-foreground hover:border-input'
                                    }`}
                                >
                                    {tag}
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className="flex-1 overflow-y-auto flex relative">
                    <div className="flex-1 overflow-y-auto p-0 relative">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3 p-8">
                                <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                                <p>Φόρτωση ασκήσεων...</p>
                            </div>
                        ) : error ? (
                            <div className="flex flex-col items-center justify-center h-full text-destructive gap-3 p-8">
                                <AlertCircle className="w-4 h-4" aria-hidden="true" />
                                <p>{error}</p>
                            </div>
                        ) : exercises.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3 p-8 text-center">
                                <Search className="w-4 h-4 opacity-40" aria-hidden="true" />
                                <p className="text-base font-medium text-foreground">Δεν υπάρχουν αποθηκευμένες ασκήσεις</p>
                                <p className="text-sm">Δημιουργήστε ή αποθηκεύστε μια άσκηση από ένα διαγώνισμα για να εμφανιστεί εδώ.</p>
                            </div>
                        ) : (
                            <div className="h-full">
                                {viewMode === 'list' && (
                                    <div className="bg-background overflow-x-auto h-full" role="region" aria-label="Πίνακας ασκήσεων" tabIndex={0}>
                                        <table className="w-full min-w-[1100px] text-sm text-left border-collapse">
                                            <caption className="sr-only">Λίστα ασκήσεων της τράπεζας με ταξινόμηση και φίλτρα ανά στήλη</caption>
                                            <thead className="bg-card text-muted-foreground border-b border-border text-xs font-medium sticky top-0 z-10">
                                                <tr>
                                                    <th scope="col" aria-sort={sortCol === 'title' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[200px]">
                                                        <button type="button" onClick={() => toggleSort('title')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Τίτλος</span>
                                                            {renderSortIcon('title')}
                                                        </button>
                                                        <input
                                                            type="text"
                                                            aria-label="Φίλτρο τίτλου"
                                                            placeholder="Τίτλος"
                                                            value={filterTitle}
                                                            onChange={(e) => setFilterTitle(e.target.value)}
                                                            className="w-full bg-background border border-input text-foreground rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary font-normal"
                                                        />
                                                    </th>
                                                    <th scope="col" aria-sort={sortCol === 'subject' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[130px]">
                                                        <button type="button" onClick={() => toggleSort('subject')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Μάθημα</span>
                                                            {renderSortIcon('subject')}
                                                        </button>
                                                        <input
                                                            type="text"
                                                            aria-label="Φίλτρο μαθήματος"
                                                            placeholder="Μάθημα"
                                                            value={filterSubject}
                                                            onChange={(e) => setFilterSubject(e.target.value)}
                                                            className="w-full bg-background border border-input text-foreground rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary font-normal"
                                                        />
                                                    </th>
                                                    <th scope="col" aria-sort={sortCol === 'curriculum' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[150px]">
                                                        <button type="button" onClick={() => toggleSort('curriculum')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Πρόγραμμα</span>
                                                            {renderSortIcon('curriculum')}
                                                        </button>
                                                        <input
                                                            type="text"
                                                            aria-label="Φίλτρο προγράμματος"
                                                            placeholder="Πρόγραμμα"
                                                            value={filterCurriculum}
                                                            onChange={(e) => setFilterCurriculum(e.target.value)}
                                                            className="w-full bg-background border border-input text-foreground rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary font-normal"
                                                        />
                                                    </th>
                                                    <th scope="col" aria-sort={sortCol === 'type' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[120px]">
                                                        <button type="button" onClick={() => toggleSort('type')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Τύπος</span>
                                                            {renderSortIcon('type')}
                                                        </button>
                                                        <input
                                                            type="text"
                                                            aria-label="Φίλτρο τύπου"
                                                            placeholder="Τύπος"
                                                            value={filterType}
                                                            onChange={(e) => setFilterType(e.target.value)}
                                                            className="w-full bg-background border border-input text-foreground rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary font-normal"
                                                        />
                                                    </th>
                                                    <th scope="col" aria-sort={sortCol === 'chapter' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[130px]">
                                                        <button type="button" onClick={() => toggleSort('chapter')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Κεφάλαιο</span>
                                                            {renderSortIcon('chapter')}
                                                        </button>
                                                        <input
                                                            type="text"
                                                            aria-label="Φίλτρο κεφαλαίου"
                                                            placeholder="Κεφάλαιο"
                                                            value={filterChapter}
                                                            onChange={(e) => setFilterChapter(e.target.value)}
                                                            className="w-full bg-background border border-input text-foreground rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary font-normal"
                                                        />
                                                    </th>
                                                    <th scope="col" aria-sort={sortCol === 'section' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[130px]">
                                                        <button type="button" onClick={() => toggleSort('section')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Ενότητα</span>
                                                            {renderSortIcon('section')}
                                                        </button>
                                                        <input
                                                            type="text"
                                                            aria-label="Φίλτρο ενότητας"
                                                            placeholder="Ενότητα"
                                                            value={filterSection}
                                                            onChange={(e) => setFilterSection(e.target.value)}
                                                            className="w-full bg-background border border-input text-foreground rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary font-normal"
                                                        />
                                                    </th>
                                                    <th scope="col" aria-sort={sortCol === 'paragraph' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[150px]">
                                                        <button type="button" onClick={() => toggleSort('paragraph')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Παράγραφος</span>
                                                            {renderSortIcon('paragraph')}
                                                        </button>
                                                        <input
                                                            type="text"
                                                            aria-label="Φίλτρο παραγράφου"
                                                            placeholder="Παράγραφος"
                                                            value={filterParagraph}
                                                            onChange={(e) => setFilterParagraph(e.target.value)}
                                                            className="w-full bg-background border border-input text-foreground rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary font-normal"
                                                        />
                                                    </th>
                                                    <th scope="col" aria-sort={sortCol === 'tags' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[140px]">
                                                        <button type="button" onClick={() => toggleSort('tags')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Ετικέτες</span>
                                                            {renderSortIcon('tags')}
                                                        </button>
                                                        <input
                                                            type="text"
                                                            aria-label="Φίλτρο ετικετών"
                                                            placeholder="Ετικέτες"
                                                            value={filterTag}
                                                            onChange={(e) => setFilterTag(e.target.value)}
                                                            className="w-full bg-background border border-input text-foreground rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary font-normal"
                                                        />
                                                    </th>
                                                    <th scope="col" aria-sort={sortCol === 'difficulty' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[100px]">
                                                        <button type="button" onClick={() => toggleSort('difficulty')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Δυσκολία</span>
                                                            {renderSortIcon('difficulty')}
                                                        </button>
                                                        <select
                                                            aria-label="Φίλτρο δυσκολίας"
                                                            value={filterDifficulty}
                                                            onChange={(e) => setFilterDifficulty(e.target.value)}
                                                            className="w-full bg-background border border-input text-foreground rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary font-normal"
                                                        >
                                                            <option value="">Όλες</option>
                                                            <option value="1">1</option>
                                                            <option value="2">2</option>
                                                            <option value="3">3</option>
                                                            <option value="4">4</option>
                                                            <option value="5">5</option>
                                                        </select>
                                                    </th>
                                                    <th scope="col" aria-sort={sortCol === 'createdAt' ? (sortDesc ? 'descending' : 'ascending') : undefined} className="px-3 py-3 align-top min-w-[115px]">
                                                        <button type="button" onClick={() => toggleSort('createdAt')} className="w-full min-h-6 flex justify-between items-center gap-1 text-left font-medium mb-2 hover:text-foreground">
                                                            <span>Ημερομηνία</span>
                                                            {renderSortIcon('createdAt')}
                                                        </button>
                                                    </th>
                                                    <th scope="col" className="px-3 py-3 align-top w-24 text-center">
                                                        Ενέργειες
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border">
                                                {filteredAndSortedExercises.map((ex) => (
                                                    <tr
                                                        key={ex.id}
                                                        className={`hover:bg-muted/50 transition-colors cursor-pointer ${selectedExercise?.id === ex.id ? 'bg-primary/10 hover:bg-primary/10' : ''}`}
                                                        onClick={() => setSelectedExercise(ex)}
                                                    >
                                                        <td className="px-3 py-3 text-foreground text-sm font-medium max-w-[220px] truncate" title={ex.title}>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => { e.stopPropagation(); setSelectedExercise(ex); }}
                                                                className="text-left w-full truncate hover:underline focus-visible:outline-none focus-visible:underline"
                                                            >
                                                                {ex.title || 'Χωρίς τίτλο'}
                                                            </button>
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-sm max-w-[130px] truncate" title={ex.topic?.subject?.title}>
                                                            {ex.topic?.subject?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-sm max-w-[140px] truncate" title={ex.topic?.curriculum?.title}>
                                                            {ex.topic?.curriculum?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-sm max-w-[120px] truncate">
                                                            {getExerciseTypeLabel(ex)}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-sm max-w-[150px] truncate" title={ex.topic?.chapter?.title}>
                                                            {ex.topic?.chapter?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-sm max-w-[150px] truncate" title={ex.topic?.section?.title}>
                                                            {ex.topic?.section?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-sm max-w-[180px] truncate" title={ex.topic?.paragraph?.title}>
                                                            {ex.topic?.paragraph?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-sm max-w-[180px]">
                                                            {ex.tags?.length > 0 ? (
                                                                <div className="flex flex-wrap gap-1">
                                                                    {ex.tags.slice(0, 2).map((tag: string) => (
                                                                        <Badge key={tag} variant="secondary" className="text-[11px] px-1.5 py-0 truncate max-w-[90px]">{tag}</Badge>
                                                                    ))}
                                                                    {ex.tags.length > 2 && (
                                                                        <Badge variant="outline" className="text-[11px] px-1 py-0 text-muted-foreground">+{ex.tags.length - 2}</Badge>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="text-muted-foreground">-</span>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-3 text-sm" aria-label={`Δυσκολία ${ex.difficulty} στα 5`}>
                                                            <div className="flex gap-1" aria-hidden="true">
                                                                {[...Array(5)].map((_, i) => (
                                                                    <div key={i} className={`w-2.5 h-2.5 rounded-sm ${i < ex.difficulty ? 'bg-amber-500' : 'bg-muted'}`} />
                                                                ))}
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-sm whitespace-nowrap">
                                                            {ex.createdAt && !Number.isNaN(new Date(ex.createdAt).getTime())
                                                                ? new Date(ex.createdAt).toLocaleDateString('el-GR')
                                                                : '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-center">
                                                            {embedded && onSelect ? (
                                                                <Button
                                                                    type="button"
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className="h-8 text-xs text-primary hover:bg-primary/10 px-2"
                                                                    onClick={(e) => { e.stopPropagation(); handleSelectAction(ex); }}
                                                                >
                                                                    Προσθήκη
                                                                </Button>
                                                            ) : (
                                                                <div className="inline-flex items-center justify-center gap-1">
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        className="h-8 text-xs px-2"
                                                                        onClick={(e) => { e.stopPropagation(); setSelectedExercise(ex); }}
                                                                    >
                                                                        Προβολή
                                                                    </Button>
                                                                    {ex.ownerId === 'user_1' && (
                                                                        <Button
                                                                            type="button"
                                                                            size="icon"
                                                                            variant="ghost"
                                                                            aria-label={`Διαγραφή άσκησης ${ex.title || 'Χωρίς τίτλο'}`}
                                                                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                                                            onClick={(e) => { e.stopPropagation(); handleDeleteExercise(ex); }}
                                                                        >
                                                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                                {filteredAndSortedExercises.length === 0 && (
                                                    <tr>
                                                        <td colSpan={11} className="px-4 py-8 text-center text-muted-foreground">
                                                            Δεν βρέθηκαν ασκήσεις με αυτά τα κριτήρια.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                {viewMode === 'grid' && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 auto-rows-max p-4">
                                        {filteredAndSortedExercises.map((ex) => (
                                            <div
                                                key={ex.id}
                                                className={`bg-card rounded-lg border overflow-hidden transition-colors flex flex-col h-[280px]
                                                ${selectedExercise?.id === ex.id ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-primary/40'}`}
                                            >
                                                <div className="p-3 border-b border-border flex justify-between items-start bg-muted/30 shrink-0 gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setSelectedExercise(ex)}
                                                        className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:underline"
                                                    >
                                                        <h4 className="font-medium text-foreground truncate">{ex.title || 'Χωρίς τίτλο'}</h4>
                                                        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground truncate">
                                                            <span className="font-medium text-foreground">Δυσκολία: {ex.difficulty}/5</span>
                                                            <span aria-hidden="true">·</span>
                                                            <span className="truncate">{ex.topic?.title || 'Χωρίς θέμα'}</span>
                                                        </div>
                                                    </button>
                                                    <div className="flex gap-2 shrink-0">
                                                        {embedded && onSelect && (
                                                            <Button type="button" size="sm" variant="default" className="h-8 text-xs px-2.5" onClick={() => handleSelectAction(ex)}>
                                                                Προσθήκη
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedExercise(ex)}
                                                    aria-label={`Προεπισκόπηση άσκησης ${ex.title || 'Χωρίς τίτλο'}`}
                                                    className="p-4 text-sm text-left overflow-hidden relative flex-1 focus-visible:outline-none"
                                                >
                                                    <div className="h-full overflow-hidden pointer-events-none prose dark:prose-invert max-w-none text-muted-foreground">
                                                        <LatexRenderer latex={ex.content} />
                                                    </div>
                                                </button>

                                                {(ex.tags?.length > 0 || ex.hasSolution) && (
                                                    <div className="px-3 py-2 bg-muted/20 border-t border-border flex justify-between items-center gap-2 shrink-0">
                                                        <div className="flex gap-1 overflow-hidden">
                                                            {ex.tags?.slice(0, 2).map((tag: string) => (
                                                                <Badge key={tag} variant="secondary" className="text-xs px-2 truncate max-w-[110px]">{tag}</Badge>
                                                            ))}
                                                            {ex.tags?.length > 2 && <Badge variant="outline" className="text-xs px-1.5 border-border text-muted-foreground">+{ex.tags.length - 2}</Badge>}
                                                        </div>
                                                        {ex.hasSolution && (
                                                            <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10 text-xs px-2 shrink-0">Με λύση</Badge>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                        {filteredAndSortedExercises.length === 0 && (
                                            <div className="col-span-full py-8 text-center text-muted-foreground">
                                                Δεν βρέθηκαν ασκήσεις με αυτά τα κριτήρια.
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {selectedExercise && (
                <aside
                    aria-label="Λεπτομέρειες άσκησης"
                    className="w-full md:w-[420px] xl:w-[460px] bg-card border-l border-border flex flex-col shrink-0 z-20 absolute inset-y-0 right-0 md:static"
                >
                    <div className="h-14 px-4 border-b border-border flex items-center justify-between bg-card shrink-0">
                        <h3 className="font-medium text-foreground flex items-center gap-2">
                            <Book className="w-4 h-4 text-primary" aria-hidden="true" />
                            Προβολή άσκησης
                        </h3>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-muted-foreground hover:text-foreground"
                            onClick={() => setSelectedExercise(null)}
                            aria-label="Κλείσιμο προεπισκόπησης άσκησης"
                        >
                            <X className="w-4 h-4" />
                        </Button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                        <div>
                            <h2 className="text-xl font-medium text-foreground mb-2">{selectedExercise.title || 'Άσκηση χωρίς τίτλο'}</h2>
                            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
                                <span className="flex items-center gap-1.5"><Tag className="w-4 h-4" aria-hidden="true" /> {selectedExercise.topic?.title || '-'}</span>
                                <span className="flex items-center gap-1.5"><BarChart className="w-4 h-4" aria-hidden="true" /> Δυσκολία {selectedExercise.difficulty}/5</span>
                                <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4" aria-hidden="true" /> Χρήσεις: {selectedExercise.usageStatistics || 0}</span>
                            </div>
                        </div>

                        <div className="flex gap-2 pt-2 pb-4 border-b border-border">
                            {embedded && onSelect && (
                                <Button type="button" className="flex-1 gap-2" onClick={() => handleSelectAction(selectedExercise)}>
                                    <ExternalLink className="w-4 h-4" aria-hidden="true" /> Προσθήκη στο έγγραφο
                                </Button>
                            )}
                            <Button type="button" variant="outline" className="flex-1 gap-2" onClick={() => handleCopyLatex(selectedExercise)}>
                                {copiedId === selectedExercise.id ? <Check className="w-4 h-4" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                                {copiedId === selectedExercise.id ? 'Αντιγράφηκε' : 'Αντιγραφή LaTeX'}
                            </Button>
                            {!embedded && selectedExercise.ownerId === 'user_1' && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                                    onClick={() => handleDeleteExercise(selectedExercise)}
                                >
                                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    Διαγραφή
                                </Button>
                            )}
                        </div>

                        <div className="space-y-2">
                            <h4 className="text-xs font-medium text-muted-foreground ">Εκφώνηση</h4>
                            <div className="p-4 bg-background border border-border rounded-lg max-w-full overflow-x-auto text-sm prose dark:prose-invert text-foreground">
                                <LatexRenderer latex={selectedExercise.content} />
                            </div>
                        </div>

                        {selectedExercise.hasSolution && selectedExercise.solution && (
                            <div className="space-y-2">
                                <h4 className="text-xs font-medium text-emerald-600 dark:text-emerald-400 ">Λύση</h4>
                                <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg max-w-full overflow-x-auto text-sm text-foreground prose dark:prose-invert">
                                    <LatexRenderer latex={selectedExercise.solution} />
                                </div>
                            </div>
                        )}

                        {(selectedExercise.tags?.length > 0 || selectedExercise.bibliography) && (
                            <div className="space-y-4 pt-4 border-t border-border">
                                {selectedExercise.tags?.length > 0 && (
                                    <div>
                                        <h4 className="text-xs font-medium text-muted-foreground mb-2">Ετικέτες</h4>
                                        <div className="flex flex-wrap gap-1.5">
                                            {selectedExercise.tags.map((t: string) => (
                                                <Badge key={t} variant="secondary" className="font-normal">{t}</Badge>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {selectedExercise.bibliography && (
                                    <div>
                                        <h4 className="text-xs font-medium text-muted-foreground mb-2">Βιβλιογραφία / Πηγές</h4>
                                        <p className="text-sm text-muted-foreground">{selectedExercise.bibliography}</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </aside>
            )}
        </div>
    );
}
