/**
 * Template Service - Provides template metadata and preview info for the frontend.
 * Used by ExamGenerator / WorksheetGenerator for style selection.
 */

export interface TemplateStyle {
    id: string;
    name: string;
    nameEl: string;
    description: string;
    descriptionEl?: string;
    previewColor: string;
    image?: string;
    tags?: string[];
}

export interface TemplateConfig {
    style: string;
    mainColor: string;
    solutionsMode?: 'none' | 'inline' | 'separate';
}

// ── Available Styles ─────────────────────────────────────────────────

export const TEMPLATE_STYLES: TemplateStyle[] = [
    {
        id: 'classic',
        name: 'Classic',
        nameEl: 'Κλασικό',
        description: 'Centred single-column layout with EduTeX branding',
        descriptionEl: 'Μονή στήλη με κεντραρισμένη κεφαλίδα',
        previewColor: '#aa1212',
        image: '/templates/classic-preview.svg',
        tags: ['Μαθηματικά', 'Μονόστηλο'],
    },
    {
        id: 'modern',
        name: 'Modern',
        nameEl: 'Μοντέρνο',
        description: 'Two-column layout with side branding and social links',
        descriptionEl: 'Δύο στήλες με πλευρική επωνυμία',
        previewColor: '#1285cc',
        image: '/templates/modern-preview.svg',
        tags: ['Δίστηλο', 'Κεφαλίδα'],
    },
    {
        id: 'scientific',
        name: 'Scientific',
        nameEl: 'Επιστημονικό',
        description: 'Grid header with math formulas, decorative squares, two-column body',
        descriptionEl: 'Κεφαλίδα σε πλέγμα με μαθηματικούς τύπους και δίστηλο σώμα',
        previewColor: '#1285cc',
        image: '/templates/scientific-preview.svg',
        tags: ['Ακαδημαϊκό', 'Πλέγμα'],
    },
];

// ── Default Config ───────────────────────────────────────────────────

export const DEFAULT_TEMPLATE_CONFIG: TemplateConfig = {
    style: 'scientific',
    mainColor: '#1285cc',
    solutionsMode: 'none',
};

// ── Preset Colors ────────────────────────────────────────────────────

export const PRESET_COLORS = [
    { name: 'Μπλε', hex: '#1285cc' },
    { name: 'Κόκκινο', hex: '#aa1212' },
    { name: 'Πετρόλ', hex: '#0094a8' },
    { name: 'Μωβ', hex: '#6b21a8' },
    { name: 'Πράσινο', hex: '#15803d' },
    { name: 'Πορτοκαλί', hex: '#c2410c' },
    { name: 'Σκούρο Μπλε', hex: '#1e3a5f' },
    { name: 'Βυσσινί', hex: '#be123c' },
];

// ── Helper ───────────────────────────────────────────────────────────

export function getStyleById(id: string): TemplateStyle | undefined {
    return TEMPLATE_STYLES.find(s => s.id === id);
}

export function getStyleLabel(id: string): string {
    return getStyleById(id)?.nameEl ?? id;
}
