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
    if (!editor) return null;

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

    // --- Toolbar Button Component ---
    const ToolbarButton = ({ icon: Icon, label, onClick, className = '' }: {
        icon: React.ElementType; label: string; onClick: () => void; className?: string;
    }) => (
        <button
            onClick={onClick}
            title={label}
            className={`p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors ${className}`}
        >
            <Icon className="w-3.5 h-3.5" />
        </button>
    );

    // --- Heading Dropdown ---
    const HeadingDropdown = ({ label, cmd }: { label: string; cmd: string }) => {
        const [open, setOpen] = React.useState(false);
        return (
            <div className="relative">
                <button
                    onClick={() => setOpen(!open)}
                    onBlur={() => setTimeout(() => setOpen(false), 150)}
                    title={`\\${cmd}`}
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors flex items-center gap-0.5 text-xs font-bold"
                >
                    {label}
                    <ChevronDown className="w-2.5 h-2.5 opacity-50" />
                </button>
                {open && (
                    <div className="absolute top-full left-0 mt-1 bg-popover border border-border rounded-md shadow-lg z-50 min-w-[140px] py-1">
                        <button
                            onClick={() => { wrapSelection(`\\${cmd}{`, '}'); setOpen(false); }}
                            className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                        >
                            <span className="font-bold">\{cmd}</span> <span className="text-muted-foreground">(Numbered)</span>
                        </button>
                        <button
                            onClick={() => { wrapSelection(`\\${cmd}*{`, '}'); setOpen(false); }}
                            className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors"
                        >
                            <span className="font-bold">\{cmd}*</span> <span className="text-muted-foreground">(Unnumbered)</span>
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
                <ToolbarButton icon={Bold} label="Bold (\\textbf)" onClick={() => wrapSelection('\\textbf{', '}')} />
                <ToolbarButton icon={Italic} label="Italic (\\textit)" onClick={() => wrapSelection('\\textit{', '}')} />
                <ToolbarButton icon={Underline} label="Underline (\\underline)" onClick={() => wrapSelection('\\underline{', '}')} />
                <ToolbarButton icon={Strikethrough} label="Strikethrough (\\st)" onClick={() => wrapSelection('\\st{', '}')} />
                <ToolbarButton icon={Type} label="Text (\\text)" onClick={() => wrapSelection('\\text{', '}')} />
                <ToolbarButton icon={Code2} label="Code (\\texttt)" onClick={() => wrapSelection('\\texttt{', '}')} />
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
                <ToolbarButton icon={AlignLeft} label="Align Left" onClick={() => wrapEnvironment('flushleft')} />
                <ToolbarButton icon={AlignCenter} label="Center" onClick={() => wrapEnvironment('center')} />
                <ToolbarButton icon={AlignRight} label="Align Right" onClick={() => wrapEnvironment('flushright')} />
            </Group>

            {/* Lists */}
            <Group>
                <ToolbarButton icon={Quote} label="Quote" onClick={() => wrapEnvironment('quote')} />
                <ToolbarButton icon={List} label="Bullet List" onClick={() => insertText('\\begin{itemize}\n  \\item \n\\end{itemize}')} />
                <ToolbarButton icon={ListOrdered} label="Numbered List" onClick={() => insertText('\\begin{enumerate}\n  \\item \n\\end{enumerate}')} />
            </Group>

            {/* Math */}
            <Group>
                <button
                    onClick={() => wrapSelection('$', '$')}
                    title="Inline Math ($...$)"
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors text-xs font-medium"
                >
                    $x$
                </button>
                <button
                    onClick={() => wrapSelection('\\[', '\\]')}
                    title="Display Math (\\[...\\])"
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors text-xs font-bold"
                >
                    $$
                </button>
                <ToolbarButton icon={Subscript} label="Subscript (_{...})" onClick={() => wrapSelection('_{', '}')} />
                <ToolbarButton icon={Superscript} label="Superscript (^{...})" onClick={() => wrapSelection('^{', '}')} />
            </Group>

            {/* Spacing & Links */}
            <Group>
                <button
                    onClick={() => insertText('\\hspace{1cm}')}
                    title="Horizontal Space"
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors text-[10px] font-bold"
                >
                    HS
                </button>
                <button
                    onClick={() => insertText('\\vspace{1cm}')}
                    title="Vertical Space"
                    className="px-1.5 py-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors text-[10px] font-bold"
                >
                    VS
                </button>
                <ToolbarButton icon={Link2} label="Hyperlink (\\href)" onClick={() => wrapSelection('\\href{url}{', '}')} />
            </Group>

            <Sep />

            {/* Editor Actions: Undo / Redo / Find */}
            <Group>
                <ToolbarButton icon={Undo2} label="Undo" onClick={() => { editor.focus(); editor.trigger('toolbar', 'undo'); }} />
                <ToolbarButton icon={Redo2} label="Redo" onClick={() => { editor.focus(); editor.trigger('toolbar', 'redo'); }} />
                <ToolbarButton icon={Search} label="Find (Ctrl+F)" onClick={() => { editor.focus(); editor.trigger('toolbar', 'actions.find'); }} />
            </Group>
        </div>
    );
});
