import React, { useState, useEffect, useCallback, ReactNode } from 'react';
import { DocumentEditor } from '../DocumentEditor';
import { DocumentPreview } from '../DocumentPreview';
import { StudioWorkspace } from './StudioWorkspace';
import { StudioFileExplorer, FileItem } from './StudioFileExplorer';
import { useLatexCompile } from '../../hooks/useLatexCompile';

export interface DocStudioContainerProps {
    /** Global title for the Studio Workspace header */
    title: string;
    /** Icon for the header */
    icon?: React.ElementType;
    iconColor?: string;
    iconBgColor?: string;
    /** The specific wizard's configuration form to render in the left panel */
    configPanel?: ReactNode;
    /** Pinned footer action for the left panel (e.g. primary Generate button) */
    configFooter?: ReactNode;
    /** Any custom action buttons (like a format or download button specific to the tool) */
    actions?: ReactNode;

    /** 
     * Initial file state or injected generated code from the Wizard.
     * When the wizard runs its generation API, it should pass the code here.
     * The Container will observe changes to `injectedCode` and push it to `main.tex`.
     */
    injectedCode?: string | null;
}

export const DocStudioContainer: React.FC<DocStudioContainerProps> = ({
    title,
    icon,
    iconColor,
    iconBgColor,
    configPanel,
    configFooter,
    actions,
    injectedCode
}) => {
    // ─── IDE State ──────────────────────────────────────────────────────────
    const [files, setFiles] = useState<FileItem[]>([
        { id: '1', name: 'main.tex', content: '% Ο κώδικας LaTeX θα εμφανιστεί εδώ.' }
    ]);
    const [activeFileId, setActiveFileId] = useState<string | null>('1');
    const activeFile = files.find(f => f.id === activeFileId);
    const code = activeFile ? activeFile.content : '';

    // Push newly generated LaTeX from the active tool into main.tex
    useEffect(() => {
        if (!injectedCode) return;
        let targetId = '1';
        setFiles(prev => {
            const existingMain = prev.find(f => f.name === 'main.tex');
            if (existingMain) {
                targetId = existingMain.id;
                return prev.map(f => f.id === existingMain.id ? { ...f, content: injectedCode } : f);
            }
            const created: FileItem = { id: Date.now().toString(), name: 'main.tex', content: injectedCode };
            targetId = created.id;
            return [created, ...prev];
        });
        setActiveFileId(targetId);
    }, [injectedCode]);

    // ─── Compilation Logic ───────────────────────────────────────────────────
    const { isCompiling, pdfUrl, compileError, autoCompile, setAutoCompile, compile } = useLatexCompile(false);

    const handleCompile = useCallback(() => {
        compile(files);
    }, [files, compile]);

    // Auto-compile debounce
    useEffect(() => {
        if (!autoCompile) return;
        const timer = setTimeout(() => {
            handleCompile();
        }, 2500);
        return () => clearTimeout(timer);
    }, [files, autoCompile, handleCompile]);


    // ─── File Explorer Handlers ─────────────────────────────────────────────
    const handleCodeChange = useCallback((newCode: string) => {
        if (!activeFileId) return;
        setFiles(prev => prev.map(f => f.id === activeFileId ? { ...f, content: newCode } : f));
    }, [activeFileId]);

    const handleAddFile = useCallback((name: string) => {
        const newFile: FileItem = { id: Date.now().toString(), name, content: '' };
        setFiles(prev => [...prev, newFile]);
        setActiveFileId(newFile.id);
    }, []);

    const handleDeleteFile = useCallback((id: string) => {
        setFiles(prev => {
            const newFiles = prev.filter(f => f.id !== id);
            if (activeFileId === id) {
                setActiveFileId(newFiles.length > 0 ? newFiles[0].id : null);
            }
            return newFiles;
        });
    }, [activeFileId]);

    const handleRenameFile = useCallback((id: string, newName: string) => {
        setFiles(prev => prev.map(f => f.id === id ? { ...f, name: newName } : f));
    }, []);

    const handleDownload = useCallback(() => {
        const blob = new Blob([code], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = activeFile?.name || 'document.tex';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, [code, activeFile?.name]);

    // ─── Render ─────────────────────────────────────────────────────────────
    return (
        <StudioWorkspace
            title={title}
            icon={icon}
            iconColor={iconColor}
            iconBgColor={iconBgColor}
            actions={actions}
            fileExplorer={
                <StudioFileExplorer
                    files={files}
                    activeFileId={activeFileId}
                    onAddFile={handleAddFile}
                    onDeleteFile={handleDeleteFile}
                    onRenameFile={handleRenameFile}
                    onSelectFile={setActiveFileId}
                />
            }
            configPanel={configPanel}
            configFooter={configFooter}
            previewPanel={
                <DocumentEditor
                    code={code}
                    onChange={handleCodeChange}
                    title={activeFile?.name || 'Κανένα επιλεγμένο αρχείο'}
                    isCompiling={isCompiling}
                    onCompile={handleCompile}
                    autoCompile={autoCompile}
                    setAutoCompile={setAutoCompile}
                    onDownload={handleDownload}
                />
            }
            rightPanel={
                <DocumentPreview
                    pdfUrl={pdfUrl}
                    isCompiling={isCompiling}
                    compileError={compileError}
                    onCompile={handleCompile}
                />
            }
        />
    );
};
