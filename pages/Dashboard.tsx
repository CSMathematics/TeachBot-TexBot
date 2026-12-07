import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { BookOpen, Plus, ArrowUpRight, FileText, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, Button, Badge } from '../components/ui';
import { AGENT_REGISTRY, getEducationAgents, getDocumentAgents } from '../services/agentRegistry';
import { checkBackendHealth, fetchAgentCatalog } from '../services/agentApiService';
import { getLibrary } from '../services/storageService';
import { getAllBankExercises } from '../services/exerciseBankStorage';
import { Exam } from '../types';
import { cn } from '../lib/utils';

// Lazy-loaded so the heavy recharts bundle doesn't block the dashboard shell
const ActivityChart = React.lazy(() => import('../components/dashboard/ActivityChart'));

// ─── Helpers ────────────────────────────────────────────────────────

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const calculateActivity = (items: Exam[]) => {
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d;
  });

  return last7Days.map(date => {
    const dayStr = date.toLocaleDateString('el-GR', { weekday: 'short' });
    const dateKey = toLocalDateKey(date);

    const dayItems = items.filter(item => {
      const parsed = new Date(item.createdAt);
      if (Number.isNaN(parsed.getTime())) return false;
      return toLocalDateKey(parsed) === dateKey;
    });

    return {
      name: dayStr,
      exams: dayItems.filter(i => (i.type || 'exam') === 'exam').length,
      worksheets: dayItems.filter(i => i.type === 'worksheet').length,
    };
  });
};

const calculateCoverage = (items: Exam[]) => {
  const months = 6;
  const today = new Date();
  const monthBuckets = Array.from({ length: months }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - (months - 1 - i), 1);
    return {
      label: d.toLocaleDateString('el-GR', { month: 'short' }),
      key: `${d.getFullYear()}-${d.getMonth()}`,
    };
  });

  const topicMap: Record<string, number[]> = {};

  items.forEach(item => {
    let topic = item.subject || 'Γενικά';
    if (item.tags && item.tags.length > 0) {
      topic = item.tags[0];
    }
    topic = topic.trim() || 'Χωρίς κατηγορία';

    if (!topicMap[topic]) {
      topicMap[topic] = new Array(months).fill(0);
    }

    const date = new Date(item.createdAt);
    if (Number.isNaN(date.getTime())) return;
    const itemKey = `${date.getFullYear()}-${date.getMonth()}`;
    const monthIndex = monthBuckets.findIndex(m => m.key === itemKey);
    if (monthIndex !== -1) {
      topicMap[topic][monthIndex]++;
    }
  });

  const rows = Object.entries(topicMap)
    .map(([topic, counts]) => ({
      topic,
      months: counts,
      total: counts.reduce((a, b) => a + b, 0),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  return {
    data: rows,
    labels: monthBuckets.map(m => m.label),
  };
};

function heatColor(value: number, max: number): string {
  if (value === 0) return 'bg-secondary/60';
  const intensity = value / max;
  if (intensity < 0.25) return 'bg-emerald-200 dark:bg-emerald-900/50';
  if (intensity < 0.5) return 'bg-emerald-300 dark:bg-emerald-800/70';
  if (intensity < 0.75) return 'bg-emerald-400 dark:bg-emerald-700/85';
  return 'bg-emerald-500 dark:bg-emerald-600';
}

// ─── Dashboard Component ────────────────────────────────────────────

const Dashboard: React.FC = () => {
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [agentStatuses, setAgentStatuses] = useState<Record<string, string>>({});
  const [items, setItems] = useState<Exam[]>([]);
  const [bankCount, setBankCount] = useState<number>(0);

  useEffect(() => {
    checkBackendHealth().then(online => {
      setBackendOnline(online);
      if (online) {
        fetchAgentCatalog()
          .then(agents => {
            const statuses: Record<string, string> = {};
            agents.forEach(a => { statuses[a.id] = a.status; });
            setAgentStatuses(statuses);
          })
          .catch(() => { });
      }
    });

    const loadItems = () => setItems(getLibrary());
    const loadBank = () => setBankCount(getAllBankExercises().length);

    loadItems();
    loadBank();
    window.addEventListener('library-updated', loadItems);
    window.addEventListener('exercise-bank-updated', loadBank);
    return () => {
      window.removeEventListener('library-updated', loadItems);
      window.removeEventListener('exercise-bank-updated', loadBank);
    };
  }, []);

  const educationAgents = useMemo(() => getEducationAgents(), []);
  const documentAgents = useMemo(() => getDocumentAgents(), []);
  const totalAgents = AGENT_REGISTRY.length;
  const onlineCount = Object.values(agentStatuses).filter(s => s === 'online').length;
  const onlineEducationCount = educationAgents.filter(a => agentStatuses[a.id] === 'online').length;
  const onlineDocumentCount = documentAgents.filter(a => agentStatuses[a.id] === 'online').length;

  const { examCount, worksheetCount, recentExamCount, recentWorksheetCount, totalQuestions } = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    let exams = 0;
    let worksheets = 0;
    let recentExams = 0;
    let recentWorksheets = 0;
    let questions = 0;

    items.forEach(item => {
      const isWorksheet = item.type === 'worksheet';
      const ts = new Date(item.createdAt).getTime();
      const isRecent = !Number.isNaN(ts) && ts >= thirtyDaysAgo;

      if (isWorksheet) {
        worksheets++;
        if (isRecent) recentWorksheets++;
      } else {
        exams++;
        if (isRecent) recentExams++;
      }
      questions += item.questions?.length || 0;
    });

    return {
      examCount: exams,
      worksheetCount: worksheets,
      recentExamCount: recentExams,
      recentWorksheetCount: recentWorksheets,
      totalQuestions: questions,
    };
  }, [items]);

  const recentCreations = useMemo(() => {
    return [...items]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
      .map(item => ({
        id: item.id,
        title: item.title,
        isWorksheet: item.type === 'worksheet',
        date: new Date(item.createdAt).toLocaleDateString('el-GR', { day: 'numeric', month: 'short', year: 'numeric' }),
        questions: item.questions?.length || 0,
        difficulty: item.difficulty < 33 ? 'Εύκολο' : item.difficulty < 66 ? 'Μέτριο' : 'Δύσκολο',
      }));
  }, [items]);

  const activityData = useMemo(() => calculateActivity(items), [items]);
  const hasWeeklyActivity = activityData.some(d => d.exams > 0 || d.worksheets > 0);

  const { data: coverageData, labels: monthLabels } = useMemo(() => calculateCoverage(items), [items]);
  const maxHeat = Math.max(...coverageData.flatMap(r => r.months), 1);

  const metrics = [
    {
      label: 'Διαγωνίσματα',
      value: String(examCount),
      sub: recentExamCount > 0 ? `${recentExamCount} τις τελευταίες 30 ημέρες` : 'Κανένα τις τελευταίες 30 ημέρες',
    },
    {
      label: 'Φυλλάδια',
      value: String(worksheetCount),
      sub: recentWorksheetCount > 0 ? `${recentWorksheetCount} τις τελευταίες 30 ημέρες` : 'Κανένα τις τελευταίες 30 ημέρες',
    },
    {
      label: 'Τράπεζα Ασκήσεων',
      value: String(bankCount),
      sub: `${totalQuestions} ερωτήσεις στα έγγραφα`,
    },
    {
      label: 'Σύνδεση AI',
      value: backendOnline === null ? 'Έλεγχος...' : backendOnline ? 'Τοπικός Server' : 'Άμεσο API',
      sub:
        backendOnline === null
          ? 'Έλεγχος διαθεσιμότητας server'
          : backendOnline
            ? `${onlineCount} από ${totalAgents} agents ενεργοί`
            : 'Χρήση ρυθμισμένου παρόχου AI',
    },
  ];

  return (
    <div className="p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl lg:text-3xl font-medium tracking-tight">Αρχική</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Σύνοψη βιβλιοθήκης, κατανομή ύλης και κατάσταση υπηρεσιών.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/worksheet">
            <Button variant="outline" className="gap-2">
              <FileText className="w-4 h-4" aria-hidden="true" />
              Νέο Φυλλάδιο
            </Button>
          </Link>
          <Link to="/create">
            <Button className="gap-2">
              <Plus className="w-4 h-4" aria-hidden="true" />
              Νέο Διαγώνισμα
            </Button>
          </Link>
        </div>
      </header>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map(stat => (
          <Card key={stat.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-medium font-mono tabular-nums">{stat.value}</div>
              <p className="text-xs text-muted-foreground mt-1">{stat.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Row 2: Activity Chart + Service Status Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-lg">Εβδομαδιαία Δραστηριότητα</CardTitle>
            <CardDescription>Διαγωνίσματα και φυλλάδια των τελευταίων 7 ημερών</CardDescription>
          </CardHeader>
          <CardContent className="pl-2">
            <div className="h-[300px] w-full">
              <Suspense fallback={<div className="h-[300px] w-full rounded-lg bg-muted/30 animate-pulse" aria-hidden="true" />}>
                <ActivityChart data={activityData} />
              </Suspense>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 pt-2 flex-wrap">
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="w-3 h-0.5 rounded-full bg-primary" aria-hidden="true" />
                  Διαγωνίσματα
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="w-3 h-0.5 rounded-full bg-muted-foreground" aria-hidden="true" />
                  Φυλλάδια
                </div>
              </div>
              {!hasWeeklyActivity && (
                <span className="text-xs text-muted-foreground">Καμία καταγραφή τις τελευταίες 7 ημέρες</span>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Service Status & Quick Links */}
        <Card className="lg:col-span-3 flex flex-col">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 gap-2">
            <div>
              <CardTitle className="text-lg">Περιβάλλον Εκτέλεσης</CardTitle>
              <CardDescription>Διαθεσιμότητα {totalAgents} εργαλείων AI</CardDescription>
            </div>
            <Link to="/agents">
              <Button variant="ghost" size="sm" className="text-xs gap-1 shrink-0">
                Κατάλογος <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 rounded-md border border-border bg-secondary/40">
                <span
                  aria-hidden="true"
                  className={cn(
                    'w-2.5 h-2.5 rounded-full shrink-0',
                    backendOnline === null
                      ? 'bg-muted-foreground'
                      : backendOnline
                        ? 'bg-emerald-500'
                        : 'bg-amber-500'
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {backendOnline === null
                      ? 'Έλεγχος σύνδεσης'
                      : backendOnline
                        ? 'Ενεργός τοπικός server Python'
                        : 'Λειτουργία browser (άμεσο API)'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {backendOnline === null
                      ? 'Γίνεται έλεγχος της διεπαφής backend.'
                      : backendOnline
                        ? `${onlineCount} από ${totalAgents} agents έτοιμοι για χρήση.`
                        : 'Ο τοπικός server δεν απαντά. Η παραγωγή εκτελείται απευθείας μέσω API.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-md border border-border bg-background">
                  <p className="text-xs text-muted-foreground">Εκπαιδευτικά εργαλεία</p>
                  <p className="text-lg font-medium tabular-nums mt-0.5">
                    {backendOnline ? `${onlineEducationCount}/${educationAgents.length}` : educationAgents.length}
                  </p>
                </div>
                <div className="p-3 rounded-md border border-border bg-background">
                  <p className="text-xs text-muted-foreground">Έγγραφα LaTeX</p>
                  <p className="text-lg font-medium tabular-nums mt-0.5">
                    {backendOnline ? `${onlineDocumentCount}/${documentAgents.length}` : documentAgents.length}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-border space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Συντομεύσεις</p>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/exercise-creator"
                  className="flex items-center gap-2 p-2.5 rounded-md border border-border text-xs font-medium hover:bg-accent transition-colors"
                >
                  <Layers className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                  <span className="truncate">Νέα Άσκηση</span>
                </Link>
                <Link
                  to="/studio"
                  className="flex items-center gap-2 p-2.5 rounded-md border border-border text-xs font-medium hover:bg-accent transition-colors"
                >
                  <FileText className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
                  <span className="truncate">Doc Studio</span>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Syllabus Coverage Table + Recent Creations */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-6">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-lg">Κάλυψη Ύλης</CardTitle>
            <CardDescription>Πλήθος εγγράφων ανά θεματική ενότητα τους τελευταίους 6 μήνες</CardDescription>
          </CardHeader>
          <CardContent>
            {coverageData.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground border border-dashed border-border rounded-md">
                Δεν υπάρχουν αποθηκευμένα έγγραφα για εμφάνιση κατανομής.
              </div>
            ) : (
              <>
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Κατανομή εγγράφων ανά θεματική ενότητα και μήνα"
                  className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
                >
                  <table className="w-full border-collapse">
                    <caption className="sr-only">
                      Πλήθος εγγράφων ανά θεματική ενότητα τους τελευταίους 6 μήνες
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col" className="text-left text-xs font-medium text-muted-foreground pb-3 pr-4 min-w-[140px]">
                          Θέμα
                        </th>
                        {monthLabels.map(m => (
                          <th key={m} scope="col" className="text-center text-xs font-medium text-muted-foreground pb-3 w-12">
                            {m}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {coverageData.map(row => (
                        <tr key={row.topic}>
                          <th scope="row" className="text-left text-xs font-medium py-1 pr-4 truncate max-w-[160px]" title={row.topic}>
                            {row.topic}
                          </th>
                          {row.months.map((val, ci) => (
                            <td key={monthLabels[ci]} className="p-1">
                              <div
                                className={cn(
                                  'w-10 h-8 mx-auto rounded flex items-center justify-center text-xs font-medium tabular-nums',
                                  heatColor(val, maxHeat),
                                  val > 0 ? 'text-emerald-950 dark:text-emerald-50' : 'text-muted-foreground/60'
                                )}
                                title={`${row.topic}: ${val} έγγραφα (${monthLabels[ci]})`}
                              >
                                {val > 0 ? val : '-'}
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Legend */}
                <div className="flex items-center gap-3 mt-4 pt-3 border-t border-border flex-wrap text-xs text-muted-foreground">
                  <span>Λιγότερα</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-4 h-4 rounded bg-secondary/60 inline-block" aria-hidden="true" />
                      0
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-4 h-4 rounded bg-emerald-200 dark:bg-emerald-900/50 inline-block" aria-hidden="true" />
                      1-25%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-4 h-4 rounded bg-emerald-300 dark:bg-emerald-800/70 inline-block" aria-hidden="true" />
                      26-50%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-4 h-4 rounded bg-emerald-400 dark:bg-emerald-700/85 inline-block" aria-hidden="true" />
                      51-75%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-4 h-4 rounded bg-emerald-500 dark:bg-emerald-600 inline-block" aria-hidden="true" />
                      76-100%
                    </span>
                  </div>
                  <span>Περισσότερα</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Recent Creations */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-start justify-between space-y-0 gap-2">
            <div>
              <CardTitle className="text-lg">Πρόσφατα</CardTitle>
              <CardDescription>Τελευταία αποθηκευμένα αρχεία</CardDescription>
            </div>
            <Link to="/library">
              <Button variant="ghost" size="sm" className="text-xs gap-1 shrink-0">
                Βιβλιοθήκη <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recentCreations.length === 0 ? (
              <div className="text-center py-10 space-y-3 border border-dashed border-border rounded-md px-4">
                <p className="text-sm text-muted-foreground">Δεν υπάρχουν αποθηκευμένα διαγωνίσματα ή φυλλάδια.</p>
                <Link to="/create" className="inline-block">
                  <Button variant="outline" size="sm">Δημιουργία πρώτου διαγωνίσματος</Button>
                </Link>
              </div>
            ) : (
              <ul className="space-y-2">
                {recentCreations.map(item => (
                  <li key={item.id}>
                    <Link
                      to={`/library?id=${encodeURIComponent(item.id)}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-md border border-border bg-background hover:bg-accent/50 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-md bg-secondary text-foreground flex items-center justify-center shrink-0">
                          {item.isWorksheet ? (
                            <FileText className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                          ) : (
                            <BookOpen className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                            {item.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.date} · {item.questions} {item.questions === 1 ? 'ερώτηση' : 'ερωτήσεις'}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={
                          item.difficulty === 'Δύσκολο'
                            ? 'destructive'
                            : item.difficulty === 'Εύκολο'
                              ? 'secondary'
                              : 'outline'
                        }
                        className="shrink-0"
                      >
                        {item.difficulty}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
