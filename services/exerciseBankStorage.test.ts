import { describe, it, expect, beforeEach } from 'vitest';
import {
    getAllBankExercises,
    listBankExercises,
    saveBankExercise,
    recordBankExerciseUsage,
    deleteBankExercise,
    getAllBankTags,
    mergeTags,
    addCustomTags,
    getCustomTags,
    getTagSummaries,
    renameBankTag,
    deleteBankTag,
} from './exerciseBankStorage';
import { saveSyllabus, saveSyllabusTree } from './syllabusStorage';

const baseInput = {
    title: 'Test Exercise',
    content: 'Solve $x^2 = 4$.',
    difficulty: 3,
    typeId: null,
    hasSolution: true,
    solution: '$x = \\pm 2$',
    tags: ['algebra'],
    isPublic: false,
    ownerId: 'user_1',
    topicId: null as string | null,
};

describe('exerciseBankStorage', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('saves an exercise and lists it back', () => {
        const saved = saveBankExercise(baseInput);
        expect(saved.id).toBeTruthy();
        expect(saved.usageStatistics).toBe(0);
        expect(saved.createdAt).toBeTruthy();

        const all = getAllBankExercises();
        expect(all).toHaveLength(1);
        expect(all[0].content).toBe(baseInput.content);
    });

    it('filters by ownerId and isPublic', () => {
        saveBankExercise({ ...baseInput, title: 'Mine', ownerId: 'user_1', isPublic: false });
        saveBankExercise({ ...baseInput, title: 'Public', ownerId: 'user_1', isPublic: true });
        saveBankExercise({ ...baseInput, title: 'Other', ownerId: 'user_2', isPublic: false });

        expect(listBankExercises({ ownerId: 'user_1' })).toHaveLength(2);
        expect(listBankExercises({ isPublic: true })).toHaveLength(1);
        expect(listBankExercises({ isPublic: true })[0].title).toBe('Public');
    });

    it('records usage without duplicating exercises', () => {
        const saved = saveBankExercise(baseInput);
        recordBankExerciseUsage(saved.id);
        recordBankExerciseUsage(saved.id);

        const all = getAllBankExercises();
        expect(all).toHaveLength(1);
        expect(all[0].usageStatistics).toBe(2);
    });

    it('updates an existing exercise when id is provided', () => {
        const saved = saveBankExercise(baseInput);
        saveBankExercise({ ...baseInput, id: saved.id, title: 'Updated' });

        const all = getAllBankExercises();
        expect(all).toHaveLength(1);
        expect(all[0].title).toBe('Updated');
    });

    it('deletes an exercise', () => {
        const saved = saveBankExercise(baseInput);
        deleteBankExercise(saved.id);
        expect(getAllBankExercises()).toHaveLength(0);
    });

    it('resolves the topic path from local syllabus trees', () => {
        saveSyllabus({
            id: 'syl-1', name: 'Math A', gradeLevel: "Β' Λυκείου", type: 'PERSONAL',
            description: null, createdAt: '', updatedAt: '', ownerId: null, orgId: null,
        });
        saveSyllabusTree('syl-1', [
            {
                Id: 'f1', Name: 'Algebra', chapters: [
                    {
                        Id: 'c1', Name: 'Equations', sections: [
                            { Id: 'sec1', Name: 'Quadratics', paragraphs: [{ Id: 'p1', Name: 'Discriminant' }] },
                        ],
                    },
                ],
            },
        ]);

        saveBankExercise({ ...baseInput, topicId: 'p1' });
        const [ex] = listBankExercises({ ownerId: 'user_1' });

        expect(ex.topic?.title).toBe('Discriminant');
        expect(ex.topic?.subject?.title).toBe('Algebra');
        expect(ex.topic?.chapter?.title).toBe('Equations');
        expect(ex.topic?.section?.title).toBe('Quadratics');
        expect(ex.topic?.paragraph?.title).toBe('Discriminant');
        expect(ex.topic?.curriculum?.title).toBe("Β' Λυκείου");

        const secEx = saveBankExercise({ ...baseInput, topicId: 'sec1' });
        const fieldEx = saveBankExercise({ ...baseInput, topicId: 'f1' });
        const listed = listBankExercises({ ownerId: 'user_1' });
        const resolvedSec = listed.find(e => e.id === secEx.id);
        const resolvedField = listed.find(e => e.id === fieldEx.id);

        expect(resolvedSec?.topic?.section?.title).toBe('Quadratics');
        expect(resolvedSec?.topic?.paragraph).toBeUndefined();
        expect(resolvedField?.topic?.subject?.title).toBe('Algebra');
        expect(resolvedField?.topic?.chapter).toBeUndefined();
    });

    it('merges tags without case-insensitive duplicates and lists all bank tags', () => {
        expect(mergeTags(['SOS', ' Άλγεβρα '], ['sos', 'Πανελλαδικές', ''])).toEqual([
            'SOS',
            'Άλγεβρα',
            'Πανελλαδικές',
        ]);

        saveBankExercise({ ...baseInput, tags: ['SOS', 'Επαναληπτική'] });
        saveBankExercise({ ...baseInput, tags: ['sos', 'Άλγεβρα'], isPublic: true });

        expect(getAllBankTags()).toEqual(['Άλγεβρα', 'Επαναληπτική', 'sos']);
    });

    it('persists custom tags and aggregates summaries across exercises and library', () => {
        addCustomTags(['SOS', 'sos', 'Επανάληψη']);
        expect(getCustomTags()).toEqual(['Επανάληψη', 'SOS']);

        saveBankExercise({ ...baseInput, tags: ['SOS', 'Άλγεβρα'] });
        localStorage.setItem(
            'edutex-library',
            JSON.stringify([
                {
                    id: 'lib-1',
                    title: 'Exam 1',
                    tags: ['SOS'],
                    questions: [{ id: 'q1', tags: ['Άλγεβρα'] }],
                },
            ])
        );

        const summaries = getTagSummaries();
        const sos = summaries.find(s => s.name === 'SOS');
        const rep = summaries.find(s => s.name === 'Επανάληψη');
        const alg = summaries.find(s => s.name === 'Άλγεβρα');

        expect(sos).toMatchObject({ exerciseCount: 1, libraryCount: 1, isCustom: true });
        expect(rep).toMatchObject({ exerciseCount: 0, libraryCount: 0, isCustom: true });
        expect(alg).toMatchObject({ exerciseCount: 1, libraryCount: 1, isCustom: false });
    });

    it('renames and deletes tags across custom registry, exercises, and library', () => {
        addCustomTags(['Παλιά']);
        const ex = saveBankExercise({ ...baseInput, tags: ['Παλιά', 'Κοινή'] });
        localStorage.setItem(
            'edutex-library',
            JSON.stringify([
                {
                    id: 'lib-1',
                    title: 'Exam 1',
                    tags: ['Παλιά'],
                    questions: [{ id: 'q1', tags: ['Παλιά'] }],
                },
            ])
        );

        const renameResult = renameBankTag('Παλιά', 'Νέα');
        expect(renameResult).toEqual({ updatedExercises: 1, updatedLibraryItems: 1 });
        expect(getCustomTags()).toEqual(['Νέα']);
        expect(getAllBankExercises().find(e => e.id === ex.id)?.tags).toEqual(['Νέα', 'Κοινή']);

        const libAfterRename = JSON.parse(localStorage.getItem('edutex-library') || '[]');
        expect(libAfterRename[0].tags).toEqual(['Νέα']);
        expect(libAfterRename[0].questions[0].tags).toEqual(['Νέα']);

        const deleteResult = deleteBankTag('Νέα');
        expect(deleteResult).toEqual({ updatedExercises: 1, updatedLibraryItems: 1 });
        expect(getCustomTags()).toEqual([]);
        expect(getAllBankExercises().find(e => e.id === ex.id)?.tags).toEqual(['Κοινή']);

        const libAfterDelete = JSON.parse(localStorage.getItem('edutex-library') || '[]');
        expect(libAfterDelete[0].tags).toEqual([]);
        expect(libAfterDelete[0].questions[0].tags).toEqual([]);
    });
});
