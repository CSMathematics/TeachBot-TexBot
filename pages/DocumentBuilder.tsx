import React, { useState } from 'react';
import { Button, Input, Textarea, Select, Label } from '../components/ui';
import { FileText, Wand2, RefreshCw } from 'lucide-react';
import { apiBuildDocument } from '../services/agentApiService';
import { DocStudioContainer } from '../components/doc-studio/DocStudioContainer';
import { useSettings } from '../contexts/SettingsContext';
import { ModelSelector, getTaskTypeFromPath } from '../components/ui/ModelSelector';
import { ModelConfig } from '../lib/modelConfig';
import { useToast } from '../components/Toast';

const DocumentBuilder: React.FC = () => {
    const { getEffectiveModelConfig } = useSettings();
    const { toast } = useToast();

    const modelConfig = getEffectiveModelConfig('/studio/document');
    const modelOverride: ModelConfig = {
        provider: modelConfig.provider,
        model: modelConfig.model,
    };

    const [loading, setLoading] = useState(false);
    const [docType, setDocType] = useState<'article' | 'report' | 'cv' | 'letter'>('article');
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [generatedCode, setGeneratedCode] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!title.trim()) return;
        setLoading(true);
        try {
            // @ts-ignore
            const res = await apiBuildDocument({
                type: docType,
                title,
                content,
                model: modelOverride.model,
                provider: modelOverride.provider,
            });
            setGeneratedCode(res.latex);
            toast('Το έγγραφο LaTeX δημιουργήθηκε.', 'success');
        } catch (error) {
            console.error(error);
            toast('Αποτυχία δημιουργίας εγγράφου.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const configPanel = (
        <div className="space-y-5">
            <div className="space-y-1">
                <h3 className="font-medium text-xs text-muted-foreground">Ρυθμίσεις εγγράφου</h3>
                <p className="text-xs text-muted-foreground">Επιλέξτε τύπο και δώστε περιγραφή ή περίγραμμα.</p>
            </div>

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="doc-type">Τύπος εγγράφου</Label>
                    <Select id="doc-type" value={docType} onChange={(e) => setDocType(e.target.value as any)}>
                        <option value="article">Άρθρο</option>
                        <option value="report">Αναφορά / Μελέτη</option>
                        <option value="cv">Βιογραφικό σημείωμα</option>
                        <option value="letter">Επίσημη επιστολή</option>
                    </Select>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="doc-title">Τίτλος</Label>
                    <Input
                        id="doc-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="π.χ. Εισαγωγή στη Θεωρία Πιθανοτήτων"
                    />
                </div>

                <div className="space-y-2">
                    <div className="flex justify-between">
                        <Label htmlFor="doc-outline">Περίγραμμα / Σημειώσεις</Label>
                        <span className="text-xs text-muted-foreground">{content.length} χαρακτήρες</span>
                    </div>
                    <Textarea
                        id="doc-outline"
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="Περιγράψτε τις ενότητες, τα κύρια σημεία ή επικολλήστε σημειώσεις"
                        className="h-40 resize-none"
                    />
                </div>
            </div>
        </div>
    );

    const configFooter = (
        <Button type="button" onClick={handleGenerate} disabled={loading || !title.trim()} className="w-full">
            {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Wand2 className="mr-2 h-4 w-4" aria-hidden="true" />}
            {loading ? 'Δημιουργία...' : 'Δημιουργία εγγράφου'}
        </Button>
    );

    const actions = (
        <ModelSelector
            pagePath="/studio/document"
            taskType={getTaskTypeFromPath('/studio/document')}
            compact={true}
        />
    );

    return (
        <DocStudioContainer
            title="Συγγραφέας Άρθρων"
            icon={FileText}
            iconColor="text-orange-500"
            iconBgColor="bg-orange-500/10"
            configPanel={configPanel}
            configFooter={configFooter}
            injectedCode={generatedCode}
            actions={actions}
        />
    );
};

export default DocumentBuilder;
