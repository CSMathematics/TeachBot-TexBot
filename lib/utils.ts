import { type ClassValue, clsx } from "clsx";
import type { Difficulty } from '../types';
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
/** Coerce generator/bookkeeping values into the canonical Difficulty labels. */
export function toDifficulty(value: unknown): Difficulty {
    if (typeof value === 'number') return value >= 5 ? 'Olympiad' : value >= 4 ? 'Hard' : value >= 2 ? 'Medium' : 'Easy';
    const v = String(value ?? '').trim().toLowerCase();
    if (v === 'olympiad' || v === 'advanced') return 'Olympiad';
    if (v === 'hard') return 'Hard';
    if (v === 'easy') return 'Easy';
    return 'Medium';
}

/** Coerce unknown metadata into a clean list of strings. */
export function toStringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : [];
}
