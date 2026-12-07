import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Exam, Question } from '../types';
import LatexRenderer from './LatexRenderer';
import { Edit3, Save, FileText, Loader2, Download, AlertTriangle, LayoutTemplate } from 'lucide-react';
import { cn } from '../lib/utils';
import { TEMPLATE_STYLES, TemplateConfig } from '../services/templateService';
import { generateLatexFromExam } from '../lib/latexGenerator';
import PreviewToolbar, { ViewMode, MIN_ZOOM, MAX_ZOOM } from './PreviewToolbar';
import { LatexMonacoEditor } from './LatexMonacoEditor';
import { TemplatePageHeader, TemplatePageFooter, TEMPLATE_HEADER_HEIGHTS } from './TemplatePageHeader';
import { Button, Input, Label, Textarea, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui";
import { TagInput } from './TagInput';

// ── Helpers ──────────────────────────────────────────────────────────

function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

// Print-safe ink for edit affordances on the white sheet (both themes)
const EDIT_INK = '#1d4ed8';

// ── Preview geometry (A4 sheet rendered at 96 DPI) ───────────────

const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;
const PREVIEW_PADDING = 32; // px — matches the preview area's p-8 padding

// ── Props ───────────────────────────────────────────────────────────

interface PdfPreviewProps {
  exam: Exam;
  onExamChange?: (exam: Exam) => void;
  templateConfig?: TemplateConfig;
  onConfigChange?: (config: TemplateConfig) => void;
  onSaveQuestion?: (q: Question, updateExisting?: boolean) => void;
  saveStatus?: 'saved' | 'dirty' | 'saving' | 'error';
  onSave?: () => void;
  className?: string;
}

const PdfPreview: React.FC<PdfPreviewProps> = ({
  exam,
  onExamChange,
  templateConfig,
  onConfigChange,
  onSaveQuestion,
  saveStatus = 'saved',
  onSave,
  className
}) => {
  const [solutionsMode, setSolutionsMode] = useState<'none' | 'inline' | 'separate'>(
    () => exam.templateConfig?.solutionsMode || templateConfig?.solutionsMode || 'none'
  );
  const [viewMode, setViewMode] = useState<'preview' | 'code' | 'pdf'>('preview');
  const [zoom, setZoom] = useState(0.65);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [latexCode, setLatexCode] = useState("");
  const [latexOverrideActive, setLatexOverrideActive] = useState(false);
  const lastExamIdRef = useRef<string | null>(null);
  const [paginatedQuestions, setPaginatedQuestions] = useState<Exam['questions'][]>([]);
  const [paginatedSolutions, setPaginatedSolutions] = useState<Exam['questions'][]>([]);

  // Compilation State
  const [isCompiling, setIsCompiling] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [compileError, setCompileError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const mainColor = templateConfig?.mainColor || '#1285cc';

  useEffect(() => {
    setSolutionsMode(exam.templateConfig?.solutionsMode || templateConfig?.solutionsMode || 'none');
  }, [exam.id, exam.templateConfig?.solutionsMode, templateConfig?.solutionsMode]);

  // Pagination Logic
  useEffect(() => {
    // Wait for render
    const timer = setTimeout(() => {
      const questions = exam.questions || [];
      if (questions.length === 0) {
        setPaginatedQuestions([]);
        setPaginatedSolutions([]);
        return;
      }

      const container = document.getElementById('measure-container');
      if (!container) return;

      const maxPageHeight = PAGE_HEIGHT;
      const headerHeight = TEMPLATE_HEADER_HEIGHTS[templateConfig?.style ?? 'scientific'] ?? 350; // header + padding
      const normalPadding = 150; // Top + Bottom padding for sub-pages
      const contentHeightPage1 = maxPageHeight - headerHeight;
      const contentHeightNext = maxPageHeight - normalPadding;

      // ── Question pages ──────────────────────────────────────────
      const questionItems = Array.from(container.querySelectorAll<HTMLElement>('.question-measure-item'));

      if (questionItems.length !== questions.length) {
        // If simple mismatch length, fallback to all in one
        setPaginatedQuestions([questions]);
      } else {
        const pages: Exam['questions'][] = [];
        let currentPage: Exam['questions'] = [];
        let currentHeight = 0;
        let isFirstPage = true;

        questions.forEach((q, i) => {
          const h = questionItems[i].offsetHeight + 24; // + gap
          const limit = isFirstPage ? contentHeightPage1 : contentHeightNext;

          if (currentHeight + h > limit && currentPage.length > 0) {
            pages.push(currentPage);
            currentPage = [];
            currentHeight = 0;
            isFirstPage = false;
          }

          currentPage.push(q);
          currentHeight += h;
        });

        if (currentPage.length > 0) pages.push(currentPage);
        setPaginatedQuestions(pages);
      }

      // ── Separate solutions pages (mirrors \newpage + \section*) ──
      const solutionQuestions = questions.filter((q) => q.solution);
      if (solutionsMode !== 'separate' || solutionQuestions.length === 0) {
        setPaginatedSolutions([]);
        return;
      }

      const solutionItems = Array.from(container.querySelectorAll<HTMLElement>('.solution-measure-item'));
      const headingItem = container.querySelector<HTMLElement>('.solution-heading-measure-item');

      if (solutionItems.length !== solutionQuestions.length) {
        // Measurement mismatch: keep the whole appendix on a single page
        setPaginatedSolutions([solutionQuestions]);
        return;
      }

      const headingHeight = headingItem ? headingItem.offsetHeight + 32 : 0; // + gap below heading
      const solPages: Exam['questions'][] = [];
      let currentSolPage: Exam['questions'] = [];
      let currentSolHeight = headingHeight; // heading occupies the first solutions page

      solutionQuestions.forEach((q, i) => {
        const h = solutionItems[i].offsetHeight + 32; // + gap (space-y-8)

        if (currentSolHeight + h > contentHeightNext && currentSolPage.length > 0) {
          solPages.push(currentSolPage);
          currentSolPage = [];
          currentSolHeight = 0;
        }

        currentSolPage.push(q);
        currentSolHeight += h;
      });

      if (currentSolPage.length > 0) solPages.push(currentSolPage);
      setPaginatedSolutions(solPages);

    }, 300); // Small delay to allow Latex to render

    return () => clearTimeout(timer);
  }, [exam.questions, solutionsMode, templateConfig]);

  useEffect(() => {
    const examChanged = lastExamIdRef.current !== exam.id;
    lastExamIdRef.current = exam.id;
    const override = exam.latexOverride;

    if (examChanged) {
      // New document: restore the user's manual source if one was persisted.
      if (override != null) {
        setLatexCode(override);
        setLatexOverrideActive(true);
      } else {
        setLatexCode(generateLatexFromExam(exam, { ...templateConfig!, mainColor, solutionsMode }));
        setLatexOverrideActive(false);
      }
      return;
    }

    if (override != null && override !== latexCode) {
      // Override was changed externally (e.g. reloaded from storage) — sync without regenerating.
      setLatexCode(override);
      setLatexOverrideActive(true);
      return;
    }

    if (override == null && latexOverrideActive) {
      // Override was removed externally — fall back to generated source.
      setLatexCode(generateLatexFromExam(exam, { ...templateConfig!, mainColor, solutionsMode }));
      setLatexOverrideActive(false);
      return;
    }

    if (override == null) {
      setLatexCode(generateLatexFromExam(exam, { ...templateConfig!, mainColor, solutionsMode }));
    }
    // While an override is active, structured-question/template changes never
    // silently overwrite the hand-edited source.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exam, templateConfig, mainColor, solutionsMode]);

  const handleLatexChange = (value: string) => {
    setLatexCode(value);
    setLatexOverrideActive(true);
    onExamChange?.({ ...exam, latexOverride: value });
  };

  const handleResetLatexToGenerated = () => {
    setLatexCode(generateLatexFromExam(exam, { ...templateConfig!, mainColor, solutionsMode }));
    setLatexOverrideActive(false);
    const { latexOverride: _removed, ...rest } = exam;
    onExamChange?.(rest as Exam);
  };

  // Compilation Handler
  const handleCompile = async () => {
    setIsCompiling(true);
    setCompileError(null);
    try {
      const response = await fetch('http://localhost:8000/api/compile-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latexCode }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Compilation failed');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      setPdfUrl(url);
      setViewMode('pdf');
    } catch (error) {
      console.error('Compilation error:', error);
      setCompileError(error instanceof Error ? error.message : 'An unknown error occurred');
    } finally {
      setIsCompiling(false);
    }
  };

  // Handlers
  const handleColorChange = (color: string) => {
    const config = { ...(templateConfig || { style: 'classic', mainColor }), mainColor: color };
    onConfigChange?.(config);
    updateExam({ templateConfig: config });
  };

  // Fit the scaled A4 sheets to the visible preview area
  const applyFitZoom = (mode: 'width' | 'page') => {
    const area = previewScrollRef.current;
    if (!area) return;
    const usableWidth = area.clientWidth - PREVIEW_PADDING * 2;
    if (usableWidth <= 0) return;
    const usableHeight = area.clientHeight - PREVIEW_PADDING * 2;
    const widthZoom = usableWidth / PAGE_WIDTH;
    const next = mode === 'width' || usableHeight <= 0
      ? widthZoom
      : Math.min(widthZoom, usableHeight / PAGE_HEIGHT);
    setZoom(Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next)) * 100) / 100);
  };

  const handleViewModeChange = (mode: ViewMode) => {
    if (mode === 'pdf') {
      if (pdfUrl) setViewMode('pdf');
      else handleCompile();
    } else {
      setViewMode(mode);
    }
  };

  const updateExam = (updates: Partial<Exam>) => {
    onExamChange?.({ ...exam, ...updates });
  };

  const updateQuestion = (id: string, newContent: string) => {
    const updatedQuestions = (exam.questions || []).map(q =>
      q.id === id ? { ...q, content: newContent } : q
    );
    updateExam({ questions: updatedQuestions });
  };

  // Derived fields
  const title = exam.title;
  const subtitle = exam.subtitle || '';
  const info = exam.headerInfo ?? `${exam.gradeLevel || ''} • ${exam.subject || ''} • ${new Date().toLocaleDateString('el-GR')}`;

  // Fetch SVG
  useEffect(() => {
    fetch(`/templates/exam.svg?t=${Date.now()}`)
      .then(res => res.text())
      .then(text => setSvgContent(text))
      .catch(err => console.error('Failed to load SVG template:', err));
  }, []);

  // Debounced color
  const debouncedColor = useDebounce(mainColor, 100);

  // Derived colors
  const darkColor = useMemo(() => {
    const r = parseInt(debouncedColor.slice(1, 3), 16);
    const g = parseInt(debouncedColor.slice(3, 5), 16);
    const b = parseInt(debouncedColor.slice(5, 7), 16);
    return `rgb(${Math.floor(r * 0.4)}, ${Math.floor(g * 0.4)}, ${Math.floor(b * 0.4)})`;
  }, [debouncedColor]);

  const colors = useMemo(() => {
    const r = parseInt(debouncedColor.slice(1, 3), 16);
    const g = parseInt(debouncedColor.slice(3, 5), 16);
    const b = parseInt(debouncedColor.slice(5, 7), 16);
    const darken = (factor: number) => {
      const r2 = Math.max(0, Math.floor(r * (1 - factor)));
      const g2 = Math.max(0, Math.floor(g * (1 - factor)));
      const b2 = Math.max(0, Math.floor(b * (1 - factor)));
      return `#${r2.toString(16).padStart(2, '0')}${g2.toString(16).padStart(2, '0')}${b2.toString(16).padStart(2, '0')}`;
    };
    return { d20: darken(0.2), d90: darken(0.9), d40: darken(0.4) };
  }, [debouncedColor]);

  const processedSvg = useMemo(() => {
    if (!svgContent) return null;
    return svgContent
      .replace(/#1285cc/gi, debouncedColor)
      .replace(/#1078b8/gi, colors.d20)
      .replace(/#062e47/gi, colors.d90)
      .replace(/#0e6aa3/gi, colors.d40);
  }, [svgContent, debouncedColor, colors]);

  const sectionLabel = "text-xs font-medium text-muted-foreground";
  const creationMetadata = exam.creationMetadata;
  const metadataDifficulty = creationMetadata?.difficulty ?? exam.difficulty;
  const examDifficultyLabel = metadataDifficulty < 33 ? 'Εύκολο' : metadataDifficulty < 66 ? 'Μέτριο' : 'Δύσκολο';
  const createdAtLabel = (() => {
    const date = new Date(exam.createdAt);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('el-GR', { day: 'numeric', month: 'short', year: 'numeric' });
  })();
  const templateName = TEMPLATE_STYLES.find(style => style.id === (exam.templateConfig?.style || templateConfig?.style));
  const creationOptionLabels = [
    creationMetadata?.options?.solutions ? 'Λύσεις' : null,
    creationMetadata?.options?.variants ? 'Παραλλαγές' : null,
    creationMetadata?.options?.rubric ? 'Κριτήρια βαθμολόγησης' : null,
    creationMetadata?.options?.hints ? 'Υποδείξεις' : null,
    creationMetadata?.options?.pitfalls ? 'Συνηθισμένα λάθη' : null,
    creationMetadata?.options?.multiMethod ? 'Πολλαπλές μέθοδοι' : null,
  ].filter(Boolean);

  return (
    <div className={cn("flex w-full h-full gap-6 min-h-0", className)}>

      {/* ── Left: Preview Area ────────────────────────────────────── */}
      <div className="flex-1 bg-muted/40 border border-border overflow-hidden relative flex flex-col">

        {/* Compact Toolbar above the preview */}
        <PreviewToolbar
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          zoom={zoom}
          onZoomChange={setZoom}
          onFitToWidth={() => applyFitZoom('width')}
          onFitToPage={() => applyFitZoom('page')}
          solutionsMode={solutionsMode}
          onSolutionsModeChange={(mode) => {
            setSolutionsMode(mode);
            const config = { ...(templateConfig || { style: 'classic', mainColor }), solutionsMode: mode };
            onConfigChange?.(config);
            updateExam({ templateConfig: config });
          }}
          isCompiling={isCompiling}
          onCompile={handleCompile}
          mainColor={mainColor}
          onColorChange={handleColorChange}
          onCopyCode={() => { void navigator.clipboard.writeText(latexCode); }}
          saveStatus={saveStatus}
          onSave={onSave}
          latexOverrideActive={latexOverrideActive}
          onResetLatex={handleResetLatexToGenerated}
        />

        <div
          ref={previewScrollRef}
          data-testid="preview-scroll-area"
          className={cn(
            "flex-1 min-h-0 flex group relative",
            viewMode === 'code' ? "overflow-hidden" : "overflow-auto p-8 justify-center"
          )}
        >

          {/* A4 Paper Pages */}
          {viewMode === 'preview' ? (
            <div className="flex flex-col gap-8 pb-10 items-center">
              {/* Hidden Measurement Container */}
              <div
                id="measure-container"
                className="absolute top-0 left-0 w-[794px] invisible pointer-events-none"
                style={{ visibility: 'hidden', height: 0, overflow: 'hidden' }}
              >
                {(exam.questions || []).map((q, idx) => (
                  <div key={`measure-${q.id || idx}`} className="p-2 -m-2 question-measure-item">
                    <div className="flex items-baseline gap-3 mb-2">
                      <div className="w-7 h-7" />
                    </div>
                    <div className="text-base leading-relaxed font-serif pl-10 pr-2 relative">
                      <LatexRenderer latex={q.content} />
                    </div>
                    {q.tags && <div className="mt-2" />}
                    {solutionsMode === 'inline' && q.solution && <div className="mt-4"><LatexRenderer latex={q.solution} /></div>}
                  </div>
                ))}

                {/* Separate-solutions measurement blocks (mirror the rendered appendix) */}
                {solutionsMode === 'separate' && (exam.questions || []).some((q) => q.solution) && (
                  <div className="solution-heading-measure-item pt-12">
                    <h2 className="text-2xl font-bold font-serif mb-8 text-center">&nbsp;</h2>
                  </div>
                )}
                {solutionsMode === 'separate' && (exam.questions || []).filter((q) => q.solution).map((q, idx) => (
                  <div key={`measure-sol-${q.id || idx}`} className="solution-measure-item">
                    <div className="flex items-center gap-2 mb-2 font-bold text-sm text-gray-600">
                      <span>&nbsp;</span>
                      <div className="h-px bg-gray-200 flex-1" />
                    </div>
                    <div className="text-sm font-serif leading-relaxed text-gray-800 pl-4 border-l-2 border-gray-100"><LatexRenderer latex={q.solution} /></div>
                  </div>
                ))}
              </div>

              {/* Render Pages */}
              {paginatedQuestions.map((pageQuestions, pageIdx) => (
                <div
                  key={pageIdx}
                  className="bg-white text-black shadow-xl transition-[transform,margin] duration-300 relative overflow-hidden shrink-0 flex flex-col"
                  style={{
                    width: `${PAGE_WIDTH}px`,
                    height: `${PAGE_HEIGHT}px`,
                    minHeight: `${PAGE_HEIGHT}px`,
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top center',
                    // Keep the layout footprint equal to the scaled sheet so fit-to-width/page
                    // don't leave phantom scrollbars or gaps between pages
                    marginInline: `${((PAGE_WIDTH * zoom) - PAGE_WIDTH) / 2}px`,
                    marginBottom: `${(PAGE_HEIGHT * zoom) - PAGE_HEIGHT}px`,
                  }}
                >
                  {/* SVG Background (scientific template artwork) */}
                  {processedSvg && (templateConfig?.style ?? 'scientific') === 'scientific' ? (
                    <div
                      className="absolute top-0 left-0 w-full h-[1123px] pointer-events-none z-0 [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: processedSvg }}
                    />
                  ) : null}

                  {/* Page 1 Header (per template) */}
                  {pageIdx === 0 && (
                    <TemplatePageHeader
                      style={templateConfig?.style ?? 'scientific'}
                      title={title}
                      subtitle={subtitle}
                      info={info}
                      todayLabel={new Date().toLocaleDateString('el-GR')}
                      studentName={exam.studentName}
                      studentClass={exam.studentClass}
                      examDate={exam.examDate}
                      mainColor={mainColor}
                      isWorksheet={exam.type === 'worksheet'}
                    />
                  )}

                  {/* Spacer for Page 1 Header or Top Margin for others */}
                  <div className={cn("shrink-0", pageIdx === 0 ? "h-16" : "h-24")} />

                  {/* Page Content */}
                  <div className="flex-1 px-14 pb-16 space-y-6">
                    {pageQuestions.map((paginatedQuestion, qIdx) => {
                      // Pagination keeps a snapshot of question objects. Always render the
                      // latest document value so controlled inputs don't revert on each keystroke.
                      const q = (exam.questions || []).find(question => question.id === paginatedQuestion.id) ?? paginatedQuestion;
                      const globalIdx = (exam.questions || []).findIndex(eq => eq.id === q.id);
                      return (
                        <div
                          key={q.id || globalIdx}
                          className={cn(
                            "relative break-inside-avoid group/q rounded-lg transition-colors",
                            editingQuestionId === q.id ? "ring-2 ring-[#1d4ed8] ring-offset-4 bg-[#1d4ed8]/5 p-2 -m-2 z-20" : "hover:bg-gray-50/50 p-2 -m-2 cursor-pointer"
                          )}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (editingQuestionId !== q.id) setEditingQuestionId(q.id);
                          }}
                        >
                          {/* Question Render */}
                          {editingQuestionId === q.id ? (
                            <div className="relative" onClick={e => e.stopPropagation()}>
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-medium" style={{ color: EDIT_INK }}>Επεξεργασία LaTeX</span>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="default"
                                  className="h-10 w-10"
                                  aria-label="Ολοκλήρωση επεξεργασίας άσκησης"
                                  title="Ολοκλήρωση επεξεργασίας άσκησης"
                                  onClick={(e) => { e.stopPropagation(); setEditingQuestionId(null); }}
                                >
                                  <Save className="h-4 w-4" aria-hidden="true" />
                                </Button>
                              </div>
                              <Textarea className="font-mono text-xs min-h-[100px] bg-white/80 border-gray-300 focus-visible:ring-[#1d4ed8] focus-visible:ring-offset-0" value={q.content} onChange={(e) => updateQuestion(q.id, e.target.value)} autoFocus />
                              <div className="mt-2"><LatexRenderer latex={q.content} /></div>
                              {onSaveQuestion && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {q.bankExerciseId && (
                                    <Button type="button" size="sm" variant="outline" onClick={() => onSaveQuestion(q, true)}>
                                      Ενημέρωση στην Τράπεζα
                                    </Button>
                                  )}
                                  <Button type="button" variant="default" onClick={() => onSaveQuestion(q, false)}>
                                    Αποθήκευση ως νέα άσκηση
                                  </Button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <>
                              <div className="flex items-baseline gap-3 mb-2">
                                <div className="flex items-center justify-center w-7 h-7 rounded text-white font-bold text-sm shrink-0 shadow-sm" style={{ backgroundColor: debouncedColor }}>
                                  {globalIdx + 1}
                                </div>
                                {q.points != null && <span className="ml-auto text-xs font-serif border border-gray-200 bg-white/80 rounded px-2 py-0.5 text-gray-500">{q.points} μονάδες</span>}
                              </div>
                              <div className="text-base leading-relaxed font-serif pl-10 pr-2 relative">
                                <LatexRenderer latex={q.content} />
                                <div className="absolute -left-6 top-0 flex flex-col gap-2 opacity-0 group-hover/q:opacity-100 transition-opacity">
                                  <Edit3 className="w-4 h-4 text-gray-400 hover:text-[#1d4ed8] cursor-pointer" onClick={() => setEditingQuestionId(q.id)} />
                                  {onSaveQuestion && !q.bankExerciseId && (
                                    <Save className="w-4 h-4 text-gray-400 hover:text-[#15803d] cursor-pointer" aria-label="Αποθήκευση άσκησης στην Τράπεζα" role="button" onClick={(e) => { e.stopPropagation(); onSaveQuestion(q, false); }} />
                                  )}
                                </div>
                              </div>
                              {q.tags && q.tags.length > 0 && (
                                <div className="flex gap-2 flex-wrap mt-2 pl-10 opacity-70">
                                  {q.tags.map(tag => <span key={tag} className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 font-serif">{tag}</span>)}
                                </div>
                              )}
                              {solutionsMode === 'inline' && q.solution && (
                                <div className="mt-4 ml-10 p-4 rounded-lg border-l-4 bg-gray-50/80" style={{ borderLeftColor: debouncedColor }}>
                                  <p className="text-xs font-bold mb-1 opacity-70" style={{ color: darkColor }}>ΛΥΣΗ</p>
                                  <div className="text-sm font-serif leading-relaxed text-gray-800"><LatexRenderer latex={q.solution} /></div>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}

                    {/* Solutions are rendered on their own pages below */}
                  </div>

                  {/* Page Footer (per template) */}
                  <TemplatePageFooter
                    style={templateConfig?.style ?? 'scientific'}
                    pageIndex={pageIdx + 1}
                    totalPages={paginatedQuestions.length + paginatedSolutions.length}
                  />
                </div>
              ))}

              {/* Separate Solutions Pages (mirrors the generator's \newpage + \section*) */}
              {paginatedSolutions.map((pageSolutions, solPageIdx) => (
                <div
                  key={`sol-page-${solPageIdx}`}
                  className="bg-white text-black shadow-xl transition-[transform,margin] duration-300 relative overflow-hidden shrink-0 flex flex-col"
                  style={{
                    width: `${PAGE_WIDTH}px`,
                    height: `${PAGE_HEIGHT}px`,
                    minHeight: `${PAGE_HEIGHT}px`,
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top center',
                    // Same footprint compensation as the question pages
                    marginInline: `${((PAGE_WIDTH * zoom) - PAGE_WIDTH) / 2}px`,
                    marginBottom: `${(PAGE_HEIGHT * zoom) - PAGE_HEIGHT}px`,
                  }}
                >
                  {/* SVG Background (scientific template artwork) */}
                  {processedSvg && (templateConfig?.style ?? 'scientific') === 'scientific' ? (
                    <div
                      className="absolute top-0 left-0 w-full h-[1123px] pointer-events-none z-0 [&>svg]:w-full [&>svg]:h-full"
                      dangerouslySetInnerHTML={{ __html: processedSvg }}
                    />
                  ) : null}

                  {/* Top Margin */}
                  <div className="shrink-0 h-24" />

                  {/* Solutions Content */}
                  <div className="flex-1 px-14 pb-16 space-y-8">
                    {solPageIdx === 0 && (
                      <div className="pt-12">
                        <h2 className="text-2xl font-bold font-serif mb-8 text-center" style={{ color: darkColor }}>Απαντήσεις & Λύσεις</h2>
                      </div>
                    )}
                    {pageSolutions.map((q) => {
                      const globalIdx = (exam.questions || []).indexOf(q);
                      return (
                        <div key={`sol-${q.id || globalIdx}`}>
                          <div className="flex items-center gap-2 mb-2 font-bold text-sm text-gray-600">
                            <span>Θέμα {globalIdx + 1}</span>
                            <div className="h-px bg-gray-200 flex-1" />
                          </div>
                          <div className="text-sm font-serif leading-relaxed text-gray-800 pl-4 border-l-2 border-gray-100"><LatexRenderer latex={q.solution} /></div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Page Footer (per template) */}
                  <TemplatePageFooter
                    style={templateConfig?.style ?? 'scientific'}
                    pageIndex={paginatedQuestions.length + solPageIdx + 1}
                    totalPages={paginatedQuestions.length + paginatedSolutions.length}
                  />
                </div>
              ))}

              {/* Empty State */}
              {paginatedQuestions.length === 0 && (
                <div
                  className="bg-white text-black shadow-xl relative overflow-hidden shrink-0 flex flex-col items-center justify-center p-12"
                  style={{
                    width: `${PAGE_WIDTH}px`,
                    height: `${PAGE_HEIGHT}px`,
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top center',
                    marginInline: `${((PAGE_WIDTH * zoom) - PAGE_WIDTH) / 2}px`,
                  }}
                >
                  <div className="text-center py-12 text-gray-400 font-serif">
                    Δεν βρέθηκαν ερωτήσεις.
                  </div>
                </div>
              )}
            </div>

          ) : viewMode === 'pdf' ? (
            <div className="w-full h-full bg-card border border-border rounded-lg overflow-hidden flex flex-col shadow-xl">
              <div className="flex items-center justify-between px-4 py-2 bg-muted/60 border-b border-border shrink-0">
                <span className="text-xs text-muted-foreground font-mono">
                  {pdfUrl ? 'document.pdf' : 'Μεταγλώττιση...'}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 gap-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => { if (pdfUrl) window.open(pdfUrl, '_blank') }}
                    disabled={!pdfUrl}
                  >
                    <Download size={16} /> Λήψη
                  </Button>
                </div>
              </div>

              {isCompiling && (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-4">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  <p className="text-sm">Μεταγλώττιση LaTeX σε PDF...</p>
                </div>
              )}

              {!isCompiling && pdfUrl && (
                <iframe src={pdfUrl} className="w-full h-full border-0 bg-white" title="Προεπισκόπηση PDF" />
              )}

              {!isCompiling && !pdfUrl && !compileError && (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-2">
                  <FileText className="w-4 h-4 opacity-60" />
                  <p className="text-sm">Δεν έχει μεταγλωττιστεί PDF ακόμα</p>
                  <Button variant="outline" size="sm" onClick={handleCompile}>Μεταγλώττιση τώρα</Button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex w-full h-full min-h-0 flex-col overflow-hidden bg-card text-foreground">
              <LatexMonacoEditor
                className="w-full flex-1"
                value={latexCode}
                onChange={handleLatexChange}
              />
            </div>
          )}
        </div>
      </div>

      {/* ── Right: Sidebar Controls ────────────────────────────────── */}
      <div className="w-80 bg-card border border-border flex flex-col overflow-hidden shrink-0 h-full min-h-0">
        <div className="p-4 border-b border-border">
          <h2 className="text-sm font-medium text-foreground">Ρυθμίσεις εγγράφου</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">

          {/* Document details */}
          <section className="space-y-3" aria-labelledby="document-details-heading">
            <div className="flex items-center justify-between gap-2">
              <h3 id="document-details-heading" className={sectionLabel}>Στοιχεία εγγράφου</h3>
              <span className="shrink-0 text-xs text-muted-foreground">{exam.type === 'worksheet' ? 'Φυλλάδιο' : 'Εξέταση'}</span>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <div className="min-w-0">
                <dt className="text-muted-foreground">Μάθημα / θέμα</dt>
                <dd className="mt-0.5 break-words font-medium text-foreground">{exam.subject || '—'}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground">Τάξη</dt>
                <dd className="mt-0.5 break-words font-medium text-foreground">{creationMetadata?.gradeLevel || exam.gradeLevel || '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Δυσκολία</dt>
                <dd className="mt-0.5 font-medium text-foreground">{examDifficultyLabel}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Διάρκεια</dt>
                <dd className="mt-0.5 font-medium text-foreground">{(creationMetadata?.durationMinutes ?? exam.durationMinutes) ? `${creationMetadata?.durationMinutes ?? exam.durationMinutes}΄` : '—'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Ασκήσεις</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-foreground">{exam.questions?.length || 0}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Δημιουργήθηκε</dt>
                <dd className="mt-0.5 font-medium text-foreground">{createdAtLabel}</dd>
              </div>
            </dl>

            {exam.subtitle && (
              <div className="text-xs">
                <span className="text-muted-foreground">Υπότιτλος</span>
                <p className="mt-0.5 break-words text-foreground">{exam.subtitle}</p>
              </div>
            )}

            {(exam.agents || []).length > 0 && (
              <div className="text-xs">
                <p className="text-muted-foreground">Βοηθοί</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {exam.agents!.map(agent => <span key={agent} className="max-w-full break-words rounded bg-secondary px-2 py-1 text-secondary-foreground">{agent}</span>)}
                </div>
              </div>
            )}

            <TagInput
              label="Ετικέτες εγγράφου"
              value={exam.tags || []}
              onChange={tags => updateExam({ tags })}
              placeholder="Προσθήκη ετικέτας…"
              helperText="Enter ή κόμμα για προσθήκη."
              compact
              className="z-10"
            />
          </section>

          {creationMetadata && (
            <>
              <div className="h-px bg-border" />
              <details className="space-y-3 rounded-lg border border-border bg-card p-3">
                <summary id="creation-details-heading" className="cursor-pointer list-none text-xs font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                  Κατά τη δημιουργία
                </summary>
                <dl className="mt-3 space-y-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
                  {creationMetadata.topic && (
                    <div>
                      <dt className="text-muted-foreground">Αρχικό θέμα</dt>
                      <dd className="mt-0.5 break-words font-medium text-foreground">{creationMetadata.topic}</dd>
                    </div>
                  )}
                  {creationMetadata.selectedTopics && creationMetadata.selectedTopics.length > 0 && (
                    <div>
                      <dt className="text-muted-foreground">Ενότητες</dt>
                      <dd className="mt-1 flex flex-wrap gap-1">
                        {creationMetadata.selectedTopics.map((item, index) => (
                          <span key={`${item.id || item.name}-${index}`} className="max-w-full rounded bg-secondary px-2 py-1 text-secondary-foreground">
                            <span className="break-words">{item.parentName ? `${item.parentName} · ` : ''}{item.name}</span>
                          </span>
                        ))}
                      </dd>
                    </div>
                  )}
                  {creationMetadata.generationMode && (
                    <div>
                      <dt className="text-muted-foreground">Λειτουργία</dt>
                      <dd className="mt-0.5 font-medium text-foreground">{creationMetadata.generationMode === 'remedial' ? 'Ενισχυτική' : creationMetadata.generationMode === 'practice' ? 'Εξάσκηση' : creationMetadata.generationMode === 'per-section' ? 'Ανά ενότητα' : creationMetadata.generationMode === 'per-question' ? 'Ανά ερώτηση' : 'Συνολικά'}</dd>
                    </div>
                  )}
                  {creationMetadata.questionCount != null && (
                    <div>
                      <dt className="text-muted-foreground">Αρχικά ζητούμενες ασκήσεις</dt>
                      <dd className="mt-0.5 font-medium tabular-nums text-foreground">{creationMetadata.questionCount}</dd>
                    </div>
                  )}
                  {creationMetadata.difficultyMode && (
                    <div>
                      <dt className="text-muted-foreground">Κατανομή δυσκολίας</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {creationMetadata.difficultyMode === 'advanced' && creationMetadata.difficultyDistribution
                          ? `Εύκολες ${creationMetadata.difficultyDistribution.easy}% · Μέτριες ${creationMetadata.difficultyDistribution.medium}% · Δύσκολες ${creationMetadata.difficultyDistribution.hard}%`
                          : 'Ισορροπημένη'}
                      </dd>
                    </div>
                  )}
                  {creationMetadata.exerciseTypes && creationMetadata.exerciseTypes.length > 0 && (
                    <div>
                      <dt className="text-muted-foreground">Τύποι ασκήσεων</dt>
                      <dd className="mt-0.5 break-words font-medium text-foreground">{creationMetadata.exerciseTypes.map(type => ({ theory: 'Θεωρία', application: 'Εφαρμογή', proof: 'Απόδειξη', 'true-false': 'Σωστό / Λάθος', matching: 'Αντιστοίχιση', mixed: 'Μικτός' })[type] || type).join(', ')}</dd>
                    </div>
                  )}
                  {creationOptionLabels.length > 0 && (
                    <div>
                      <dt className="text-muted-foreground">Επιλογές</dt>
                      <dd className="mt-1 flex flex-wrap gap-1">
                        {creationOptionLabels.map(label => <span key={label} className="rounded bg-secondary px-2 py-1 text-secondary-foreground">{label}</span>)}
                      </dd>
                    </div>
                  )}
                  {creationMetadata.examStyle && (
                    <div>
                      <dt className="text-muted-foreground">Ύφος διαγωνίσματος</dt>
                      <dd className="mt-0.5 font-medium text-foreground">{creationMetadata.examStyle === 'panhellenic' ? 'Πανελλαδικές' : 'Τυπικό'}</dd>
                    </div>
                  )}
                </dl>
              </details>
            </>
          )}

          <div className="h-px bg-border" />
          <details className="space-y-3 rounded-lg border border-border bg-card p-3">
            <summary id="template-details-heading" className="cursor-pointer list-none text-xs font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
              Πρότυπο εγγράφου
            </summary>
            <dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
              <div>
                <dt className="text-muted-foreground">Σχέδιο</dt>
                <dd className="mt-0.5 font-medium text-foreground">{templateName?.nameEl || templateName?.name || exam.templateConfig?.style || templateConfig?.style || 'Προεπιλογή'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Χρώμα</dt>
                <dd className="mt-1 flex items-center gap-2 font-medium text-foreground">
                  <span className="h-4 w-4 shrink-0 rounded-full border border-foreground/20" style={{ backgroundColor: exam.templateConfig?.mainColor || templateConfig?.mainColor || '#1285cc' }} aria-hidden="true" />
                  <span>{exam.templateConfig?.mainColor || templateConfig?.mainColor || '#1285cc'}</span>
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted-foreground">Εμφάνιση λύσεων</dt>
                <dd className="mt-0.5 font-medium text-foreground">{{ none: 'Καμία', inline: 'Ενσωματωμένες', separate: 'Ξεχωριστά' }[exam.templateConfig?.solutionsMode || templateConfig?.solutionsMode || 'none']}</dd>
              </div>
            </dl>
          </details>

          <div className="h-px bg-border" />
          {/* Appearance Section */}
          <div className="space-y-3">
            <Label className={sectionLabel}>Εμφάνιση</Label>

            {/* Template Selector */}
            <div className="space-y-2">
              <Label className="text-xs">Πρότυπο</Label>
              <div className="grid grid-cols-1 gap-2">
                {TEMPLATE_STYLES.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    aria-pressed={templateConfig?.style === style.id}
                    onClick={() => {
                      const config = { ...(templateConfig || { style: 'classic', mainColor }), style: style.id };
                      onConfigChange?.(config);
                      updateExam({ templateConfig: config });
                    }}
                    className={cn(
                      "flex items-center p-2 rounded-lg border text-left transition-colors",
                      templateConfig?.style === style.id ? "bg-accent border-foreground/20" : "hover:bg-accent/60 border-transparent hover:border-border"
                    )}
                  >
                    <div className="w-8 h-8 rounded bg-muted text-muted-foreground flex items-center justify-center shrink-0 mr-3">
                      <LayoutTemplate className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium">{style.nameEl || style.name}</div>
                      <div className="text-xs text-muted-foreground line-clamp-1">{style.descriptionEl || style.description}</div>
                    </div>
                    {templateConfig?.style === style.id && <div className="ml-auto w-2 h-2 rounded-full bg-primary shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* Text Content Section */}
          <div className="space-y-4">
            <Label className={sectionLabel}>Κεφαλίδα & στοιχεία</Label>

            <div className="space-y-2">
              <Label className="text-xs">Τίτλος</Label>
              <Input
                value={title}
                onChange={e => updateExam({ title: e.target.value })}
                placeholder="π.χ. Διαγώνισμα Άλγεβρας"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Υπότιτλος</Label>
              <Input
                value={subtitle}
                onChange={e => updateExam({ subtitle: e.target.value })}
                placeholder="π.χ. Κεφάλαιο 1 - Εξισώσεις"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Πληροφορίες (Τάξη • Μάθημα)</Label>
              <Input
                value={info}
                onChange={e => updateExam({ headerInfo: e.target.value })}
                placeholder="π.χ. Β' Λυκείου • Μαθηματικά"
              />
            </div>
          </div>

          <div className="h-px bg-border" />

          {/* Student Info Section */}
          <div className="space-y-4">
            <Label className={sectionLabel}>Στοιχεία μαθητή (προαιρετικά)</Label>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2 col-span-2">
                <Label className="text-xs">Ονοματεπώνυμο</Label>
                <Input
                  value={exam.studentName || ''}
                  onChange={e => updateExam({ studentName: e.target.value })}
                  placeholder="Κενό για συμπλήρωση"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Τμήμα</Label>
                <Input
                  value={exam.studentClass || ''}
                  onChange={e => updateExam({ studentClass: e.target.value })}
                  placeholder="Κενό"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Ημερομηνία</Label>
                <Input
                  value={exam.examDate || ''}
                  onChange={e => updateExam({ examDate: e.target.value })}
                  placeholder="Κενό"
                />
              </div>
            </div>
          </div>

        </div>
      </div>

      <Dialog open={!!compileError} onOpenChange={(open) => !open && setCompileError(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-4 h-4" />
              Αποτυχία μεταγλώττισης
            </DialogTitle>
            <DialogDescription>
              Ο μεταγλωττιστής LaTeX επέστρεψε σφάλμα. Ελέγξτε τον κώδικα.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 bg-muted text-destructive font-mono text-xs p-4 rounded-md overflow-auto max-h-[60vh] whitespace-pre-wrap">
            {compileError}
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
};

export default PdfPreview;