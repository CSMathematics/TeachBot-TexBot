/**
 * Symbol Database for the Math Symbol Sidebar
 * Contains categorized LaTeX symbols with their Unicode chars and LaTeX commands.
 */

export type SymbolCategory =
    | 'greek'
    | 'operators'
    | 'relations'
    | 'arrows'
    | 'delimiters'
    | 'misc';

export interface SymbolEntry {
    char: string;       // Unicode character to display
    cmd: string;        // LaTeX command to insert
}

export const SYMBOLS_DB: Record<SymbolCategory, SymbolEntry[]> = {
    greek: [
        { char: 'α', cmd: '\\alpha' }, { char: 'β', cmd: '\\beta' }, { char: 'γ', cmd: '\\gamma' },
        { char: 'δ', cmd: '\\delta' }, { char: 'ε', cmd: '\\epsilon' }, { char: 'ζ', cmd: '\\zeta' },
        { char: 'η', cmd: '\\eta' }, { char: 'θ', cmd: '\\theta' }, { char: 'ι', cmd: '\\iota' },
        { char: 'κ', cmd: '\\kappa' }, { char: 'λ', cmd: '\\lambda' }, { char: 'μ', cmd: '\\mu' },
        { char: 'ν', cmd: '\\nu' }, { char: 'ξ', cmd: '\\xi' }, { char: 'π', cmd: '\\pi' },
        { char: 'ρ', cmd: '\\rho' }, { char: 'σ', cmd: '\\sigma' }, { char: 'τ', cmd: '\\tau' },
        { char: 'υ', cmd: '\\upsilon' }, { char: 'φ', cmd: '\\phi' }, { char: 'χ', cmd: '\\chi' },
        { char: 'ψ', cmd: '\\psi' }, { char: 'ω', cmd: '\\omega' },
        { char: 'Γ', cmd: '\\Gamma' }, { char: 'Δ', cmd: '\\Delta' }, { char: 'Θ', cmd: '\\Theta' },
        { char: 'Λ', cmd: '\\Lambda' }, { char: 'Ξ', cmd: '\\Xi' }, { char: 'Π', cmd: '\\Pi' },
        { char: 'Σ', cmd: '\\Sigma' }, { char: 'Φ', cmd: '\\Phi' }, { char: 'Ψ', cmd: '\\Psi' },
        { char: 'Ω', cmd: '\\Omega' },
        { char: 'ϵ', cmd: '\\varepsilon' }, { char: 'ϑ', cmd: '\\vartheta' },
        { char: 'ϕ', cmd: '\\varphi' }, { char: 'ϱ', cmd: '\\varrho' },
    ],
    operators: [
        { char: '±', cmd: '\\pm' }, { char: '∓', cmd: '\\mp' }, { char: '×', cmd: '\\times' },
        { char: '÷', cmd: '\\div' }, { char: '·', cmd: '\\cdot' }, { char: '∗', cmd: '\\ast' },
        { char: '⊕', cmd: '\\oplus' }, { char: '⊗', cmd: '\\otimes' },
        { char: '∑', cmd: '\\sum' }, { char: '∏', cmd: '\\prod' }, { char: '∐', cmd: '\\coprod' },
        { char: '∫', cmd: '\\int' }, { char: '∬', cmd: '\\iint' }, { char: '∭', cmd: '\\iiint' },
        { char: '∮', cmd: '\\oint' },
        { char: '⋃', cmd: '\\bigcup' }, { char: '⋂', cmd: '\\bigcap' },
        { char: '∪', cmd: '\\cup' }, { char: '∩', cmd: '\\cap' },
        { char: '√', cmd: '\\sqrt{}' }, { char: '∞', cmd: '\\infty' },
        { char: '∂', cmd: '\\partial' }, { char: '∇', cmd: '\\nabla' },
    ],
    relations: [
        { char: '≤', cmd: '\\leq' }, { char: '≥', cmd: '\\geq' }, { char: '≠', cmd: '\\neq' },
        { char: '≈', cmd: '\\approx' }, { char: '≡', cmd: '\\equiv' }, { char: '∼', cmd: '\\sim' },
        { char: '≃', cmd: '\\simeq' }, { char: '≅', cmd: '\\cong' },
        { char: '∝', cmd: '\\propto' }, { char: '≺', cmd: '\\prec' }, { char: '≻', cmd: '\\succ' },
        { char: '⊂', cmd: '\\subset' }, { char: '⊃', cmd: '\\supset' },
        { char: '⊆', cmd: '\\subseteq' }, { char: '⊇', cmd: '\\supseteq' },
        { char: '∈', cmd: '\\in' }, { char: '∉', cmd: '\\notin' }, { char: '∋', cmd: '\\ni' },
        { char: '⊥', cmd: '\\perp' }, { char: '∥', cmd: '\\parallel' },
    ],
    arrows: [
        { char: '→', cmd: '\\rightarrow' }, { char: '←', cmd: '\\leftarrow' },
        { char: '↔', cmd: '\\leftrightarrow' },
        { char: '⇒', cmd: '\\Rightarrow' }, { char: '⇐', cmd: '\\Leftarrow' },
        { char: '⇔', cmd: '\\Leftrightarrow' },
        { char: '↦', cmd: '\\mapsto' }, { char: '↗', cmd: '\\nearrow' },
        { char: '↘', cmd: '\\searrow' }, { char: '↙', cmd: '\\swarrow' },
        { char: '↖', cmd: '\\nwarrow' },
        { char: '↑', cmd: '\\uparrow' }, { char: '↓', cmd: '\\downarrow' },
        { char: '⇑', cmd: '\\Uparrow' }, { char: '⇓', cmd: '\\Downarrow' },
        { char: '⟵', cmd: '\\longrightarrow' }, { char: '⟶', cmd: '\\longleftarrow' },
        { char: '⟹', cmd: '\\Longrightarrow' }, { char: '⟸', cmd: '\\Longleftarrow' },
    ],
    delimiters: [
        { char: '(', cmd: '\\left( \\right)' }, { char: '[', cmd: '\\left[ \\right]' },
        { char: '{', cmd: '\\left\\{ \\right\\}' },
        { char: '⟨', cmd: '\\langle' }, { char: '⟩', cmd: '\\rangle' },
        { char: '|', cmd: '\\left| \\right|' }, { char: '‖', cmd: '\\left\\| \\right\\|' },
        { char: '⌈', cmd: '\\lceil' }, { char: '⌉', cmd: '\\rceil' },
        { char: '⌊', cmd: '\\lfloor' }, { char: '⌋', cmd: '\\rfloor' },
    ],
    misc: [
        { char: '∀', cmd: '\\forall' }, { char: '∃', cmd: '\\exists' },
        { char: '¬', cmd: '\\neg' }, { char: '∧', cmd: '\\land' }, { char: '∨', cmd: '\\lor' },
        { char: '…', cmd: '\\ldots' }, { char: '⋯', cmd: '\\cdots' },
        { char: '⋮', cmd: '\\vdots' }, { char: '⋱', cmd: '\\ddots' },
        { char: '†', cmd: '\\dagger' }, { char: '‡', cmd: '\\ddagger' },
        { char: '★', cmd: '\\star' }, { char: '♠', cmd: '\\spadesuit' },
        { char: '♥', cmd: '\\heartsuit' }, { char: '♦', cmd: '\\diamondsuit' },
        { char: '♣', cmd: '\\clubsuit' },
        { char: 'ℵ', cmd: '\\aleph' }, { char: 'ℏ', cmd: '\\hbar' },
        { char: 'ℓ', cmd: '\\ell' }, { char: '℘', cmd: '\\wp' },
        { char: 'ℜ', cmd: '\\Re' }, { char: 'ℑ', cmd: '\\Im' },
        { char: '∅', cmd: '\\emptyset' }, { char: '∠', cmd: '\\angle' },
    ],
};

export const CATEGORY_LABELS: Record<SymbolCategory, string> = {
    greek: 'Greek Letters',
    operators: 'Operators',
    relations: 'Relations',
    arrows: 'Arrows',
    delimiters: 'Delimiters',
    misc: 'Miscellaneous',
};
