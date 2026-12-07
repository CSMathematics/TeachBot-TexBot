// Browser-only PDF parser using the locally installed pdfjs-dist package.
// This file is lazily imported by the FileUploadZone component, so pdfjs-dist
// is code-split and only loaded when a PDF is actually uploaded.

export interface ParsedPDF {
    text: string;
    structure: any;
    metadata: {
        fileName: string;
        fileType: string;
        fileSize: number;
        pageCount: number;
        wordCount: number;
    };
}

// Cached loader so pdfjs-dist is only imported/configured once
let pdfjsLoading: Promise<any> | null = null;

export async function loadPdfjsLib(): Promise<any> {
    if (typeof window === 'undefined') {
        throw new Error('PDF parsing only available in browser');
    }

    if (!pdfjsLoading) {
        pdfjsLoading = (async () => {
            const pdfjs = await import('pdfjs-dist');
            // Vite resolves the worker asset and gives us its emitted URL
            const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
            pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
            return pdfjs;
        })();
    }

    return pdfjsLoading;
}

export async function parsePDF(uint8Array: Uint8Array, file: File): Promise<any> {
    const pdfjsLib = await loadPdfjsLib();

    const pdf = await pdfjsLib.getDocument({ data: uint8Array }).promise;

    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
            .map((item: any) => item.str)
            .join(' ');
        text += pageText + '\n\n';
    }

    // Extract structure
    const { extractStructure, countWords } = await import('./fileParser');
    const structure = extractStructure(text);

    return {
        text,
        structure,
        metadata: {
            fileName: file.name,
            fileType: 'application/pdf',
            fileSize: file.size,
            pageCount: pdf.numPages,
            wordCount: countWords(text)
        }
    };
}
