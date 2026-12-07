import React, { useCallback, useState } from 'react';
import { X, AlertCircle, CheckCircle, Loader2, FileType } from 'lucide-react';
import { Button } from './ui';

interface FileUploadZoneProps {
    onFileParsed: (parsed: any) => void;
    onError: (error: string) => void;
    acceptedTypes?: string[];
    maxSizeMB?: number;
    disabled?: boolean;
}

const DEFAULT_ACCEPTED = ['.pdf', '.docx', '.txt', '.json'];
const DEFAULT_MAX_SIZE = 10;

// PDF parser is loaded lazily (code-split) only when a PDF is uploaded
let pdfParserPromise: Promise<any> | null = null;
async function getPdfParser(): Promise<any> {
    if (!pdfParserPromise) {
        pdfParserPromise = import('../services/pdfParserBrowser');
    }
    return pdfParserPromise;
}

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
    onFileParsed,
    onError,
    acceptedTypes = DEFAULT_ACCEPTED,
    maxSizeMB = DEFAULT_MAX_SIZE,
    disabled = false
}) => {
    const [dragging, setDragging] = useState(false);
    const [parsing, setParsing] = useState(false);
    const [parsedFile, setParsedFile] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);

    const reportError = useCallback((message: string) => {
        setError(message || null);
        onError(message);
    }, [onError]);

    const processFile = useCallback(async (file: File) => {
        // First validate against the configured accept list and size limit
        const ext = '.' + file.name.split('.').pop()?.toLowerCase();
        if (!acceptedTypes.includes(ext)) {
            reportError(`Unsupported file type. Allowed: ${acceptedTypes.join(', ')}`);
            return;
        }
        if (file.size > maxSizeMB * 1024 * 1024) {
            reportError(`File too large. Maximum size: ${maxSizeMB}MB`);
            return;
        }

        setParsing(true);
        setError(null);

        try {
            let parsed: any;
            const fileType = file.type || ext.replace('.', '');

            if (fileType === 'application/pdf' || ext === '.pdf') {
                // Parse PDF with the lazily loaded browser pdfjs parser
                const { parsePDF } = await getPdfParser();
                parsed = await parsePDF(new Uint8Array(await file.arrayBuffer()), file);
            } else {
                // Use the standard parser for other file types
                const { parseFile } = await import('../services/fileParser');
                parsed = await parseFile(file);
            }

            onFileParsed(parsed);
        } catch (err) {
            console.error('File parsing error:', err);
            reportError(err instanceof Error ? err.message : 'Failed to parse file');
        } finally {
            setParsing(false);
        }
    }, [acceptedTypes, maxSizeMB, onFileParsed, reportError]);

    const handleDrag = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!disabled) setDragging(true);
    }, [disabled]);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
    }, []);

    const handleDrop = useCallback(async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);

        if (disabled) return;

        const file = e.dataTransfer.files[0];
        if (file) await processFile(file);
    }, [disabled, processFile]);

    const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) await processFile(file);
        e.target.value = ''; // Reset input
    }, [processFile]);

    const removeFile = () => {
        setParsedFile(null);
        reportError(''); // Clear error
    };

    const acceptedString = acceptedTypes.join(',');

    if (parsedFile && !parsing) {
        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                    <div className="flex items-center gap-3">
                        <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        <div>
                            <p className="font-medium text-foreground">{parsedFile.metadata.fileName}</p>
                            <p className="text-sm text-muted-foreground">
                                {parsedFile.metadata.fileType} · {formatSize(parsedFile.metadata.fileSize)} · {parsedFile.metadata.wordCount} λέξεις
                                {parsedFile.metadata.pageCount && ` · ${parsedFile.metadata.pageCount} σελίδες`}
                            </p>
                        </div>
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={removeFile}
                        aria-label="Αφαίρεση αρχείου"
                        className="text-destructive hover:text-destructive"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </Button>
                </div>

                <div className="p-3 bg-muted/50 rounded border border-border max-h-40 overflow-auto text-sm font-mono text-muted-foreground">
                    {parsedFile.text.substring(0, 500)}{parsedFile.text.length > 500 ? '...' : ''}
                </div>

                <div className="text-xs text-muted-foreground">
                    Δομή: {parsedFile.structure.headings.length} επικεφαλίδες, {parsedFile.structure.lists.length} λίστες
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <div
                className={`
                    border-2 border-dashed rounded-lg p-8 text-center transition-colors
                    ${dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}
                    ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                `}
                onClick={() => { if (!disabled && !parsing) document.getElementById('file-input')?.click(); }}
                onDragOver={handleDrag}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-label="Μεταφόρτωση αρχείου"
                onKeyDown={(e) => { if (!disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); document.getElementById('file-input')?.click(); } }}
            >
                <input
                    id="file-input"
                    type="file"
                    accept={acceptedString}
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={disabled || parsing}
                />

                <FileType className="w-4 h-4 mx-auto text-muted-foreground/60 mb-3" aria-hidden="true" />
                <p className="text-base font-medium text-foreground mb-1">
                    {parsing ? 'Ανάλυση αρχείου...' : 'Σύρετε αρχείο εδώ ή πατήστε για επιλογή'}
                </p>
                <p className="text-sm text-muted-foreground mb-2">
                    Υποστηριζόμενα: PDF, DOCX, TXT, JSON · Μέγιστο {maxSizeMB}MB
                </p>

                {parsing && (
                    <div className="flex items-center justify-center gap-2 text-primary text-sm">
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Εξαγωγή κειμένου και ανάλυση...</span>
                    </div>
                )}
            </div>

            {error && (
                <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-lg text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                </div>
            )}

            {!parsedFile && !parsing && !error && (
                <div className="text-center text-sm text-muted-foreground">
                    <p>Ανεβάστε αρχείο (PDF, DOCX, TXT, JSON) για εισαγωγή ύλης</p>
                </div>
            )}
        </div>
    );
};

function formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default FileUploadZone;
