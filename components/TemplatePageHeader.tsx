import React from 'react';
import { cn } from '../lib/utils';

/**
 * Per-template page headers for the interactive preview.
 * Each variant mirrors the corresponding \titlos layout of assets/latex/exam.cls:
 *  - classic:     centred branding lockup, rule, centred title block
 *  - modern:      side branding + banner label, centred title block
 *  - scientific:  title block under the SVG grid header (artwork lives in /templates/exam.svg)
 */

export interface TemplateHeaderProps {
  style: string;
  title: string;
  subtitle: string;
  info: string;
  todayLabel: string;
  studentName?: string;
  studentClass?: string;
  examDate?: string;
  mainColor: string;
  isWorksheet?: boolean;
}

/** Approximate rendered height per template header (used by the pagination math). */
export const TEMPLATE_HEADER_HEIGHTS: Record<string, number> = {
  classic: 440,
  modern: 360,
  scientific: 420,
};

const PLACEHOLDER_TITLE = 'Τίτλος Διαγωνίσματος';
const PLACEHOLDER_INFO = 'Πληροφορίες (Τάξη • Μάθημα)';

// ── Shared student fields row ─────────────────────────────────────────

const StudentField: React.FC<{ label: string; value?: string; placeholder: string }> = ({ label, value, placeholder }) => (
  <div className="flex flex-1 items-baseline gap-2 border-b border-dotted border-gray-800 pb-1">
    <span className="text-[11px] font-bold text-gray-600">{label}</span>
    <span className="flex-1 truncate text-right text-sm font-semibold text-gray-800">
      {value || <span className="opacity-60">{placeholder}</span>}
    </span>
  </div>
);

const StudentFieldsRow: React.FC<{ studentName?: string; studentClass?: string; examDate?: string; className?: string }> = ({
  studentName,
  studentClass,
  examDate,
  className,
}) => (
  <div className={cn('flex items-end gap-6', className)}>
    <StudentField label="Όνομα" value={studentName} placeholder="................................" />
    <StudentField label="Τμήμα" value={studentClass} placeholder="..........." />
    <StudentField label="Ημερομηνία" value={examDate} placeholder="..........." />
  </div>
);

// ── Classic: centred single column ────────────────────────────────────

const ClassicHeader: React.FC<TemplateHeaderProps> = ({ title, subtitle, info, todayLabel, mainColor, studentName, studentClass, examDate }) => (
  <div className="relative z-20 flex shrink-0 flex-col items-center px-14 pt-14 pb-2 text-center">
    {/* branding lockup */}
    <div className="flex items-center gap-3">
      <div
        className="flex h-10 w-10 items-center justify-center rounded font-bold text-white shadow-sm"
        style={{ backgroundColor: mainColor }}
      >
        Σ
      </div>
      <div className="text-left">
        <div className="text-[11px] tracking-wide text-gray-400">Εξετάσεις &amp; φυλλάδια σε LaTeX</div>
        <div className="text-3xl font-bold leading-tight" style={{ color: mainColor }}>EduTeX</div>
      </div>
    </div>

    <div className="mt-3 h-px w-[520px] bg-gray-300" />
    <div className="mt-2 text-sm text-gray-700">ΑΣΚΗΣΕΙΣ - ΠΡΟΒΛΗΜΑΤΑ</div>
    <div className="mt-1 text-sm font-bold text-gray-800">{todayLabel}</div>

    <div className="mt-3 text-xl font-bold uppercase tracking-wide text-gray-900">
      {title || <span className="opacity-30 italic normal-case">{PLACEHOLDER_TITLE}</span>}
    </div>
    {info && <div className="mt-0.5 text-3xl font-bold leading-tight" style={{ color: mainColor }}>{info}</div>}
    {subtitle && <div className="mt-0.5 text-lg font-bold uppercase text-gray-800">{subtitle}</div>}

    <StudentFieldsRow studentName={studentName} studentClass={studentClass} examDate={examDate} className="mt-5 w-full max-w-[560px]" />
  </div>
);

// ── Modern: side branding, centred title ──────────────────────────────

const ModernHeader: React.FC<TemplateHeaderProps> = ({ title, subtitle, info, todayLabel, mainColor, isWorksheet, studentName, studentClass, examDate }) => (
  <div className="relative z-20 shrink-0 px-14 pt-10 pb-2">
    <div className="flex items-start justify-between">
      <div className="flex items-start gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded font-bold text-white shadow-sm"
          style={{ backgroundColor: mainColor }}
        >
          Σ
        </div>
        <div>
          <div className="text-[11px] tracking-wide text-gray-400">Εξετάσεις &amp; φυλλάδια σε LaTeX</div>
          <div className="text-2xl font-bold leading-tight" style={{ color: mainColor }}>EduTeX</div>
        </div>
      </div>
      <div className="text-lg font-semibold tracking-[0.18em] text-gray-400">
        {isWorksheet ? 'ΦΥΛΛΑΔΙΟ ΑΣΚΗΣΕΩΝ' : 'ΔΙΑΓΩΝΙΣΜΑ'}
      </div>
    </div>

    <div className="mt-8 text-center">
      <div className="text-2xl font-semibold text-gray-900">
        {title || <span className="opacity-30 italic">{PLACEHOLDER_TITLE}</span>}
        {' – '}
        {info || <span className="opacity-30 italic">{PLACEHOLDER_INFO}</span>}
      </div>
      {subtitle && <div className="mt-1 text-lg text-gray-800">{subtitle}</div>}
      <div className="mt-1 text-base text-gray-700">{todayLabel}</div>
    </div>

    <StudentFieldsRow studentName={studentName} studentClass={studentClass} examDate={examDate} className="mt-5" />
  </div>
);

// ── Scientific: title block under the SVG grid header ─────────────────

const ScientificHeader: React.FC<TemplateHeaderProps> = ({ title, subtitle, info, todayLabel, isWorksheet, studentName, studentClass, examDate }) => (
  <div className="relative z-20 shrink-0 px-14 pt-32 pb-2">
    {/* left title block (mirrors \titlos: #1 title, #2 chapter, rule, label) */}
    <div className="max-w-[60%]">
      <div className="text-2xl font-bold leading-tight text-gray-900">
        {title || <span className="opacity-30 italic">{PLACEHOLDER_TITLE}</span>}
      </div>
      {info && <div className="mt-0.5 text-xl font-bold text-gray-600">{info}</div>}
      <div className="mt-1.5 h-px w-[265px] bg-gray-400" />
      <div className="mt-1.5 text-lg font-semibold text-gray-600">
        {isWorksheet ? 'Φυλλάδιο Ασκήσεων' : 'Διαγώνισμα'}
      </div>
      {subtitle && <div className="mt-1 text-base text-gray-700">{subtitle}</div>}
    </div>

    <div className="mt-3 text-center text-base text-gray-800">{todayLabel}</div>

    <StudentFieldsRow studentName={studentName} studentClass={studentClass} examDate={examDate} className="mt-4" />
  </div>
);

// ── Exported header switch ────────────────────────────────────────────

export const TemplatePageHeader: React.FC<TemplateHeaderProps> = ({ style, ...props }) => {
  if (style === 'classic') return <ClassicHeader style={style} {...props} />;
  if (style === 'modern') return <ModernHeader style={style} {...props} />;
  return <ScientificHeader style={style} {...props} />;
};

// ── Per-template page footer ──────────────────────────────────────────

interface TemplateFooterProps {
  style: string;
  pageIndex: number;
  totalPages: number;
}

export const TemplatePageFooter: React.FC<TemplateFooterProps> = ({ style, pageIndex, totalPages }) => {
  if (style === 'scientific') {
    // The SVG artwork already draws the trapezoid + corner marks; only the page number is added.
    return (
      <div className="pointer-events-none absolute bottom-0 left-0 z-10 flex h-16 w-full items-end justify-center pb-1">
        <span className="text-[11px] font-semibold text-white">{pageIndex}</span>
      </div>
    );
  }

  return (
    <div className="absolute bottom-0 left-0 z-10 flex h-16 w-full items-center justify-center border-t border-gray-100/50 bg-white">
      <span className="text-xs text-gray-400" style={{ fontFamily: 'serif' }}>Σελίδα {pageIndex} / {totalPages}</span>
    </div>
  );
};
