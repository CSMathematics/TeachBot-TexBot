import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, Button, Badge, Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, Input, Label, Select } from '../components/ui';
import { Plus, Edit2, Trash2, BookOpen, Loader2, FileText, Upload, Download, Tag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Syllabus } from '../types';
import { saveSyllabus as saveSyllabusLocal, getAllSyllabuses as getAllSyllabusesLocal, deleteSyllabus as deleteSyllabusLocal, importSyllabus as importSyllabusLocal, getSyllabusTree as getSyllabusTreeLocal } from '../services/syllabusStorage';
import { useUser } from '../contexts/UserContext';
import { useToast } from '../components/Toast';
import { TagManager } from '../components/TagManager';

const SyllabusManager: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useUser();
    const { toast } = useToast();
    const [activeTab, setActiveTab] = useState<'syllabuses' | 'tags'>('syllabuses');
    const [syllabuses, setSyllabuses] = useState<Syllabus[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');
    const [editType, setEditType] = useState<'PERSONAL' | 'ORGANIZATION'>('PERSONAL');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    useEffect(() => {
        loadSyllabuses();
    }, []);

    const loadSyllabuses = async () => {
        setLoading(true);
        try {
            const data = getAllSyllabusesLocal();
            setSyllabuses(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleExport = async (syllabus: Syllabus) => {
        try {
            const tree = getSyllabusTreeLocal(syllabus.id);
            const exportData = {
                name: syllabus.name,
                type: syllabus.type,
                description: syllabus.description,
                tree: tree
            };

            const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `syllabus-${syllabus.name.replace(/\s+/g, '-')}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            toast('Η ύλη εξήχθη σε JSON.', 'success');
        } catch (err) {
            console.error(err);
            toast('Αποτυχία εξαγωγής ύλης.', 'error');
        }
    };

    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const json = JSON.parse(e.target?.result as string);
                if (!json.tree || !Array.isArray(json.tree)) {
                    throw new Error('Μη έγκυρη μορφή αρχείου: λείπει το πεδίο tree.');
                }

                importSyllabusLocal(
                    {
                        name: `${json.name} (Εισαγωγή)`,
                        type: json.type || 'PERSONAL',
                        description: json.description || null,
                        tree: json.tree
                    },
                    user?.id || 'local-user-1'
                );

                toast('Η ύλη εισήχθη με επιτυχία.', 'success');
                loadSyllabuses();
            } catch (err) {
                console.error(err);
                toast(`Αποτυχία εισαγωγής: ${(err as Error).message}`, 'error');
            }
        };
        reader.readAsText(file);
        event.target.value = '';
    };

    const handleDelete = async (id: string, name: string) => {
        if (!confirm(`Διαγραφή της ύλης "${name}" και όλων των περιεχομένων της;`)) return;

        try {
            deleteSyllabusLocal(id);
            setSyllabuses(syllabuses.filter(s => s.id !== id));
            toast('Η ύλη διαγράφηκε.', 'success');
        } catch (err) {
            toast('Αποτυχία διαγραφής ύλης.', 'error');
        }
    };

    const startEdit = (syllabus: Syllabus) => {
        setEditingId(syllabus.id);
        setEditName(syllabus.name);
        setEditType(syllabus.type as 'PERSONAL' | 'ORGANIZATION');
    };

    const handleSaveEdit = async () => {
        if (!editingId || !editName.trim()) return;
        setIsSubmitting(true);
        try {
            const syllabus = getAllSyllabusesLocal().find(s => s.id === editingId);
            if (syllabus) {
                const updated = { ...syllabus, name: editName.trim(), type: editType, updatedAt: new Date().toISOString() };
                saveSyllabusLocal(updated);
            }
            setSyllabuses(syllabuses.map(s =>
                s.id === editingId
                    ? { ...s, name: editName.trim(), type: editType, updatedAt: new Date().toISOString() }
                    : s
            ));
            setEditingId(null);
            toast('Οι αλλαγές αποθηκεύτηκαν.', 'success');
        } catch (err) {
            toast('Αποτυχία ενημέρωσης ύλης.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-medium tracking-tight">Διαχείριση Ύλης</h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        Δημιουργήστε, οργανώστε και εξαγάγετε προγράμματα σπουδών.
                    </p>
                </div>
                {activeTab === 'syllabuses' && (
                    <div className="flex flex-wrap gap-2">
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleFileChange}
                            className="hidden"
                            accept=".json"
                            aria-label="Επιλογή αρχείου JSON ύλης"
                        />
                        <Button type="button" variant="outline" onClick={handleImportClick} className="gap-2">
                            <Upload className="w-4 h-4" aria-hidden="true" /> Εισαγωγή JSON
                        </Button>
                        <Button type="button" variant="outline" onClick={() => navigate('/curriculum/import')} className="gap-2">
                            <FileText className="w-4 h-4" aria-hidden="true" /> Εισαγωγή από αρχείο
                        </Button>
                        <Button type="button" onClick={() => navigate('/curriculum/new')} className="gap-2">
                            <Plus className="w-4 h-4" aria-hidden="true" /> Νέα ύλη
                        </Button>
                    </div>
                )}
            </header>

            {/* Tab bar */}
            <div className="flex border-b border-border" role="tablist" aria-label="Ενότητες διαχείρισης ύλης">
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'syllabuses'}
                    onClick={() => setActiveTab('syllabuses')}
                    className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
                        activeTab === 'syllabuses'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    Προγράμματα Ύλης
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'tags'}
                    onClick={() => setActiveTab('tags')}
                    className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
                        activeTab === 'tags'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                >
                    <Tag className="w-4 h-4" aria-hidden="true" />
                    Ετικέτες (Tags)
                </button>
            </div>

            {activeTab === 'tags' ? (
                <TagManager
                    onViewInBank={(tag) => navigate(`/exercise-bank?tag=${encodeURIComponent(tag)}`)}
                />
            ) : loading ? (
                <div className="flex justify-center p-12">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" aria-label="Φόρτωση" />
                </div>
            ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {syllabuses.map(syllabus => (
                        <Card key={syllabus.id} className="group relative border-border hover:border-primary/40 transition-colors">
                            <CardHeader className="pb-3">
                                <div className="flex justify-between items-start gap-2">
                                    <Badge variant={syllabus.type === 'ORGANIZATION' ? 'secondary' : 'outline'}>
                                        {syllabus.type === 'ORGANIZATION' ? 'Οργανισμού' : 'Προσωπική'}
                                    </Badge>
                                    <div className="flex gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={() => handleExport(syllabus)}
                                            aria-label={`Εξαγωγή ύλης ${syllabus.name} σε JSON`}
                                            title="Εξαγωγή JSON"
                                        >
                                            <Download className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8"
                                            onClick={() => startEdit(syllabus)}
                                            aria-label={`Επεξεργασία ύλης ${syllabus.name}`}
                                            title="Επεξεργασία"
                                        >
                                            <Edit2 className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive"
                                            onClick={() => handleDelete(syllabus.id, syllabus.name)}
                                            aria-label={`Διαγραφή ύλης ${syllabus.name}`}
                                            title="Διαγραφή"
                                        >
                                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                                        </Button>
                                    </div>
                                </div>
                                <CardTitle className="mt-2 line-clamp-2 text-base" title={syllabus.name}>
                                    {syllabus.name}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-sm text-muted-foreground mb-4">
                                    <div className="flex items-center gap-2">
                                        <BookOpen className="w-4 h-4" aria-hidden="true" />
                                        <span>{new Date(syllabus.createdAt).toLocaleDateString('el-GR')}</span>
                                    </div>
                                </div>
                                <Button type="button" className="w-full" variant="secondary" onClick={() => navigate(`/curriculum/editor?id=${syllabus.id}`)}>
                                    Επεξεργασία περιεχομένου
                                </Button>
                            </CardContent>
                        </Card>
                    ))}

                    <button
                        type="button"
                        onClick={() => navigate('/curriculum/new')}
                        className="flex flex-col items-center justify-center gap-4 border-2 border-dashed border-border rounded-lg p-6 hover:bg-secondary/30 hover:border-primary/40 transition-colors h-full min-h-[200px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
                            <Plus className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                        </div>
                        <span className="font-medium text-muted-foreground">Δημιουργία νέας ύλης</span>
                    </button>
                </div>
            )}

            <Dialog open={!!editingId} onOpenChange={(open) => !open && setEditingId(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Επεξεργασία ύλης</DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="syllabus-edit-name">Όνομα</Label>
                            <Input id="syllabus-edit-name" value={editName} onChange={(e) => setEditName(e.target.value)} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="syllabus-edit-type">Τύπος</Label>
                            <Select
                                id="syllabus-edit-type"
                                value={editType}
                                onChange={(e) => setEditType(e.target.value as 'PERSONAL' | 'ORGANIZATION')}
                            >
                                <option value="PERSONAL">Προσωπική</option>
                                <option value="ORGANIZATION">Οργανισμού</option>
                            </Select>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setEditingId(null)}>Ακύρωση</Button>
                        <Button type="button" onClick={handleSaveEdit} disabled={isSubmitting || !editName.trim()}>
                            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                            Αποθήκευση
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default SyllabusManager;
