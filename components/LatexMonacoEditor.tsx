import React, { useState, useEffect } from 'react';
import Editor, { Monaco, useMonaco } from '@monaco-editor/react';
import { latexLanguage, latexConfiguration, setupLatexProviders } from './doc-studio/monaco-latex/latex';
import { platformDarkTheme, platformLightTheme } from './doc-studio/monaco-latex/monaco-theme';
import { EditorToolbar } from './doc-studio/EditorToolbar';
import { MathToolbar } from './doc-studio/MathToolbar';
import { useOptionalSettings } from '../contexts/SettingsContext';

// Αποφυγή πολλαπλών εγγραφών γλώσσας/παροχών όταν υπάρχουν πολλοί επεξεργαστές ταυτόχρονα
const registeredMonacos = new WeakSet<object>();

export interface LatexMonacoEditorProps {
    value: string;
    onChange?: (value: string) => void;
    readOnly?: boolean;
    /** Εμφάνιση της πάνω γραμμής εργαλείων και της πλαινής μπάρας συμβόλων */
    showToolbars?: boolean;
    /** Προαιρετική υπερκάλυψη θέματος· αλλιώς ακολουθεί το θέμα της εφαρμογής */
    theme?: 'light' | 'dark';
    /** Επιπλέον επιλογές Monaco (συγχωνεύονται πάνω από τα προεπιλεγμένα) */
    options?: Record<string, any>;
    onMount?: (editor: any, monaco: Monaco) => void;
    className?: string;
}

export const LatexMonacoEditor: React.FC<LatexMonacoEditorProps> = ({
    value,
    onChange,
    readOnly = false,
    showToolbars = true,
    theme,
    options,
    onMount,
    className
}) => {
    const [editorInstance, setEditorInstance] = useState<any>(null);
    const monaco = useMonaco();
    const settings = useOptionalSettings();
    const resolvedTheme = theme ?? settings?.resolvedTheme ?? 'light';
    const editorTheme = resolvedTheme === 'dark' ? 'platformDarkTheme' : 'platformLightTheme';

    useEffect(() => {
        if (!monaco) return;

        if (!registeredMonacos.has(monaco)) {
            monaco.languages.register({ id: 'latex' });
            monaco.languages.setMonarchTokensProvider('latex', latexLanguage);
            monaco.languages.setLanguageConfiguration('latex', latexConfiguration);
            setupLatexProviders(monaco);
            registeredMonacos.add(monaco);
        }

        // Register Platform themes
        monaco.editor.defineTheme('platformDarkTheme', platformDarkTheme as any);
        monaco.editor.defineTheme('platformLightTheme', platformLightTheme as any);

        // Re-apply the selected theme explicitly now that it's registered
        monaco.editor.setTheme(editorTheme);
    }, [monaco, editorTheme]);

    const handleEditorDidMount = (editor: any, monacoInstance: Monaco) => {
        setEditorInstance(editor);
        onMount?.(editor, monacoInstance);

        // Real-time Linting
        const validate = () => {
            const model = editor.getModel();
            if (!model) return;
            const text = model.getValue();
            const markers: any[] = [];

            // Environment matching (e.g., \begin{...} and \end{...})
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
                            severity: monacoInstance.MarkerSeverity.Error,
                            startLineNumber: startPos.lineNumber,
                            startColumn: startPos.column,
                            endLineNumber: endPos.lineNumber,
                            endColumn: endPos.column,
                            message: `Ασύζευκτο \\end{${env}}. Λείπει το αντίστοιχο \\begin.`,
                        });
                    } else {
                        const lastEnv = envStack.pop()!;
                        if (lastEnv.name !== env) {
                            markers.push({
                                severity: monacoInstance.MarkerSeverity.Error,
                                startLineNumber: startPos.lineNumber,
                                startColumn: startPos.column,
                                endLineNumber: endPos.lineNumber,
                                endColumn: endPos.column,
                                message: `Ασυμφωνία περιβαλλόντων: αναμενόταν \\end{${lastEnv.name}}, βρέθηκε \\end{${env}}.`,
                            });
                        }
                    }
                }
            }

            while (envStack.length > 0) {
                const unclosed = envStack.pop()!;
                markers.push({
                    severity: monacoInstance.MarkerSeverity.Error,
                    startLineNumber: unclosed.line,
                    startColumn: unclosed.col,
                    endLineNumber: unclosed.line,
                    endColumn: unclosed.col + `\\begin{${unclosed.name}}`.length,
                    message: `Μη κλεισμένο \\begin{${unclosed.name}}. Λείπει το αντίστοιχο \\end.`,
                });
            }

            // Brace & Bracket matching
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
                                severity: monacoInstance.MarkerSeverity.Error,
                                startLineNumber: i + 1,
                                startColumn: j + 1,
                                endLineNumber: i + 1,
                                endColumn: j + 2,
                                message: `Ασύζευκτο σύμβολο κλεισίματος '${char}'.`,
                            });
                        } else {
                            const last = braceStack.pop()!;
                            const expected = last.char === '{' ? '}' : ']';
                            if (char !== expected) {
                                markers.push({
                                    severity: monacoInstance.MarkerSeverity.Error,
                                    startLineNumber: i + 1,
                                    startColumn: j + 1,
                                    endLineNumber: i + 1,
                                    endColumn: j + 2,
                                    message: `Ασυμφωνία αγκύλης: αναμενόταν '${expected}', βρέθηκε '${char}'.`,
                                });
                            }
                        }
                    }
                }
            }

            while (braceStack.length > 0) {
                const unclosed = braceStack.pop()!;
                markers.push({
                    severity: monacoInstance.MarkerSeverity.Error,
                    startLineNumber: unclosed.line,
                    startColumn: unclosed.col,
                    endLineNumber: unclosed.line,
                    endColumn: unclosed.col + 1,
                    message: `Ανοιχτή αγκύλη '${unclosed.char}'. Λείπει το κλείσιμο.`,
                });
            }

            monacoInstance.editor.setModelMarkers(model, 'latex-linter', markers);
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
        <div className={`flex flex-col min-h-0 overflow-hidden bg-background ${className || ''}`}>
            {showToolbars && <EditorToolbar editor={editorInstance} />}
            <div className="flex-1 overflow-hidden relative flex">
                {showToolbars && <MathToolbar editor={editorInstance} />}
                <div className="flex-1 overflow-hidden relative">
                    <Editor
                        height="100%"
                        defaultLanguage="latex"
                        theme={editorTheme}
                        value={value}
                        onChange={(v) => onChange?.(v || '')}
                        onMount={handleEditorDidMount}
                        options={{
                            minimap: { enabled: true },
                            fontSize: 14,
                            wordWrap: 'on',
                            lineNumbers: 'on',
                            scrollBeyondLastLine: false,
                            padding: { top: 16, bottom: 16 },
                            readOnly,
                            ...options,
                        }}
                    />
                </div>
            </div>
        </div>
    );
};

export default LatexMonacoEditor;
