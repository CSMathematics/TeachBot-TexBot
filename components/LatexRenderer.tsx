import React, { useEffect, useRef } from 'react';

interface LatexRendererProps {
  latex: string;
  block?: boolean;
  className?: string;
}

declare global {
  interface Window {
    katex: any;
    renderMathInElement: any;
  }
}

const LatexRenderer: React.FC<LatexRendererProps> = ({ latex, block = false, className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Always show the raw text first so content is never silently dropped
    // when the KaTeX CDN scripts are unavailable (offline, blocked, tests).
    container.textContent = latex;

    if (window.renderMathInElement) {
      // Auto-render math in place (text + math delimiters)
      window.renderMathInElement(container, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false },
          { left: "\\[", right: "\\]", display: true }
        ],
        throwOnError: false
      });
    } else if (window.katex) {
      // Fallback for pure math strings if auto-render missing
      try {
        window.katex.render(latex, container, {
          throwOnError: false,
          displayMode: block,
          output: 'html',
        });
      } catch (error) {
        console.error('KaTeX rendering error:', error);
        container.textContent = latex;
      }
    }
  }, [latex, block]);

  return <div ref={containerRef} className={`${block ? 'my-2' : 'inline'} ${className}`} />;
};

export default LatexRenderer;