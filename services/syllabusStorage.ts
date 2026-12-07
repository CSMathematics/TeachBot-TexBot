import { Syllabus } from '../types';

const SYLLABUS_STORAGE_KEY = 'edutex-syllabuses';
const SYLLABUS_TREE_STORAGE_KEY = 'edutex-syllabus-trees';

// Helper to dispatch event for reactivity
const notifyUpdate = () => {
    window.dispatchEvent(new Event('syllabus-updated'));
};

export const saveSyllabus = (syllabus: Syllabus): void => {
    try {
        const existing = getAllSyllabuses();
        const index = existing.findIndex(e => e.id === syllabus.id);

        if (index >= 0) {
            existing[index] = syllabus; // Update
        } else {
            existing.unshift(syllabus); // Add new to top
        }

        localStorage.setItem(SYLLABUS_STORAGE_KEY, JSON.stringify(existing));
        notifyUpdate();
    } catch (error) {
        console.error('Failed to save syllabus:', error);
    }
};

export const getAllSyllabuses = (): Syllabus[] => {
    try {
        const data = localStorage.getItem(SYLLABUS_STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    } catch (error) {
        console.error('Failed to load syllabuses:', error);
        return [];
    }
};

export const deleteSyllabus = (id: string): void => {
    try {
        const existing = getAllSyllabuses();
        const updated = existing.filter(e => e.id !== id);
        localStorage.setItem(SYLLABUS_STORAGE_KEY, JSON.stringify(updated));
        // Also delete the tree
        localStorage.removeItem(`${SYLLABUS_TREE_STORAGE_KEY}-${id}`);
        notifyUpdate();
    } catch (error) {
        console.error('Failed to delete syllabus:', error);
    }
};

export const getSyllabus = (id: string): Syllabus | undefined => {
    return getAllSyllabuses().find(e => e.id === id);
};

export const duplicateSyllabus = (id: string): void => {
    const syllabus = getSyllabus(id);
    if (syllabus) {
        const newSyllabus = {
            ...syllabus,
            id: `copy-${Date.now()}`,
            name: `${syllabus.name} (Copy)`,
            createdAt: new Date().toISOString()
        };
        saveSyllabus(newSyllabus);
    }
};

// ─── Tree Storage ────────────────────────────────────────────────────

export const saveSyllabusTree = (syllabusId: string, tree: any[]): void => {
    try {
        localStorage.setItem(`${SYLLABUS_TREE_STORAGE_KEY}-${syllabusId}`, JSON.stringify(tree));
    } catch (error) {
        console.error('Failed to save syllabus tree:', error);
    }
};

/**
 * Normalize a stored tree to the canonical shape used by the UI:
 * fields → chapters → sections → paragraphs.
 * Older/imported trees use a generic `children` array at every level;
 * map it by depth and drop it so consumers see a single consistent shape.
 * Derived totals (totalChapters/totalSections/totalParagraphs) are recomputed
 * here on every read so counts never go stale after edits.
 */
function normalizeTree(nodes: any[]): any[] {
    return (nodes || []).map((field: any) => {
        const { children: fieldChildren, ...fieldRest } = field;
        const rawChapters = field.chapters ?? fieldChildren ?? [];
        const chapters = rawChapters.map((chapter: any) => {
            const { children: chapterChildren, ...chapterRest } = chapter;
            const rawSections = chapter.sections ?? chapterChildren ?? [];
            const sections = rawSections.map((section: any) => {
                const { children: sectionChildren, ...sectionRest } = section;
                return {
                    ...sectionRest,
                    paragraphs: section.paragraphs ?? sectionChildren ?? [],
                };
            });
            return {
                ...chapterRest,
                sections,
                totalParagraphs: sections.reduce((s: number, sec: any) => s + (sec.paragraphs?.length || 0), 0),
            };
        });
        return {
            ...fieldRest,
            chapters,
            totalChapters: chapters.length,
            totalSections: chapters.reduce((s: number, c: any) => s + (c.sections?.length || 0), 0),
            totalParagraphs: chapters.reduce((s: number, c: any) => s + (c.totalParagraphs || 0), 0),
        };
    });
}

export const getSyllabusTree = (syllabusId: string): any[] => {
    try {
        const data = localStorage.getItem(`${SYLLABUS_TREE_STORAGE_KEY}-${syllabusId}`);
        return data ? normalizeTree(JSON.parse(data)) : [];
    } catch (error) {
        console.error('Failed to load syllabus tree:', error);
        return [];
    }
};

// ─── Node queries ────────────────────────────────────────────────────

/** Depth-first walk over a canonical tree (with `children` fallback). */
function* walkTree(nodes: any[]): Generator<any> {
    for (const node of nodes || []) {
        yield node;
        yield* walkTree(node.chapters ?? node.sections ?? node.paragraphs ?? node.children ?? []);
    }
}

/** Prerequisites recorded on the selected nodes, read from local trees. */
export const getNodePrerequisites = (nodeIds: string[]): { id: string; title: string; prerequisites: string }[] => {
    const wanted = new Set(nodeIds);
    const seen = new Set<string>();
    const results: { id: string; title: string; prerequisites: string }[] = [];
    for (const syllabus of getAllSyllabuses()) {
        for (const node of walkTree(getSyllabusTree(syllabus.id))) {
            if (wanted.has(node.Id) && !seen.has(node.Id) && node.prerequisites && String(node.prerequisites).trim()) {
                seen.add(node.Id);
                results.push({ id: node.Id, title: node.Name, prerequisites: String(node.prerequisites).trim() });
            }
        }
    }
    return results;
};

// ─── Import ──────────────────────────────────────────────────────────

export interface ImportedSyllabusData {
    name: string;
    type: 'PERSONAL' | 'ORGANIZATION';
    description?: string | null;
    tree: any[];
}

export const importSyllabus = async (data: ImportedSyllabusData, ownerId: string): Promise<Syllabus> => {
    const newSyllabus: Syllabus = {
        id: crypto.randomUUID(),
        name: data.name,
        type: data.type,
        description: data.description || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ownerId: ownerId,
        orgId: data.type === 'ORGANIZATION' ? ownerId : null,
    };

    saveSyllabus(newSyllabus);
    saveSyllabusTree(newSyllabus.id, data.tree);

    return newSyllabus;
};