# Performance Ledger — EduTeX

Measure-first log per the performance-optimization workflow. **Baseline → Result**, one change at a time.
Re-measure with the same command before proposing a new experiment here.

## Primary metric
Perceived responsiveness: **time-to-first-paint (route shell)** for the frontend, **concurrent request
throughput (p95 latency under load)** for the Python agent backend.

## Kept

| Change | Baseline → Result | Verdict | Evidence |
|---|---|---|---|
| **Backend: run handlers in threadpool.** `EduTeX_Agents/api/main.py` had 21 `async def` handlers doing blocking I/O (urllib LLM calls, `subprocess` xelatex, `time.sleep` retries) on the event loop → one slow generation serialized *every* request. Changed `async def` → `def` so FastAPI runs them in the threadpool. | 4 concurrent 1s-stub requests: **4.12s → 1.02s** (4.0×) | kept | `bench_concurrency.py` method (stub agent sleeps 1s, 4 parallel POSTs to `/api/generate-exam`); 4.12s ≈ serialized, 1.02s ≈ ideal parallel. Single request latency unchanged. |
| **Dashboard: lazy-load recharts chart.** Extracted the weekly Activity chart to `components/dashboard/ActivityChart.tsx`, loaded via `React.lazy` + `Suspense`. Route shell no longer waits on the chart bundle. | Dashboard route chunk **424.23 KB** (119.70 gz) → **16.18 KB** (5.00 gz); recharts isolated in on-demand `ActivityChart-*.js` **408.55 KB** (115.15 gz) | kept | `npx vite build` chunk listing, before/after. |
| **geminiService: dynamic-import `@google/genai`.** The SDK (~292 KB) was in the eagerly-shared `geminiService` chunk despite only being needed on a direct Gemini call. Now `await import('@google/genai')` inside `getAi()`. | geminiService chunk **303.02 KB** (61.12 gz) → **14.23 KB** (5.11 gz); SDK isolated in on-demand `web-*.js` **291.54 KB** (57.33 gz) | kept | `npx vite build` chunk listing, before/after. |
| **index.html: non-render-blocking KaTeX CSS.** ~230 KB render-blocking `<link rel=stylesheet>` for math that is rendered by deferred JS anyway. Swapped to `media="print"`→`onload="this.media='all'"` + `<noscript>` fallback. | Removed ~230 KB from critical CSS path; first paint no longer blocks on it | kept (mechanism) | Verified in browser: stylesheet loads, swap completes, `.katex` font applies, `window.katex` available. **LCP delta not measurable on localhost (~3 ms fetch)** — keep only for the real-network critical path; re-check on throttled 4G before attributing an LCP number. |

## Test-gate repairs (not perf wins — pre-existing, fixed so the gate is meaningful)

| Item | Note |
|---|---|
| `services/geminiService.test.ts` stale assertion | `apiGenerateExam` is called with `{...params, provider, model}` (per-page model selection), but the test expected bare `params`. **Already failing at baseline**, unrelated to these changes. Fixed to `expect.objectContaining(dummyParams)`; behavior checks (backend path taken, Gemini fallback **not** used) unchanged. |
| `vitest.config.ts` exclude `.agent/**` | vitest was collecting an installed skill's `node:test` suites (`.agent/skills/unslop/test/*.mjs`), which vitest cannot bundle. Excluded — not project tests. |

**Suite: 54/54 pass, 0 failures** (baseline: 53 pass / 1 stale failure + 3 foreign files erroring).

## Considered, not done (no evidence it mattered)

- **Pagination / virtualization for `ExerciseBankView`** (renders the full filtered bank). Local-storage bank, no sample data showing a slow path. Revisit with a large bank + INP trace before changing.
- **`React.memo` sweep** on list rows. Skill rule: memoize only where a profile shows cost. Not profiled → not touched.
- **Deferring the Google Fonts stylesheet.** Small CSS; deferring risks FOUT/CLS on LCP text. Left render-blocking with existing `preconnect`.
- **`manualChunks` vendor splitting.** Route-level code splitting already in place; would move bytes without reducing any route's load.

## Budgets (current build, gzipped)
- Initial route (index): 99.67 KB gz JS + 19.68 KB gz CSS → within <200 KB JS / <50 KB CSS budgets.
- Every heavy bundle (recharts, @google/genai, pdfjs, mammoth, xyflow) is now **on-demand**, not on first paint.

## Re-measure commands
- Bundle: `npx vite build` (compare chunk sizes before/after).
- Backend concurrency: run the threadpool check — stub one agent method with `time.sleep(1)`, fire 4
  parallel `POST /api/generate-exam`, compare total wall time (≈4s = serialized/blocked, ≈1s = healthy).
