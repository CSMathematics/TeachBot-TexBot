import React, { useState, Suspense } from 'react';
import { HashRouter as Router, Routes, Route } from 'react-router-dom';
import { SettingsProvider } from './contexts/SettingsContext';
import { ToastProvider } from './components/Toast';
import Sidebar from './components/Sidebar';
import { Loader2 } from 'lucide-react';

// Lazy-loaded pages for route-level code splitting
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const ExamGenerator = React.lazy(() => import('./pages/ExamGenerator'));
const AgentHub = React.lazy(() => import('./pages/AgentHub'));
const WorksheetGenerator = React.lazy(() => import('./pages/WorksheetGenerator'));
const Library = React.lazy(() => import('./pages/Library'));
const Curriculum = React.lazy(() => import('./pages/Curriculum'));
const Settings = React.lazy(() => import('./pages/Settings'));
const FlowchartGenerator = React.lazy(() => import('./pages/FlowchartGenerator'));
const DocumentStudioLayout = React.lazy(() => import('./pages/DocumentStudioLayout'));
const DocumentStudioHome = React.lazy(() => import('./pages/DocumentStudioHome'));
const ExerciseCreator = React.lazy(() => import('./pages/ExerciseCreator'));
const ExerciseBank = React.lazy(() => import('./pages/ExerciseBank'));
const DocumentBuilder = React.lazy(() => import('./pages/DocumentBuilder'));
const SyllabusNew = React.lazy(() => import('./pages/SyllabusNew'));
const PresentationCreator = React.lazy(() => import('./pages/PresentationCreator'));
const FigureWizard = React.lazy(() => import('./pages/FigureWizard'));
const TableArchitect = React.lazy(() => import('./pages/TableArchitect'));
const BibliographyManager = React.lazy(() => import('./pages/BibliographyManager'));
const TemplateCurator = React.lazy(() => import('./pages/TemplateCurator'));
const SyllabusManager = React.lazy(() => import('./pages/SyllabusManager'));
const PgfplotsSpecialist = React.lazy(() => import('./pages/PgfplotsSpecialist'));

// Loading fallback
const PageLoader = () => (
  <div className="flex-1 flex items-center justify-center h-full">
    <Loader2 className="w-8 h-8 text-primary animate-spin" />
  </div>
);

function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <SettingsProvider>
      <ToastProvider>
        <Router>
          <div className="flex h-screen bg-background text-foreground overflow-hidden selection:bg-primary/20 selection:text-primary">
            <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-indigo-100/50 via-white to-white dark:from-background dark:via-background dark:to-background pointer-events-none" />
            <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <main className="flex-1 overflow-y-auto">
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/agents" element={<AgentHub />} />
                  <Route path="/create" element={<ExamGenerator />} />
                  <Route path="/worksheet" element={<WorksheetGenerator />} />
                  <Route path="/exercise-creator" element={<ExerciseCreator />} />
                  <Route path="/exercise-bank" element={<ExerciseBank />} />
                  <Route path="/library" element={<Library />} />
                  <Route path="/curriculum/new" element={<SyllabusNew />} />
                  <Route path="/curriculum/editor" element={<Curriculum />} />
                  <Route path="/curriculum" element={<SyllabusManager />} />
                  <Route path="/flowchart" element={<FlowchartGenerator />} />

                  {/* Document Studio Routes */}
                  <Route path="/studio" element={<DocumentStudioLayout />}>
                    <Route index element={<DocumentStudioHome />} />
                    <Route path="document" element={<DocumentBuilder />} />
                    <Route path="presentation" element={<PresentationCreator />} />
                    <Route path="figure" element={<FigureWizard />} />
                    <Route path="pgfplots" element={<PgfplotsSpecialist />} />
                    <Route path="table" element={<TableArchitect />} />
                    <Route path="bibliography" element={<BibliographyManager />} />
                    <Route path="template" element={<TemplateCurator />} />
                  </Route>

                  <Route path="/settings" element={<Settings />} />
                </Routes>
              </Suspense>
            </main>
          </div>
        </Router>
      </ToastProvider>
    </SettingsProvider>
  );
}

export default App;