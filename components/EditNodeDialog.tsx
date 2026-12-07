import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, Button, Input, Label } from './ui';
import { getSyllabusTree as getSyllabusTreeLocal, saveSyllabusTree } from '../services/syllabusStorage';
import { getPrerequisiteSuggestion } from '../services/geminiService';
import { Loader2, Wand2 } from 'lucide-react';

interface EditNodeDialogProps {
    isOpen: boolean;
    onClose: () => void;
    nodeId: string;
    syllabusId: string;
    currentTitle: string;
    currentContentType?: 'THEORY' | 'METHODOLOGY';
    currentPrerequisites?: string;
    type: 'FIELD' | 'CHAPTER' | 'SECTION' | 'PARAGRAPH';
    onSuccess: () => void;
}

const EditNodeDialog: React.FC<EditNodeDialogProps> = ({ isOpen, onClose, nodeId, syllabusId, currentTitle, currentContentType, currentPrerequisites, type, onSuccess }) => {
    const [title, setTitle] = useState(currentTitle);
    const [contentType, setContentType] = useState<'THEORY' | 'METHODOLOGY'>(currentContentType || 'THEORY');
    const [prerequisites, setPrerequisites] = useState(currentPrerequisites || '');
    const [loading, setLoading] = useState(false);
    const [suggesting, setSuggesting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Update state if props change
    useEffect(() => {
        setTitle(currentTitle);
        if (currentContentType) setContentType(currentContentType);
        setPrerequisites(currentPrerequisites || '');
    }, [currentTitle, currentContentType, currentPrerequisites, isOpen]);

    const typeLabels = {
        'FIELD': 'Πεδίου',
        'CHAPTER': 'Κεφαλαίου',
        'SECTION': 'Ενότητας',
        'PARAGRAPH': 'Παραγράφου'
    };

    const handleSave = async () => {
        if (!title.trim()) return;

        setLoading(true);
        setError(null);
        try {
                if (!syllabusId) throw new Error('No syllabus selected');

                const tree = getSyllabusTreeLocal(syllabusId);
                const newTree = updateNodeInTree(tree, nodeId, title, contentType, prerequisites);
                saveSyllabusTree(syllabusId, newTree);
            onSuccess();
            onClose();
        } catch (err) {
            console.error(err);
            setError('Failed to update node. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    function updateNodeInTree(nodes: any[], nodeId: string, title: string, contentType?: string, prerequisites?: string): any[] {
        return nodes.map(node => {
            if (node.Id === nodeId) {
                return { ...node, Name: title, contentType, prerequisites: prerequisites?.trim() };
            }
            if (node.children && node.children.length > 0) {
                return { ...node, children: updateNodeInTree(node.children, nodeId, title, contentType, prerequisites) };
            }
            if (node.chapters && node.chapters.length > 0) {
                return { ...node, chapters: updateNodeInTree(node.chapters, nodeId, title, contentType, prerequisites) };
            }
            if (node.sections && node.sections.length > 0) {
                return { ...node, sections: updateNodeInTree(node.sections, nodeId, title, contentType, prerequisites) };
            }
            if (node.paragraphs && node.paragraphs.length > 0) {
                return { ...node, paragraphs: updateNodeInTree(node.paragraphs, nodeId, title, contentType, prerequisites) };
            }
            return node;
        });
    }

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
            console.error("AI suggest failed", err);
            const message = err instanceof Error ? err.message : String(err);
            setError(`Σφάλμα κατά την κλήση του AI: ${message}`);
        } finally {
            setSuggesting(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Επεξεργασία {typeLabels[type]}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="edit-node-title" className="text-right">
                            Τίτλος
                        </Label>
                        <Input
                            id="edit-node-title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="col-span-3"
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
                                        id="edit-theory"
                                        name="editContentType"
                                        checked={contentType === 'THEORY'}
                                        onChange={() => setContentType('THEORY')}
                                        className="accent-primary"
                                    />
                                    <Label htmlFor="edit-theory">Θεωρία</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <input
                                        type="radio"
                                        id="edit-methodology"
                                        name="editContentType"
                                        checked={contentType === 'METHODOLOGY'}
                                        onChange={() => setContentType('METHODOLOGY')}
                                        className="accent-primary"
                                    />
                                    <Label htmlFor="edit-methodology">Μεθοδολογία</Label>
                                </div>
                            </div>
                        </div>
                    )}

                    {(type === 'CHAPTER' || type === 'SECTION') && (
                        <div className="grid grid-cols-4 items-start gap-4">
                            <Label htmlFor="edit-node-prerequisites" className="text-right pt-2">
                                Προαπαιτούμενα
                            </Label>
                            <div className="col-span-3 space-y-2">
                                <textarea
                                    id="edit-node-prerequisites"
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

export default EditNodeDialog;
