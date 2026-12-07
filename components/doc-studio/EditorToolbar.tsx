import React, { useCallback } from 'react';
import {
    Bold, Italic, Underline, Strikethrough, Type, Code2,
    Heading1, Heading2, Heading3, Heading4,
    AlignLeft, AlignCenter, AlignRight,
    List, ListOrdered, Quote,
    Sigma, Subscript, Superscript,
    Space, Link2, Undo2, Redo2, Search,
    ChevronDown, MoreHorizontal
} from 'lucide-react';

interface EditorToolbarProps {
    editor: any; // Monaco editor instance
}

export const EditorToolbar: React.FC<EditorToolbarProps> = React.memo(({ editor }) => {
    // --- Core helpers ---
    const insertText = useCallback((text: string) => {
        const selection = editor.getSelection();
        if (!selection) return;
        editor.executeEdits('toolbar', [{ range: selection, text, forceMoveMarkers: true }]);
        editor.focus();
    }, [editor]);

    const wrapSelection = useCallback((prefix: string, suffix: string) => {
        const selection = editor.getSelection();
        if (!selection) return;
        const model = editor.getModel();
        const text = model.getValueInRange(selection);
        editor.executeEdits('toolbar', [{ range: selection, text: `${prefix}${text}${suffix}`, forceMoveMarkers: true }]);
        if (text.length === 0) {
            const pos = editor.getPosition();
            if (pos) editor.setPosition({ lineNumber: pos.lineNumber, column: pos.column - suffix.length });
        }
        editor.focus();
    }, [editor]);

    const wrapEnvironment = useCallback((envName: string) => {
        wrapSelection(`\\begin{${envName}}\n`, `\n\\end{${envName}}`);
    }, [wrapSelection]);

    if (!editor) return null;

    // --- Toolbar Button Component ---
    const ToolbarButton = ({ icon: Icon, label, onClick, className = '' }: {
        icon: React.ElementType; label: string; onClick: () => void; className?: string;
    }) => (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className={`p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors ${className}`}
        >
            <Icon className="w-4 h-4" aria-hidden="true" />
        </button>
    );

    // --- Heading Dropdown ---
    const HeadingDropdown = ({ label, cmd }: { label: string; cmd: string }) => {
        const [open, setOpen] = React.useState(false);
        return (
            <div className="relative">
                <button
                    type="button"
                    onClick={() => setOpen(!open)}
                    onBlur={() => setTimeout(() => setOpen(false), 150)}
                    title={`\\${cmd}`}
                    aria-expanded={open}
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors flex items-center gap-0.5 text-xs font-medium"
                >
                    {label}
                    <ChevronDown className="w-2.5 h-2.5 opacity-50" aria-hidden="true" />
                </button>
                {open && (
                    <div className="absolute top-full left-0 mt-1 bg-popover border border-border rounded-md shadow-md z-50 min-w-[160px] py-1">
                        <button
                            type="button"
                            onClick={() => { wrapSelection(`\\${cmd}{`, '}'); setOpen(false); }}
                            className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                        >
                            <span className="font-medium">\{cmd}</span> <span className="text-muted-foreground">(Αριθμημένο)</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => { wrapSelection(`\\${cmd}*{`, '}'); setOpen(false); }}
                            className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                        >
                            <span className="font-medium">\{cmd}*</span> <span className="text-muted-foreground">(Χωρίς αρίθμηση)</span>
                        </button>
                    </div>
                )}
            </div>
        );
    };

    // --- Separator ---
    const Sep = () => <div className="w-px h-4 bg-border/60 mx-0.5 shrink-0" />;

    // --- Group Wrapper ---
    const Group = ({ children }: { children: React.ReactNode }) => (
        <div className="flex items-center gap-0.5 bg-muted/40 rounded px-1 py-0.5 border border-border/30">
            {children}
        </div>
    );

    return (
        <div className="flex items-center gap-1.5 px-2 py-1 bg-card border-b border-border/50 overflow-x-auto scrollbar-none flex-wrap">
            {/* Formatting */}
            <Group>
                <ToolbarButton icon={Bold} label="Έντονα (\textbf)" onClick={() => wrapSelection('\\textbf{', '}')} />
                <ToolbarButton icon={Italic} label="Πλάγια (\textit)" onClick={() => wrapSelection('\\textit{', '}')} />
                <ToolbarButton icon={Underline} label="Υπογράμμιση (\underline)" onClick={() => wrapSelection('\\underline{', '}')} />
                <ToolbarButton icon={Strikethrough} label="Διαγράμμιση (\st)" onClick={() => wrapSelection('\\st{', '}')} />
                <ToolbarButton icon={Type} label="Κείμενο (\text)" onClick={() => wrapSelection('\\text{', '}')} />
                <ToolbarButton icon={Code2} label="Κώδικας (\texttt)" onClick={() => wrapSelection('\\texttt{', '}')} />
            </Group>

            {/* Headings */}
            <Group>
                <HeadingDropdown label="H1" cmd="chapter" />
                <HeadingDropdown label="H2" cmd="section" />
                <HeadingDropdown label="H3" cmd="subsection" />
                <HeadingDropdown label="H4" cmd="subsubsection" />
            </Group>

            {/* Alignment */}
            <Group>
                <ToolbarButton icon={AlignLeft} label="Στοίχιση αριστερά" onClick={() => wrapEnvironment('flushleft')} />
                <ToolbarButton icon={AlignCenter} label="Κέντρο" onClick={() => wrapEnvironment('center')} />
                <ToolbarButton icon={AlignRight} label="Στοίχιση δεξιά" onClick={() => wrapEnvironment('flushright')} />
            </Group>

            {/* Lists */}
            <Group>
                <ToolbarButton icon={Quote} label="Παράθεση" onClick={() => wrapEnvironment('quote')} />
                <ToolbarButton icon={List} label="Λίστα κουκκίδων" onClick={() => insertText('\\begin{itemize}\n  \\item \n\\end{itemize}')} />
                <ToolbarButton icon={ListOrdered} label="Αριθμημένη λίστα" onClick={() => insertText('\\begin{enumerate}\n  \\item \n\\end{enumerate}')} />
            </Group>

            {/* Math */}
            <Group>
                <button
                    type="button"
                    onClick={() => wrapSelection('$', '$')}
                    title="Μαθηματικά στη γραμμή ($...$)"
                    aria-label="Μαθηματικά στη γραμμή ($...$)"
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors text-xs font-medium"
                >
                    $x$
                </button>
                <button
                    type="button"
                    onClick={() => wrapSelection('\\[', '\\]')}
                    title="Μαθηματικά σε μπλοκ (\[...\])"
                    aria-label="Μαθηματικά σε μπλοκ (\[...\])"
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors text-xs font-medium"
                >
                    $$
                </button>
                <ToolbarButton icon={Subscript} label="Δείκτης (_{...})" onClick={() => wrapSelection('_{', '}')} />
                <ToolbarButton icon={Superscript} label="Εκθέτης (^{...})" onClick={() => wrapSelection('^{', '}')} />
            </Group>

            {/* Spacing & Links */}
            <Group>
                <button
                    type="button"
                    onClick={() => insertText('\\hspace{1cm}')}
                    title="Οριζόντιο κενό"
                    aria-label="Οριζόντιο κενό"
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors text-[10px] font-medium"
                >
                    ΟΚ
                </button>
                <button
                    type="button"
                    onClick={() => insertText('\\vspace{1cm}')}
                    title="Κατακόρυφο κενό"
                    aria-label="Κατακόρυφο κενό"
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors text-[10px] font-medium"
                >
                    ΚΚ
                </button>
                <ToolbarButton icon={Link2} label="Σύνδεσμος (\href)" onClick={() => wrapSelection('\\href{url}{', '}')} />
            </Group>

            <Sep />

            {/* Editor Actions: Undo / Redo / Find */}
            <Group>
                <ToolbarButton icon={Undo2} label="Αναίρεση" onClick={() => { editor.focus(); editor.trigger('toolbar', 'undo'); }} />
                <ToolbarButton icon={Redo2} label="Επανάληψη" onClick={() => { editor.focus(); editor.trigger('toolbar', 'redo'); }} />
                <ToolbarButton icon={Search} label="Εύρεση (Ctrl+F)" onClick={() => { editor.focus(); editor.trigger('toolbar', 'actions.find'); }} />
            </Group>
        </div>
    );
});
