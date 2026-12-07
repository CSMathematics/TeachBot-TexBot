import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FileUploadZone from './FileUploadZone';
import { parsePDF } from '../services/pdfParserBrowser';

// Mock Lucide icons to keep output clean
vi.mock('lucide-react', () => ({
    X: () => <div data-testid="icon-x" />,
    AlertCircle: () => <div data-testid="icon-alert-circle" />,
    CheckCircle: () => <div data-testid="icon-check-circle" />,
    Loader2: () => <div data-testid="icon-loader" />,
    FileType: () => <div data-testid="icon-file-type" />
}));

// Mock the browser PDF parser (pdfjs-dist needs a real browser)
vi.mock('../services/pdfParserBrowser', () => ({
    parsePDF: vi.fn((_data: Uint8Array, file: File) => Promise.resolve({
        text: 'pdf text',
        structure: { headings: [], lists: [], tables: [], rawText: 'pdf text' },
        metadata: {
            fileName: file.name,
            fileType: 'application/pdf',
            fileSize: file.size,
            pageCount: 1,
            wordCount: 2
        }
    }))
}));

describe('FileUploadZone', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders the upload zone without crashing and without an error banner', () => {
        render(<FileUploadZone onFileParsed={vi.fn()} onError={vi.fn()} />);
        expect(screen.getByText(/Σύρετε αρχείο εδώ/)).toBeInTheDocument();
        // Regression: the onError callback used to be rendered as a React child,
        // which both crashed React and showed a permanent error banner.
        expect(screen.queryByTestId('icon-alert-circle')).not.toBeInTheDocument();
    });

    it('parses a TXT file and reports the result via onFileParsed', async () => {
        const onFileParsed = vi.fn();
        const onError = vi.fn();
        const { container } = render(<FileUploadZone onFileParsed={onFileParsed} onError={onError} />);

        const file = new File(['# Heading\n\nsome content here'], 'syllabus.txt', { type: 'text/plain' });
        fireEvent.change(container.querySelector('input[type="file"]')!, {
            target: { files: [file] }
        });

        await waitFor(() => expect(onFileParsed).toHaveBeenCalledTimes(1));
        const parsed = onFileParsed.mock.calls[0][0];
        expect(parsed.text).toContain('some content here');
        expect(parsed.metadata.fileName).toBe('syllabus.txt');
        expect(onError).not.toHaveBeenCalled();
    });

    it('routes PDF files through the browser PDF parser', async () => {
        const onFileParsed = vi.fn();
        const onError = vi.fn();
        const { container } = render(<FileUploadZone onFileParsed={onFileParsed} onError={onError} />);

        const file = new File(['%PDF-fake'], 'exam.pdf', { type: 'application/pdf' });
        fireEvent.change(container.querySelector('input[type="file"]')!, {
            target: { files: [file] }
        });

        await waitFor(() => expect(onFileParsed).toHaveBeenCalledTimes(1));
        expect(parsePDF).toHaveBeenCalledTimes(1);
        expect(onFileParsed.mock.calls[0][0].text).toBe('pdf text');
        expect(onError).not.toHaveBeenCalled();
    });

    it('rejects unsupported file types via onError', async () => {
        const onFileParsed = vi.fn();
        const onError = vi.fn();
        const { container } = render(<FileUploadZone onFileParsed={onFileParsed} onError={onError} />);

        const file = new File(['binary'], 'malware.exe', { type: 'application/x-msdownload' });
        fireEvent.change(container.querySelector('input[type="file"]')!, {
            target: { files: [file] }
        });

        await waitFor(() => expect(onError).toHaveBeenCalledWith(expect.stringContaining('Unsupported file type')));
        expect(onFileParsed).not.toHaveBeenCalled();
    });
});
