import React, { useState, useEffect } from 'react';
import { Button, Input, Badge } from './ui';
import { Search, Loader2, AlertCircle, LayoutGrid, List, X, ExternalLink, Calendar, Tag, Book, BarChart } from 'lucide-react';
import LatexRenderer from './LatexRenderer';
import TopicSelector from './TopicSelector';

interface ExerciseBankViewProps {
    onSelect?: (exercise: any) => void;
    embedded?: boolean;
}

export function ExerciseBankView({ onSelect, embedded = false }: ExerciseBankViewProps) {
    const [activeTab, setActiveTab] = useState<'my' | 'public'>('my');
    const [exercises, setExercises] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // View State
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
    const [selectedExercise, setSelectedExercise] = useState<any | null>(null);

    // Column Filters (Local/Client-side for now to match UI mockup)
    const [filterTitle, setFilterTitle] = useState('');
    const [filterSubject, setFilterSubject] = useState('');
    const [filterChapter, setFilterChapter] = useState('');
    const [filterSection, setFilterSection] = useState('');
    const [filterParagraph, setFilterParagraph] = useState('');
    const [filterDifficulty, setFilterDifficulty] = useState('');
    const [filterType, setFilterType] = useState(''); // File type
    const [filterCurriculum, setFilterCurriculum] = useState(''); // E.g., Lyceum / Gymnasium

    // Additional table controls ideas (Sorting)
    const [sortCol, setSortCol] = useState<'title' | 'subject' | 'chapter' | 'section' | 'paragraph' | 'difficulty' | 'type' | 'curriculum' | 'createdAt'>('title');
    const [sortDesc, setSortDesc] = useState(false);

    const fetchExercises = async () => {
        setLoading(true);
        setError(null);
        setSelectedExercise(null); // Clear selection on fetch
        try {
            // Build query (We fetch all for this tab and filter locally for instantaneous feel)
            const params = new URLSearchParams();
            if (activeTab === 'public') {
                params.append('isPublic', 'true');
            } else {
                params.append('ownerId', 'user_1'); // Temporary hardcoded user
            }

            const res = await fetch(`/api/exercises?${params.toString()}`);
            if (!res.ok) throw new Error('Failed to fetch exercises');
            const data = await res.json();
            setExercises(data);
        } catch (err: any) {
            setError(err.message || 'Error occurred while fetching exercises.');
        } finally {
            setLoading(false);
        }
    };

    // Re-fetch when tab changes
    useEffect(() => {
        fetchExercises();
    }, [activeTab]);

    const handleSelectAction = async (ex: any) => {
        try {
            // Record usage
            fetch(`/api/exercises/${ex.id}/record-usage`, { method: 'POST' }).catch(() => { });
        } finally {
            if (onSelect) {
                onSelect(ex);
            }
        }
    };

    // Derived Data
    const filteredAndSortedExercises = exercises
        .filter(ex => {
            const matchTitle = !filterTitle || (ex.title || '').toLowerCase().includes(filterTitle.toLowerCase());
            // Map the topic structure. For an actual backend, we need `subject`, `chapter` fields on exercise.
            const matchSubject = !filterSubject || (ex.topic?.subject?.title || '').toLowerCase().includes(filterSubject.toLowerCase());
            const matchChapter = !filterChapter || (ex.topic?.chapter?.title || '').toLowerCase().includes(filterChapter.toLowerCase());
            const matchSection = !filterSection || (ex.topic?.section?.title || '').toLowerCase().includes(filterSection.toLowerCase());
            const matchParagraph = !filterParagraph || (ex.topic?.title || '').toLowerCase().includes(filterParagraph.toLowerCase());
            const matchCurriculum = !filterCurriculum || (ex.topic?.curriculum?.title || '').toLowerCase().includes(filterCurriculum.toLowerCase());
            const matchDiff = !filterDifficulty || String(ex.difficulty) === filterDifficulty;
            const matchType = !filterType || 'file'.includes(filterType.toLowerCase());

            return matchTitle && matchSubject && matchChapter && matchSection && matchParagraph && matchDiff && matchType && matchCurriculum;
        })
        .sort((a, b) => {
            let valA: any = '';
            let valB: any = '';
            if (sortCol === 'title') { valA = a.title || ''; valB = b.title || ''; }
            if (sortCol === 'subject') { valA = a.topic?.subject?.title || ''; valB = b.topic?.subject?.title || ''; }
            if (sortCol === 'chapter') { valA = a.topic?.chapter?.title || ''; valB = b.topic?.chapter?.title || ''; }
            if (sortCol === 'section') { valA = a.topic?.section?.title || ''; valB = b.topic?.section?.title || ''; }
            if (sortCol === 'paragraph') { valA = a.topic?.title || ''; valB = b.topic?.title || ''; }
            if (sortCol === 'curriculum') { valA = a.topic?.curriculum?.title || ''; valB = b.topic?.curriculum?.title || ''; }
            if (sortCol === 'type') { valA = 'file'; valB = 'file'; }
            if (sortCol === 'difficulty') { valA = a.difficulty; valB = b.difficulty; }
            if (sortCol === 'createdAt') { valA = new Date(a.createdAt).getTime(); valB = new Date(b.createdAt).getTime(); }

            if (valA < valB) return sortDesc ? 1 : -1;
            if (valA > valB) return sortDesc ? -1 : 1;
            return 0;
        });

    const toggleSort = (col: 'title' | 'subject' | 'chapter' | 'section' | 'paragraph' | 'difficulty' | 'type' | 'curriculum' | 'createdAt') => {
        if (sortCol === col) setSortDesc(!sortDesc);
        else { setSortCol(col); setSortDesc(false); }
    };

    return (
        <div className="flex flex-1 overflow-hidden h-full bg-background text-foreground">
            {/* Main Content Area */}
            <div className="flex-1 flex flex-col overflow-hidden min-w-0">
                {/* Meta Header Toolbar (Similar to Mockup) */}
                <div className="px-6 py-3 border-b border-border bg-background flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-3">
                        <select
                            className="bg-muted border border-input text-foreground h-8 rounded-md px-3 text-sm font-medium focus:outline-none focus:border-primary"
                            value={activeTab}
                            onChange={(e) => setActiveTab(e.target.value as any)}
                        >
                            <option value="my">Οι Ασκήσεις μου</option>
                            <option value="public">Public</option>
                        </select>
                        <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/10">
                            {filteredAndSortedExercises.length} FILES
                        </Badge>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="flex bg-muted p-1 rounded-md border border-input">
                            <button
                                onClick={() => setViewMode('list')}
                                className={`p-1.5 rounded flex items-center justify-center transition-colors ${viewMode === 'list' ? 'bg-background shadow-sm text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                                title="Προβολή Λίστας"
                            >
                                <List className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`p-1.5 rounded flex items-center justify-center transition-colors ${viewMode === 'grid' ? 'bg-background shadow-sm text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                                title="Προβολή Πλέγματος"
                            >
                                <LayoutGrid className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Exercises View */}
                <div className="flex-1 overflow-y-auto flex relative">
                    <div className="flex-1 overflow-y-auto p-0 relative">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3">
                                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                                <p>Φόρτωση ασκήσεων...</p>
                            </div>
                        ) : error ? (
                            <div className="flex flex-col items-center justify-center h-full text-destructive gap-3">
                                <AlertCircle className="w-8 h-8" />
                                <p>{error}</p>
                            </div>
                        ) : exercises.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-3">
                                <Search className="w-12 h-12 text-muted" />
                                <p className="text-lg font-medium text-foreground">Δε βρέθηκαν αποτελέσματα</p>
                                <p className="text-sm">Δοκιμάστε να αλλάξετε τα φίλτρα αναζήτησης.</p>
                            </div>
                        ) : (
                            <div className="h-full">
                                {viewMode === 'list' && (
                                    <div className="bg-background">
                                        <table className="w-full text-sm text-left">
                                            <thead className="bg-background text-muted-foreground border-b border-border text-xs font-bold sticky top-0 z-10 shadow-sm">
                                                <tr>
                                                    <th className="px-3 py-3 align-top min-w-[200px]">
                                                        <div className="flex justify-between items-center cursor-pointer mb-2" onClick={() => toggleSort('title')}>
                                                            Τίτλος {sortCol === 'title' && (sortDesc ? '▼' : '▲')}
                                                        </div>
                                                        <input
                                                            type="text"
                                                            placeholder="Τίτλος..."
                                                            value={filterTitle}
                                                            onChange={(e) => setFilterTitle(e.target.value)}
                                                            className="w-full bg-muted border border-input text-foreground rounded px-2 py-1.5 focus:outline-none focus:border-primary font-normal shadow-sm"
                                                        />
                                                    </th>
                                                    <th className="px-3 py-3 align-top min-w-[130px]">
                                                        <div className="flex justify-between items-center cursor-pointer mb-2" onClick={() => toggleSort('subject')}>
                                                            Πεδίο/Μάθημα {sortCol === 'subject' && (sortDesc ? '▼' : '▲')}
                                                        </div>
                                                        <input
                                                            type="text"
                                                            placeholder="Μάθημα..."
                                                            value={filterSubject}
                                                            onChange={(e) => setFilterSubject(e.target.value)}
                                                            className="w-full bg-muted border border-input text-foreground rounded px-2 py-1.5 focus:outline-none focus:border-primary font-normal shadow-sm"
                                                        />
                                                    </th>
                                                    <th className="px-3 py-3 align-top min-w-[150px]">
                                                        <div className="flex justify-between items-center cursor-pointer mb-2" onClick={() => toggleSort('curriculum')}>
                                                            Τάξη/Πρόγραμμα {sortCol === 'curriculum' && (sortDesc ? '▼' : '▲')}
                                                        </div>
                                                        <input
                                                            type="text"
                                                            placeholder="Εκπ. Πρόγραμμα..."
                                                            value={filterCurriculum}
                                                            onChange={(e) => setFilterCurriculum(e.target.value)}
                                                            className="w-full bg-muted border border-input text-foreground rounded px-2 py-1.5 focus:outline-none focus:border-primary font-normal shadow-sm"
                                                        />
                                                    </th>
                                                    <th className="px-3 py-3 align-top min-w-[130px]">
                                                        <div className="flex justify-between items-center cursor-pointer mb-2" onClick={() => toggleSort('type')}>
                                                            Τύπος {sortCol === 'type' && (sortDesc ? '▼' : '▲')}
                                                        </div>
                                                        <input
                                                            type="text"
                                                            placeholder="Τύπος..."
                                                            value={filterType}
                                                            onChange={(e) => setFilterType(e.target.value)}
                                                            className="w-full bg-muted border border-input text-foreground rounded px-2 py-1.5 focus:outline-none focus:border-primary font-normal shadow-sm"
                                                        />
                                                    </th>
                                                    <th className="px-3 py-3 align-top min-w-[130px]">
                                                        <div className="flex justify-between items-center cursor-pointer mb-2" onClick={() => toggleSort('chapter')}>
                                                            Κεφάλαια {sortCol === 'chapter' && (sortDesc ? '▼' : '▲')}
                                                        </div>
                                                        <input
                                                            type="text"
                                                            placeholder="Κεφάλαιο..."
                                                            value={filterChapter}
                                                            onChange={(e) => setFilterChapter(e.target.value)}
                                                            className="w-full bg-muted border border-input text-foreground rounded px-2 py-1.5 focus:outline-none focus:border-primary font-normal shadow-sm"
                                                        />
                                                    </th>
                                                    <th className="px-3 py-3 align-top min-w-[130px]">
                                                        <div className="flex justify-between items-center cursor-pointer mb-2" onClick={() => toggleSort('section')}>
                                                            Ενότητες {sortCol === 'section' && (sortDesc ? '▼' : '▲')}
                                                        </div>
                                                        <input
                                                            type="text"
                                                            placeholder="Ενότητα..."
                                                            value={filterSection}
                                                            onChange={(e) => setFilterSection(e.target.value)}
                                                            className="w-full bg-muted border border-input text-foreground rounded px-2 py-1.5 focus:outline-none focus:border-primary font-normal shadow-sm"
                                                        />
                                                    </th>
                                                    <th className="px-3 py-3 align-top min-w-[150px]">
                                                        <div className="flex justify-between items-center cursor-pointer mb-2" onClick={() => toggleSort('paragraph')}>
                                                            Υποενότητες/Παράγραφοι {sortCol === 'paragraph' && (sortDesc ? '▼' : '▲')}
                                                        </div>
                                                        <input
                                                            type="text"
                                                            placeholder="Παράγραφος..."
                                                            value={filterParagraph}
                                                            onChange={(e) => setFilterParagraph(e.target.value)}
                                                            className="w-full bg-muted border border-input text-foreground rounded px-2 py-1.5 focus:outline-none focus:border-primary font-normal shadow-sm"
                                                        />
                                                    </th>
                                                    <th className="px-3 py-3 align-top min-w-[100px]">
                                                        <div className="flex justify-between items-center cursor-pointer mb-2" onClick={() => toggleSort('difficulty')}>
                                                            Δυσκολία {sortCol === 'difficulty' && (sortDesc ? '▼' : '▲')}
                                                        </div>
                                                        <select
                                                            value={filterDifficulty}
                                                            onChange={(e) => setFilterDifficulty(e.target.value)}
                                                            className="w-full bg-muted border border-input text-foreground rounded px-2 py-1.5 focus:outline-none focus:border-primary font-normal shadow-sm"
                                                        >
                                                            <option value="">Όλες</option>
                                                            <option value="1">1</option>
                                                            <option value="2">2</option>
                                                            <option value="3">3</option>
                                                            <option value="4">4</option>
                                                            <option value="5">5</option>
                                                        </select>
                                                    </th>
                                                    <th className="px-3 py-3 align-top min-w-[120px]">
                                                        <div className="flex justify-between items-center cursor-pointer mb-2" onClick={() => toggleSort('createdAt')}>
                                                            Ημερομηνία {sortCol === 'createdAt' && (sortDesc ? '▼' : '▲')}
                                                        </div>
                                                        <div className="h-[34px]"> {/* empty spacing to match inputs */} </div>
                                                    </th>
                                                    <th className="px-3 py-3 align-top w-20 text-center">
                                                        <div className="mb-2">Ενέργειες</div>
                                                        <div className="h-[34px]"></div>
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
                                                        <td className="px-3 py-3 text-foreground text-[13px] font-medium max-w-[200px] truncate" title={ex.title}>
                                                            {ex.title || 'Χωρίς Τίτλο'}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-[13px] max-w-[130px] truncate" title={ex.topic?.subject?.title}>
                                                            {ex.topic?.subject?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-[13px] max-w-[130px] truncate" title={ex.topic?.curriculum?.title}>
                                                            {ex.topic?.curriculum?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-[13px] max-w-[100px] truncate">
                                                            file
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-[13px] max-w-[150px] truncate" title={ex.topic?.chapter?.title}>
                                                            {ex.topic?.chapter?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-[13px] max-w-[150px] truncate" title={ex.topic?.section?.title}>
                                                            {ex.topic?.section?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-[13px] max-w-[180px] truncate" title={ex.topic?.title}>
                                                            {ex.topic?.title || '-'}
                                                        </td>
                                                        <td className="px-3 py-3 text-[13px]">
                                                            <div className="flex gap-1">
                                                                {[...Array(5)].map((_, i) => (
                                                                    <div key={i} className={`w-3 h-3 rounded-sm ${i < ex.difficulty ? 'bg-amber-500' : 'bg-muted'}`} />
                                                                ))}
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-3 text-muted-foreground text-[13px]">
                                                            {new Date(ex.createdAt).toLocaleDateString('el-GR')}
                                                        </td>
                                                        <td className="px-3 py-3 text-center">
                                                            {embedded && onSelect && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="ghost"
                                                                    className="h-7 text-xs text-primary hover:bg-primary/10 px-2"
                                                                    onClick={(e) => { e.stopPropagation(); handleSelectAction(ex); }}
                                                                >
                                                                    Προσθήκη
                                                                </Button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                                {filteredAndSortedExercises.length === 0 && (
                                                    <tr>
                                                        <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Δε βρέθηκαν αποτελέσματα για αυτά τα φίλτρα</td>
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
                                                onClick={() => setSelectedExercise(ex)}
                                                className={`bg-card rounded-xl border shadow-sm overflow-hidden transition-all cursor-pointer flex flex-col h-[280px]
                                                ${selectedExercise?.id === ex.id ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-primary/50'}`}
                                            >
                                                <div className="p-3 border-b border-border flex justify-between items-start bg-muted/30 shrink-0">
                                                    <div className="min-w-0 pr-2">
                                                        <h4 className="font-medium text-foreground truncate">{ex.title || 'Χωρίς τίτλο'}</h4>
                                                        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground truncate">
                                                            <span className="font-medium text-foreground">Δυσκολία: {ex.difficulty}/5</span>
                                                            <span>•</span>
                                                            <span className="truncate">{ex.topic?.title || 'Άγνωστο Θέμα'}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-2 shrink-0">
                                                        {embedded && onSelect && (
                                                            <Button size="sm" variant="primary" className="h-7 text-xs px-2" onClick={(e) => { e.stopPropagation(); handleSelectAction(ex); }}>
                                                                Προσθήκη
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                                {/* Preview Area (clamped) */}
                                                <div className="p-4 text-sm overflow-hidden relative flex-1">
                                                    <div className="absolute inset-0 p-4 overflow-hidden pointer-events-none prose dark:prose-invert max-w-none text-muted-foreground">
                                                        <LatexRenderer latex={ex.content} />
                                                    </div>
                                                    <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-background to-transparent pointer-events-none" />
                                                </div>
                                                {/* Footer Badges */}
                                                {(ex.tags?.length > 0 || ex.hasSolution) && (
                                                    <div className="px-3 py-2 bg-muted/20 border-t border-border flex justify-between items-center shrink-0">
                                                        <div className="flex gap-1 overflow-hidden">
                                                            {ex.tags?.slice(0, 2).map((tag: string) => (
                                                                <Badge key={tag} variant="secondary" className="text-[10px] px-1.5 truncate max-w-[80px]">{tag}</Badge>
                                                            ))}
                                                            {ex.tags?.length > 2 && <Badge variant="outline" className="text-[10px] px-1.5 border-border text-muted-foreground">+{ex.tags.length - 2}</Badge>}
                                                        </div>
                                                        {ex.hasSolution && (
                                                            <Badge variant="outline" className="text-emerald-500 border-emerald-500/20 bg-emerald-500/10 text-[10px] px-1.5 shrink-0">Με Λύση</Badge>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                        {filteredAndSortedExercises.length === 0 && (
                                            <div className="col-span-full py-8 text-center text-muted-foreground">Δε βρέθηκαν αποτελέσματα για αυτά τα φίλτρα</div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Right Detailed Sidebar */}
            {selectedExercise && (
                <div className="w-[450px] bg-background border-l border-border flex flex-col shrink-0 z-20 shadow-2xl relative animate-in slide-in-from-right-8 duration-200">
                    <div className="h-14 px-4 border-b border-border flex items-center justify-between bg-muted/30 shrink-0">
                        <h3 className="font-semibold text-foreground flex items-center gap-2">
                            <Book className="w-4 h-4 text-primary" />
                            Προβολή Άσκησης
                        </h3>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted" onClick={() => setSelectedExercise(null)}>
                            <X className="w-4 h-4" />
                        </Button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                        {/* Meta Header */}
                        <div>
                            <h2 className="text-xl font-bold text-foreground mb-2">{selectedExercise.title || 'Άσκηση Χωρίς Τίτλο'}</h2>
                            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
                                <span className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5 text-muted-foreground" /> {selectedExercise.topic?.title || '-'}</span>
                                <span className="flex items-center gap-1.5"><BarChart className="w-3.5 h-3.5 text-muted-foreground" /> Δυσκολία {selectedExercise.difficulty}/5</span>
                                <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-muted-foreground" /> Χρήσεις: {selectedExercise.usageStatistics || 0}</span>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 pt-2 pb-4 border-b border-border">
                            {embedded && onSelect && (
                                <Button className="flex-1 gap-2 bg-primary hover:bg-primary/90 text-primary-foreground" onClick={() => handleSelectAction(selectedExercise)}>
                                    <ExternalLink className="w-4 h-4" /> Προσθήκη στο Έγγραφο
                                </Button>
                            )}
                            <Button variant="outline" className="flex-1 text-foreground" onClick={() => navigator.clipboard.writeText(selectedExercise.content)}>
                                Αντιγραφή LaTeX
                            </Button>
                        </div>

                        {/* Content */}
                        <div className="space-y-3">
                            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Εκφωνηση</h4>
                            <div className="p-5 bg-muted/30 border border-border rounded-xl max-w-full overflow-x-auto text-sm prose dark:prose-invert text-foreground">
                                <LatexRenderer latex={selectedExercise.content} />
                            </div>
                        </div>

                        {/* Solution */}
                        {selectedExercise.hasSolution && selectedExercise.solution && (
                            <div className="space-y-3">
                                <h4 className="text-xs font-bold text-emerald-500 uppercase tracking-widest">Λυση</h4>
                                <div className="p-5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl max-w-full overflow-x-auto text-sm text-foreground prose dark:prose-invert">
                                    <LatexRenderer latex={selectedExercise.solution} />
                                </div>
                            </div>
                        )}

                        {/* Extra Info */}
                        {(selectedExercise.tags?.length > 0 || selectedExercise.bibliography) && (
                            <div className="space-y-4 pt-4 border-t border-border">
                                {selectedExercise.tags?.length > 0 && (
                                    <div>
                                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2">Ετικετες</h4>
                                        <div className="flex flex-wrap gap-1.5">
                                            {selectedExercise.tags.map((t: string) => (
                                                <Badge key={t} variant="secondary" className="bg-muted text-foreground hover:bg-muted font-normal">{t}</Badge>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {selectedExercise.bibliography && (
                                    <div>
                                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2">Βιβλιογραφια / Πηγες</h4>
                                        <p className="text-sm text-muted-foreground">{selectedExercise.bibliography}</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
