import React, { useState } from 'react';
import { Button, Input, Label } from '../components/ui';
import { Presentation, Wand2, RefreshCw } from 'lucide-react';
import { apiCreatePresentation } from '../services/agentApiService';
import { DocStudioContainer } from '../components/doc-studio/DocStudioContainer';
import { useSettings } from '../contexts/SettingsContext';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';
import { useToast } from '../components/Toast';

const PresentationCreator: React.FC = () => {
    const { getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();

    const modelConfig = getEffectiveModelConfig('/studio/presentation');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [loading, setLoading] = useState(false);
    const [topic, setTopic] = useState('');
    const [slideCount, setSlideCount] = useState(10);
    const [generatedCode, setGeneratedCode] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!topic.trim()) return;
        setLoading(true);
        try {
            const res = await apiCreatePresentation({
                topic,
                title: topic,
                slideCount,
                model: modelOverride.model,
                provider: modelOverride.provider,
            });
            setGeneratedCode(res.latex);
            toast('Η παρουσίαση Beamer δημιουργήθηκε.', 'success');
        } catch (error) {
            console.error(error);
            toast('Αποτυχία δημιουργίας παρουσίασης.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const configPanel = (
        <div className="space-y-5">
            <div className="space-y-1">
                <h3 className="font-medium text-xs text-muted-foreground ">Ρυθμίσεις παρουσίασης</h3>
                <p className="text-xs text-muted-foreground">Ορίστε θέμα και πλήθος διαφανειών Beamer.</p>
            </div>

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="presentation-topic">Θέμα / Τίτλος</Label>
                    <Input
                        id="presentation-topic"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="π.χ. Διαφορικός Λογισμός"
                    />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="presentation-slides">Αριθμός διαφανειών</Label>
                    <Input
                        id="presentation-slides"
                        type="number"
                        value={slideCount}
                        onChange={(e) => setSlideCount(Number(e.target.value))}
                        min={3}
                        max={20}
                    />
                    <p className="text-xs text-muted-foreground">Προτεινόμενο εύρος: 8-15 διαφάνειες</p>
                </div>
            </div>
        </div>
    );

    const configFooter = (
        <Button type="button" onClick={handleGenerate} disabled={loading || !topic.trim()} className="w-full">
            {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="mr-2 h-4 w-4" aria-hidden="true" />}
            {loading ? 'Δημιουργία...' : 'Δημιουργία διαφανειών'}
        </Button>
    );

    const actions = (
        <ModelSelector
            pagePath="/studio/presentation"
            taskType={getTaskTypeFromPath('/studio/presentation')}
            compact={true}
        />
    );

    return (
        <DocStudioContainer
            title="Δημιουργία Παρουσιάσεων"
            icon={Presentation}
            iconColor="text-blue-500"
            iconBgColor="bg-blue-500/10"
            configPanel={configPanel}
            configFooter={configFooter}
            injectedCode={generatedCode}
            actions={actions}
        />
    );
};

export default PresentationCreator;
