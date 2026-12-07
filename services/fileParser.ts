import * as mammoth from 'mammoth';

// pdfjs-dist is loaded dynamically in browser only via CDN to avoid Vite build issues
// PDF parsing happens entirely client-side in the FileUploadZone component
// This file provides the interface and browser-compatible implementations for non-PDF files

export interface ParsedFile {
    text: string;
    structure: FileStructure;
    metadata: {
        fileName: string;
        fileType: string;
        fileSize: number;
        pageCount?: number;
        wordCount: number;
    };
}

export interface FileStructure {
    headings: HeadingNode[];
    lists: ListNode[];
    tables: TableNode[];
    rawText: string;
}

export interface HeadingNode {
    level: number; // 1-6
    text: string;
    position: number;
}

export interface ListNode {
    items: string[];
    position: number;
    ordered: boolean;
}

export interface TableNode {
    headers: string[];
    rows: string[][];
    position: number;
}

/**
 * Parse a file and extract structured content (browser-compatible for non-PDF files)
 * PDF files are handled separately in FileUploadZone component using CDN-loaded pdfjs-dist
 */
export async function parseFile(file: File): Promise<ParsedFile> {
    const fileType = file.type || getFileTypeFromName(file.name);
    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);

    let result: ParsedFile;

    switch (fileType) {
        case 'application/pdf':
            // PDF parsing is handled in FileUploadZone component using CDN-loaded pdfjs-dist
            throw new Error('PDF files should be parsed in FileUploadZone component');
        case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
            result = await parseDOCX(arrayBuffer, file);
            break;
        case 'text/plain':
            result = await parseTXT(uint8Array, file);
            break;
        case 'application/json':
            result = await parseJSON(uint8Array, file);
            break;
        default:
            throw new Error(`Unsupported file type: ${fileType}`);
    }

    return result;
}

function getFileTypeFromName(name: string): string {
    const ext = name.toLowerCase().split('.').pop();
    switch (ext) {
        case 'pdf': return 'application/pdf';
        case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        case 'txt': return 'text/plain';
        case 'json': return 'application/json';
        default: return 'application/octet-stream';
    }
}

async function parseDOCX(arrayBuffer: ArrayBuffer, file: File): Promise<ParsedFile> {
    // mammoth's browser build only accepts { arrayBuffer } (not Node's { buffer })
    const result = await mammoth.extractRawText({ arrayBuffer });
    const text = result.value;
    const structure = extractStructure(text);

    return {
        text,
        structure,
        metadata: {
            fileName: file.name,
            fileType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            fileSize: file.size,
            wordCount: countWords(text)
        }
    };
}

async function parseTXT(uint8Array: Uint8Array, file: File): Promise<ParsedFile> {
    const text = new TextDecoder('utf-8').decode(uint8Array);
    const structure = extractStructure(text);

    return {
        text,
        structure,
        metadata: {
            fileName: file.name,
            fileType: 'text/plain',
            fileSize: file.size,
            wordCount: countWords(text)
        }
    };
}

async function parseJSON(uint8Array: Uint8Array, file: File): Promise<ParsedFile> {
    const text = new TextDecoder('utf-8').decode(uint8Array);
    let parsed: any;

    try {
        parsed = JSON.parse(text);
    } catch {
        throw new Error('Invalid JSON file');
    }

    // If it's already a syllabus structure, return it directly
    if (parsed.tree || parsed.fields || parsed.chapters) {
        return {
            text: JSON.stringify(parsed, null, 2),
            structure: extractStructure(JSON.stringify(parsed, null, 2)),
            metadata: {
                fileName: file.name,
                fileType: 'application/json',
                fileSize: file.size,
                wordCount: countWords(text)
            }
        };
    }

    // Otherwise extract text from JSON values
    const extractedText = extractTextFromJSON(parsed);
    const structure = extractStructure(extractedText);

    return {
        text: extractedText,
        structure,
        metadata: {
            fileName: file.name,
            fileType: 'application/json',
            fileSize: file.size,
            wordCount: countWords(extractedText)
        }
    };
}

function extractTextFromJSON(obj: any): string {
    const texts: string[] = [];

    function traverse(o: any) {
        if (typeof o === 'string') {
            texts.push(o);
        } else if (Array.isArray(o)) {
            o.forEach(traverse);
        } else if (o && typeof o === 'object') {
            Object.values(o).forEach(traverse);
        }
    }

    traverse(obj);
    return texts.join('\n\n');
}

export function extractStructure(text: string): FileStructure {
    const lines = text.split('\n');
    const headings: HeadingNode[] = [];
    const lists: ListNode[] = [];
    let currentList: ListNode | null = null;
    let charPosition = 0;

    lines.forEach((line, index) => {
        const trimmed = line.trim();

        // Detect headings (markdown style or ALL CAPS)
        const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
        if (headingMatch) {
            if (currentList) {
                lists.push(currentList);
                currentList = null;
            }
            headings.push({
                level: headingMatch[1].length,
                text: headingMatch[2].trim(),
                position: charPosition
            });
        }
        // Detect numbered lists
        else if (/^\d+[\.\)]\s+/.test(trimmed)) {
            if (!currentList || !currentList.ordered) {
                if (currentList) lists.push(currentList);
                currentList = { items: [], position: charPosition, ordered: true };
            }
            currentList.items.push(trimmed.replace(/^\d+[\.\)]\s+/, ''));
        }
        // Detect bullet lists
        else if (/^[\-\*\+]\s+/.test(trimmed)) {
            if (!currentList || currentList.ordered) {
                if (currentList) lists.push(currentList);
                currentList = { items: [], position: charPosition, ordered: false };
            }
            currentList.items.push(trimmed.replace(/^[\-\*\+]\s+/, ''));
        }
        // Detect ALL CAPS headings (common in Greek syllabi)
        else if (trimmed.length > 5 && trimmed === trimmed.toUpperCase() && trimmed.length < 100 && !trimmed.includes(' ') || trimmed.split(' ').length <= 5) {
            if (currentList) {
                lists.push(currentList);
                currentList = null;
            }
            headings.push({
                level: 2,
                text: trimmed,
                position: charPosition
            });
        }
        else {
            if (currentList) {
                lists.push(currentList);
                currentList = null;
            }
        }

        charPosition += line.length + 1;
    });

    if (currentList) lists.push(currentList);

    return {
        headings,
        lists,
        tables: [], // Could be enhanced later
        rawText: text
    };
}

export function countWords(text: string): number {
    return text.trim().split(/\s+/).filter(w => w.length > 0).length;
}

/**
 * Validate file before parsing
 */
export function validateFile(file: File): { valid: boolean; error?: string } {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain',
        'application/json'
    ];
    const allowedExtensions = ['.pdf', '.docx', '.txt', '.json'];

    if (file.size > maxSize) {
        return { valid: false, error: `File too large. Maximum size: 10MB` };
    }

    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!allowedExtensions.includes(ext)) {
        return { valid: false, error: `Unsupported file type. Allowed: ${allowedExtensions.join(', ')}` };
    }

    if (!allowedTypes.includes(file.type) && file.type !== '') {
        // Check extension as fallback
        if (!allowedExtensions.includes(ext)) {
            return { valid: false, error: `Unsupported file type` };
        }
    }

    return { valid: true };
}

/**
 * Get a preview of the file content for UI display
 */
export async function getFilePreview(file: File, maxChars: number = 500): Promise<string> {
    const parsed = await parseFile(file);
    return parsed.text.substring(0, maxChars) + (parsed.text.length > maxChars ? '...' : '');
}
