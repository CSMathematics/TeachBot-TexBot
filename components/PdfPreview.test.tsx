import React, { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PdfPreview from './PdfPreview';
import { Exam } from '../types';
import * as latexGenerator from '../lib/latexGenerator';

// Auto-stub any Lucide icon so newly added icons never break this suite.
// Special keys are excluded so the mock isn't mistaken for a thenable/ESM namespace.
vi.mock('lucide-react', () => {
    const cache = new Map<string, any>();
    return new Proxy({}, {
        get(_target, prop) {
            if (typeof prop !== 'string' || prop === 'then' || prop === '__esModule' || prop === 'default') {
                return undefined;
            }
            if (!cache.has(prop)) {
                const Icon = () => <div data-testid={`icon-${prop}`} />;
                Icon.displayName = prop;
                cache.set(prop, Icon);
            }
            return cache.get(prop);
        },
        has: () => true,
    });
});

// Mock @monaco-editor/react — JSDOM can't load the real Monaco; the stub renders
// a plain textarea so role=textbox assertions keep working.
vi.mock('@monaco-editor/react', () => {
    return {
        default: ({ value, onChange }: { value: string; onChange?: (v: string) => void }) => (
            <textarea
                data-testid="latex-monaco-editor"
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
            />
        ),
        useMonaco: () => null,
    };
});

// Mock LatexRenderer to just return the text
vi.mock('./LatexRenderer', () => {
    return {
        default: ({ latex }: { latex: string }) => <div data-testid="latex-renderer">{latex}</div>
    };
});

// Mock templateService because it's required dynamically in the component
vi.mock('../services/templateService', () => {
    return {
        PRESET_COLORS: [
            { name: 'Blue', hex: '#1285cc' },
            { name: 'Red', hex: '#ef4444' }
        ],
        TEMPLATE_STYLES: [
            { id: 'classic', name: 'Classic', description: 'desc', previewColor: '#000' },
            { id: 'modern', name: 'Modern', description: 'desc', previewColor: '#1285cc' }
        ]
    };
});

// Spy on generateLatexFromExam
vi.spyOn(latexGenerator, 'generateLatexFromExam').mockReturnValue('% Mocked LaTeX Output');

describe('PdfPreview Component', () => {
    const mockExam: Exam = {
        id: 'exam-1',
        title: 'Test Exam',
        subject: 'Math',
        gradeLevel: 'A Lykeiou',
        durationMinutes: 60,
        difficulty: 50,
        questions: [],
        createdAt: new Date().toISOString(),
    };

    const mockTemplateConfig = {
        style: 'modern',
        mainColor: '#1285cc'
    };

    beforeEach(() => {
        vi.clearAllMocks();
        // Stub window.fetch for SVG loading and compilation
        vi.stubGlobal('fetch', vi.fn((url) => {
            if (typeof url === 'string' && url.includes('/templates/exam.svg')) {
                return Promise.resolve({
                    ok: true,
                    text: () => Promise.resolve('<svg>Mock Background</svg>')
                });
            }
            return Promise.resolve({
                ok: true,
                json: () => Promise.resolve({})
            });
        }));
    });

    it('renders empty state when no questions exist', async () => {
        render(<PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} />);

        // Find the empty state message
        expect(screen.getByText('Δεν βρέθηκαν ερωτήσεις.')).toBeInTheDocument();
    });

    it('renders paginated questions', async () => {
        const examWithQuestions: Exam = {
            ...mockExam,
            questions: [
                { id: 'q1', type: 'exercise', content: 'Question 1', difficulty: 'Easy', points: 10, orderIndex: 0, syllabusId: 's1', nodeType: 'PARAGRAPH', parentId: null, solution: 'sol1', tags: [] },
                { id: 'q2', type: 'exercise', content: 'Question 2', difficulty: 'Medium', points: 20, orderIndex: 1, syllabusId: 's1', nodeType: 'PARAGRAPH', parentId: null, solution: 'sol2', tags: [] }
            ]
        };

        render(<PdfPreview exam={examWithQuestions} templateConfig={mockTemplateConfig} />);

        // The layout calculation happens after a setTimeout, so we need to wait
        await waitFor(() => {
            expect(screen.getByText('Question 1')).toBeInTheDocument();
            expect(screen.getByText('Question 2')).toBeInTheDocument();
        }, { timeout: 1000 });
    });

    it('handles view mode switching (Preview -> Code -> PDF)', async () => {
        const examWithQuestions: Exam = {
            ...mockExam,
            questions: [
                { id: 'q1', type: 'exercise', content: 'Question 1', difficulty: 'Easy', points: 10, orderIndex: 0, syllabusId: 's1', nodeType: 'PARAGRAPH', parentId: null, solution: 'sol1', tags: [] }
            ]
        };
        render(<PdfPreview exam={examWithQuestions} templateConfig={mockTemplateConfig} />);

        // temporary debugging prints
        console.log("Διαδραστική προεπισκόπηση class:", screen.getByTitle('Διαδραστική προεπισκόπηση').className);
        console.log("Πηγαίος κώδικας LaTeX class:", screen.getByTitle('Πηγαίος κώδικας LaTeX').className);
        console.log("Μεταγλωττισμένο PDF class:", screen.getByTitle('Μεταγλωττισμένο PDF').className);

        // Initially in preview mode
        expect(screen.getByText('Question 1')).toBeInTheDocument();

        // Switch to Code Mode
        fireEvent.click(screen.getByTitle('Πηγαίος κώδικας LaTeX'));

        // Wait for textarea to appear
        await waitFor(() => {
            const textareas = screen.getAllByRole('textbox');
            expect(textareas.length).toBeGreaterThan(0);
        }, { timeout: 2000 });

        // Switch to PDF Mode
        fireEvent.click(screen.getByTitle('Μεταγλωττισμένο PDF'));

        // "No PDF compiled yet" is usually an empty state when PDF is not available.
        // We look for the compile button to ensure we are in the right state/pane.
        await waitFor(() => {
            expect(screen.getByRole('button', { name: /Μεταγλώττιση & προβολή PDF/i })).toBeInTheDocument();
        });
    });

    it('triggers PDF compilation correctly', async () => {
        // Prepare mock for the compilation POST request - Avoid new Blob() due to JSDOM opaque origins error
        const mockPdfBlob = { size: 1024, type: 'application/pdf' } as any;
        const fetchMock = vi.fn().mockImplementation((url, options) => {
            if (url === 'http://localhost:8000/api/compile-pdf') {
                return Promise.resolve({
                    ok: true,
                    blob: () => Promise.resolve(mockPdfBlob)
                });
            }
            // fallback for svg
            return Promise.resolve({ ok: true, text: () => Promise.resolve('<svg></svg>') });
        });
        vi.stubGlobal('fetch', fetchMock);

        // Required to mock URL.createObjectURL in JSDOM
        const createObjectURLMock = vi.fn().mockReturnValue('blob:mock-url');
        Object.defineProperty(global.URL, 'createObjectURL', { value: createObjectURLMock });

        render(<PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} />);

        // Click compile button
        const compileButton = screen.getByRole('button', { name: /Μεταγλώττιση & προβολή PDF/i });
        fireEvent.click(compileButton);

        // The icon-only compile button exposes its loading state accessibly
        const compilingButton = screen.getByRole('button', { name: 'Μεταγλώττιση...' });
        expect(compilingButton).toBeDisabled();
        expect(compilingButton).toHaveAttribute('aria-busy', 'true');

        // Wait for it to finish and switch to PDF view with iframe
        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith('http://localhost:8000/api/compile-pdf', expect.any(Object));
            expect(createObjectURLMock).toHaveBeenCalledWith(mockPdfBlob);

            // Should now see the iframe
            const iframe = screen.getByTitle('Προεπισκόπηση PDF');
            expect(iframe).toBeInTheDocument();
            expect(iframe).toHaveAttribute('src', 'blob:mock-url');
        }, { timeout: 3000 });
    });

    it('toggles solution modes correctly', async () => {
        const examWithSolutions: Exam = {
            ...mockExam,
            questions: [
                { id: 'q1', type: 'exercise', content: 'Question 1', solution: 'Solution 1', difficulty: 'Easy', points: 10, orderIndex: 0, syllabusId: 's1', nodeType: 'PARAGRAPH', parentId: null, tags: [] },
            ]
        };

        render(<PdfPreview exam={examWithSolutions} templateConfig={mockTemplateConfig} />);

        // Wait for initial render of questions
        await waitFor(() => {
            expect(screen.getByText('Question 1')).toBeInTheDocument();
        });

        // 1. None (Default) - solution should NOT be visible
        // We look for 'Solution 1' within the actually rendered pages, but since it's "none", it's nowhere.
        // screen.queryByText is better.
        expect(screen.queryByText('Solution 1')).not.toBeInTheDocument();

        // 2. Inline
        fireEvent.click(screen.getByRole('button', { name: 'Εμφάνιση λύσεων' }));
        fireEvent.click(screen.getByRole('menuitemradio', { name: 'Ενσωματωμένες' }));

        await waitFor(() => {
            // Now the measuring container AND the page will render it
            const solutionElements = screen.getAllByText('Solution 1');
            expect(solutionElements.length).toBeGreaterThan(0);
            // We also expect the "ΛΥΣΗ" label block
            expect(screen.getAllByText('ΛΥΣΗ').length).toBeGreaterThan(0);
        });

        // 3. Separate
        fireEvent.click(screen.getByRole('button', { name: 'Εμφάνιση λύσεων' }));
        fireEvent.click(screen.getByRole('menuitemradio', { name: 'Ξεχωριστά' }));

        await waitFor(() => {
            // Check for the "Απαντήσεις & Λύσεις" header block
            expect(screen.getByText('Απαντήσεις & Λύσεις')).toBeInTheDocument();
            expect(screen.getByText('Θέμα 1')).toBeInTheDocument();
            const solutionElements = screen.getAllByText('Solution 1');
            expect(solutionElements.length).toBeGreaterThan(0);
        });
    });

    it('flows separate solutions across multiple pages when they are long', async () => {
        // Simulate tall measured solution blocks so pagination must split them
        const originalDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
            configurable: true,
            get(this: HTMLElement) {
                return this.classList.contains('solution-measure-item') ? 500 : 0;
            }
        });

        try {
            const examWithSolutions: Exam = {
                ...mockExam,
                questions: [1, 2, 3].map((n) => ({
                    id: `q${n}`, type: 'exercise' as const, content: `Question ${n}`, solution: `Solution ${n}`,
                    difficulty: 'Easy' as const, points: 10, orderIndex: n - 1, syllabusId: 's1',
                    nodeType: 'PARAGRAPH' as const, parentId: null, tags: []
                }))
            };

            render(<PdfPreview exam={examWithSolutions} templateConfig={mockTemplateConfig} />);

            await waitFor(() => {
                expect(screen.getByText('Question 1')).toBeInTheDocument();
            });

            fireEvent.click(screen.getByRole('button', { name: 'Εμφάνιση λύσεων' }));
            fireEvent.click(screen.getByRole('menuitemradio', { name: 'Ξεχωριστά' }));

            await waitFor(() => {
                // 1 question page + 3 separate solutions pages (one tall solution each)
                expect(screen.getByText('Σελίδα 1 / 4')).toBeInTheDocument();
                expect(screen.getByText('Σελίδα 4 / 4')).toBeInTheDocument();
            });

            // Every solution is rendered on its own page (also present in the hidden measure container)
            expect(screen.getAllByText('Solution 1').length).toBeGreaterThan(0);
            expect(screen.getAllByText('Solution 2').length).toBeGreaterThan(0);
            expect(screen.getAllByText('Solution 3').length).toBeGreaterThan(0);
            expect(screen.getAllByText('Θέμα 3').length).toBeGreaterThan(0);
            expect(screen.getAllByText('Απαντήσεις & Λύσεις')).toHaveLength(1);
        } finally {
            if (originalDescriptor) {
                Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalDescriptor);
            } else {
                delete (HTMLElement.prototype as any).offsetHeight;
            }
        }
    });

    it('renders the compact toolbar above the preview and controls zoom', async () => {
        render(<PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} />);

        // Toolbar is present with its accessible name
        const toolbar = screen.getByRole('toolbar', { name: 'Εργαλεία προεπισκόπησης' });
        expect(toolbar).toBeInTheDocument();

        // View mode, solutions and compile controls live in the toolbar
        expect(screen.getByTitle('Διαδραστική προεπισκόπηση')).toBeInTheDocument();
        expect(screen.getByTitle('Πηγαίος κώδικας LaTeX')).toBeInTheDocument();
        expect(screen.getByTitle('Μεταγλωττισμένο PDF')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Εμφάνιση λύσεων' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Χρώμα εγγράφου' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Μεταγλώττιση & προβολή PDF/i })).toBeInTheDocument();

        // Zoom starts at 65% and changes in 10% steps
        expect(screen.getByText('65%')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Μεγέθυνση' }));
        expect(screen.getByText('75%')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Σμίκρυνση' }));
        fireEvent.click(screen.getByRole('button', { name: 'Σμίκρυνση' }));
        expect(screen.getByText('55%')).toBeInTheDocument();
    });

    it('fits the preview to width and to page from the toolbar', async () => {
        render(<PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} />);

        const scrollArea = screen.getByTestId('preview-scroll-area');
        // 858 − 2×32 padding = 794 → fit-to-width is exactly 100%
        Object.defineProperty(scrollArea, 'clientWidth', { configurable: true, value: 858 });
        // 627 − 2×32 padding = 563 → 563 / 1123 = 50% for fit-to-page
        Object.defineProperty(scrollArea, 'clientHeight', { configurable: true, value: 627 });

        fireEvent.click(screen.getByRole('button', { name: 'Προσαρμογή στο πλάτος' }));
        expect(screen.getByText('100%')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Προσαρμογή στη σελίδα' }));
        expect(screen.getByText('50%')).toBeInTheDocument();

        // Very narrow area: fit clamps to the same 30% floor as manual zoom-out
        Object.defineProperty(scrollArea, 'clientWidth', { configurable: true, value: 200 });
        fireEvent.click(screen.getByRole('button', { name: 'Προσαρμογή στο πλάτος' }));
        expect(screen.getByText('30%')).toBeInTheDocument();

        // Zoom/fit don't apply to the code and PDF panes
        fireEvent.click(screen.getByTitle('Πηγαίος κώδικας LaTeX'));
        expect(screen.getByRole('button', { name: 'Προσαρμογή στο πλάτος' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Προσαρμογή στη σελίδα' })).toBeDisabled();
    });

    it('selects a template and marks it pressed in the sidebar', () => {
        const onConfigChange = vi.fn();
        render(
            <PdfPreview
                exam={mockExam}
                templateConfig={mockTemplateConfig}
                onConfigChange={onConfigChange}
            />
        );

        const classicBtn = screen.getByRole('button', { name: /Classic/ });
        const modernBtn = screen.getByRole('button', { name: /Modern/ });
        expect(modernBtn).toHaveAttribute('aria-pressed', 'true');
        expect(classicBtn).toHaveAttribute('aria-pressed', 'false');

        fireEvent.click(classicBtn);
        expect(onConfigChange).toHaveBeenCalledWith({ ...mockTemplateConfig, style: 'classic' });
    });

    it('reflects the solutions mode in the generated LaTeX code', async () => {
        const examWithSolutions: Exam = {
            ...mockExam,
            questions: [
                { id: 'q1', type: 'exercise', content: 'Question 1', solution: 'Solution 1', difficulty: 'Easy', points: 10, orderIndex: 0, syllabusId: 's1', nodeType: 'PARAGRAPH', parentId: null, tags: [] },
            ]
        };
        render(<PdfPreview exam={examWithSolutions} templateConfig={mockTemplateConfig} />);

        fireEvent.click(screen.getByRole('button', { name: 'Εμφάνιση λύσεων' }));
        fireEvent.click(screen.getByRole('menuitemradio', { name: 'Ενσωματωμένες' }));

        await waitFor(() => {
            expect(latexGenerator.generateLatexFromExam).toHaveBeenLastCalledWith(
                examWithSolutions,
                expect.objectContaining({ solutionsMode: 'inline' })
            );
        });
    });

    it('renders different page headers per template', async () => {
        const examWithQuestions: Exam = {
            ...mockExam,
            questions: [
                { id: 'q1', type: 'exercise', content: 'Question 1', solution: '', difficulty: 'Easy', points: 10, orderIndex: 0, syllabusId: 's1', nodeType: 'PARAGRAPH', parentId: null, tags: [] }
            ]
        };
        const { rerender } = render(<PdfPreview exam={examWithQuestions} templateConfig={mockTemplateConfig} />);

        await waitFor(() => {
            expect(screen.getByText('Question 1')).toBeInTheDocument();
        });

        // modern: side branding + banner label
        await waitFor(() => {
            expect(screen.getByText('ΔΙΑΓΩΝΙΣΜΑ')).toBeInTheDocument();
        });
        expect(screen.getByText('EduTeX')).toBeInTheDocument();

        // classic: centred branding lockup + section line
        rerender(<PdfPreview exam={examWithQuestions} templateConfig={{ ...mockTemplateConfig, style: 'classic' }} />);
        expect(screen.getByText('ΑΣΚΗΣΕΙΣ - ΠΡΟΒΛΗΜΑΤΑ')).toBeInTheDocument();
        expect(screen.queryByText('ΔΙΑΓΩΝΙΣΜΑ')).not.toBeInTheDocument();

        // scientific: left title block with document-type label
        rerender(<PdfPreview exam={examWithQuestions} templateConfig={{ ...mockTemplateConfig, style: 'scientific' }} />);
        expect(screen.getByText('Διαγώνισμα')).toBeInTheDocument();
        expect(screen.queryByText('ΑΣΚΗΣΕΙΣ - ΠΡΟΒΛΗΜΑΤΑ')).not.toBeInTheDocument();
    });

    it('selects preset and custom colors from the color dropdown', () => {
        const onConfigChange = vi.fn();
        render(
            <PdfPreview
                exam={mockExam}
                templateConfig={mockTemplateConfig}
                onConfigChange={onConfigChange}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Χρώμα εγγράφου' }));
        expect(screen.getByRole('dialog', { name: 'Χρώμα εγγράφου' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Red' }));
        expect(onConfigChange).toHaveBeenLastCalledWith({ ...mockTemplateConfig, mainColor: '#ef4444' });
        expect(screen.queryByRole('dialog', { name: 'Χρώμα εγγράφου' })).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Χρώμα εγγράφου' }));
        fireEvent.change(screen.getByLabelText('Προσαρμοσμένο χρώμα'), { target: { value: '#123456' } });
        expect(onConfigChange).toHaveBeenLastCalledWith({ ...mockTemplateConfig, mainColor: '#123456' });
    });

    it('supports keyboard navigation and Escape in the solutions dropdown', () => {
        render(<PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} />);

        const trigger = screen.getByRole('button', { name: 'Εμφάνιση λύσεων' });
        fireEvent.keyDown(trigger, { key: 'ArrowDown' });
        expect(screen.getByRole('menuitemradio', { name: 'Καμία' })).toHaveFocus();

        fireEvent.keyDown(screen.getByRole('menu', { name: 'Εμφάνιση λύσεων' }), { key: 'ArrowDown' });
        expect(screen.getByRole('menuitemradio', { name: 'Ενσωματωμένες' })).toHaveFocus();

        fireEvent.keyDown(document, { key: 'Escape' });
        expect(screen.queryByRole('menu', { name: 'Εμφάνιση λύσεων' })).not.toBeInTheDocument();
        expect(trigger).toHaveFocus();
    });

    it('shows creation metadata, edits document tags, and supports legacy documents without metadata', () => {
        const onExamChange = vi.fn();
        const examWithMetadata: Exam = {
            ...mockExam,
            tags: ['Άλγεβρα'],
            templateConfig: { style: 'modern', mainColor: '#123456', solutionsMode: 'inline' },
            creationMetadata: {
                source: 'worksheet-generator',
                topic: 'Εξισώσεις',
                generationMode: 'remedial',
                questionCount: 4,
                difficultyMode: 'advanced',
                difficultyDistribution: { easy: 25, medium: 50, hard: 25 },
                exerciseTypes: ['application'],
                options: { solutions: true, hints: true },
                selectedTopics: [{ id: 'section-1', name: 'Πρωτοβάθμιες', parentName: 'Άλγεβρα' }],
            },
        };
        const { rerender } = render(
            <PdfPreview exam={examWithMetadata} templateConfig={mockTemplateConfig} onExamChange={onExamChange} />
        );

        fireEvent.click(screen.getByText('Κατά τη δημιουργία'));
        fireEvent.click(screen.getByText('Πρότυπο εγγράφου'));
        expect(screen.getByText('Κατά τη δημιουργία')).toBeInTheDocument();
        expect(screen.getByText('Εξισώσεις')).toBeInTheDocument();
        expect(screen.getByText('Άλγεβρα · Πρωτοβάθμιες')).toBeInTheDocument();
        expect(screen.getByText('Εύκολες 25% · Μέτριες 50% · Δύσκολες 25%')).toBeInTheDocument();
        expect(screen.getByText('Ενσωματωμένες')).toBeInTheDocument();

        fireEvent.change(screen.getByRole('combobox', { name: 'Ετικέτες εγγράφου' }), { target: { value: 'Επαναληπτικό' } });
        fireEvent.click(screen.getByRole('button', { name: 'Προσθήκη' }));
        expect(onExamChange).toHaveBeenLastCalledWith(expect.objectContaining({ tags: ['Άλγεβρα', 'Επαναληπτικό'] }));

        rerender(<PdfPreview exam={{ ...examWithMetadata, tags: ['Άλγεβρα', 'Επαναληπτικό'] }} templateConfig={mockTemplateConfig} onExamChange={onExamChange} />);
        fireEvent.click(screen.getByRole('button', { name: 'Αφαίρεση ετικέτας Άλγεβρα' }));
        expect(onExamChange).toHaveBeenLastCalledWith(expect.objectContaining({ tags: ['Επαναληπτικό'] }));

        rerender(<PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} onExamChange={onExamChange} />);
        expect(screen.queryByText('Κατά τη δημιουργία')).not.toBeInTheDocument();
        expect(screen.getByText('Στοιχεία εγγράφου')).toBeInTheDocument();
    });

    it('shows save status and triggers the explicit save button', () => {
        const onSave = vi.fn();
        const { rerender } = render(
            <PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} saveStatus="dirty" onSave={onSave} />
        );

        fireEvent.click(screen.getByTitle('Πηγαίος κώδικας LaTeX'));
        expect(screen.queryByText('Αυτόματα παραγόμενος κώδικας LaTeX')).not.toBeInTheDocument();
        expect(screen.getByText('Μη αποθηκευμένες αλλαγές')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Αποθήκευση' }));
        expect(onSave).toHaveBeenCalledTimes(1);

        rerender(
            <PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} saveStatus="saved" onSave={onSave} />
        );
        expect(screen.getByText('Αποθηκεύτηκε')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Αποθήκευση' })).toBeDisabled();

        rerender(
            <PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} saveStatus="error" onSave={onSave} />
        );
        expect(screen.getByText('Αποτυχία αποθήκευσης')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Αποθήκευση' })).toBeEnabled();
    });

    it('does not overwrite the LaTeX override when structured content changes', async () => {
        const onExamChange = vi.fn();
        const { rerender } = render(
            <PdfPreview exam={{ ...mockExam, latexOverride: '% manual edit' }} templateConfig={mockTemplateConfig} onExamChange={onExamChange} />
        );

        fireEvent.click(screen.getByTitle('Πηγαίος κώδικας LaTeX'));
        const editor = await screen.findByTestId('latex-monaco-editor');
        expect(editor).toHaveValue('% manual edit');
        expect(screen.getByText('Χειροκίνητες αλλαγές στον κώδικα')).toBeInTheDocument();

        rerender(
            <PdfPreview
                exam={{
                    ...mockExam,
                    latexOverride: '% manual edit',
                    questions: [{ id: 'q1', type: 'exercise', content: 'Question 1', difficulty: 'Easy', points: 10, orderIndex: 0, syllabusId: 's1', nodeType: 'PARAGRAPH', parentId: null, solution: '', tags: [] }],
                }}
                templateConfig={mockTemplateConfig}
                onExamChange={onExamChange}
            />
        );

        expect(screen.getByTestId('latex-monaco-editor')).toHaveValue('% manual edit');

        fireEvent.click(screen.getByRole('button', { name: 'Επαναφορά σε αυτόματο κώδικα' }));
        const lastCall = onExamChange.mock.calls.at(-1)?.[0];
        expect(lastCall).toBeDefined();
        expect(lastCall).not.toHaveProperty('latexOverride');
        expect(screen.getByTestId('latex-monaco-editor')).toHaveValue('% Mocked LaTeX Output');
        expect(screen.queryByText('Αυτόματα παραγόμενος κώδικας LaTeX')).not.toBeInTheDocument();
    });

    it('keeps the edited exercise value current while typing in the preview', async () => {
        const examWithQuestions: Exam = {
            ...mockExam,
            questions: [
                { id: 'q1', type: 'exercise', content: 'Question 1', difficulty: 'Easy', points: 10, orderIndex: 0, syllabusId: 's1', nodeType: 'PARAGRAPH', parentId: null, solution: '', tags: [] },
            ],
        };
        const Harness = () => {
            const [exam, setExam] = useState(examWithQuestions);
            return <PdfPreview exam={exam} onExamChange={setExam} templateConfig={mockTemplateConfig} />;
        };

        render(<Harness />);
        await waitFor(() => expect(screen.getAllByText('Question 1').length).toBeGreaterThan(1));
        const visibleQuestion = screen.getAllByText('Question 1').at(-1)!;
        fireEvent.click(visibleQuestion);
        const editor = await screen.findByDisplayValue('Question 1');
        fireEvent.change(editor, { target: { value: 'Question edited' } });

        await waitFor(() => expect(screen.getByDisplayValue('Question edited')).toBeInTheDocument());
    });

    it('reports manual edits as a LaTeX override and restores a persisted override on open', async () => {
        const onExamChange = vi.fn();
        render(<PdfPreview exam={mockExam} templateConfig={mockTemplateConfig} onExamChange={onExamChange} />);

        fireEvent.click(screen.getByTitle('Πηγαίος κώδικας LaTeX'));
        const editor = await screen.findByTestId('latex-monaco-editor');
        expect(screen.queryByText('Αυτόματα παραγόμενος κώδικας LaTeX')).not.toBeInTheDocument();

        fireEvent.change(editor, { target: { value: '% manual edit' } });
        expect(onExamChange).toHaveBeenLastCalledWith(expect.objectContaining({ latexOverride: '% manual edit' }));
        expect(screen.getByText('Χειροκίνητες αλλαγές στον κώδικα')).toBeInTheDocument();
    });
});
