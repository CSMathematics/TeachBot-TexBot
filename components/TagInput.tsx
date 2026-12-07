import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Button, Label } from './ui';
import { Tag, Plus, X } from 'lucide-react';
import { getAllBankTags, mergeTags } from '../services/exerciseBankStorage';
import { cn } from '../lib/utils';

export interface TagInputProps {
    value: string[];
    onChange: (tags: string[]) => void;
    label?: string;
    placeholder?: string;
    helperText?: string;
    /** Suggest existing tags from the local exercise bank (defaults to true) */
    useBankSuggestions?: boolean;
    /** Optional additional suggestions */
    suggestions?: string[];
    /** Compact sizing for dense sidebars */
    compact?: boolean;
    className?: string;
    id?: string;
}

export const TagInput: React.FC<TagInputProps> = ({
    value,
    onChange,
    label = 'Ετικέτες (Tags)',
    placeholder = 'π.χ. SOS, Πανελλαδικές, Επαναληπτική',
    helperText,
    useBankSuggestions = true,
    suggestions = [],
    compact = false,
    className,
    id,
}) => {
    const generatedId = React.useId();
    const inputId = id || `${generatedId}-tag-input`;
    const listboxId = `${inputId}-listbox`;

    const [inputValue, setInputValue] = useState('');
    const [bankTags, setBankTags] = useState<string[]>(() =>
        useBankSuggestions ? getAllBankTags() : []
    );
    const [isOpen, setIsOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!useBankSuggestions) return;
        const refresh = () => setBankTags(getAllBankTags());
        refresh();
        window.addEventListener('exercise-bank-updated', refresh);
        return () => window.removeEventListener('exercise-bank-updated', refresh);
    }, [useBankSuggestions]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
                setHighlightedIndex(-1);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const selectedKeys = useMemo(
        () => new Set((value || []).map(t => t.trim().toLowerCase())),
        [value]
    );

    const availableSuggestions = useMemo(() => {
        const pool = mergeTags(useBankSuggestions ? bankTags : [], suggestions);
        const query = inputValue.trim().toLowerCase();
        return pool
            .filter(tag => !selectedKeys.has(tag.toLowerCase()))
            .filter(tag => !query || tag.toLowerCase().includes(query))
            .slice(0, 8);
    }, [bankTags, suggestions, useBankSuggestions, inputValue, selectedKeys]);

    const addTags = (rawInput: string) => {
        const parts = rawInput
            .split(',')
            .map(part => part.trim())
            .filter(Boolean);
        if (parts.length === 0) return;

        const next = mergeTags(value, parts);
        if (next.length !== value.length) {
            onChange(next);
        }
        setInputValue('');
        setHighlightedIndex(-1);
    };

    const removeTag = (tagToRemove: string) => {
        const targetKey = tagToRemove.toLowerCase();
        onChange((value || []).filter(t => t.toLowerCase() !== targetKey));
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'ArrowDown') {
            if (!isOpen && availableSuggestions.length > 0) {
                setIsOpen(true);
            }
            if (availableSuggestions.length > 0) {
                e.preventDefault();
                setHighlightedIndex(prev => (prev + 1) % availableSuggestions.length);
            }
            return;
        }

        if (e.key === 'ArrowUp') {
            if (availableSuggestions.length > 0) {
                e.preventDefault();
                setHighlightedIndex(prev =>
                    prev <= 0 ? availableSuggestions.length - 1 : prev - 1
                );
            }
            return;
        }

        if (e.key === 'Escape') {
            setIsOpen(false);
            setHighlightedIndex(-1);
            return;
        }

        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            if (e.key === 'Enter' && isOpen && highlightedIndex >= 0 && availableSuggestions[highlightedIndex]) {
                addTags(availableSuggestions[highlightedIndex]);
            } else {
                addTags(inputValue);
            }
            return;
        }

        if (e.key === 'Backspace' && !inputValue && value.length > 0) {
            onChange(value.slice(0, -1));
        }
    };

    const showDropdown = isOpen && availableSuggestions.length > 0;

    return (
        <div ref={containerRef} className={cn('space-y-1.5 relative', className)}>
            {label && (
                <div className="flex items-center justify-between gap-2">
                    <Label htmlFor={inputId} className={cn(compact ? 'text-xs font-medium text-muted-foreground' : 'text-sm font-medium text-foreground')}>
                        {label}
                    </Label>
                    {useBankSuggestions && bankTags.length > 0 && (
                        <span className="text-[11px] text-muted-foreground">
                            {bankTags.length} στη βάση
                        </span>
                    )}
                </div>
            )}

            <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                    <Tag className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                        id={inputId}
                        type="text"
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={showDropdown}
                        aria-controls={showDropdown ? listboxId : undefined}
                        aria-activedescendant={
                            showDropdown && highlightedIndex >= 0
                                ? `${inputId}-opt-${highlightedIndex}`
                                : undefined
                        }
                        value={inputValue}
                        placeholder={placeholder}
                        onFocus={() => setIsOpen(true)}
                        onChange={(e) => {
                            setInputValue(e.target.value);
                            setIsOpen(true);
                            setHighlightedIndex(-1);
                        }}
                        onKeyDown={handleKeyDown}
                        className={cn(
                            'w-full rounded-md border border-input bg-background text-foreground pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring',
                            compact ? 'h-9 py-1.5 text-xs' : 'h-10 py-2'
                        )}
                    />

                    {showDropdown && (
                        <ul
                            id={listboxId}
                            role="listbox"
                            aria-label="Προτάσεις ετικετών από τη βάση"
                            className="absolute left-0 right-0 top-full mt-1 z-30 max-h-48 overflow-y-auto rounded-md border border-border bg-popover text-popover-foreground shadow-md py-1"
                        >
                            <li className="px-2.5 py-1 text-[11px] font-medium text-muted-foreground select-none">
                                Υπάρχουσες ετικέτες από τη βάση
                            </li>
                            {availableSuggestions.map((suggestion, idx) => (
                                <li
                                    key={suggestion}
                                    id={`${inputId}-opt-${idx}`}
                                    role="option"
                                    aria-selected={highlightedIndex === idx}
                                    onMouseDown={(e) => {
                                        e.preventDefault();
                                        addTags(suggestion);
                                    }}
                                    onMouseEnter={() => setHighlightedIndex(idx)}
                                    className={cn(
                                        'px-2.5 py-1.5 text-xs cursor-pointer flex items-center justify-between gap-2 transition-colors',
                                        highlightedIndex === idx
                                            ? 'bg-accent text-accent-foreground'
                                            : 'hover:bg-accent/60'
                                    )}
                                >
                                    <span className="truncate">{suggestion}</span>
                                    <Plus className="w-3 h-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <Button
                    type="button"
                    variant="secondary"
                    size={compact ? 'sm' : 'default'}
                    onClick={() => addTags(inputValue)}
                    disabled={!inputValue.trim()}
                    className={cn(compact ? 'h-9 px-2.5 text-xs' : 'min-h-10 px-3')}
                >
                    Προσθήκη
                </Button>
            </div>

            {helperText && (
                <p className="text-xs text-muted-foreground">{helperText}</p>
            )}

            {value?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                    {value.map(tag => (
                        <span
                            key={tag}
                            className="inline-flex items-center gap-1 bg-secondary text-secondary-foreground pl-2.5 pr-1 py-0.5 rounded-md text-xs"
                        >
                            <span className="truncate max-w-[180px]">{tag}</span>
                            <button
                                type="button"
                                aria-label={`Αφαίρεση ετικέτας ${tag}`}
                                onClick={() => removeTag(tag)}
                                className="min-h-5 min-w-5 rounded flex items-center justify-center text-muted-foreground hover:text-destructive focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        </span>
                    ))}
                </div>
            )}
        </div>
    );
};

export default TagInput;
