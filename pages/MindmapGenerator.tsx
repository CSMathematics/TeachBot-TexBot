import React, { useState } from 'react';
import { Button, Input, Card, CardHeader, CardTitle, CardContent } from '../components/ui';
import { Network, Wand2, Download, RefreshCw } from 'lucide-react';
import { apiGenerateMindmap } from '../services/agentApiService';
import { useSettings } from '../contexts/SettingsContext';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';
import { useToast } from '../components/Toast';

const MindmapGenerator: React.FC = () => {
    const { getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();

    // Get effective model config for this page
    const modelConfig = getEffectiveModelConfig('/mindmap');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [topic, setTopic] = useState('');
    const [loading, setLoading] = useState(false);
    const [mindmapData, setMindmapData] = useState<any>(null);

    const handleGenerate = async () => {
        if (!topic.trim()) return;
        setLoading(true);
        try {
            const result = await apiGenerateMindmap({
                topic,
                depth: 2,
                model: modelOverride.model,
                provider: modelOverride.provider,
            });
            setMindmapData(result);
        } catch (error) {
            console.error("Failed to generate mindmap:", error);
            toast("Αποτυχία δημιουργίας εννοιολογικού χάρτη.", "error");
        } finally {
            setLoading(false);
        }
    };

    const handleExportJson = () => {
        if (!mindmapData) return;
        const blob = new Blob([JSON.stringify(mindmapData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mindmap-${topic.trim().replace(/\s+/g, '-') || 'data'}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="p-8 space-y-6 max-w-6xl mx-auto">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-primary/10 rounded-lg">
                    <Network className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <div>
                    <h1 className="text-3xl font-medium tracking-tight">Εννοιολογικός Χάρτης</h1>
                    <p className="text-muted-foreground text-sm mt-0.5">Οργάνωση εννοιών και σχέσεων σε δενδρική μορφή.</p>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Νέος Εννοιολογικός Χάρτης</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <Input
                            placeholder="Θέμα (π.χ. Παράγωγοι στον Λογισμό)"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            className="flex-1"
                            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                        />
                        <ModelSelector
                            pagePath="/mindmap"
                            taskType={getTaskTypeFromPath('/mindmap')}
                            compact={true}
                        />
                        <Button type="button" onClick={handleGenerate} disabled={loading || !topic.trim()} className="min-w-[150px]">
                            {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="mr-2 h-4 w-4" aria-hidden="true" />}
                            {loading ? 'Δημιουργία...' : 'Δημιουργία'}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {mindmapData && (
                <Card className="min-h-[420px] flex flex-col">
                    <CardHeader className="flex flex-row items-center justify-between border-b">
                        <CardTitle>Αποτέλεσμα: {topic}</CardTitle>
                        <Button type="button" variant="outline" size="sm" onClick={handleExportJson}>
                            <Download className="w-4 h-4 mr-2" aria-hidden="true" /> Εξαγωγή JSON
                        </Button>
                    </CardHeader>
                    <CardContent className="flex-1 p-6 bg-muted/20 overflow-auto">
                        <pre className="text-xs text-left bg-card border border-border p-4 rounded-md overflow-auto max-h-[500px]">
                            {JSON.stringify(mindmapData, null, 2)}
                        </pre>
                    </CardContent>
                </Card>
            )}
        </div>
    );
};

export default MindmapGenerator;
