import React, { useState } from 'react';
import { Button, Input, Label } from '../components/ui';
import { Image, Wand2, RefreshCw } from 'lucide-react';
import { apiGenerateFigure } from '../services/agentApiService';
import { DocStudioContainer } from '../components/doc-studio/DocStudioContainer';
import { useSettings } from '../contexts/SettingsContext';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';
import { useToast } from '../components/Toast';

const FigureWizard: React.FC = () => {
    const { getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();

    const modelConfig = getEffectiveModelConfig('/studio/figure');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [loading, setLoading] = useState(false);
    const [description, setDescription] = useState('');
    const [generatedCode, setGeneratedCode] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!description.trim()) return;
        setLoading(true);
        try {
            const res = await apiGenerateFigure({
                description,
                type: 'diagram',
                model: modelOverride.model,
                provider: modelOverride.provider,
            });
            setGeneratedCode(res.latex);
            toast('Το σχήμα TikZ δημιουργήθηκε.', 'success');
        } catch (error) {
            console.error(error);
            toast('Αποτυχία δημιουργίας σχήματος TikZ.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const configPanel = (
        <div className="space-y-5">
            <div className="space-y-1">
                <h3 className="font-medium text-xs text-muted-foreground ">Ρυθμίσεις σχήματος</h3>
                <p className="text-xs text-muted-foreground">Περιγράψτε το γεωμετρικό σχήμα ή διάγραμμα TikZ.</p>
            </div>

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="figure-description">Περιγραφή</Label>
                    <Input
                        id="figure-description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="π.χ. Ορθογώνιο τρίγωνο με γωνίες 30, 60 και 90 μοιρών"
                    />
                </div>
            </div>
        </div>
    );

    const configFooter = (
        <Button type="button" onClick={handleGenerate} disabled={loading || !description.trim()} className="w-full">
            {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="mr-2 h-4 w-4" aria-hidden="true" />}
            {loading ? 'Δημιουργία...' : 'Δημιουργία TikZ'}
        </Button>
    );

    const actions = (
        <ModelSelector
            pagePath="/studio/figure"
            taskType={getTaskTypeFromPath('/studio/figure')}
            compact={true}
        />
    );

    return (
        <DocStudioContainer
            title="Σχεδιαστής TikZ"
            icon={Image}
            iconColor="text-emerald-500"
            iconBgColor="bg-emerald-500/10"
            configPanel={configPanel}
            configFooter={configFooter}
            injectedCode={generatedCode}
            actions={actions}
        />
    );
};

export default FigureWizard;
