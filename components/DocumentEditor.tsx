import React from 'react';
import { Button } from './ui';
import { Save, Download, FileText, Loader2, Play } from 'lucide-react';
import { LatexMonacoEditor } from './LatexMonacoEditor';

interface DocumentEditorProps {
    code: string;
    onChange: (value: string) => void;
    title?: string;
    onSave?: () => void;
    onDownload?: () => void;

    // Toolbar props
    isCompiling: boolean;
    onCompile: () => void;
    autoCompile: boolean;
    setAutoCompile: (value: boolean) => void;
    hideToolbar?: boolean;
    className?: string;
}

export const DocumentEditor: React.FC<DocumentEditorProps> = ({
    code,
    onChange,
    title = 'Επεξεργαστής εγγράφου',
    onSave,
    onDownload,
    isCompiling,
    onCompile,
    autoCompile,
    setAutoCompile,
    hideToolbar = false,
    className
}) => {
    return (
        <div className={`flex flex-col h-full bg-background ${className || ''}`}>
            {!hideToolbar && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-card p-2 shrink-0 border-b border-border/50 overflow-x-auto scrollbar-none">
                    <div className="flex items-center gap-2 md:gap-4 shrink-0">
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-md shrink-0">
                            <FileText className="w-4 h-4 text-primary" />
                            <span className="font-medium text-sm whitespace-nowrap">{title}</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 min-w-max">
                        <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mr-2 cursor-pointer hover:text-foreground transition-colors">
                            <input
                                type="checkbox"
                                checked={autoCompile}
                                onChange={(e) => setAutoCompile(e.target.checked)}
                                className="rounded border-input focus:ring-primary accent-primary"
                            />
                            Αυτόματη μεταγλώττιση
                        </label>
                        <Button type="button" variant="default" size="sm" onClick={onCompile} disabled={isCompiling} className="gap-2 shrink-0">
                            {isCompiling ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
                            Μεταγλώττιση PDF
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={onDownload} className="gap-2 shrink-0">
                            <Download className="w-4 h-4" aria-hidden="true" />
                            Εξαγωγή .tex
                        </Button>
                        {onSave && (
                            <Button type="button" size="sm" variant="secondary" onClick={onSave} className="gap-2 shrink-0">
                                <Save className="w-4 h-4" aria-hidden="true" />
                                Αποθήκευση
                            </Button>
                        )}
                    </div>
                </div>
            )}

            <LatexMonacoEditor
                value={code}
                onChange={onChange}
                className="flex-1"
            />
        </div>
    );
};
