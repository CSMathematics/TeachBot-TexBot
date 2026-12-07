import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search, Bot, FileText, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, Button, Input } from '../components/ui';
import AgentCard from '../components/AgentCard';
import AgentDetailDrawer from '../components/AgentDetailDrawer';
import TryAgentDialog from '../components/TryAgentDialog';
import { AgentDomain, AgentStatus, Agent, AgentCapability } from '../types';
import { AGENT_REGISTRY, getEducationAgents, getDocumentAgents } from '../services/agentRegistry';
import { checkBackendHealth, fetchAgentCatalog, AgentInfo } from '../services/agentApiService';
import { cn } from '../lib/utils';

type TabKey = 'education' | 'documents';

const AgentHub: React.FC = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<TabKey>('education');
    const [searchQuery, setSearchQuery] = useState('');
    const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
    const [liveStatuses, setLiveStatuses] = useState<Record<string, string>>({});

    // Drawer & Modal state
    const [drawerAgent, setDrawerAgent] = useState<AgentCapability | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [tryAgent, setTryAgent] = useState<AgentCapability | null>(null);
    const [tryOpen, setTryOpen] = useState(false);

    // Check backend health on mount
    useEffect(() => {
        checkBackendHealth().then(online => {
            setBackendOnline(online);
            if (online) {
                fetchAgentCatalog()
                    .then(agents => {
                        const statuses: Record<string, string> = {};
                        agents.forEach(a => { statuses[a.id] = a.status; });
                        setLiveStatuses(statuses);
                    })
                    .catch(() => { });
            }
        });
    }, []);

    const educationAgents = useMemo(() => getEducationAgents(), []);
    const documentAgents = useMemo(() => getDocumentAgents(), []);

    const currentAgents = activeTab === 'education' ? educationAgents : documentAgents;

    const filteredAgents = useMemo(() => {
        if (!searchQuery.trim()) return currentAgents;
        const q = searchQuery.toLowerCase();
        return currentAgents.filter(a =>
            a.name.toLowerCase().includes(q) ||
            a.nameEl.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q) ||
            a.descriptionEl.toLowerCase().includes(q)
        );
    }, [currentAgents, searchQuery]);

    const toDisplayAgent = (cap: typeof AGENT_REGISTRY[number]): Agent => ({
        id: cap.id,
        name: cap.name,
        role: cap.descriptionEl,
        description: cap.descriptionEl,
        status: liveStatuses[cap.id] === 'offline' ? AgentStatus.ERROR : AgentStatus.IDLE,
        icon: cap.icon,
        domain: cap.domain,
    });

    // Handle quick action: navigate to page or open Try Agent modal
    const handleQuickAction = useCallback((cap: AgentCapability) => {
        const qa = cap.quickAction;
        if (!qa) return;

        if (qa.route) {
            navigate(qa.route);
        } else if (qa.tryAgent) {
            setTryAgent(cap);
            setTryOpen(true);
        }
    }, [navigate]);

    // Handle view details → open drawer
    const handleViewDetails = useCallback((cap: AgentCapability) => {
        setDrawerAgent(cap);
        setDrawerOpen(true);
    }, []);

    // Close drawer
    const handleCloseDrawer = useCallback(() => {
        setDrawerOpen(false);
        setTimeout(() => setDrawerAgent(null), 300); // Wait for animation
    }, []);

    // Close try agent modal
    const handleCloseTry = useCallback(() => {
        setTryOpen(false);
        setTryAgent(null);
    }, []);

    return (
        <div className="p-8 max-w-[1600px] mx-auto space-y-8">
            {/* Header */}
            <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                    <h1 className="text-3xl font-medium tracking-tight">Agent Hub</h1>
                    <p className="text-muted-foreground mt-1">
                        19 agents για σύνταξη ασκήσεων, διαγωνισμάτων και εγγράφων LaTeX.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    {/* Backend Status */}
                    <div className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-md border border-border bg-card text-muted-foreground">
                        <div className={cn(
                            "w-2 h-2 rounded-full",
                            backendOnline === true && "bg-green-500",
                            backendOnline === false && "bg-yellow-500",
                            backendOnline === null && "bg-gray-400"
                        )} />
                        {backendOnline === true ? 'Τοπικός Server' : backendOnline === false ? 'Άμεσο API' : 'Έλεγχος...'}
                    </div>

                    <Button type="button" className="gap-2" onClick={() => navigate('/create')}>
                        <Zap size={16} aria-hidden="true" />
                        Νέο Διαγώνισμα
                    </Button>
                </div>
            </header>

            {/* Search + Tabs */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex bg-muted rounded-lg p-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab('education')}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors",
                            activeTab === 'education'
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        <Bot size={16} aria-hidden="true" />
                        Εκπαίδευση
                        <span className="ml-1 text-xs font-mono text-muted-foreground">
                            {educationAgents.length}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('documents')}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors",
                            activeTab === 'documents'
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        <FileText size={16} aria-hidden="true" />
                        Έγγραφα
                        <span className="ml-1 text-xs font-mono text-muted-foreground">
                            {documentAgents.length}
                        </span>
                    </button>
                </div>

                <div className="relative max-w-xs w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                        placeholder="Αναζήτηση"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9"
                    />
                </div>
            </div>

            {/* Agent Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4">
                {filteredAgents.map(cap => (
                    <AgentCard
                        key={cap.id}
                        agent={toDisplayAgent(cap)}
                        agentCapability={cap}
                        variant="full"
                        onQuickAction={() => handleQuickAction(cap)}
                        onViewDetails={() => handleViewDetails(cap)}
                    />
                ))}
            </div>

            {filteredAgents.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                    <Bot className="w-4 h-4 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">Κανένας agent δεν ταιριάζει στην αναζήτηση.</p>
                </div>
            )}

            {/* Info Card */}
            <Card>
                <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                        <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                            <Zap className="w-4 h-4" />
                        </div>
                        <div>
                            <h3 className="font-medium text-sm">Ροή συνεργασίας agents</h3>
                            <p className="text-xs text-muted-foreground mt-1 max-w-xl">
                                Ο Orchestrator αναγνωρίζει το αίτημα, το δρομολογεί στον κατάλληλο agent και εκτελεί ελέγχους ποιότητας πριν επιστρέψει το αποτέλεσμα.
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Detail Drawer (slide-over) */}
            <AgentDetailDrawer
                agent={drawerAgent}
                open={drawerOpen}
                onClose={handleCloseDrawer}
                onQuickAction={handleQuickAction}
            />

            {/* Try Agent Modal */}
            <TryAgentDialog
                agent={tryAgent}
                open={tryOpen}
                onClose={handleCloseTry}
            />
        </div>
    );
};

export default AgentHub;
