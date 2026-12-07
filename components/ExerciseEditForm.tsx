import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Button } from './ui';
import { Save, Globe, Lock, ShieldAlert } from 'lucide-react';
import { TagInput } from './TagInput';

interface ExerciseEditFormProps {
    exerciseData: {
        title: string;
        difficulty: number;
        hasSolution: boolean;
        solution: string;
        description: string;
        bibliography: string;
        tags: string[];
        isPublic: boolean;
        topicId: string;
    };
    onChange: (data: any) => void;
    onSave: () => void;
    isSaving?: boolean;
}

export function ExerciseEditForm({ exerciseData, onChange, onSave, isSaving }: ExerciseEditFormProps) {
    const idPrefix = React.useId();

    return (
        <Card className="h-full flex flex-col border-0 shadow-none bg-transparent">
            <CardHeader className="px-4 py-3 border-b border-border flex-none">
                <CardTitle className="text-base font-medium">
                    Στοιχεία Άσκησης
                </CardTitle>
                <CardDescription>
                    Στοιχεία για την αποθήκευση στην τράπεζα ασκήσεων.
                </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-4 space-y-5">
                <div className="space-y-4">
                    <div>
                        <label htmlFor={`${idPrefix}-title`} className="text-sm font-medium mb-1.5 block text-foreground">Τίτλος</label>
                        <input
                            id={`${idPrefix}-title`}
                            type="text"
                            className="w-full rounded-md border border-input bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                            placeholder="π.χ. Βασικό όριο με συζυγή παράσταση"
                            value={exerciseData.title || ''}
                            onChange={(e) => onChange({ ...exerciseData, title: e.target.value })}
                        />
                    </div>

                    <div>
                        <div className="flex justify-between items-center mb-1.5">
                            <label htmlFor={`${idPrefix}-difficulty`} className="text-sm font-medium text-foreground">Βαθμός Δυσκολίας</label>
                            <span className="text-sm font-medium text-primary tabular-nums">{exerciseData.difficulty || 3}/5</span>
                        </div>
                        <input
                            id={`${idPrefix}-difficulty`}
                            type="range"
                            min="1"
                            max="5"
                            step="1"
                            value={exerciseData.difficulty || 3}
                            onChange={(e) => onChange({ ...exerciseData, difficulty: parseInt(e.target.value, 10) })}
                            className="min-h-11 w-full accent-primary cursor-pointer"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground mt-1">
                            <span>Εύκολο (1)</span>
                            <span>Δύσκολο (5)</span>
                        </div>
                    </div>

                    <div>
                        <label htmlFor={`${idPrefix}-description`} className="text-sm font-medium mb-1.5 block text-foreground">Περιγραφή / Σημειώσεις</label>
                        <textarea
                            id={`${idPrefix}-description`}
                            className="w-full rounded-md border border-input bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring h-20 resize-none"
                            placeholder="Προαιρετικές σημειώσεις διδασκαλίας"
                            value={exerciseData.description || ''}
                            onChange={(e) => onChange({ ...exerciseData, description: e.target.value })}
                        />
                    </div>

                    <div>
                        <label htmlFor={`${idPrefix}-bibliography`} className="text-sm font-medium mb-1.5 block text-foreground">Βιβλιογραφία / Πηγή</label>
                        <input
                            id={`${idPrefix}-bibliography`}
                            type="text"
                            className="w-full rounded-md border border-input bg-background text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                            placeholder="π.χ. Πανελλαδικές 2023, Θέμα Γ"
                            value={exerciseData.bibliography || ''}
                            onChange={(e) => onChange({ ...exerciseData, bibliography: e.target.value })}
                        />
                    </div>

                    <TagInput
                        id={`${idPrefix}-tag-input`}
                        label="Ετικέτες"
                        placeholder="π.χ. SOS, Επαναληπτική"
                        value={exerciseData.tags || []}
                        onChange={(tags) => onChange({ ...exerciseData, tags })}
                    />

                    <div className="pt-4 border-t border-border">
                        <span className="text-sm font-medium mb-3 block text-foreground">Ορατότητα</span>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                aria-pressed={!exerciseData.isPublic}
                                onClick={() => onChange({ ...exerciseData, isPublic: false })}
                                className={`min-h-11 flex flex-col items-center justify-center gap-1.5 p-3 rounded-md border transition-colors ${!exerciseData.isPublic
                                    ? 'border-primary bg-primary/10 text-primary'
                                    : 'border-border bg-background text-muted-foreground hover:border-input hover:bg-muted'
                                    }`}
                            >
                                <Lock className="w-4 h-4" aria-hidden="true" />
                                <span className="text-sm font-medium">Ιδιωτική</span>
                            </button>
                            <button
                                type="button"
                                aria-pressed={exerciseData.isPublic}
                                onClick={() => onChange({ ...exerciseData, isPublic: true })}
                                className={`min-h-11 flex flex-col items-center justify-center gap-1.5 p-3 rounded-md border transition-colors ${exerciseData.isPublic
                                    ? 'border-emerald-600 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                    : 'border-border bg-background text-muted-foreground hover:border-input hover:bg-muted'
                                    }`}
                            >
                                <Globe className="w-4 h-4" aria-hidden="true" />
                                <span className="text-sm font-medium">Δημόσια</span>
                            </button>
                        </div>
                        {exerciseData.isPublic && (
                            <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-2 flex items-center gap-1.5">
                                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                                Η άσκηση θα είναι ορατή στη δημόσια συλλογή.
                            </p>
                        )}
                    </div>
                </div>
            </CardContent>
            <div className="p-4 border-t border-border bg-muted/30">
                <Button
                    variant="default"
                    className="w-full flex items-center justify-center gap-2"
                    onClick={onSave}
                    disabled={isSaving || !exerciseData.topicId}
                >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    {isSaving ? 'Αποθήκευση...' : 'Αποθήκευση στην Τράπεζα'}
                </Button>
                {!exerciseData.topicId && (
                    <p className="text-xs text-destructive mt-2 text-center">
                        Επιλέξτε θεματική ενότητα από την ύλη πριν από την αποθήκευση.
                    </p>
                )}
            </div>
        </Card>
    );
}
