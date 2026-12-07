import React, { useEffect, useId, useRef, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  ChevronDown,
  Code,
  Eye,
  EyeOff,
  FileText,
  Files,
  ListChecks,
  Loader2,
  MoveHorizontal,
  Play,
  RotateCcw,
  Copy,
  Save,
  AlertTriangle,
  Scaling,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './ui';
import { PRESET_COLORS } from '../services/templateService';

export type ViewMode = 'preview' | 'code' | 'pdf';
export type SolutionsMode = 'none' | 'inline' | 'separate';

/** Zoom limits shared by the zoom buttons and the fit-to-view actions */
export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 2.0;

interface PreviewToolbarProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  /** Fit the preview so the page width fills the visible area */
  onFitToWidth: () => void;
  /** Fit the preview so a whole page is visible */
  onFitToPage: () => void;
  solutionsMode: SolutionsMode;
  onSolutionsModeChange: (mode: SolutionsMode) => void;
  isCompiling: boolean;
  onCompile: () => void;
  mainColor: string;
  onColorChange: (color: string) => void;
  onCopyCode?: () => void;
  saveStatus?: 'saved' | 'dirty' | 'saving' | 'error';
  onSave?: () => void;
  latexOverrideActive?: boolean;
  onResetLatex?: () => void;
}

interface ToolbarButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tooltip?: string;
  active?: boolean;
  primary?: boolean;
}

const ToolbarButton = React.forwardRef<HTMLButtonElement, ToolbarButtonProps>(
  ({ label, tooltip, active, primary = false, className, children, ...props }, ref) => (
    <Button
      ref={ref}
      type="button"
      variant={primary ? 'default' : 'ghost'}
      size="icon"
      aria-label={label}
      aria-pressed={active}
      title={tooltip ?? label}
      className={cn(
        'h-8 w-8 shrink-0 rounded-md p-0',
        !primary && (active ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'),
        className
      )}
      {...props}
    >
      {children}
    </Button>
  )
);
ToolbarButton.displayName = 'ToolbarButton';

interface ToolbarPopoverProps {
  label: string;
  tooltip: string;
  trigger: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  role?: 'menu' | 'dialog';
  contentClassName?: string;
}

const ToolbarPopover: React.FC<ToolbarPopoverProps> = ({
  label,
  tooltip,
  trigger,
  children,
  role = 'menu',
  contentClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const contentId = useId();

  const close = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    if (role === 'menu') {
      const selectedItem = contentRef.current?.querySelector<HTMLElement>('[aria-checked="true"]');
      const firstItem = contentRef.current?.querySelector<HTMLElement>('[role="menuitemradio"]');
      (selectedItem ?? firstItem)?.focus();
    }

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, role]);

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (role !== 'menu' || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;

    const items: HTMLElement[] = Array.from(contentRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
    if (items.length === 0) return;

    event.preventDefault();
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? items.length - 1
        : event.key === 'ArrowDown'
          ? (currentIndex + 1 + items.length) % items.length
          : (currentIndex - 1 + items.length) % items.length;
    items[nextIndex]!.focus();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <ToolbarButton
        ref={triggerRef}
        label={label}
        tooltip={tooltip}
        aria-haspopup={role}
        aria-expanded={isOpen}
        aria-controls={isOpen ? contentId : undefined}
        onClick={() => setIsOpen(open => !open)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        {trigger}
        <ChevronDown className={cn('h-3 w-3 transition-transform', isOpen && 'rotate-180')} aria-hidden="true" />
      </ToolbarButton>

      {isOpen && (
        <div
          ref={contentRef}
          id={contentId}
          role={role}
          aria-label={label}
          onKeyDown={handleMenuKeyDown}
          className={cn(
            'absolute left-0 top-full z-50 mt-1 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg',
            contentClassName
          )}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
};

const Divider = () => <div className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />;

const VIEW_MODES: Array<{ value: ViewMode; label: string; icon: React.ElementType }> = [
  { value: 'preview', label: 'Διαδραστική προεπισκόπηση', icon: Eye },
  { value: 'code', label: 'Πηγαίος κώδικας LaTeX', icon: Code },
  { value: 'pdf', label: 'Μεταγλωττισμένο PDF', icon: FileText },
];

const SOLUTION_OPTIONS: Array<{ value: SolutionsMode; label: string; icon: React.ElementType }> = [
  { value: 'none', label: 'Καμία', icon: EyeOff },
  { value: 'inline', label: 'Ενσωματωμένες', icon: ListChecks },
  { value: 'separate', label: 'Ξεχωριστά', icon: Files },
];

const MENU_ITEM_CLASS = 'flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs text-foreground transition-colors hover:bg-accent focus-visible:bg-accent';

const PreviewToolbar: React.FC<PreviewToolbarProps> = ({
  viewMode,
  onViewModeChange,
  zoom,
  onZoomChange,
  onFitToWidth,
  onFitToPage,
  solutionsMode,
  onSolutionsModeChange,
  isCompiling,
  onCompile,
  mainColor,
  onColorChange,
  onCopyCode,
  saveStatus = 'saved',
  onSave,
  latexOverrideActive = false,
  onResetLatex,
}) => {
  const customColorId = useId();
  const activeSolution = SOLUTION_OPTIONS.find(option => option.value === solutionsMode) ?? SOLUTION_OPTIONS[0];
  const activeColorName = PRESET_COLORS.find(color => color.hex.toLowerCase() === mainColor.toLowerCase())?.name ?? 'Προσαρμοσμένο';
  const compileLabel = isCompiling ? 'Μεταγλώττιση...' : 'Μεταγλώττιση & προβολή PDF';
  // Zoom/fit only affect the rendered A4 sheets, not the code or PDF panes
  const zoomControlsEnabled = viewMode === 'preview';

  return (
    <div
      role="toolbar"
      aria-label="Εργαλεία προεπισκόπησης"
      className="z-30 flex min-h-11 shrink-0 flex-wrap items-center gap-1 border-b border-border bg-card px-2 py-1.5"
    >
      <div className="flex items-center gap-0.5 rounded-sm border border-border/60 bg-muted p-0.5" role="group" aria-label="Τρόπος προβολής">
        {VIEW_MODES.map(({ value, label, icon: Icon }) => (
          <ToolbarButton
            key={value}
            label={label}
            active={viewMode === value}
            onClick={() => onViewModeChange(value)}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </ToolbarButton>
        ))}
      </div>

      <Divider />

      <div className="flex items-center gap-0.5 rounded-sm border border-border/60 bg-muted/60 p-0.5" role="group" aria-label="Ζουμ και προσαρμογή προβολής">
        <ToolbarButton
          label="Σμίκρυνση"
          tooltip="Σμίκρυνση (−10%)"
          disabled={!zoomControlsEnabled || zoom <= MIN_ZOOM}
          onClick={() => onZoomChange(Math.max(MIN_ZOOM, zoom - 0.1))}
        >
          <ZoomOut className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <output
          className="w-10 text-center font-mono text-xs font-medium tabular-nums"
          aria-label="Επίπεδο ζουμ"
          aria-live="polite"
          title={`Ζουμ: ${Math.round(zoom * 100)}%`}
        >
          {Math.round(zoom * 100)}%
        </output>
        <ToolbarButton
          label="Μεγέθυνση"
          tooltip="Μεγέθυνση (+10%)"
          disabled={!zoomControlsEnabled || zoom >= MAX_ZOOM}
          onClick={() => onZoomChange(Math.min(MAX_ZOOM, zoom + 0.1))}
        >
          <ZoomIn className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>

        <Divider />

        <ToolbarButton
          label="Προσαρμογή στο πλάτος"
          tooltip="Προσαρμογή στο πλάτος της σελίδας"
          disabled={!zoomControlsEnabled}
          onClick={onFitToWidth}
        >
          <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="Προσαρμογή στη σελίδα"
          tooltip="Προσαρμογή σε ολόκληρη τη σελίδα"
          disabled={!zoomControlsEnabled}
          onClick={onFitToPage}
        >
          <Scaling className="h-4 w-4" aria-hidden="true" />
        </ToolbarButton>
      </div>

      <Divider />

      {viewMode === 'code' && (
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5" role="group" aria-label="Αποθήκευση και ενέργειες κώδικα">
          {latexOverrideActive && (
            <>
              <span className="flex items-center gap-1 text-xs text-warning" role="status">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Χειροκίνητες αλλαγές στον κώδικα</span>
              </span>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-8 w-8"
                aria-label="Επαναφορά σε αυτόματο κώδικα"
                title="Επαναφορά σε αυτόματο κώδικα"
                onClick={onResetLatex}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </Button>
            </>
          )}
          <ToolbarButton label="Αντιγραφή κώδικα LaTeX" onClick={onCopyCode}>
            <Copy className="h-4 w-4" aria-hidden="true" />
          </ToolbarButton>
          {onSave && (
            <>
              <span
                className={cn(
                  'flex items-center gap-1 text-xs',
                  saveStatus === 'error' ? 'text-destructive' : saveStatus === 'dirty' ? 'text-warning' : 'text-muted-foreground'
                )}
                role="status"
                aria-live="polite"
              >
                {saveStatus === 'saved' && <><Check className="h-3.5 w-3.5 text-success" aria-hidden="true" /><span className="hidden md:inline">Αποθηκεύτηκε</span></>}
                {saveStatus === 'dirty' && <><AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /><span className="hidden sm:inline">Μη αποθηκευμένες αλλαγές</span></>}
                {saveStatus === 'saving' && <><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /><span className="hidden sm:inline">Αποθήκευση…</span></>}
                {saveStatus === 'error' && <><AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /><span className="hidden sm:inline">Αποτυχία αποθήκευσης</span></>}
              </span>
              <ToolbarButton
                label="Αποθήκευση"
                tooltip="Αποθήκευση εγγράφου"
                primary={saveStatus === 'dirty' || saveStatus === 'error'}
                disabled={saveStatus === 'saved' || saveStatus === 'saving'}
                onClick={onSave}
              >
                <Save className="h-4 w-4" aria-hidden="true" />
              </ToolbarButton>
            </>
          )}
        </div>
      )}

      {viewMode !== 'code' && <>
      <ToolbarPopover
        label="Εμφάνιση λύσεων"
        tooltip={`Λύσεις: ${activeSolution.label}`}
        trigger={<BookOpenCheck className="h-4 w-4" aria-hidden="true" />}
        contentClassName="w-48"
      >
        {close => SOLUTION_OPTIONS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="menuitemradio"
            aria-label={label}
            aria-checked={solutionsMode === value}
            className={cn(MENU_ITEM_CLASS, solutionsMode === value && 'bg-accent')}
            onClick={() => {
              onSolutionsModeChange(value);
              close();
            }}
          >
            <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <span>{label}</span>
            {solutionsMode === value && <Check className="ml-auto h-4 w-4" aria-hidden="true" />}
          </button>
        ))}
      </ToolbarPopover>

      <ToolbarPopover
        label="Χρώμα εγγράφου"
        tooltip={`Χρώμα εγγράφου: ${activeColorName}`}
        role="dialog"
        trigger={(
          <span
            className="h-4 w-4 shrink-0 rounded-full border border-foreground/20"
            style={{ backgroundColor: mainColor }}
            aria-hidden="true"
          />
        )}
        contentClassName="w-56 p-2"
      >
        {close => (
          <>
            <div className="grid grid-cols-4 gap-1" role="group" aria-label="Έτοιμα χρώματα">
              {PRESET_COLORS.map(color => {
                const isSelected = color.hex.toLowerCase() === mainColor.toLowerCase();
                return (
                  <button
                    key={color.hex}
                    type="button"
                    aria-label={color.name}
                    aria-pressed={isSelected}
                    title={color.name}
                    className={cn(
                      'flex h-9 items-center justify-center rounded-md border transition-colors hover:bg-accent',
                      isSelected ? 'border-foreground/40 bg-accent' : 'border-transparent'
                    )}
                    onClick={() => {
                      onColorChange(color.hex);
                      close();
                    }}
                  >
                    <span
                      className="flex h-5 w-5 items-center justify-center rounded-full border border-foreground/15 text-white"
                      style={{ backgroundColor: color.hex }}
                      aria-hidden="true"
                    >
                      {isSelected && <Check className="h-3.5 w-3.5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 border-t border-border pt-2">
              <label htmlFor={customColorId} className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Προσαρμοσμένο χρώμα
              </label>
              <input
                id={customColorId}
                type="color"
                value={mainColor}
                onChange={event => onColorChange(event.target.value)}
                className="h-8 w-full cursor-pointer rounded-md border border-input bg-background p-1"
              />
            </div>
          </>
        )}
      </ToolbarPopover>

      </>}

      <div className={cn('flex-1', viewMode === 'code' ? 'min-w-2' : '')} />

      <ToolbarButton
        label={compileLabel}
        primary
        disabled={isCompiling}
        aria-busy={isCompiling}
        onClick={onCompile}
      >
        {isCompiling
          ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          : <Play className="h-4 w-4" aria-hidden="true" />}
      </ToolbarButton>
    </div>
  );
};

export default PreviewToolbar;
