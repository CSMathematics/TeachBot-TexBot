import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import ExamGenerator from '../pages/ExamGenerator';
import { SettingsProvider } from '../contexts/SettingsContext';
import { ToastProvider } from '../components/Toast';

// Mock scrollIntoView as it's not implemented in JSDOM
window.HTMLElement.prototype.scrollIntoView = vi.fn();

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

vi.mock('react-resizable-panels', () => ({
    Group: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    Panel: ({ children, className }: { children: React.ReactNode; className?: string }) => <div className={className}>{children}</div>,
    Separator: () => <div />,
}));

// Syllabuses live in localStorage (the backend API was removed) — seed them
import { saveSyllabus, saveSyllabusTree } from '../services/syllabusStorage';

vi.mock('../services/geminiService', () => ({
    generateExam: vi.fn(() => Promise.resolve({
        id: 'exam-123',
        title: 'Mock Exam',
        subject: 'Math',
        gradeLevel: 'A Lykeiou',
        questions: [
            { id: 'q1', content: 'What is 1+1?', points: 10, difficulty: 'Easy', type: 'exercise', solution: '2' }
        ],
        createdAt: new Date().toISOString()
    })),
}));

vi.mock('../services/templateService', () => ({
    DEFAULT_TEMPLATE_CONFIG: { style: 'scientific', mainColor: '#1285cc', solutionsMode: 'none' },
    PRESET_COLORS: [{ name: 'Blue', hex: '#1285cc' }],
    TEMPLATE_STYLES: [{ id: 'scientific', name: 'Scientific', description: 'desc', previewColor: '#000' }]
}));

// Mock fetch for SVG loading
vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
    ok: true,
    text: () => Promise.resolve('<svg>mock</svg>'),
    json: () => Promise.resolve({})
})));

const AllProviders = ({ children }: { children: React.ReactNode }) => (
    <BrowserRouter>
        <SettingsProvider>
            <ToastProvider>
                {children}
            </ToastProvider>
        </SettingsProvider>
    </BrowserRouter>
);

describe('Exam Generation Flow Integration', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        saveSyllabus({ id: 's1', name: 'Math A', gradeLevel: 'A Lykeiou', type: 'PERSONAL', description: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ownerId: null, orgId: null });
        saveSyllabusTree('s1', [
            { Id: 'f1', Name: 'Algebra', chapters: [{ Id: 'c1', Name: 'Functions', sections: [{ Id: 'sec1', Name: 'Rules' }] }] }
        ]);
    });

    it('completes the full generation flow from choice to preview', async () => {
        render(<ExamGenerator />, { wrapper: AllProviders });

        // 1. Initial State
        expect(screen.getByText('Έτοιμο για Δημιουργία')).toBeInTheDocument();

        // 2. Select Syllabus & Topic
        await waitFor(() => screen.getByText('Math A'));
        fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 's1' } });

        await waitFor(() => screen.getByText('Algebra'));
        fireEvent.change(screen.getAllByRole('combobox')[1], { target: { value: 'f1' } });

        // Select the topic in TopicSelector
        await waitFor(() => screen.getByText('Functions'));
        fireEvent.click(screen.getByText('Functions')); // Expand

        // In TopicSelector, the checkbox is a button before the text
        const functionsText = screen.getByText('Functions');
        const checkbox = functionsText.previousElementSibling as HTMLElement;
        fireEvent.click(checkbox);

        // 3. Set Count and Start Generation
        // Find the "Δημιουργία Διαγωνίσματος" button
        const generateBtn = screen.getByRole('button', { name: /Δημιουργία Διαγωνίσματος/i });
        fireEvent.click(generateBtn);

        // 4. Verify AI Pipeline is working
        await waitFor(() => {
            // Exercise Generator should show up in the agents list
            expect(screen.getByText('Exercise Generator')).toBeInTheDocument();
        });

        // 5. Verify Results appear in PdfPreview
        await waitFor(() => {
            // "Mock Exam" should appear as a title in the preview if rendered
            // Actually, PdfPreview renders questions.
            expect(screen.getByText('What is 1+1?')).toBeInTheDocument();
        }, { timeout: 10000 });

        // 6. Navigate to the editor/PDF tab
        fireEvent.click(screen.getByRole('button', { name: /Επεξεργαστής & PDF/i }));

        await waitFor(() => {
            expect(screen.getByText('Κώδικας LaTeX')).toBeInTheDocument();
        });
    });
});
