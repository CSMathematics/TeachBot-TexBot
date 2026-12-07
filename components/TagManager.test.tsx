import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TagManager } from './TagManager';
import { ToastProvider } from './Toast';
import { saveBankExercise, addCustomTags, getTagSummaries } from '../services/exerciseBankStorage';

const renderTagManager = (props: React.ComponentProps<typeof TagManager> = {}) =>
    render(
        <ToastProvider>
            <TagManager {...props} />
        </ToastProvider>
    );

describe('TagManager', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
    });

    it('renders empty state when no tags exist', () => {
        renderTagManager();
        expect(screen.getByText('Δεν υπάρχουν ετικέτες ακόμη')).toBeInTheDocument();
    });

    it('renders tag summaries with exercise counts and adds new custom tags', () => {
        saveBankExercise({
            title: 'Ex 1',
            content: 'Solve $x=1$',
            difficulty: 2,
            typeId: null,
            hasSolution: false,
            solution: '',
            tags: ['Άλγεβρα'],
            isPublic: false,
            ownerId: 'user_1',
            topicId: null,
        });

        renderTagManager();
        expect(screen.getByText('Άλγεβρα')).toBeInTheDocument();
        expect(screen.getByText('1 άσκηση')).toBeInTheDocument();

        const input = screen.getByLabelText('Νέα ετικέτα');
        fireEvent.change(input, { target: { value: 'SOS, Πανελλαδικές' } });
        fireEvent.click(screen.getByRole('button', { name: /Προσθήκη ετικέτας/i }));

        expect(screen.getByText('SOS')).toBeInTheDocument();
        expect(screen.getByText('Πανελλαδικές')).toBeInTheDocument();
    });

    it('renames a tag inline on Enter', () => {
        addCustomTags(['Παλιά']);
        renderTagManager();

        fireEvent.click(screen.getByLabelText('Μετονομασία ετικέτας Παλιά'));
        const editInput = screen.getByLabelText('Νέο όνομα για Παλιά');
        fireEvent.change(editInput, { target: { value: 'Νέα' } });
        fireEvent.keyDown(editInput, { key: 'Enter' });

        expect(screen.getByText('Νέα')).toBeInTheDocument();
        expect(screen.queryByText('Παλιά')).not.toBeInTheDocument();
        expect(getTagSummaries().map(s => s.name)).toEqual(['Νέα']);
    });

    it('deletes a tag after confirmation', () => {
        addCustomTags(['Διαγραφή']);
        vi.spyOn(window, 'confirm').mockReturnValue(true);

        renderTagManager();
        fireEvent.click(screen.getByLabelText('Διαγραφή ετικέτας Διαγραφή'));

        expect(window.confirm).toHaveBeenCalled();
        expect(screen.queryByText('Διαγραφή')).not.toBeInTheDocument();
    });

    it('calls onViewInBank when clicking the bank button on a tag with exercises', () => {
        const onViewInBank = vi.fn();
        saveBankExercise({
            title: 'Ex 1',
            content: 'Test',
            difficulty: 1,
            typeId: null,
            hasSolution: false,
            solution: '',
            tags: ['SOS'],
            isPublic: false,
            ownerId: 'user_1',
            topicId: null,
        });

        renderTagManager({ onViewInBank });
        fireEvent.click(screen.getByRole('button', { name: /Τράπεζα/i }));
        expect(onViewInBank).toHaveBeenCalledWith('SOS');
    });
});
