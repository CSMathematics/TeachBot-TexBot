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
            <div className="bg-muted/30 border-b border-border p-2 flex justify-between items-center shrink-0 h-10">
                <span className="text-xs font-medium text-muted-foreground px-2 flex items-center gap-1.5">
                    <FileText className="w-4 h-4" aria-hidden="true" />
                    Προεπισκόπηση PDF
                </span>
                {pdfUrl && (
                    <a
                        href={pdfUrl}
                        download="output.pdf"
                        className="text-xs text-muted-foreground hover:text-foreground transition-colors px-2 flex items-center gap-1"
                    >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        Λήψη
                    </a>
                )}
            </div>

            <div className="flex-1 overflow-auto p-0 relative">
                <div className="w-full h-full bg-muted/40 border-0 flex flex-col relative">
                    {isCompiling && (
                        <div className="absolute inset-0 bg-background/90 z-10 flex flex-col items-center justify-center text-muted-foreground gap-4">
                            <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                            <p className="text-sm">Μεταγλώττιση LaTeX σε PDF...</p>
                        </div>
                    )}

                    {!isCompiling && pdfUrl && (
                        <iframe src={pdfUrl} className="w-full h-full border-0 bg-white" title="Προεπισκόπηση PDF" />
                    )}

                    {!isCompiling && !pdfUrl && !compileError && (
                        <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-3 px-4 text-center">
                            <FileText className="w-5 h-5 opacity-40" aria-hidden="true" />
                            <p className="text-sm">Δεν έχει δημιουργηθεί PDF ακόμα.</p>
                            <p className="text-xs text-muted-foreground max-w-56">
                                Πατήστε Μεταγλώττιση PDF στη γραμμή εργαλείων για προεπισκόπηση.
                            </p>
                            <Button type="button" variant="outline" size="sm" onClick={onCompile}>
                                Μεταγλώττιση
                            </Button>
                        </div>
                    )}

                    {compileError && !isCompiling && (
                        <div className="p-6 h-full overflow-auto bg-muted text-destructive font-mono text-xs whitespace-pre-wrap">
                            <h3 className="font-medium text-destructive text-sm mb-4">Αποτυχία μεταγλώττισης</h3>
                            {compileError}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
});
