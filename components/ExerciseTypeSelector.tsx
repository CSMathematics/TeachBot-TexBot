import React from 'react';
import { ExerciseType } from '../types';
import { Label } from './ui';
import { BookOpen, Calculator, Sigma, CheckSquare, ArrowLeftRight, Shuffle } from 'lucide-react';
import { cn } from '../lib/utils';

// ── Exercise type definitions ────────────────────────────────────────

interface ExerciseTypeOption {
    value: ExerciseType;
    label: string;
    icon: React.ReactNode;
    color: string;
}

const EXERCISE_TYPES: ExerciseTypeOption[] = [
    { value: 'theory', label: 'Θεωρία', icon: <BookOpen className="w-4 h-4" />, color: 'text-blue-500' },
    { value: 'application', label: 'Εφαρμογή', icon: <Calculator className="w-4 h-4" />, color: 'text-emerald-500' },
    { value: 'proof', label: 'Απόδειξη', icon: <Sigma className="w-4 h-4" />, color: 'text-cyan-600 dark:text-cyan-400' },
    { value: 'true-false', label: 'Σωστό/Λάθος', icon: <CheckSquare className="w-4 h-4" />, color: 'text-amber-500' },
    { value: 'matching', label: 'Αντιστοίχιση', icon: <ArrowLeftRight className="w-4 h-4" />, color: 'text-rose-500' },
];

// ── Component ────────────────────────────────────────────────────────

interface ExerciseTypeSelectorProps {
    selected: ExerciseType[];
    onChange: (types: ExerciseType[]) => void;
    compact?: boolean;
}

const ExerciseTypeSelector: React.FC<ExerciseTypeSelectorProps> = ({ selected, onChange, compact = false }) => {
    const toggleType = (type: ExerciseType) => {
        if (selected.includes(type)) {
            onChange(selected.filter(t => t !== type));
        } else {
            onChange([...selected, type]);
        }
    };

    const selectAll = () => onChange([]);
    const isMixed = selected.length === 0;

    const pillHeight = compact ? "min-h-8" : "min-h-11";
    const pillPadding = compact ? "px-2.5 py-1.5" : "px-3 py-2";
    const iconSize = "w-4 h-4";

    return (
        <div className={compact ? "space-y-1.5" : "space-y-2"}>
            <Label className="text-muted-foreground text-xs font-medium">
                Τύπος Ασκήσεων
            </Label>

            <div className={cn("flex flex-wrap", compact ? "gap-1" : "gap-1.5")}>
                {/* Mixed (all) pill */}
                <button
                    type="button"
                    onClick={selectAll}
                    aria-pressed={isMixed}
                    className={cn(
                        "inline-flex items-center gap-1.5 rounded-md text-sm font-medium transition-colors border",
                        pillHeight,
                        pillPadding,
                        isMixed
                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                            : "bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
                    )}
                >
                    <Shuffle className={iconSize} />
                    Μικτό
                </button>

                {/* Individual type pills */}
                {EXERCISE_TYPES.map(type => {
                    const isSelected = selected.includes(type.value);
                    return (
                        <button
                            key={type.value}
                            type="button"
                            onClick={() => toggleType(type.value)}
                            aria-pressed={isSelected}
                            className={cn(
                                "inline-flex items-center gap-1.5 rounded-md text-sm font-medium transition-colors border",
                                pillHeight,
                                pillPadding,
                                isSelected
                                    ? "bg-primary/10 text-primary border-primary/30 shadow-sm"
                                    : "bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
                            )}
                        >
                            <span className={cn(isSelected ? type.color : 'text-muted-foreground/60')}>
                                {React.cloneElement(type.icon as React.ReactElement, { className: iconSize })}
                            </span>
                            {type.label}
                        </button>
                    );
                })}

            </div>

            {/* Summary */}
            {!isMixed && selected.length > 0 && (
                <p className="text-xs text-muted-foreground">
                    {selected.length} τύπ{selected.length === 1 ? 'ος' : 'οι'} επιλεγμέν{selected.length === 1 ? 'ος' : 'οι'}
                </p>
            )}
        </div>
    );
};

export default ExerciseTypeSelector;