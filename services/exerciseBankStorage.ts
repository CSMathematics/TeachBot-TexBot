import { getAllSyllabuses, getSyllabusTree } from './syllabusStorage';
import { Question } from '../types';
import { getLibrary } from './storageService';

// ─── Types ───────────────────────────────────────────────────────────

export interface BankExerciseTopic {
    title: string;
    subject?: { title: string };
    chapter?: { title: string };
    section?: { title: string };
    paragraph?: { title: string };
    curriculum?: { title: string };
}

export interface BankExercise {
    id: string;
    title: string;
    content: string;
    difficulty: number; // 1-5
    typeId: string | null;
    hasSolution: boolean;
    solution: string;
    description?: string;
    bibliography?: string;
    tags: string[];
    isPublic: boolean;
    ownerId: string;
    topicId: string | null;
    usageStatistics: number;
    createdAt: string;
    updatedAt: string;
    /** Denormalized topic path, resolved from the local syllabus trees on read */
    topic?: BankExerciseTopic;
}

export type BankExerciseInput = Omit<BankExercise, 'id' | 'usageStatistics' | 'createdAt' | 'updatedAt' | 'topic'> & { id?: string };

const BANK_STORAGE_KEY = 'edutex-exercise-bank';
const CUSTOM_TAGS_STORAGE_KEY = 'edutex-custom-tags';
const LIBRARY_STORAGE_KEY = 'edutex-library';

const notifyUpdate = () => {
    window.dispatchEvent(new Event('exercise-bank-updated'));
};

const notifyLibraryUpdate = () => {
    window.dispatchEvent(new Event('library-updated'));
};

// ─── Topic resolution ────────────────────────────────────────────────

/** Find a node by Id across all local syllabus trees and build its topic path. */
function resolveTopic(topicId: string | null): BankExerciseTopic | undefined {
    if (!topicId) return undefined;
    for (const syllabus of getAllSyllabuses()) {
        const tree = getSyllabusTree(syllabus.id);
        for (const field of tree) {
            for (const chapter of field.chapters || []) {
                for (const section of chapter.sections || []) {
                    if (section.Id === topicId) {
                        return {
                            title: section.Name,
                            subject: { title: field.Name },
                            chapter: { title: chapter.Name },
                            section: { title: section.Name },
                            curriculum: { title: syllabus.gradeLevel || syllabus.name },
                        };
                    }
                    for (const paragraph of section.paragraphs || []) {
                        if (paragraph.Id === topicId) {
                            return {
                                title: paragraph.Name,
                                subject: { title: field.Name },
                                chapter: { title: chapter.Name },
                                section: { title: section.Name },
                                paragraph: { title: paragraph.Name },
                                curriculum: { title: syllabus.gradeLevel || syllabus.name },
                            };
                        }
                    }
                }
                if (chapter.Id === topicId) {
                    return {
                        title: chapter.Name,
                        subject: { title: field.Name },
                        chapter: { title: chapter.Name },
                        curriculum: { title: syllabus.gradeLevel || syllabus.name },
                    };
                }
            }
            if (field.Id === topicId) {
                return {
                    title: field.Name,
                    subject: { title: field.Name },
                    curriculum: { title: syllabus.gradeLevel || syllabus.name },
                };
            }
        }
    }
    return undefined;
}

// ─── CRUD ────────────────────────────────────────────────────────────

export const getAllBankExercises = (): BankExercise[] => {
    try {
        const data = localStorage.getItem(BANK_STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('Failed to load exercise bank:', error);
        return [];
    }
};

export const listBankExercises = (filter: { ownerId?: string; isPublic?: boolean } = {}): BankExercise[] => {
    return getAllBankExercises()
        .filter(ex => {
            if (filter.isPublic !== undefined && ex.isPublic !== filter.isPublic) return false;
            if (filter.ownerId !== undefined && ex.ownerId !== filter.ownerId) return false;
            return true;
        })
        .map(ex => ({ ...ex, topic: resolveTopic(ex.topicId) }));
};

export const saveBankExercise = (input: BankExerciseInput): BankExercise => {
    const existing = getAllBankExercises();
    const now = new Date().toISOString();
    let exercise: BankExercise;

    const index = input.id ? existing.findIndex(e => e.id === input.id) : -1;
    if (index >= 0) {
        exercise = { ...existing[index], ...input, id: existing[index].id, updatedAt: now };
        existing[index] = exercise;
    } else {
        exercise = {
            ...input,
            id: input.id || crypto.randomUUID(),
            usageStatistics: 0,
            createdAt: now,
            updatedAt: now,
        };
        existing.unshift(exercise);
    }

    try {
        localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(existing));
        notifyUpdate();
    } catch (error) {
        console.error('Failed to save exercise to bank:', error);
        throw new Error('Αποτυχία αποθήκευσης στην τράπεζα (ο χώρος αποθήκευσης μπορεί να είναι γεμάτος).');
    }
    return exercise;
};

/** Update an existing linked bank exercise from an edited document question; never creates a record. */
export const updateBankExerciseFromQuestion = (id: string, question: Question): BankExercise => {
    const existing = getAllBankExercises().find(exercise => exercise.id === id);
    if (!existing) throw new Error('Η άσκηση δεν βρέθηκε πλέον στην Τράπεζα. Αποθηκεύστε την ως νέα άσκηση.');

    const difficulty = question.difficulty === 'Easy' ? 1 : question.difficulty === 'Medium' ? 3 : 5;
    return saveBankExercise({
        id: existing.id,
        title: existing.title,
        content: question.content,
        difficulty,
        typeId: existing.typeId,
        hasSolution: !!question.solution,
        solution: question.solution || '',
        description: existing.description,
        bibliography: existing.bibliography,
        tags: question.tags || [],
        isPublic: existing.isPublic,
        ownerId: existing.ownerId,
        topicId: existing.topicId,
    });
};

export const recordBankExerciseUsage = (id: string): void => {
    const existing = getAllBankExercises();
    const index = existing.findIndex(e => e.id === id);
    if (index < 0) return;
    existing[index] = { ...existing[index], usageStatistics: (existing[index].usageStatistics || 0) + 1 };
    try {
        localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(existing));
    } catch (error) {
        console.error('Failed to record exercise usage:', error);
    }
};

export const deleteBankExercise = (id: string): void => {
    const updated = getAllBankExercises().filter(e => e.id !== id);
    localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(updated));
    notifyUpdate();
};

const tagCollator = new Intl.Collator('el', { numeric: true, sensitivity: 'base' });

/** Merge and deduplicate tag lists (case-insensitive deduplication preserving first casing). */
export const mergeTags = (...tagLists: (string[] | undefined | null)[]): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const list of tagLists) {
        if (!Array.isArray(list)) continue;
        for (const raw of list) {
            if (typeof raw !== 'string') continue;
            const trimmed = raw.trim();
            if (!trimmed) continue;
            const key = trimmed.toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                result.push(trimmed);
            }
        }
    }
    return result;
};

/** Return all unique tags currently available (custom registry + all bank exercises). */
export const getAllBankTags = (): string[] => {
    const allExerciseTags = getAllBankExercises().flatMap(ex => ex.tags || []);
    return mergeTags(getCustomTags(), allExerciseTags).sort((a, b) => tagCollator.compare(a, b));
};

export interface BankTagSummary {
    name: string;
    exerciseCount: number;
    libraryCount: number;
    isCustom: boolean;
}

/** Read the user's persistent custom tag dictionary. */
export const getCustomTags = (): string[] => {
    try {
        const data = localStorage.getItem(CUSTOM_TAGS_STORAGE_KEY);
        const parsed = data ? JSON.parse(data) : [];
        return Array.isArray(parsed) ? mergeTags(parsed) : [];
    } catch (error) {
        console.error('Failed to load custom tags:', error);
        return [];
    }
};

const saveCustomTagsList = (tags: string[]): string[] => {
    const cleaned = mergeTags(tags).sort((a, b) => tagCollator.compare(a, b));
    localStorage.setItem(CUSTOM_TAGS_STORAGE_KEY, JSON.stringify(cleaned));
    return cleaned;
};

/** Add one or more custom tags to the persistent tag registry. */
export const addCustomTags = (rawTags: string[]): string[] => {
    const current = getCustomTags();
    const updated = saveCustomTagsList([...current, ...rawTags]);
    notifyUpdate();
    return updated;
};

/** Summarize every tag across the custom registry, Exercise Bank, and Library. */
export const getTagSummaries = (): BankTagSummary[] => {
    const customTags = getCustomTags();
    const customSet = new Set(customTags.map(t => t.toLowerCase()));
    const map = new Map<string, BankTagSummary>();

    const ensureEntry = (raw: string) => {
        const trimmed = raw.trim();
        if (!trimmed) return null;
        const key = trimmed.toLowerCase();
        let entry = map.get(key);
        if (!entry) {
            entry = {
                name: trimmed,
                exerciseCount: 0,
                libraryCount: 0,
                isCustom: customSet.has(key),
            };
            map.set(key, entry);
        }
        return entry;
    };

    for (const tag of customTags) {
        ensureEntry(tag);
    }

    for (const ex of getAllBankExercises()) {
        const seenInEx = new Set<string>();
        for (const tag of ex.tags || []) {
            const key = String(tag).trim().toLowerCase();
            if (!key || seenInEx.has(key)) continue;
            seenInEx.add(key);
            const entry = ensureEntry(String(tag));
            if (entry) entry.exerciseCount += 1;
        }
    }

    for (const item of getLibrary()) {
        const seenInItem = new Set<string>();
        const allItemTags = [
            ...(item.tags || []),
            ...(item.questions || []).flatMap(q => q.tags || []),
        ];
        for (const tag of allItemTags) {
            const key = String(tag).trim().toLowerCase();
            if (!key || seenInItem.has(key)) continue;
            seenInItem.add(key);
            const entry = ensureEntry(String(tag));
            if (entry) entry.libraryCount += 1;
        }
    }

    return Array.from(map.values()).sort((a, b) => tagCollator.compare(a.name, b.name));
};

function updateTagList(
    tags: string[] | undefined,
    oldKey: string,
    replacement: string | null
): { next: string[]; changed: boolean } {
    if (!Array.isArray(tags) || tags.length === 0) {
        return { next: tags || [], changed: false };
    }
    let changed = false;
    const mapped: string[] = [];
    for (const raw of tags) {
        const trimmed = typeof raw === 'string' ? raw.trim() : '';
        if (!trimmed) continue;
        if (trimmed.toLowerCase() === oldKey) {
            changed = true;
            if (replacement) mapped.push(replacement);
        } else {
            mapped.push(trimmed);
        }
    }
    const deduped = mergeTags(mapped);
    return { next: deduped, changed };
}

/** Rename (or merge) a tag across the custom registry, Exercise Bank, and Library. */
export const renameBankTag = (
    oldName: string,
    newName: string
): { updatedExercises: number; updatedLibraryItems: number } => {
    const oldKey = oldName.trim().toLowerCase();
    const nextName = newName.trim();
    if (!oldKey || !nextName) {
        return { updatedExercises: 0, updatedLibraryItems: 0 };
    }

    // Update custom tag dictionary
    const custom = getCustomTags();
    const customRes = updateTagList(custom, oldKey, nextName);
    if (customRes.changed) {
        saveCustomTagsList(customRes.next);
    }

    // Update Exercise Bank exercises
    const exercises = getAllBankExercises();
    let updatedExercises = 0;
    const nextExercises = exercises.map(ex => {
        const res = updateTagList(ex.tags, oldKey, nextName);
        if (!res.changed) return ex;
        updatedExercises += 1;
        return { ...ex, tags: res.next, updatedAt: new Date().toISOString() };
    });
    if (updatedExercises > 0) {
        localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(nextExercises));
    }

    // Update Library exams & questions
    const library = getLibrary();
    let updatedLibraryItems = 0;
    const nextLibrary = library.map(item => {
        const itemTagRes = updateTagList(item.tags, oldKey, nextName);
        let qChanged = false;
        const nextQuestions = (item.questions || []).map(q => {
            const qRes = updateTagList(q.tags, oldKey, nextName);
            if (!qRes.changed) return q;
            qChanged = true;
            return { ...q, tags: qRes.next };
        });
        if (!itemTagRes.changed && !qChanged) return item;
        updatedLibraryItems += 1;
        return { ...item, tags: itemTagRes.next, questions: nextQuestions };
    });
    if (updatedLibraryItems > 0) {
        localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(nextLibrary));
        notifyLibraryUpdate();
    }

    notifyUpdate();
    return { updatedExercises, updatedLibraryItems };
};

/** Delete a tag from the custom registry, Exercise Bank, and Library. */
export const deleteBankTag = (
    tagName: string
): { updatedExercises: number; updatedLibraryItems: number } => {
    const targetKey = tagName.trim().toLowerCase();
    if (!targetKey) {
        return { updatedExercises: 0, updatedLibraryItems: 0 };
    }

    const custom = getCustomTags();
    const customRes = updateTagList(custom, targetKey, null);
    if (customRes.changed) {
        saveCustomTagsList(customRes.next);
    }

    const exercises = getAllBankExercises();
    let updatedExercises = 0;
    const nextExercises = exercises.map(ex => {
        const res = updateTagList(ex.tags, targetKey, null);
        if (!res.changed) return ex;
        updatedExercises += 1;
        return { ...ex, tags: res.next, updatedAt: new Date().toISOString() };
    });
    if (updatedExercises > 0) {
        localStorage.setItem(BANK_STORAGE_KEY, JSON.stringify(nextExercises));
    }

    const library = getLibrary();
    let updatedLibraryItems = 0;
    const nextLibrary = library.map(item => {
        const itemTagRes = updateTagList(item.tags, targetKey, null);
        let qChanged = false;
        const nextQuestions = (item.questions || []).map(q => {
            const qRes = updateTagList(q.tags, targetKey, null);
            if (!qRes.changed) return q;
            qChanged = true;
            return { ...q, tags: qRes.next };
        });
        if (!itemTagRes.changed && !qChanged) return item;
        updatedLibraryItems += 1;
        return { ...item, tags: itemTagRes.next, questions: nextQuestions };
    });
    if (updatedLibraryItems > 0) {
        localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(nextLibrary));
        notifyLibraryUpdate();
    }

    notifyUpdate();
    return { updatedExercises, updatedLibraryItems };
};
