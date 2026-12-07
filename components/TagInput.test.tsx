import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TagInput } from './TagInput';
import { saveBankExercise } from '../services/exerciseBankStorage';

describe('TagInput', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('adds custom tags via Enter and removes them via button', () => {
        const onChange = vi.fn();
        render(<TagInput value={['SOS']} onChange={onChange} useBankSuggestions={false} />);

        const input = screen.getByRole('combobox');
        fireEvent.change(input, { target: { value: 'Πανελλαδικές' } });
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(onChange).toHaveBeenCalledWith(['SOS', 'Πανελλαδικές']);

        fireEvent.click(screen.getByRole('button', { name: 'Αφαίρεση ετικέτας SOS' }));
        expect(onChange).toHaveBeenCalledWith([]);
    });

    it('shows autocomplete suggestions from the exercise bank and adds clicked suggestion', () => {
        saveBankExercise({
            title: 'Bank Ex',
            content: 'x^2 = 1',
            difficulty: 2,
            typeId: null,
            hasSolution: false,
            solution: '',
            tags: ['Επαναληπτική', 'Θεωρία'],
            isPublic: false,
            ownerId: 'user_1',
            topicId: null,
        });

        const onChange = vi.fn();
        render(<TagInput value={[]} onChange={onChange} />);

        const input = screen.getByRole('combobox');
        fireEvent.focus(input);

        expect(screen.getByRole('listbox')).toBeInTheDocument();
        expect(screen.getByRole('option', { name: /Επαναληπτική/i })).toBeInTheDocument();

        fireEvent.mouseDown(screen.getByRole('option', { name: /Επαναληπτική/i }));
        expect(onChange).toHaveBeenCalledWith(['Επαναληπτική']);
    });

    it('splits comma-separated tags and avoids case-insensitive duplicates', () => {
        const onChange = vi.fn();
        render(<TagInput value={['SOS']} onChange={onChange} useBankSuggestions={false} />);

        const input = screen.getByRole('combobox');
        fireEvent.change(input, { target: { value: 'sos, Άλγεβρα, Γεωμετρία' } });
        fireEvent.click(screen.getByRole('button', { name: 'Προσθήκη' }));

        expect(onChange).toHaveBeenCalledWith(['SOS', 'Άλγεβρα', 'Γεωμετρία']);
    });
});
