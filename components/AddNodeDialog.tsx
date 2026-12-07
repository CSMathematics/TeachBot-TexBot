import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, Button, Input, Label } from './ui';
import { getSyllabusTree as getSyllabusTreeLocal, saveSyllabusTree } from '../services/syllabusStorage';
import { getPrerequisiteSuggestion } from '../services/geminiService';
import { Loader2, Wand2 } from 'lucide-react';

interface AddNodeDialogProps {
    isOpen: boolean;
    onClose: () => void;
    type: 'FIELD' | 'CHAPTER' | 'SECTION' | 'PARAGRAPH';
    parentId: string | null;
    syllabusId: string;
    onSuccess: () => void;
}

const AddNodeDialog: React.FC<AddNodeDialogProps> = ({ isOpen, onClose, type, parentId, syllabusId, onSuccess }) => {
    const [title, setTitle] = useState('');
    const [contentType, setContentType] = useState<'THEORY' | 'METHODOLOGY'>('THEORY');
    const [prerequisites, setPrerequisites] = useState('');
    const [loading, setLoading] = useState(false);
    const [suggesting, setSuggesting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const typeLabels = {
        'FIELD': 'Πεδίο',
        'CHAPTER': 'Κεφάλαιο',
        'SECTION': 'Ενότητα',
        'PARAGRAPH': 'Παράγραφο'
    };

    const handleAiSuggest = async () => {
        if (!title.trim()) {
            setError('Συμπληρώστε πρώτα τον τίτλο για να προταθούν προαπαιτούμενα.');
            return;
        }

        setError(null);
        setSuggesting(true);
        try {
            const suggestion = await getPrerequisiteSuggestion(title, typeLabels[type], prerequisites || undefined);
            if (suggestion && suggestion.trim()) {
                setPrerequisites(prev => prev ? `${prev}, ${suggestion}` : suggestion);
            } else {
                setError('Το AI δεν μπόρεσε να προτείνει προαπαιτούμενα. Ελέγξτε το API key στις Ρυθμίσεις.');
            }
        } catch (err) {
            console.error('AI suggest for prerequisites failed', err);
            const message = err instanceof Error ? err.message : String(err);
            setError(`Σφάλμα κατά την κλήση του AI: ${message}`);
        } finally {
            setSuggesting(false);
        }
    };

    const handleSave = async () => {
        if (!title.trim()) return;

        setLoading(true);
        setError(null);
        try {
                const tree = getSyllabusTreeLocal(syllabusId);
                    const newTree = createNodeInTree(tree, parentId, title, type, contentType, prerequisites);
                saveSyllabusTree(syllabusId, newTree);
            onSuccess();
            onClose();
            setTitle(''); // Reset form
            setContentType('THEORY');
            setPrerequisites('');
        } catch (err) {
            console.error(err);
            setError('Αποτυχία δημιουργίας κόμβου. Δοκιμάστε ξανά.');
        } finally {
            setLoading(false);
        }
    };

    // Canonical tree shape: fields → chapters → sections → paragraphs
    function childContainerKey(node: any): string {
        if (node.nodeType === 'FIELD' || node.chapters) return 'chapters';
        if (node.nodeType === 'CHAPTER' || node.sections) return 'sections';
        if (node.nodeType === 'SECTION' || node.paragraphs) return 'paragraphs';
        return 'children';
    }

    function createNodeInTree(nodes: any[], parentId: string | null, title: string, type: string, contentType?: string, prerequisites?: string): any[] {
        const containerKey = type === 'FIELD' ? 'chapters' : type === 'CHAPTER' ? 'sections' : type === 'SECTION' ? 'paragraphs' : null;
        const newNode = {
            Id: crypto.randomUUID(),
            Name: title,
            orderIndex: parentId ? 0 : nodes.length,
            nodeType: type,
            contentType: type === 'PARAGRAPH' ? contentType : undefined,
            prerequisites: (type === 'CHAPTER' || type === 'SECTION') && prerequisites?.trim() ? prerequisites.trim() : undefined,
            ...(containerKey ? { [containerKey]: [] } : {}),
            metadata: {}
        };

        if (!parentId) {
            // Add as root field
            return [...nodes, newNode];
        }

        // Find parent and add as child
        return nodes.map(node => {
            if (node.Id === parentId) {
                const key = childContainerKey(node);
                const children = node[key] || [];
                const newChildren = [...children, newNode].map((child: any, index: number) => ({
                    ...child,
                    orderIndex: index
                }));
                return { ...node, [key]: newChildren };
            }
            for (const key of ['chapters', 'sections', 'paragraphs', 'children']) {
                if (node[key] && node[key].length > 0) {
                    return { ...node, [key]: createNodeInTree(node[key], parentId, title, type, contentType, prerequisites) };
                }
            }
            return node;
        });
    }

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Προσθήκη {typeLabels[type]}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="add-node-title" className="text-right">
                            Τίτλος
                        </Label>
                        <Input
                            id="add-node-title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="col-span-3"
                            placeholder={`Όνομα ${typeLabels[type]}...`}
                            autoFocus
                        />
                    </div>

                    {type === 'PARAGRAPH' && (
                        <div className="grid grid-cols-4 items-center gap-4">
                            <span className="text-sm font-medium text-right">
                                Είδος
                            </span>
                            <div className="col-span-3 flex gap-4">
                                <div className="flex items-center space-x-2">
                                    <input
                                        type="radio"
                                        id="theory"
                                        name="contentType"
                                        checked={contentType === 'THEORY'}
                                        onChange={() => setContentType('THEORY')}
                                        className="accent-primary"
                                    />
                                    <Label htmlFor="theory">Θεωρία</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <input
                                        type="radio"
                                        id="methodology"
                                        name="contentType"
                                        checked={contentType === 'METHODOLOGY'}
                                        onChange={() => setContentType('METHODOLOGY')}
                                        className="accent-primary"
                                    />
                                    <Label htmlFor="methodology">Μεθοδολογία</Label>
                                </div>
                            </div>
                        </div>
                    )}

                    {(type === 'CHAPTER' || type === 'SECTION') && (
                        <div className="grid grid-cols-4 items-start gap-4">
                            <Label htmlFor="add-node-prerequisites" className="text-right pt-2">
                                Προαπαιτούμενα
                            </Label>
                            <div className="col-span-3 space-y-2">
                                <textarea
                                    id="add-node-prerequisites"
                                    value={prerequisites}
                                    onChange={(e) => setPrerequisites(e.target.value)}
                                    className="w-full min-h-[80px] px-3 py-2 rounded-md border border-border bg-background text-sm focus:ring-2 focus:ring-primary/20 outline-none"
                                    placeholder="π.χ. Βασικές ταυτότητες, Παραγώγιση"
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="text-xs h-8 gap-1.5"
                                    onClick={handleAiSuggest}
                                    disabled={suggesting}
                                >
                                    {suggesting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="h-4 w-4 text-primary" aria-hidden="true" />}
                                    {suggesting ? 'Επεξεργασία...' : 'Πρόταση AI'}
                                </Button>
                            </div>
                        </div>
                    )}

                    {error && (
                        <p className="text-sm text-destructive text-center">{error}</p>
                    )}
                </div>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
                        Ακύρωση
                    </Button>
                    <Button type="button" onClick={handleSave} disabled={loading || !title.trim()}>
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                        Αποθήκευση
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default AddNodeDialog;
