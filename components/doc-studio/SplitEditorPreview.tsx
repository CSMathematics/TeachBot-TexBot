import React from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { DocumentEditor } from '../DocumentEditor';
import { DocumentPreview } from '../DocumentPreview';

export interface SplitEditorPreviewProps {
    code: string;
    onChange: (code: string) => void;
    title?: string;

    // Compilation state & config
    isCompiling: boolean;
    onCompile: () => void;
    autoCompile: boolean;
    setAutoCompile: (auto: boolean) => void;
    compileError: string | null;
    pdfUrl: string | null;
    onDownload?: () => void;

    // Panel styling / sizing
    defaultEditorSize?: number;
    className?: string;
}

export const SplitEditorPreview: React.FC<SplitEditorPreviewProps> = ({
    code,
    onChange,
    title = "Document",
    isCompiling,
    onCompile,
    autoCompile,
    setAutoCompile,
    compileError,
    pdfUrl,
    onDownload,
    defaultEditorSize = 50,
    className = ""
}) => {
    return (
        <div className={`flex-1 overflow-hidden relative ${className}`}>
            <Group orientation="horizontal">
                {/* Editor Panel */}
                <Panel
                    defaultSize={defaultEditorSize}
                    minSize={20}
                    className="bg-card flex flex-col h-full relative"
                >
                    <DocumentEditor
                        code={code}
                        onChange={onChange}
                        title={title}
                        isCompiling={isCompiling}
                        onCompile={onCompile}
                        autoCompile={autoCompile}
                        setAutoCompile={setAutoCompile}
                        onDownload={onDownload}
                    />
                </Panel>

                <Separator className="w-1.5 md:w-2 bg-slate-200 dark:bg-slate-800 hover:bg-orange-500/80 transition-colors cursor-col-resize active:bg-orange-500 z-20" />

                {/* Preview Panel */}
                <Panel
                    defaultSize={100 - defaultEditorSize}
                    minSize={20}
                    className="bg-muted/20 flex flex-col h-full relative"
                >
                    <DocumentPreview
                        pdfUrl={pdfUrl}
                        isCompiling={isCompiling}
                        compileError={compileError}
                        onCompile={onCompile}
                    />
                </Panel>
            </Group>
        </div>
    );
};
