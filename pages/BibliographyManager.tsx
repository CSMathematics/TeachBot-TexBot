import React, { useState } from 'react';
import { Button, Textarea, Label } from '../components/ui';
import { BookOpen, Wand2, RefreshCw, Download } from 'lucide-react';
import { apiGenerateBibliography } from '../services/agentApiService';
import { StudioWorkspace } from '../components/doc-studio/StudioWorkspace';
import { DocumentEditor } from '../components/DocumentEditor';
import { useSettings } from '../contexts/SettingsContext';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';
import { useToast } from '../components/Toast';

const BibliographyManager: React.FC = () => {
    const { getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();

    const modelConfig = getEffectiveModelConfig('/studio/bibliography');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [loading, setLoading] = useState(false);
    const [entries, setEntries] = useState('');
    const [bibtexCode, setBibtexCode] = useState('% Οι μορφοποιημένες εγγραφές BibTeX θα εμφανιστούν εδώ...');

    const handleGenerate = async () => {
        if (!entries.trim()) return;
        setLoading(true);
        try {
            const res = await apiGenerateBibliography({
                entries,
                style: 'apa',
                model: modelOverride.model,
                provider: modelOverride.provider,
            });
            setBibtexCode(res.latex || '');
            toast('Η βιβλιογραφία μορφοποιήθηκε.', 'success');
        } catch (error) {
            console.error(error);
            toast('Αποτυχία δημιουργίας βιβλιογραφίας.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = () => {
        const blob = new Blob([bibtexCode], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bibliography.bib';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const configPanel = (
        <div className="space-y-5">
            <div className="space-y-1">
                <h3 className="font-medium text-xs text-muted-foreground ">Δεδομένα βιβλιογραφίας</h3>
                <p className="text-xs text-muted-foreground">Επικολλήστε πηγές, τίτλους ή συνδέσμους για μετατροπή σε BibTeX.</p>
            </div>

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="bib-entries">Ακατέργαστες παραπομπές</Label>
                    <Textarea
                        id="bib-entries"
                        value={entries}
                        onChange={(e) => setEntries(e.target.value)}
                        placeholder="Επικολλήστε URLs, ISBN, τίτλους βιβλίων ή άρθρων"
                        className="h-80 resize-none"
                    />
                </div>
            </div>
        </div>
    );

    const actions = (
        <div className="flex flex-wrap items-center gap-2">
            <ModelSelector
                pagePath="/studio/bibliography"
                taskType={getTaskTypeFromPath('/studio/bibliography')}
                compact={true}
            />
            <Button type="button" variant="outline" size="sm" onClick={handleDownload} disabled={!bibtexCode}>
                <Download className="w-4 h-4 mr-2" aria-hidden="true" />
                Εξαγωγή .bib
            </Button>
            <Button type="button" size="sm" onClick={handleGenerate} disabled={loading || !entries.trim()}>
                {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="mr-2 h-4 w-4" aria-hidden="true" />}
                {loading ? 'Μορφοποίηση...' : 'Μορφοποίηση BibTeX'}
            </Button>
        </div>
    );

    return (
        <StudioWorkspace
            title="Διαχείριση Βιβλιογραφίας"
            icon={BookOpen}
            iconColor="text-amber-500"
            iconBgColor="bg-amber-500/10"
            configPanel={configPanel}
            actions={actions}
            previewPanel={
                <DocumentEditor
                    code={bibtexCode}
                    onChange={setBibtexCode}
                    title="bibliography.bib"
                    isCompiling={loading}
                    onCompile={handleGenerate}
                    autoCompile={false}
                    setAutoCompile={() => {}}
                    hideToolbar={true}
                />
            }
        />
    );
};

export default BibliographyManager;
