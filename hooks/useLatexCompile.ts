import { useState, useCallback, useEffect } from 'react';

export interface CompileFile {
    name: string;
    content: string;
}

export function useLatexCompile(initialAutoCompile: boolean = false) {
    const [isCompiling, setIsCompiling] = useState(false);
    const [pdfUrl, setPdfUrl] = useState<string | null>(null);
    const [compileError, setCompileError] = useState<string | null>(null);
    const [autoCompile, setAutoCompile] = useState(initialAutoCompile);

    const compile = useCallback(async (files: CompileFile[]) => {
        setIsCompiling(true);
        setCompileError(null);
        try {
            const response = await fetch('http://localhost:8000/api/compile-pdf', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ files }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Compilation failed');
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            setPdfUrl(url);
        } catch (error: any) {
            console.error('Compilation error:', error);
            setCompileError(error.message || 'An unknown error occurred');
        } finally {
            setIsCompiling(false);
        }
    }, []);

    // Clean up blob URL on unmount or when it changes
    useEffect(() => {
        return () => {
            if (pdfUrl) {
                URL.revokeObjectURL(pdfUrl);
            }
        };
    }, [pdfUrl]);

    return {
        isCompiling,
        pdfUrl,
        compileError,
        autoCompile,
        setAutoCompile,
        compile,
    };
}
