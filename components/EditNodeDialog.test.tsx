import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EditNodeDialog from './EditNodeDialog';
import { saveSyllabusTree, getSyllabusTree } from '../services/syllabusStorage';

// Mock Lucide icons to keep output clean
vi.mock('lucide-react', () => ({
    Loader2: () => <div data-testid="icon-loader" />,
    Sparkles: () => <div data-testid="icon-sparkles" />,
    Wand2: () => <div data-testid="icon-wand2" />
}));

// Avoid pulling the Gemini SDK into the test
vi.mock('../services/geminiService', () => ({
    getPrerequisiteSuggestion: vi.fn(() => Promise.resolve(''))
}));

describe('EditNodeDialog', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
    });

    it('saves the edited node into the syllabus tree for the given syllabusId', async () => {
        saveSyllabusTree('syl-1', [
            { Id: 'field-1', Name: 'Algebra', chapters: [{ Id: 'node-1', Name: 'Old Title', sections: [] }] }
        ]);

        const onSuccess = vi.fn();
        const onClose = vi.fn();

        render(
            <EditNodeDialog
                isOpen={true}
                onClose={onClose}
                nodeId="node-1"
                syllabusId="syl-1"
                currentTitle="Old Title"
                type="CHAPTER"
                onSuccess={onSuccess}
            />
        );

        fireEvent.change(screen.getByLabelText('Τίτλος'), { target: { value: 'New Title' } });
        fireEvent.click(screen.getByRole('button', { name: /Αποθήκευση/ }));

        await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
        expect(onClose).toHaveBeenCalledTimes(1);

        const tree = getSyllabusTree('syl-1');
        expect(tree[0].chapters[0].Name).toBe('New Title');
        // No error message should be shown
        expect(screen.queryByText(/Failed to update node/)).not.toBeInTheDocument();
    });

    it('shows an error and does not call onSuccess when no syllabusId is provided', async () => {
        const onSuccess = vi.fn();

        render(
            <EditNodeDialog
                isOpen={true}
                onClose={vi.fn()}
                nodeId="node-1"
                syllabusId=""
                currentTitle="Some Title"
                type="CHAPTER"
                onSuccess={onSuccess}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: /Αποθήκευση/ }));

        await waitFor(() => expect(screen.getByText(/Failed to update node/)).toBeInTheDocument());
        expect(onSuccess).not.toHaveBeenCalled();
    });
});
