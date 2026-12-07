import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus, Trash2, Pencil, ChevronRight, ChevronDown, BookOpen, Layers, Loader2, List,
    Search, Hash, Library, FileText, Grid3X3, AlertTriangle, Info,
    Ruler, Compass, TrendingUp, Dice5, PieChart
} from 'lucide-react';
import { Card, CardContent, Badge, Button, Input, Select } from '../components/ui';
import { cn } from '../lib/utils';
import { getSyllabusStats, searchSections } from '../services/syllabusService';
import { getAllSyllabuses, getSyllabusTree as getSyllabusTreeLocal, saveSyllabusTree } from '../services/syllabusStorage';
import type { SyllabusFieldNode, SyllabusChapterNode, SyllabusSectionNode, SyllabusParagraphNode } from '../types';
import AddNodeDialog from '../components/AddNodeDialog';
import EditNodeDialog from '../components/EditNodeDialog';
import { ExerciseTypeManager } from '../components/ExerciseTypeManager';
import ParagraphContentManager from '../components/ParagraphContentManager';
import { useToast } from '../components/Toast';

// ─── Field Colors ───────────────────────────────────────────────────

const FIELD_COLORS: Record<string, { bg: string; text: string; accent: string; icon: React.ReactNode; border: string }> = {
    Algebra: { bg: 'bg-blue-500/10', text: 'text-blue-600 dark:text-blue-400', accent: 'bg-blue-500', icon: <Ruler className="w-4 h-4" aria-hidden="true" />, border: 'border-blue-500/30' },
    Geometria: { bg: 'bg-emerald-500/10', text: 'text-emerald-600 dark:text-emerald-400', accent: 'bg-emerald-500', icon: <Compass className="w-4 h-4" aria-hidden="true" />, border: 'border-emerald-500/30' },
    Analysh: { bg: 'bg-cyan-500/10', text: 'text-cyan-600 dark:text-cyan-400', accent: 'bg-cyan-500', icon: <TrendingUp className="w-4 h-4" aria-hidden="true" />, border: 'border-cyan-500/30' },
    Pithanothtes: { bg: 'bg-amber-500/10', text: 'text-amber-600 dark:text-amber-400', accent: 'bg-amber-500', icon: <Dice5 className="w-4 h-4" aria-hidden="true" />, border: 'border-amber-500/30' },
    Statistikh: { bg: 'bg-rose-500/10', text: 'text-rose-600 dark:text-rose-400', accent: 'bg-rose-500', icon: <PieChart className="w-4 h-4" aria-hidden="true" />, border: 'border-rose-500/30' },
};

const getFieldColor = (fieldId: string) => FIELD_COLORS[fieldId] ?? FIELD_COLORS.Algebra;

// ─── Component ──────────────────────────────────────────────────────

const Curriculum: React.FC = () => {
    const navigate = useNavigate();
    const { toast } = useToast();
    const [syllabuses, setSyllabuses] = useState<{ id: string, name: string }[]>([]);
    const [selectedSyllabusId, setSelectedSyllabusId] = useState<string | null>(null);
    const [tree, setTree] = useState<SyllabusFieldNode[]>([]);
    // Stats are derived from the current tree so they always reflect the latest
    // edits (add/edit/delete) instead of a stale service cache.
    const stats = useMemo(() => getSyllabusStats(tree), [tree]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [addingNode, setAddingNode] = useState<{ type: 'FIELD' | 'CHAPTER' | 'SECTION' | 'PARAGRAPH', parentId: string | null } | null>(null);
    const [editingNode, setEditingNode] = useState<{ id: string, title: string, type: 'FIELD' | 'CHAPTER' | 'SECTION' | 'PARAGRAPH', contentType?: 'THEORY' | 'METHODOLOGY', prerequisites?: string } | null>(null);
    const [managingParagraph, setManagingParagraph] = useState<SyllabusParagraphNode | null>(null);

    const refreshTree = async () => {
        if (!selectedSyllabusId) return;
        try {
            const data = getSyllabusTreeLocal(selectedSyllabusId);
            setTree(data);
        } catch (err) {
            console.error('Failed to refresh tree:', err);
        }
    };

    const handleDelete = async (id: string, type: string) => {
        if (!window.confirm(`Διαγραφή αυτού του στοιχείου (${type}) και όλων των περιεχομένων του;`)) {
            return;
        }

        try {
            const syllabusId = selectedSyllabusId;
            if (!syllabusId) return;

            const currentTree = getSyllabusTreeLocal(syllabusId);
            const newTree = removeNodeFromTree(currentTree, id);
            saveSyllabusTree(syllabusId, newTree);
            refreshTree();
            toast('Το στοιχείο διαγράφηκε.', 'success');

            if (id === selectedField) setSelectedField(null);
        } catch (err) {
            console.error('Failed to delete node:', err);
            toast('Αποτυχία διαγραφής στοιχείου.', 'error');
        }
    };

function removeNodeFromTree(nodes: any[], nodeId: string): any[] {
    return nodes
        .filter(n => n.Id !== nodeId)
        .map(n => ({
            ...n,
            chapters: n.chapters ? removeNodeFromTree(n.chapters, nodeId) : [],
            sections: n.sections ? removeNodeFromTree(n.sections, nodeId) : [],
            paragraphs: n.paragraphs ? removeNodeFromTree(n.paragraphs, nodeId) : [],
        }));
}

    useEffect(() => {
        const loadSyllabuses = async () => {
            try {
                const list = getAllSyllabuses();
                setSyllabuses(list);

                if (list.length > 0) {
                    setSelectedSyllabusId(list[0].id);
                } else {
                    setLoading(false);
                }
            } catch (err) {
                console.error('Failed to load syllabuses:', err);
                setError('Αποτυχία φόρτωσης προγραμμάτων σπουδών.');
                setLoading(false);
            }
        };
        loadSyllabuses();
    }, []);

    useEffect(() => {
        if (!selectedSyllabusId) return;

        const loadTree = async () => {
            setLoading(true);
            try {
                const data = getSyllabusTreeLocal(selectedSyllabusId);
                setTree(data);
            } catch (err) {
                console.error('Failed to load tree:', err);
                setError('Αποτυχία φόρτωσης περιεχομένου ύλης.');
            } finally {
                setLoading(false);
            }
        };
        loadTree();
    }, [selectedSyllabusId]);

    const [selectedField, setSelectedField] = useState<string | null>(null);
    const [expandedChapters, setExpandedChapters] = useState<Set<string>>(new Set());
    const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
    const [searchQuery, setSearchQuery] = useState('');

    const searchResults = useMemo(() => {
        if (!searchQuery.trim()) return null;
        return searchSections(searchQuery, tree);
    }, [searchQuery, tree]);

    const toggleChapter = (id: string) => {
        setExpandedChapters(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const toggleSection = (id: string) => {
        setExpandedSections(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id); else next.add(id);
            return next;
        });
    };

    const activeField = tree.find(f => f.Id === selectedField);

    if (loading && !tree.length && !syllabuses.length) {
        return (
            <div className="flex flex-col items-center justify-center h-96 space-y-4">
                <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                <p className="text-muted-foreground">Φόρτωση...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-96 space-y-4 text-destructive">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                <p className="font-medium">{error}</p>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-8 max-w-[1600px] mx-auto space-y-8">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-medium tracking-tight mb-2">Ύλη Μαθημάτων</h1>

                    <div className="flex flex-wrap items-center gap-3">
                        <Select
                            aria-label="Επιλογή προγράμματος σπουδών"
                            value={selectedSyllabusId || ''}
                            onChange={(e) => setSelectedSyllabusId(e.target.value)}
                            className="w-64 h-9"
                            disabled={loading || syllabuses.length === 0}
                        >
                            {syllabuses.length === 0 && <option>Δημιουργήστε ύλη...</option>}
                            {syllabuses.map(s => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </Select>
                        <span className="text-muted-foreground text-xs hidden sm:inline-block">
                            {stats.fields} πεδία · {stats.chapters} κεφάλαια
                        </span>
                    </div>
                </div>

                <Button
                    type="button"
                    onClick={() => navigate('/curriculum/new')}
                    className="gap-2 self-start md:self-auto"
                >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    Νέα ύλη
                </Button>
            </header>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: 'Πεδία', value: stats.fields, icon: <Grid3X3 className="w-4 h-4" aria-hidden="true" /> },
                    { label: 'Κεφάλαια', value: stats.chapters, icon: <BookOpen className="w-4 h-4" aria-hidden="true" /> },
                    { label: 'Ενότητες', value: stats.sections, icon: <Layers className="w-4 h-4" aria-hidden="true" /> },
                    { label: 'Παράγραφοι', value: stats.paragraphs, icon: <FileText className="w-4 h-4" aria-hidden="true" /> },
                ].map(s => (
                    <Card key={s.label}>
                        <CardContent className="p-5 flex items-center gap-4">
                            <div className="p-2.5 rounded-lg text-primary bg-primary/10">{s.icon}</div>
                            <div>
                                <p className="text-2xl font-medium font-mono tabular-nums">{s.value}</p>
                                <p className="text-xs text-muted-foreground">{s.label}</p>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                <Input
                    type="text"
                    aria-label="Αναζήτηση ενότητας"
                    placeholder="Αναζήτηση ενότητας (π.χ. Παράγωγος, Τρίγωνα)"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="pl-10"
                />
            </div>

            {searchResults && (
                <Card>
                    <CardContent className="p-4">
                        <p className="text-sm font-medium mb-3">
                            <Search className="w-4 h-4 inline mr-1.5 -mt-0.5" aria-hidden="true" />
                            {searchResults.length} αποτελέσματα για "{searchQuery}"
                        </p>
                        {searchResults.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Δεν βρέθηκαν ενότητες.</p>
                        ) : (
                            <div className="space-y-1">
                                {searchResults.slice(0, 20).map(section => (
                                    <div key={section.Id} className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-secondary/50 transition-colors">
                                        <Hash className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                                        <span className="text-sm">{section.Name}</span>
                                        <Badge variant="outline" className="text-xs ml-auto">
                                            {section.exerciseCount ?? section.exerciseTypes?.length ?? 0} τύποι
                                        </Badge>
                                    </div>
                                ))}
                                {searchResults.length > 20 && (
                                    <p className="text-xs text-muted-foreground px-3 pt-2">
                                        και {searchResults.length - 20} ακόμα
                                    </p>
                                )}
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {!searchResults && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                    <button
                        type="button"
                        onClick={() => setAddingNode({ type: 'FIELD', parentId: null })}
                        className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border p-5 hover:border-primary/50 hover:bg-secondary/30 transition-colors min-h-[140px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <div className="p-3 rounded-full bg-secondary text-primary">
                            <Plus className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <span className="font-medium text-sm text-muted-foreground">Προσθήκη πεδίου</span>
                    </button>

                    {tree.map(field => {
                        const colors = getFieldColor(field.Id);
                        const isSelected = selectedField === field.Id;

                        return (
                            <div
                                key={field.Id}
                                className={cn(
                                    "rounded-lg border bg-card transition-colors group relative",
                                    isSelected
                                        ? `${colors.border} ${colors.bg} ring-1 ring-primary/40`
                                        : "border-border hover:border-primary/40"
                                )}
                            >
                                <button
                                    type="button"
                                    onClick={() => setSelectedField(isSelected ? null : field.Id)}
                                    aria-pressed={isSelected}
                                    className="w-full text-left p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                                >
                                    <div className={cn("p-2.5 rounded-lg inline-flex mb-3", colors.bg, colors.text)}>{colors.icon}</div>
                                    <h3 className="font-medium text-sm mt-1 pr-12">{field.Name}</h3>
                                    <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                                        <p>{field.totalChapters} κεφάλαια</p>
                                        <p>{field.totalSections} ενότητες</p>
                                        <p>{field.totalParagraphs} παράγραφοι</p>
                                    </div>
                                    {isSelected && (
                                        <div className={cn("mt-3 h-1 rounded-full", colors.accent)} />
                                    )}
                                </button>

                                <div className="absolute top-3 right-3 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity flex gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setEditingNode({ id: field.Id, title: field.Name, type: 'FIELD' })}
                                        className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-primary"
                                        aria-label={`Επεξεργασία πεδίου ${field.Name}`}
                                        title="Επεξεργασία"
                                    >
                                        <Pencil className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(field.Id, 'πεδίο')}
                                        className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                                        aria-label={`Διαγραφή πεδίου ${field.Name}`}
                                        title="Διαγραφή"
                                    >
                                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {activeField && !searchResults && activeField.chapters && (
                <div className="space-y-3">
                    <div className="flex items-center justify-between gap-4 mb-4">
                        <div className="flex items-center gap-3">
                            <div className={cn("p-2.5 rounded-lg", getFieldColor(activeField.Id).bg, getFieldColor(activeField.Id).text)}>{getFieldColor(activeField.Id).icon}</div>
                            <div>
                                <h2 className="text-xl font-medium">{activeField.Name}</h2>
                                <p className="text-xs text-muted-foreground">
                                    {activeField.totalChapters} κεφάλαια · {activeField.totalSections} ενότητες · {activeField.totalParagraphs} παράγραφοι
                                </p>
                            </div>
                        </div>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setAddingNode({ type: 'CHAPTER', parentId: activeField.Id })}
                            className="gap-1.5"
                        >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            Νέο κεφάλαιο
                        </Button>
                    </div>

                    {activeField.chapters.map(chapter => (
                        <ChapterAccordion
                            key={chapter.Id}
                            chapter={chapter}
                            fieldId={activeField.Id}
                            isExpanded={expandedChapters.has(chapter.Id)}
                            onToggle={() => toggleChapter(chapter.Id)}
                            onAddSection={() => setAddingNode({ type: 'SECTION', parentId: chapter.Id })}
                            onEdit={() => setEditingNode({ id: chapter.Id, title: chapter.Name, type: 'CHAPTER', prerequisites: chapter.prerequisites })}
                            onDelete={() => handleDelete(chapter.Id, 'κεφάλαιο')}
                            onEditSection={(id, title, prerequisites) => setEditingNode({ id, title, type: 'SECTION', prerequisites })}
                            onDeleteSection={(id) => handleDelete(id, 'ενότητα')}
                            onAddParagraph={(sectionId) => setAddingNode({ type: 'PARAGRAPH', parentId: sectionId })}
                            onEditParagraph={(id, title, contentType) => setEditingNode({ id, title, contentType, type: 'PARAGRAPH' })}
                            onDeleteParagraph={(id) => handleDelete(id, 'παράγραφο')}
                            onManageParagraph={(paragraph) => setManagingParagraph(paragraph)}
                        />
                    ))}

                    {activeField.chapters.length === 0 && (
                        <div className="text-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
                            <p>Δεν υπάρχουν κεφάλαια ακόμα.</p>
                            <Button
                                type="button"
                                variant="link"
                                onClick={() => setAddingNode({ type: 'CHAPTER', parentId: activeField.Id })}
                                className="mt-1 text-sm"
                            >
                                Προσθέστε το πρώτο κεφάλαιο
                            </Button>
                        </div>
                    )}
                </div>
            )}

            {!selectedField && !searchResults && (
                <Card className="border-dashed">
                    <CardContent className="p-8 text-center text-muted-foreground">
                        <Library className="w-4 h-4 mx-auto mb-3 opacity-40" aria-hidden="true" />
                        <p className="text-sm">Επιλέξτε ένα πεδίο για να δείτε τα κεφάλαια και τις ενότητες.</p>
                    </CardContent>
                </Card>
            )}

            {selectedSyllabusId && (
                <div className="mt-8 border-t pt-8">
                    <ExerciseTypeManager />
                </div>
            )}

            {selectedSyllabusId && managingParagraph && (
                <ParagraphContentManager
                    isOpen={!!managingParagraph}
                    onClose={() => setManagingParagraph(null)}
                    paragraphId={managingParagraph.Id}
                    paragraphTitle={managingParagraph.Name}
                    paragraphType={managingParagraph.contentType}
                    syllabusId={selectedSyllabusId}
                    existingContent={managingParagraph.contentItems || []}
                    onUpdate={refreshTree}
                />
            )}

            {selectedSyllabusId && addingNode && (
                <AddNodeDialog
                    isOpen={!!addingNode}
                    onClose={() => setAddingNode(null)}
                    type={addingNode.type}
                    parentId={addingNode.parentId}
                    syllabusId={selectedSyllabusId}
                    onSuccess={refreshTree}
                />
            )}
            {editingNode && (
                <EditNodeDialog
                    isOpen={!!editingNode}
                    onClose={() => setEditingNode(null)}
                    nodeId={editingNode.id}
                    syllabusId={selectedSyllabusId || ''}
                    currentTitle={editingNode.title}
                    currentContentType={editingNode.contentType}
                    currentPrerequisites={editingNode.prerequisites}
                    type={editingNode.type}
                    onSuccess={refreshTree}
                />
            )}
        </div>
    );
};

// ─── Chapter Accordion ──────────────────────────────────────────────

interface ChapterAccordionProps {
    chapter: SyllabusChapterNode;
    fieldId: string;
    isExpanded: boolean;
    onToggle: () => void;
    onAddSection: () => void;
    onEdit: () => void;
    onDelete: () => void;
    onEditSection: (id: string, title: string, prerequisites?: string) => void;
    onDeleteSection: (id: string) => void;
    onAddParagraph: (sectionId: string) => void;
    onEditParagraph: (id: string, title: string, contentType?: 'THEORY' | 'METHODOLOGY') => void;
    onDeleteParagraph: (id: string) => void;
    onManageParagraph: (paragraph: SyllabusParagraphNode) => void;
}

const ChapterAccordion: React.FC<ChapterAccordionProps> = ({
    chapter, fieldId, isExpanded, onToggle, onAddSection,
    onEdit, onDelete, onEditSection, onDeleteSection,
    onAddParagraph, onEditParagraph, onDeleteParagraph, onManageParagraph
}) => {
    const colors = getFieldColor(fieldId);
    const [showPrereq, setShowPrereq] = useState(false);

    return (
        <Card className="overflow-hidden">
            <div className="flex items-center justify-between p-2 pr-4 group">
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onToggle}
                            aria-expanded={isExpanded}
                            className="flex-1 p-3 flex items-center gap-4 hover:bg-secondary/30 transition-colors text-left rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            <div className={cn("p-2 rounded-lg shrink-0", colors.bg, colors.text)}>
                                <BookOpen className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="font-medium text-sm truncate">{chapter.Name}</h3>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    {chapter.sections.length} ενότητες · {chapter.totalParagraphs} παράγραφοι
                                </p>
                            </div>
                        </button>

                        {chapter.prerequisites && (
                            <button
                                type="button"
                                onClick={() => setShowPrereq(v => !v)}
                                aria-expanded={showPrereq}
                                aria-label={`Προαπαιτούμενα για ${chapter.Name}`}
                                title="Προαπαιτούμενα"
                                className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors shrink-0"
                            >
                                <Info className="w-4 h-4" aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    {showPrereq && chapter.prerequisites && (
                        <div className="mx-3 mb-2 p-2.5 rounded-md border border-border bg-background text-xs text-muted-foreground">
                            <span className="font-medium text-foreground mr-1.5">Προαπαιτούμενα:</span>
                            {chapter.prerequisites}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity mr-1">
                        <button
                            type="button"
                            onClick={onEdit}
                            aria-label={`Επεξεργασία κεφαλαίου ${chapter.Name}`}
                            title="Επεξεργασία"
                            className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-primary transition-colors"
                        >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={onDelete}
                            aria-label={`Διαγραφή κεφαλαίου ${chapter.Name}`}
                            title="Διαγραφή"
                            className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={onAddSection}
                        className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-primary transition-colors"
                        aria-label={`Προσθήκη ενότητας στο κεφάλαιο ${chapter.Name}`}
                        title="Προσθήκη ενότητας"
                    >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <Badge variant="outline" className="text-xs hidden sm:inline-flex">
                        {chapter.sections.length}
                    </Badge>
                    <button
                        type="button"
                        onClick={onToggle}
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? `Σύμπτυξη κεφαλαίου ${chapter.Name}` : `Ανάπτυξη κεφαλαίου ${chapter.Name}`}
                        className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground"
                    >
                        {isExpanded
                            ? <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            : <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        }
                    </button>
                </div>
            </div>

            {isExpanded && (
                <div className="border-t border-border">
                    {chapter.sections.map(section => (
                        <SectionRow
                            key={section.Id}
                            section={section}
                            fieldId={fieldId}
                            onEdit={() => onEditSection(section.Id, section.Name, section.prerequisites)}
                            onDelete={() => onDeleteSection(section.Id)}
                            onAddParagraph={() => onAddParagraph(section.Id)}
                            onEditParagraph={onEditParagraph}
                            onDeleteParagraph={onDeleteParagraph}
                            onManageParagraph={onManageParagraph}
                        />
                    ))}
                </div>
            )}
        </Card>
    );
};

// ─── Section Row ────────────────────────────────────────────────────

interface SectionRowProps {
    section: SyllabusSectionNode;
    fieldId: string;
    onEdit: () => void;
    onDelete: () => void;
    onAddParagraph: () => void;
    onEditParagraph: (id: string, title: string, contentType?: 'THEORY' | 'METHODOLOGY') => void;
    onDeleteParagraph: (id: string) => void;
    onManageParagraph: (paragraph: SyllabusParagraphNode) => void;
}

const SectionRow: React.FC<SectionRowProps> = ({
    section, fieldId, onEdit, onDelete,
    onAddParagraph, onEditParagraph, onDeleteParagraph, onManageParagraph
}) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [showPrereq, setShowPrereq] = useState(false);
    const colors = getFieldColor(fieldId);
    const totalParagraphs = section.paragraphs?.length || 0;

    return (
        <div className="border-b border-border last:border-0 group">
            <div className="px-4 py-2.5 flex items-center gap-2 hover:bg-secondary/20 transition-colors">
                <button
                    type="button"
                    onClick={() => setIsExpanded(!isExpanded)}
                    aria-expanded={isExpanded}
                    className="flex-1 min-w-0 flex items-center gap-3 py-1 text-left focus-visible:outline-none focus-visible:underline"
                >
                    <div className={cn("w-2 h-2 rounded-full shrink-0", colors.accent)} />
                    <span className="text-sm truncate">{section.Name}</span>
                </button>

                {section.prerequisites && (
                    <button
                        type="button"
                        onClick={() => setShowPrereq(v => !v)}
                        aria-expanded={showPrereq}
                        aria-label={`Προαπαιτούμενα για ${section.Name}`}
                        title="Προαπαιτούμενα"
                        className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary shrink-0"
                    >
                        <Info className="w-4 h-4" aria-hidden="true" />
                    </button>
                )}

                <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                    <button
                        type="button"
                        onClick={onEdit}
                        className="p-1.5 rounded-md hover:bg-background text-muted-foreground hover:text-primary"
                        aria-label={`Επεξεργασία ενότητας ${section.Name}`}
                        title="Επεξεργασία"
                    >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        onClick={onDelete}
                        className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                        aria-label={`Διαγραφή ενότητας ${section.Name}`}
                        title="Διαγραφή"
                    >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        onClick={onAddParagraph}
                        className="p-1.5 rounded-md hover:bg-secondary text-muted-foreground hover:text-primary"
                        aria-label={`Προσθήκη παραγράφου στην ενότητα ${section.Name}`}
                        title="Προσθήκη παραγράφου"
                    >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>

                <Badge variant="outline" className="text-xs shrink-0">
                    {totalParagraphs} παρ.
                </Badge>

                {totalParagraphs > 0 && (
                    <button
                        type="button"
                        onClick={() => setIsExpanded(!isExpanded)}
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? `Σύμπτυξη ενότητας ${section.Name}` : `Ανάπτυξη ενότητας ${section.Name}`}
                        className="p-1 rounded-md hover:bg-secondary text-muted-foreground"
                    >
                        {isExpanded
                            ? <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            : <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        }
                    </button>
                )}
            </div>

            {showPrereq && section.prerequisites && (
                <div className="mx-8 mb-3 p-2.5 rounded-md border border-border bg-background text-xs text-muted-foreground">
                    <span className="font-medium text-foreground mr-1.5">Προαπαιτούμενα:</span>
                    {section.prerequisites}
                </div>
            )}

            {isExpanded && (
                <div className="px-6 sm:px-8 pb-4 space-y-2">
                    {section.paragraphs?.map(paragraph => (
                        <ParagraphRow
                            key={paragraph.Id}
                            paragraph={paragraph}
                            onEdit={() => onEditParagraph(paragraph.Id, paragraph.Name, paragraph.contentType)}
                            onDelete={() => onDeleteParagraph(paragraph.Id)}
                            onManageContent={() => onManageParagraph(paragraph)}
                        />
                    ))}

                    {section.exerciseTypes?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {section.exerciseTypes.map(et => (
                                <span
                                    key={et.Id}
                                    className={cn(
                                        "inline-flex items-center px-2.5 py-1 rounded-md text-xs",
                                        colors.bg, colors.text
                                    )}
                                >
                                    {et.Name}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

interface ParagraphRowProps {
    paragraph: import('../types').SyllabusParagraphNode;
    onEdit: () => void;
    onDelete: () => void;
    onManageContent: () => void;
}

const ParagraphRow: React.FC<ParagraphRowProps> = ({ paragraph, onEdit, onDelete, onManageContent }) => {
    const isMethodology = paragraph.contentType === 'METHODOLOGY';

    return (
        <div className="group/paragraph flex items-start gap-3 p-2 rounded-md hover:bg-secondary/30 transition-colors">
            <div className={cn(
                "mt-1.5 w-1.5 h-1.5 rounded-full shrink-0",
                isMethodology ? "bg-amber-500" : "bg-cyan-500"
            )} />
            <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{paragraph.Name}</span>
                        <span className={cn(
                            "text-xs px-2 py-0.5 rounded border font-medium",
                            isMethodology
                                ? "border-amber-500/30 text-amber-700 dark:text-amber-400 bg-amber-500/10"
                                : "border-cyan-500/30 text-cyan-700 dark:text-cyan-400 bg-cyan-500/10"
                        )}>
                            {isMethodology ? 'Μεθοδολογία' : 'Θεωρία'}
                        </span>
                    </div>
                    <div className="flex items-center gap-1 sm:opacity-0 sm:group-hover/paragraph:opacity-100 sm:group-focus-within/paragraph:opacity-100 transition-opacity shrink-0">
                        <button
                            type="button"
                            onClick={onManageContent}
                            className="p-1 px-2 h-7 text-xs bg-primary/10 text-primary hover:bg-primary/20 rounded flex items-center gap-1"
                            title="Διαχείριση περιεχομένου"
                        >
                            <List className="w-4 h-4" aria-hidden="true" /> Περιεχόμενο
                        </button>
                        <button
                            type="button"
                            onClick={onEdit}
                            className="p-1.5 rounded hover:bg-background text-muted-foreground hover:text-primary transition-colors"
                            aria-label={`Επεξεργασία παραγράφου ${paragraph.Name}`}
                            title="Επεξεργασία"
                        >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={onDelete}
                            className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                            aria-label={`Διαγραφή παραγράφου ${paragraph.Name}`}
                            title="Διαγραφή"
                        >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>
                </div>

                {paragraph.exerciseTypes?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2 opacity-80">
                        {paragraph.exerciseTypes.map(et => (
                            <span
                                key={et.Id}
                                className="inline-flex items-center px-2 py-0.5 rounded text-xs border border-border bg-background text-muted-foreground"
                            >
                                {et.Name}
                            </span>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Curriculum;
