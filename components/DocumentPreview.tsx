import React from 'react';
import { FileText, Loader2, Download } from 'lucide-react';
import { Button } from './ui';

interface DocumentPreviewProps {
    pdfUrl: string | null;
    isCompiling: boolean;
    compileError: string | null;
    onCompile: () => void;
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = React.memo(({
    pdfUrl,
    isCompiling,
    compileError,
    onCompile
}) => {
    return (
        <div className="flex flex-col h-full bg-background overflow-hidden relative">
            <div className="bg-muted/30 border-b p-2 flex justify-between items-center shrink-0 h-10">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-2 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    PDF Output
                </span>
                {pdfUrl && (
                    <a
                        href={pdfUrl}
                        download="output.pdf"
                        className="text-xs text-muted-foreground hover:text-foreground transition-colors px-2 flex items-center gap-1"
                    >
                        <Download className="w-3 h-3" />
                        Download
                    </a>
                )}
            </div>

            <div className="flex-1 overflow-auto p-0 relative">
                <div className="w-full h-full bg-slate-900 dark:bg-slate-950 border-0 flex flex-col relative">
                    {isCompiling && (
                        <div className="absolute inset-0 bg-slate-900/80 dark:bg-slate-950/80 backdrop-blur-sm z-10 flex flex-col items-center justify-center text-slate-300 gap-4">
                            <Loader2 className="w-8 h-8 animate-spin text-primary" />
                            <p className="text-sm">Compiling LaTeX to PDF...</p>
                        </div>
                    )}

                    {!isCompiling && pdfUrl && (
                        <iframe src={pdfUrl} className="w-full h-full border-0 bg-white" title="PDF Preview" />
                    )}

                    {!isCompiling && !pdfUrl && !compileError && (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-4">
                            <FileText className="w-12 h-12 opacity-20" />
                            <p className="text-sm">No PDF compiled yet.</p>
                            <p className="text-xs text-slate-600 max-w-48 text-center">Click the compile button in the toolbar or press Ctrl+Enter to compile.</p>
                            <Button variant="outline" size="sm" onClick={onCompile}>
                                Compile Now
                            </Button>
                        </div>
                    )}

                    {compileError && !isCompiling && (
                        <div className="p-6 h-full overflow-auto bg-slate-950 text-red-400 font-mono text-xs whitespace-pre-wrap">
                            <h3 className="font-bold text-red-500 text-sm mb-4">Compilation Failed</h3>
                            {compileError}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
});
