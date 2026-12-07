import React, { useState } from 'react';
import { Button, Input, Card, CardHeader, CardTitle, CardContent } from '../components/ui';
import { GitBranch, Wand2, RefreshCw, ListOrdered } from 'lucide-react';
import { apiGenerateFlowchart } from '../services/agentApiService';
import ReactFlowChart from '../components/Flowchart/ReactFlowChart';
import 'katex/dist/katex.min.css';
import Latex from 'react-latex-next';
import { useSettings } from '../contexts/SettingsContext';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';
import { useToast } from '../components/Toast';

const FlowchartGenerator: React.FC = () => {
    const { getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();

    // Get effective model config for this page
    const modelConfig = getEffectiveModelConfig('/flowchart');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [topic, setTopic] = useState('');
    const [method, setMethod] = useState('');
    const [loading, setLoading] = useState(false);
    const [flowchartData, setFlowchartData] = useState<any>(null);

    const handleGenerate = async () => {
        if (!topic.trim()) return;
        setLoading(true);
        try {
            const result = await apiGenerateFlowchart({
                topic,
                depth: 2,
                method: method || undefined,
                model: modelOverride.model,
                provider: modelOverride.provider,
            });
            setFlowchartData(result);
        } catch (error) {
            console.error("Failed to generate flowchart:", error);
            toast("Αποτυχία δημιουργίας διαγράμματος ροής.", "error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-8 space-y-6 max-w-6xl mx-auto">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-primary/10 rounded-lg">
                    <GitBranch className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <div>
                    <h1 className="text-3xl font-medium tracking-tight">Διαγράμματα Ροής</h1>
                    <p className="text-muted-foreground text-sm mt-0.5">Δημιουργία διαγραμμάτων ροής για μεθόδους επίλυσης ασκήσεων.</p>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Νέο Διάγραμμα Ροής</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <Input
                            placeholder="Θέμα (π.χ. Παραγώγιση, Εύρεση Ορίων)"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            className="flex-1"
                            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                        />
                        <Input
                            placeholder="Μέθοδος (προαιρετικό, π.χ. Κανόνας αλυσίδας)"
                            value={method}
                            onChange={(e) => setMethod(e.target.value)}
                            className="flex-1"
                            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                        />
                        <ModelSelector
                            pagePath="/flowchart"
                            taskType={getTaskTypeFromPath('/flowchart')}
                            compact={true}
                        />
                        <Button type="button" onClick={handleGenerate} disabled={loading || !topic.trim()} className="min-w-[160px]">
                            {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="mr-2 h-4 w-4" aria-hidden="true" />}
                            {loading ? 'Δημιουργία...' : 'Δημιουργία'}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {flowchartData && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Flowchart Visualization */}
                    <Card className="lg:col-span-2 h-[600px] flex flex-col">
                        <CardHeader className="flex flex-row items-center justify-between border-b">
                            <CardTitle className="text-lg">{flowchartData.title || `Διάγραμμα ροής: ${topic}`}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex-1 p-0 bg-muted/20 relative">
                            {flowchartData.nodes && flowchartData.edges ? (
                                <ReactFlowChart
                                    initialNodes={flowchartData.nodes}
                                    initialEdges={flowchartData.edges}
                                />
                            ) : (
                                <div className="text-center p-12 text-muted-foreground flex flex-col items-center justify-center h-full">
                                    <GitBranch className="w-12 h-12 mx-auto mb-4 opacity-20" aria-hidden="true" />
                                    <p className="text-base font-medium">Δεν βρέθηκε διάγραμμα ροής</p>
                                    <pre className="mt-4 text-xs text-left bg-black/5 dark:bg-white/5 p-4 rounded overflow-auto max-w-lg mx-auto max-h-60">
                                        {JSON.stringify(flowchartData, null, 2)}
                                    </pre>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Steps Panel */}
                    <Card className="flex flex-col h-[600px]">
                        <CardHeader className="border-b">
                            <CardTitle className="text-lg flex items-center gap-2">
                                <ListOrdered className="w-4 h-4" />
                                Βήματα Επίλυσης
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="flex-1 p-4 space-y-3 overflow-y-auto">
                            {flowchartData.steps && flowchartData.steps.length > 0 ? (
                                flowchartData.steps.map((step: any, i: number) => (
                                    <div
                                        key={step.id || i}
                                        className="p-3 rounded-lg border border-border/50 bg-card hover:bg-secondary/30 transition-colors"
                                    >
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-medium flex items-center justify-center shrink-0">
                                                {i + 1}
                                            </span>
                                            <span className="font-medium text-sm">{step.label}</span>
                                        </div>
                                        {step.description && (
                                            <p className="text-xs text-muted-foreground ml-8">
                                                <Latex>{step.description}</Latex>
                                            </p>
                                        )}
                                    </div>
                                ))
                            ) : (
                                <p className="text-sm text-muted-foreground text-center py-8">
                                    Δεν βρέθηκαν βήματα.
                                </p>
                            )}
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default FlowchartGenerator;
