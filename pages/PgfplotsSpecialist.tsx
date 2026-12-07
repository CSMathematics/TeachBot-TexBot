import React, { useState } from 'react';
import { Button, Input, Select, Label } from '../components/ui';
import { LineChart, Wand2, RefreshCw } from 'lucide-react';
import { apiGeneratePgfplots } from '../services/agentApiService';
import { DocStudioContainer } from '../components/doc-studio/DocStudioContainer';
import { useSettings } from '../contexts/SettingsContext';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';
import { useToast } from '../components/Toast';

const PgfplotsWizard: React.FC = () => {
    const { getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();

    const modelConfig = getEffectiveModelConfig('/studio/pgfplots');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [loading, setLoading] = useState(false);
    const [description, setDescription] = useState('');
    const [plotType, setPlotType] = useState('2d');
    const [generatedCode, setGeneratedCode] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!description.trim()) return;
        setLoading(true);
        try {
            const res = await apiGeneratePgfplots({
                description,
                type: plotType,
                model: modelOverride.model,
                provider: modelOverride.provider,
            });
            setGeneratedCode(res.latex);
            toast('Το γράφημα PGFPlots δημιουργήθηκε.', 'success');
        } catch (error) {
            console.error(error);
            toast('Αποτυχία δημιουργίας γραφήματος PGFPlots.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const configPanel = (
        <div className="space-y-5">
            <div className="space-y-1">
                <h3 className="font-medium text-xs text-muted-foreground ">Ρυθμίσεις γραφήματος</h3>
                <p className="text-xs text-muted-foreground">Επιλέξτε τύπο και περιγράψτε τη συνάρτηση ή τα δεδομένα.</p>
            </div>

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="pgf-plot-type">Τύπος γραφήματος</Label>
                    <Select id="pgf-plot-type" value={plotType} onChange={(e) => setPlotType(e.target.value)}>
                        <option value="2d">Καμπύλη / Συνάρτηση 2D</option>
                        <option value="3d">Επιφάνεια 3D</option>
                        <option value="bar">Ραβδόγραμμα</option>
                        <option value="scatter">Διάγραμμα διασποράς</option>
                        <option value="heatmap">Χάρτης θερμότητας / Ισοϋψείς</option>
                    </Select>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="pgf-description">Περιγραφή / Συνάρτηση</Label>
                    <Input
                        id="pgf-description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder={
                            plotType === '2d' ? 'π.χ. Παραβολή y = x^2 - 4 στο [-3, 3]' :
                                plotType === '3d' ? 'π.χ. z = sin(x) * cos(y)' :
                                    plotType === 'bar' ? 'π.χ. Τιμές ανά κατηγορία (Α: 10, Β: 15...)' :
                                        'Περιγράψτε τα δεδομένα ή τη συνάρτηση...'
                        }
                    />
                </div>
            </div>
        </div>
    );

    const configFooter = (
        <Button type="button" onClick={handleGenerate} disabled={loading || !description.trim()} className="w-full">
            {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="mr-2 h-4 w-4" aria-hidden="true" />}
            {loading ? 'Δημιουργία...' : 'Δημιουργία PGFPlots'}
        </Button>
    );

    const actions = (
        <ModelSelector
            pagePath="/studio/pgfplots"
            taskType={getTaskTypeFromPath('/studio/pgfplots')}
            compact={true}
        />
    );

    return (
        <DocStudioContainer
            title="Γραφήματα PGFPlots"
            icon={LineChart}
            iconColor="text-teal-500"
            iconBgColor="bg-teal-500/10"
            configPanel={configPanel}
            configFooter={configFooter}
            injectedCode={generatedCode}
            actions={actions}
        />
    );
};

export default PgfplotsWizard;
