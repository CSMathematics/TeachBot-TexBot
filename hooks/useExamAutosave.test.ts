import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useExamAutosave } from './useExamAutosave';
import { Exam } from '../types';

const makeExam = (title = 'Exam A'): Exam => ({
    id: 'exam-1',
    title,
    subject: 'Math',
    gradeLevel: 'A Lykeiou',
    durationMinutes: 60,
    difficulty: 50,
    questions: [],
    createdAt: new Date().toISOString(),
});

const saveExamMock = vi.hoisted(() => vi.fn((_exam: Exam) => true));

vi.mock('../services/storageService', () => ({
    saveExam: saveExamMock,
}));

describe('useExamAutosave', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        saveExamMock.mockClear();
        saveExamMock.mockReturnValue(true);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('autosaves changes after the debounce delay', () => {
        const exam = makeExam();
        const { result, rerender } = renderHook(({ value }) => useExamAutosave(value, 800), {
            initialProps: { value: exam as Exam | null },
        });

        // Opening a document that is already persisted must not trigger a save.
        expect(saveExamMock).not.toHaveBeenCalled();
        expect(result.current.status).toBe('saved');

        rerender({ value: { ...exam, title: 'Edited title' } });
        expect(result.current.status).toBe('dirty');
        expect(saveExamMock).not.toHaveBeenCalled();

        act(() => { vi.advanceTimersByTime(800); });
        expect(saveExamMock).toHaveBeenCalledTimes(1);
        expect(saveExamMock).toHaveBeenCalledWith(expect.objectContaining({ title: 'Edited title' }));
        expect(result.current.status).toBe('saved');
    });

    it('saveNow flushes immediately and reports failure', () => {
        const exam = makeExam();
        const { result, rerender } = renderHook(({ value }) => useExamAutosave(value, 800), {
            initialProps: { value: exam as Exam | null },
        });

        rerender({ value: { ...exam, title: 'Manual save' } });
        expect(result.current.status).toBe('dirty');

        act(() => { result.current.saveNow(); });
        expect(saveExamMock).toHaveBeenCalledTimes(1);
        expect(result.current.status).toBe('saved');

        saveExamMock.mockReturnValue(false);
        rerender({ value: { ...exam, title: 'Will fail' } });
        act(() => { result.current.saveNow(); });
        expect(result.current.status).toBe('error');
    });

    it('does not save when nothing changed', () => {
        const exam = makeExam();
        const { result, rerender } = renderHook(({ value }) => useExamAutosave(value, 800), {
            initialProps: { value: exam as Exam | null },
        });

        rerender({ value: { ...exam } }); // same content, new object identity
        act(() => { vi.advanceTimersByTime(800); });
        expect(saveExamMock).not.toHaveBeenCalled();
        expect(result.current.status).toBe('saved');
    });

    it('canceling pending autosave on unmount does not throw and switching documents resets state', () => {
        const examA = makeExam('Exam A');
        const examB = { ...makeExam('Exam B'), id: 'exam-2' };
        const { result, rerender, unmount } = renderHook(({ value }) => useExamAutosave(value, 800), {
            initialProps: { value: examA as Exam | null },
        });

        rerender({ value: { ...examA, title: 'dirty A' } });
        expect(result.current.status).toBe('dirty');

        // Switch to another already-persisted document: pending edit of A is canceled.
        rerender({ value: examB });
        expect(result.current.status).toBe('saved');
        act(() => { vi.advanceTimersByTime(800); });
        expect(saveExamMock).not.toHaveBeenCalled();

        unmount();
    });
});
