import React, { useState, useCallback } from 'react';
import {
    Sigma, X,
    PlusCircle, Equal, ArrowRight, Code2, Type, Hash,
    // Math category icons
    Divide, Radical, Parentheses, FunctionSquare, BookMarked,
    CaseSensitive, Layers, Sparkles, Space, Pi
} from 'lucide-react';
import { SYMBOLS_DB, CATEGORY_LABELS, SymbolCategory } from './SymbolDB';
import { MATH_TOOLBAR_ITEMS, MathToolbarItem } from './MathToolbarItems';

interface MathToolbarProps {
    editor: any;
}

// Symbol category icons
const CATEGORY_ICONS: Record<SymbolCategory, React.ElementType> = {
    greek: Pi,
    operators: PlusCircle,
    relations: Equal,
    arrows: ArrowRight,
    delimiters: Code2,
    misc: Hash,
};

// Math menu category icons (mapped by id)
const MATH_MENU_ICONS: Record<string, React.ElementType> = {
    mathmodegroup: Sigma,
    fractions: Divide,
    roots: Radical,
    brackets: Parentheses,
    equations: FunctionSquare,
    functions: FunctionSquare,
    definitions: BookMarked,
    fontstyles: CaseSensitive,
    grouping: Layers,
    fontaccent: Sparkles,
    fontspaces: Space,
};

export const MathToolbar: React.FC<MathToolbarProps> = React.memo(({ editor }) => {
    const [activePanel, setActivePanel] = useState<SymbolCategory | string | null>(null);

    const insertAtCursor = useCallback((text: string) => {
        if (!editor) return;
        const selection = editor.getSelection();
        if (!selection) return;
        editor.executeEdits('math-toolbar', [{ range: selection, text, forceMoveMarkers: true }]);
        editor.focus();
    }, [editor]);

    if (!editor) return null;

    const rootMathItem = MATH_TOOLBAR_ITEMS.find(i => i.id === 'main/math');
    const mathCategories = rootMathItem?.items || [];

    const isSymbolCategory = activePanel && activePanel in SYMBOLS_DB;

    const renderMathItem = (item: MathToolbarItem) => {
        if (item.type === 'separator') return <div key={item.id} className="h-px bg-border/50 my-0.5" />;
        if (item.type === 'menu' && item.items) {
            return (
                <div key={item.id}>
                    <div className="px-2 py-1 text-[10px] font-medium text-muted-foreground mt-1">
                        {item.text}
                    </div>
                    {item.items.map(child => renderMathItem(child))}
                </div>
            );
        }
        return (
            <button
                key={item.id}
                onClick={() => {
                    if (item.insert) {
                        const text = item.insert.replace(/%\|/g, '').replace(/%<[^>]+>/g, '').replace(/%\n/g, '\n');
                        insertAtCursor(text);
                    }
                }}
                title={item.info || item.text}
                className="w-full text-left px-2 py-1 text-xs hover:bg-primary/10 hover:text-primary text-foreground/80 transition-colors rounded truncate"
            >
                {item.text}
            </button>
        );
    };

    return (
        <div className="flex h-full shrink-0">
            {/* Icon strip */}
            <div className="w-9 bg-card border-r border-border/50 flex flex-col items-center py-1.5 gap-0.5 shrink-0 overflow-y-auto scrollbar-none">
                {/* Symbol categories with label */}
                <div className="text-[10px] font-medium text-muted-foreground/60 mb-0.5">ΣΥΜ</div>
                {(Object.keys(SYMBOLS_DB) as SymbolCategory[]).map(cat => {
                    const Icon = CATEGORY_ICONS[cat];
                    const isActive = activePanel === cat;
                    return (
                        <button
                            type="button"
                            key={cat}
                            onClick={() => setActivePanel(isActive ? null : cat)}
                            title={CATEGORY_LABELS[cat]}
                            aria-label={CATEGORY_LABELS[cat]}
                            className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${isActive
                                ? 'bg-primary/15 text-primary'
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                }`}
                        >
                            <Icon className="w-4 h-4" aria-hidden="true" />
                        </button>
                    );
                })}

                <div className="w-5 h-px bg-border/50 my-1" />

                {/* Math categories with proper icons */}
                <div className="text-[10px] font-medium text-muted-foreground/60 mb-0.5">ΕΝΤ</div>
                {mathCategories.map(cat => {
                    if (cat.type !== 'menu') return null;
                    const isActive = activePanel === `math:${cat.id}`;
                    const Icon = MATH_MENU_ICONS[cat.id] || Sigma;
                    return (
                        <button
                            type="button"
                            key={cat.id}
                            onClick={() => setActivePanel(isActive ? null : `math:${cat.id}`)}
                            title={cat.text}
                            aria-label={cat.text}
                            className={`w-7 h-7 flex items-center justify-center rounded transition-colors ${isActive
                                ? 'bg-primary/15 text-primary'
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                                }`}
                        >
                            <Icon className="w-4 h-4" aria-hidden="true" />
                        </button>
                    );
                })}
            </div>

            {/* Expandable panel */}
            {activePanel && (
                <div className="w-44 bg-card/90 border-r border-border/50 flex flex-col overflow-hidden shrink-0">
                    <div className="flex items-center justify-between px-2 py-1.5 border-b border-border/30 shrink-0">
                        <span className="text-[10px] font-medium text-muted-foreground truncate">
                            {isSymbolCategory
                                ? CATEGORY_LABELS[activePanel as SymbolCategory]
                                : mathCategories.find(c => `math:${c.id}` === activePanel)?.text || ''
                            }
                        </span>
                        <button
                            type="button"
                            onClick={() => setActivePanel(null)}
                            aria-label="Κλείσιμο πίνακα"
                            className="p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
                        >
                            <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto scrollbar-thin p-1">
                        {isSymbolCategory ? (
                            <div className="grid grid-cols-5 gap-0.5">
                                {(SYMBOLS_DB[activePanel as SymbolCategory] || []).map((s, i) => (
                                    <button
                                        key={`${s.cmd}-${i}`}
                                        onClick={() => insertAtCursor(s.cmd + ' ')}
                                        title={s.cmd}
                                        className="flex items-center justify-center h-7 rounded text-sm hover:bg-primary/10 hover:text-primary text-foreground/80 transition-colors"
                                    >
                                        {s.char}
                                    </button>
                                ))}
                            </div>
                        ) : (
                            (() => {
                                const catId = activePanel?.replace('math:', '');
                                const menuItem = mathCategories.find(c => c.id === catId);
                                if (!menuItem?.items) return null;
                                return <div>{menuItem.items.map(item => renderMathItem(item))}</div>;
                            })()
                        )}
                    </div>
                </div>
            )}
        </div>
    );
});
