import React, { useState } from 'react';
import { Button, Textarea, Label } from '../components/ui';
import { Table as TableIcon, Wand2, RefreshCw } from 'lucide-react';
import { apiFormatTable } from '../services/agentApiService';
import { DocStudioContainer } from '../components/doc-studio/DocStudioContainer';
import { useSettings } from '../contexts/SettingsContext';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';
import { useToast } from '../components/Toast';

const TableArchitect: React.FC = () => {
    const { getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();

    const modelConfig = getEffectiveModelConfig('/studio/table');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [loading, setLoading] = useState(false);
    const [dataInput, setDataInput] = useState('');
    const [generatedCode, setGeneratedCode] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!dataInput.trim()) return;
        setLoading(true);
        try {
            const rows = dataInput.trim().split('\n').map(row => row.split(',').map(cell => cell.trim()));
            if (rows.length < 2) {
                toast('Δώστε τουλάχιστον μία γραμμή κεφαλίδων και μία γραμμή δεδομένων.', 'error');
                return;
            }
            const headers = rows[0];
            const data = rows.slice(1);

            const res = await apiFormatTable({
                headers,
                data,
                style: 'booktabs',
                model: modelOverride.model,
                provider: modelOverride.provider,
            });
            setGeneratedCode(res.latex);
            toast('Ο πίνακας LaTeX δημιουργήθηκε.', 'success');
        } catch (error) {
            console.error(error);
            toast('Αποτυχία μορφοποίησης πίνακα.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const configPanel = (
        <div className="space-y-5">
            <div className="space-y-1">
                <h3 className="font-medium text-xs text-muted-foreground ">Δεδομένα πίνακα</h3>
                <p className="text-xs text-muted-foreground">Επικολλήστε δεδομένα σε μορφή CSV για μετατροπή σε LaTeX.</p>
            </div>

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="table-csv">Δεδομένα CSV</Label>
                    <Textarea
                        id="table-csv"
                        value={dataInput}
                        onChange={(e) => setDataInput(e.target.value)}
                        placeholder={"Τμήμα, Μέσος Όρος, Επίδοση\nΑ1, 16.4, Καλή\nΑ2, 17.8, Πολύ καλή"}
                        className="h-56 font-mono text-xs"
                    />
                    <p className="text-xs text-muted-foreground">Πρώτη γραμμή: επικεφαλίδες στηλών, επόμενες: γραμμές δεδομένων.</p>
                </div>
            </div>
        </div>
    );

    const configFooter = (
        <Button type="button" onClick={handleGenerate} disabled={loading || !dataInput.trim()} className="w-full">
            {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="mr-2 h-4 w-4" aria-hidden="true" />}
            {loading ? 'Μορφοποίηση...' : 'Μορφοποίηση πίνακα'}
        </Button>
    );

    const actions = (
        <ModelSelector
            pagePath="/studio/table"
            taskType={getTaskTypeFromPath('/studio/table')}
            compact={true}
        />
    );

    return (
        <DocStudioContainer
            title="Αρχιτέκτονας Πινάκων"
            icon={TableIcon}
            iconColor="text-cyan-500"
            iconBgColor="bg-cyan-500/10"
            configPanel={configPanel}
            configFooter={configFooter}
            injectedCode={generatedCode}
            actions={actions}
        />
    );
};

export default TableArchitect;
