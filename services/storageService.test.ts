import { beforeEach, describe, expect, it, vi } from 'vitest';
import { duplicateExam, getLibrary, saveExam } from './storageService';
import { Exam } from '../types';

const exam: Exam = {
    id: 'metadata-exam',
    title: 'Διαγώνισμα Άλγεβρας',
    subject: 'Άλγεβρα',
    gradeLevel: 'Β΄ Λυκείου',
    durationMinutes: 60,
    questions: [],
    createdAt: '2026-02-01T10:00:00.000Z',
    difficulty: 50,
    tags: ['Επανάληψη'],
    templateConfig: { style: 'scientific', mainColor: '#123456', solutionsMode: 'separate' },
    creationMetadata: {
        source: 'exam-generator',
        topic: 'Εξισώσεις',
        selectedTopics: [{ id: 'section-1', name: 'Πρωτοβάθμιες', parentName: 'Άλγεβρα' }],
        generationMode: 'global',
        questionCount: 5,
        gradeLevel: 'Β΄ Λυκείου',
        difficulty: 50,
        durationMinutes: 60,
        difficultyMode: 'advanced',
        difficultyDistribution: { easy: 30, medium: 50, hard: 20 },
        exerciseTypes: ['application'],
        options: { solutions: true, variants: true },
        examStyle: 'panhellenic',
    },
};

describe('document metadata persistence', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
    });

    it('persists document tags, creation metadata, and template settings through reload', () => {
        expect(saveExam(exam)).toBe(true);

        const reloaded = getLibrary()[0];
        expect(reloaded).toMatchObject({
            tags: ['Επανάληψη'],
            templateConfig: exam.templateConfig,
            creationMetadata: exam.creationMetadata,
        });
    });

    it('keeps metadata and tags when duplicating a document', () => {
        saveExam(exam);
        duplicateExam(exam.id);

        const library = getLibrary();
        expect(library).toHaveLength(2);
        expect(library[0]).toMatchObject({
            id: expect.not.stringMatching(/^metadata-exam$/),
            tags: exam.tags,
            templateConfig: exam.templateConfig,
            creationMetadata: exam.creationMetadata,
        });
        expect(library[0].createdAt).not.toBe(exam.createdAt);
    });
});
