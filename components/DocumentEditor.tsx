import React, { useRef, useEffect, useState } from 'react';
import { Button } from './ui';
import { Save, Download, FileText, Code, Loader2, Play, Layout } from 'lucide-react';
import Editor, { Monaco, useMonaco } from '@monaco-editor/react';
import { latexLanguage, latexConfiguration, setupLatexProviders } from './doc-studio/monaco-latex/latex';
import { platformDarkTheme, platformLightTheme } from './doc-studio/monaco-latex/monaco-theme';
import { EditorToolbar } from './doc-studio/EditorToolbar';
import { MathToolbar } from './doc-studio/MathToolbar';
import { useSettings } from '../contexts/SettingsContext';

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
    title = "Document Editor",
    onSave,
    onDownload,
    isCompiling,
    onCompile,
    autoCompile,
    setAutoCompile,
    hideToolbar = false,
    className
}) => {
    const editorRef = useRef<any>(null);
    const monaco = useMonaco();
    const { resolvedTheme } = useSettings();
    const editorTheme = resolvedTheme === 'dark' ? 'platformDarkTheme' : 'platformLightTheme';

    useEffect(() => {
        if (monaco) {
            monaco.languages.register({ id: 'latex' });
            monaco.languages.setMonarchTokensProvider('latex', latexLanguage);
            monaco.languages.setLanguageConfiguration('latex', latexConfiguration);
            setupLatexProviders(monaco);

            // Register Platform themes
            monaco.editor.defineTheme('platformDarkTheme', platformDarkTheme as any);
            monaco.editor.defineTheme('platformLightTheme', platformLightTheme as any);

            // Re-apply the selected theme explicitly now that it's registered
            monaco.editor.setTheme(editorTheme);
        }
    }, [monaco, editorTheme]);

    const handleEditorDidMount = (editor: any, monaco: Monaco) => {
        editorRef.current = editor;

        // 2. Real-time Linting
        const validate = () => {
            const model = editor.getModel();
            if (!model) return;
            const text = model.getValue();
            const markers: any[] = [];

            // 2a. Environment matching (e.g., \begin{...} and \end{...})
            const envStack: { name: string, line: number, col: number }[] = [];
            const envRegex = /\\(begin|end)\{([^}]+)\}/g;
            let match;

            while ((match = envRegex.exec(text)) !== null) {
                const type = match[1];
                const env = match[2];
                const startPos = model.getPositionAt(match.index);
                const endPos = model.getPositionAt(match.index + match[0].length);

                // Simple check to ignore commented-out environments
                const lineText = model.getLineContent(startPos.lineNumber);
                const commentIndex = lineText.indexOf('%');
                if (commentIndex !== -1 && commentIndex < startPos.column) continue;

                if (type === 'begin') {
                    envStack.push({
                        name: env,
                        line: startPos.lineNumber,
                        col: startPos.column
                    });
                } else if (type === 'end') {
                    if (envStack.length === 0) {
                        markers.push({
                            severity: monaco.MarkerSeverity.Error,
                            startLineNumber: startPos.lineNumber,
                            startColumn: startPos.column,
                            endLineNumber: endPos.lineNumber,
                            endColumn: endPos.column,
                            message: `Unmatched \\end{${env}}. No corresponding \\begin.`,
                        });
                    } else {
                        const lastEnv = envStack.pop()!;
                        if (lastEnv.name !== env) {
                            markers.push({
                                severity: monaco.MarkerSeverity.Error,
                                startLineNumber: startPos.lineNumber,
                                startColumn: startPos.column,
                                endLineNumber: endPos.lineNumber,
                                endColumn: endPos.column,
                                message: `Mismatched environments: Expected \\end{${lastEnv.name}} but found \\end{${env}}.`,
                            });
                        }
                    }
                }
            }

            while (envStack.length > 0) {
                const unclosed = envStack.pop()!;
                markers.push({
                    severity: monaco.MarkerSeverity.Error,
                    startLineNumber: unclosed.line,
                    startColumn: unclosed.col,
                    endLineNumber: unclosed.line,
                    endColumn: unclosed.col + `\\begin{${unclosed.name}}`.length,
                    message: `Unclosed \\begin{${unclosed.name}}. Missing corresponding \\end.`,
                });
            }

            // 2b. Brace & Bracket matching
            const braceStack: { char: string, line: number, col: number }[] = [];
            const lines = text.split('\n');
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                const commentIdx = line.indexOf('%');
                const checkLen = commentIdx !== -1 ? commentIdx : line.length;

                for (let j = 0; j < checkLen; j++) {
                    const char = line[j];
                    if (char === '{' || char === '[') {
                        if (j > 0 && line[j - 1] === '\\') continue; // escaped bracket
                        braceStack.push({ char, line: i + 1, col: j + 1 });
                    } else if (char === '}' || char === ']') {
                        if (j > 0 && line[j - 1] === '\\') continue; // escaped bracket

                        if (braceStack.length === 0) {
                            markers.push({
                                severity: monaco.MarkerSeverity.Error,
                                startLineNumber: i + 1,
                                startColumn: j + 1,
                                endLineNumber: i + 1,
                                endColumn: j + 2,
                                message: `Unmatched closing bracket '${char}'.`,
                            });
                        } else {
                            const last = braceStack.pop()!;
                            const expected = last.char === '{' ? '}' : ']';
                            if (char !== expected) {
                                markers.push({
                                    severity: monaco.MarkerSeverity.Error,
                                    startLineNumber: i + 1,
                                    startColumn: j + 1,
                                    endLineNumber: i + 1,
                                    endColumn: j + 2,
                                    message: `Mismatched bracket: Expected '${expected}' but found '${char}'.`,
                                });
                            }
                        }
                    }
                }
            }

            while (braceStack.length > 0) {
                const unclosed = braceStack.pop()!;
                markers.push({
                    severity: monaco.MarkerSeverity.Error,
                    startLineNumber: unclosed.line,
                    startColumn: unclosed.col,
                    endLineNumber: unclosed.line,
                    endColumn: unclosed.col + 1,
                    message: `Unclosed bracket '${unclosed.char}'. Missing corresponding closing bracket.`,
                });
            }

            monaco.editor.setModelMarkers(model, 'latex-linter', markers);
        };

        validate();

        let timeout: any;
        editor.onDidChangeModelContent(() => {
            clearTimeout(timeout);
            timeout = setTimeout(validate, 500);
        });

        // Let the provider naturally GC on editor unmount. Monaco handles multiple active providers across models.
    };

    return (
        <div className={`flex flex-col h-full bg-background ${className || ''}`}>
            {!hideToolbar && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-card p-2 shrink-0 border-b border-border/50 overflow-x-auto scrollbar-none">
                    <div className="flex items-center gap-2 md:gap-4 shrink-0">
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-md shrink-0">
                            <FileText className="w-4 h-4 text-primary" />
                            <span className="font-semibold text-sm whitespace-nowrap">{title}</span>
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
                            Auto-Compile
                        </label>
                        <Button variant="default" size="sm" onClick={onCompile} disabled={isCompiling} className="gap-2 shrink-0">
                            {isCompiling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                            Compile PDF
                        </Button>
                        <Button variant="outline" size="sm" onClick={onDownload} className="gap-2 shrink-0">
                            <Download className="w-4 h-4" />
                            Export .tex
                        </Button>
                        {onSave && (
                            <Button size="sm" variant="secondary" onClick={onSave} className="gap-2 shrink-0">
                                <Save className="w-4 h-4" />
                                Save
                            </Button>
                        )}
                    </div>
                </div>
            )}

            <div className="flex-1 min-h-0 bg-background overflow-hidden flex flex-col">
                <EditorToolbar editor={editorRef.current} />
                <div className="flex-1 overflow-hidden relative flex">
                    <MathToolbar editor={editorRef.current} />
                    <div className="flex-1 overflow-hidden relative">
                        <Editor
                            height="100%"
                            defaultLanguage="latex"
                            theme={editorTheme}
                            value={code}
                            onChange={(value) => onChange(value || "")}
                            onMount={handleEditorDidMount}
                            options={{
                                minimap: { enabled: true },
                                fontSize: 14,
                                wordWrap: 'on',
                                lineNumbers: 'on',
                                scrollBeyondLastLine: false,
                                padding: { top: 16, bottom: 16 }
                            }}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
