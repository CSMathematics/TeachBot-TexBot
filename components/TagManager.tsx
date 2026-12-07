import React, { useState, useEffect, useMemo } from 'react';
import { Button, Input, Badge } from './ui';
import { Tag, Plus, Search, Pencil, Trash2, Check, X, ExternalLink } from 'lucide-react';
import {
    BankTagSummary,
    getTagSummaries,
    addCustomTags,
    renameBankTag,
    deleteBankTag,
} from '../services/exerciseBankStorage';
import { useToast } from './Toast';
import { cn } from '../lib/utils';

export interface TagManagerProps {
    /** Called when user wants to view/filter exercises with this tag in the Exercise Bank */
    onViewInBank?: (tagName: string) => void;
    compact?: boolean;
    className?: string;
}

export const TagManager: React.FC<TagManagerProps> = ({
    onViewInBank,
    compact = false,
    className,
}) => {
    const { toast } = useToast();
    const [summaries, setSummaries] = useState<BankTagSummary[]>(() => getTagSummaries());
    const [newTagInput, setNewTagInput] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [editingTag, setEditingTag] = useState<string | null>(null);
    const [editValue, setEditValue] = useState('');

    const refresh = () => {
        setSummaries(getTagSummaries());
    };

    useEffect(() => {
        refresh();
        window.addEventListener('exercise-bank-updated', refresh);
        window.addEventListener('library-updated', refresh);
        return () => {
            window.removeEventListener('exercise-bank-updated', refresh);
            window.removeEventListener('library-updated', refresh);
        };
    }, []);

    const filteredTags = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return summaries;
        return summaries.filter(item => item.name.toLowerCase().includes(q));
    }, [summaries, searchQuery]);

    const handleAddTags = (e?: React.FormEvent) => {
        e?.preventDefault();
        const parts = newTagInput
            .split(',')
            .map(s => s.trim())
            .filter(Boolean);
        if (parts.length === 0) return;

        const existingKeys = new Set(summaries.map(s => s.name.toLowerCase()));
        const actuallyNew = parts.filter(p => !existingKeys.has(p.toLowerCase()));

        addCustomTags(parts);
        setNewTagInput('');

        if (actuallyNew.length === 0) {
            toast('Η ετικέτα υπάρχει ήδη στη βάση.', 'info');
        } else {
            toast(
                actuallyNew.length === 1
                    ? `Προστέθηκε η ετικέτα «${actuallyNew[0]}».`
                    : `Προστέθηκαν ${actuallyNew.length} ετικέτες.`,
                'success'
            );
        }
    };

    const startEdit = (tagName: string) => {
        setEditingTag(tagName);
        setEditValue(tagName);
    };

    const cancelEdit = () => {
        setEditingTag(null);
        setEditValue('');
    };

    const saveRename = (oldName: string) => {
        const trimmed = editValue.trim();
        if (!trimmed) {
            toast('Το όνομα της ετικέτας δεν μπορεί να είναι κενό.', 'error');
            return;
        }
        if (trimmed === oldName) {
            cancelEdit();
            return;
        }

        const isMerge = summaries.some(
            s => s.name.toLowerCase() === trimmed.toLowerCase() && s.name.toLowerCase() !== oldName.toLowerCase()
        );
        const { updatedExercises, updatedLibraryItems } = renameBankTag(oldName, trimmed);
        cancelEdit();

        const affectedParts: string[] = [];
        if (updatedExercises > 0) affectedParts.push(`${updatedExercises} ασκήσεις`);
        if (updatedLibraryItems > 0) affectedParts.push(`${updatedLibraryItems} έγγραφα`);
        const affectedText = affectedParts.length > 0 ? ` (${affectedParts.join(', ')})` : '';

        toast(
            isMerge
                ? `Η ετικέτα «${oldName}» συγχωνεύτηκε με την «${trimmed}»${affectedText}.`
                : `Η ετικέτα μετονομάστηκε σε «${trimmed}»${affectedText}.`,
            'success'
        );
    };

    const handleDelete = (item: BankTagSummary) => {
        const totalRefs = item.exerciseCount + item.libraryCount;
        const msg = totalRefs > 0
            ? `Διαγραφή της ετικέτας «${item.name}»; Θα αφαιρεθεί από ${item.exerciseCount} ασκήσεις και ${item.libraryCount} έγγραφα.`
            : `Διαγραφή της ετικέτας «${item.name}»;`;
        if (!confirm(msg)) return;

        deleteBankTag(item.name);
        if (editingTag === item.name) cancelEdit();
        toast(`Η ετικέτα «${item.name}» διαγράφηκε.`, 'success');
    };

    return (
        <div className={cn('space-y-4', className)}>
            {/* Add new custom tags */}
            <form onSubmit={handleAddTags} className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <Input
                        aria-label="Νέα ετικέτα"
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        placeholder="Νέα ετικέτα (ή πολλές με κόμμα, π.χ. SOS, Πανελλαδικές)"
                        className="pl-9"
                    />
                </div>
                <Button type="submit" disabled={!newTagInput.trim()} className="gap-1.5 shrink-0">
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Προσθήκη ετικέτας
                </Button>
            </form>

            {/* Toolbar: search + total count */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <Input
                        type="search"
                        aria-label="Αναζήτηση ετικετών"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Αναζήτηση ετικετών..."
                        className="pl-9 h-9 text-sm"
                    />
                </div>
                <Badge variant="secondary" className="text-xs font-medium">
                    {filteredTags.length === 1 ? '1 ετικέτα' : `${filteredTags.length} ετικέτες`}
                </Badge>
            </div>

            {/* Tag list */}
            {summaries.length === 0 ? (
                <div className="border border-dashed border-border rounded-lg p-8 text-center text-muted-foreground">
                    <Tag className="w-5 h-5 mx-auto mb-2 opacity-40" aria-hidden="true" />
                    <p className="text-sm font-medium text-foreground">Δεν υπάρχουν ετικέτες ακόμη</p>
                    <p className="text-xs mt-1">
                        Προσθέστε ετικέτες παραπάνω ώστε να εμφανίζονται ως προτάσεις σε διαγωνίσματα, φυλλάδια και ασκήσεις.
                    </p>
                </div>
            ) : filteredTags.length === 0 ? (
                <div className="border border-border rounded-lg p-6 text-center text-sm text-muted-foreground">
                    Δεν βρέθηκαν ετικέτες για «{searchQuery}».
                </div>
            ) : (
                <div className={cn('border border-border rounded-lg divide-y divide-border bg-card overflow-hidden', compact && 'max-h-[50vh] overflow-y-auto')}>
                    {filteredTags.map(item => {
                        const isEditing = editingTag === item.name;
                        return (
                            <div
                                key={item.name}
                                className="px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-muted/30 transition-colors"
                            >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    {isEditing ? (
                                        <div className="flex items-center gap-1.5 flex-1 max-w-sm">
                                            <Input
                                                aria-label={`Νέο όνομα για ${item.name}`}
                                                value={editValue}
                                                autoFocus
                                                onChange={(e) => setEditValue(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        saveRename(item.name);
                                                    } else if (e.key === 'Escape') {
                                                        cancelEdit();
                                                    }
                                                }}
                                                className="h-8 text-sm"
                                            />
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                aria-label="Αποθήκευση μετονομασίας"
                                                onClick={() => saveRename(item.name)}
                                                className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-500/10"
                                            >
                                                <Check className="w-4 h-4" aria-hidden="true" />
                                            </Button>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                aria-label="Ακύρωση μετονομασίας"
                                                onClick={cancelEdit}
                                                className="h-8 w-8 text-muted-foreground"
                                            >
                                                <X className="w-4 h-4" aria-hidden="true" />
                                            </Button>
                                        </div>
                                    ) : (
                                        <>
                                            <Badge variant="secondary" className="text-xs font-medium px-2.5 py-0.5 truncate max-w-[220px]">
                                                {item.name}
                                            </Badge>
                                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                <span>
                                                    {item.exerciseCount === 1 ? '1 άσκηση' : `${item.exerciseCount} ασκήσεις`}
                                                </span>
                                                {item.libraryCount > 0 && (
                                                    <>
                                                        <span aria-hidden="true">·</span>
                                                        <span>
                                                            {item.libraryCount === 1 ? '1 έγγραφο' : `${item.libraryCount} έγγραφα`}
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </>
                                    )}
                                </div>

                                {!isEditing && (
                                    <div className="flex items-center gap-1 shrink-0">
                                        {onViewInBank && item.exerciseCount > 0 && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                className="h-8 text-xs gap-1.5 text-primary hover:bg-primary/10 px-2.5"
                                                onClick={() => onViewInBank(item.name)}
                                            >
                                                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                                Τράπεζα
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            aria-label={`Μετονομασία ετικέτας ${item.name}`}
                                            title="Μετονομασία"
                                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                            onClick={() => startEdit(item.name)}
                                        >
                                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                        </Button>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            aria-label={`Διαγραφή ετικέτας ${item.name}`}
                                            title="Διαγραφή"
                                            className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                            onClick={() => handleDelete(item)}
                                        >
                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default TagManager;
