import React, { useState } from 'react';
import { Button, Textarea, Label } from '../components/ui';
import { Table as TableIcon, Wand2, RefreshCw } from 'lucide-react';
import { apiFormatTable } from '../services/agentApiService';
import { DocStudioContainer } from '../components/doc-studio/DocStudioContainer';

const TableArchitect: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [dataInput, setDataInput] = useState('');
    const [generatedCode, setGeneratedCode] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!dataInput) return;
        setLoading(true);
        try {
            // Simple parsing of CSV-like input for demo
            const rows = dataInput.trim().split('\n').map(row => row.split(','));
            if (rows.length < 2) {
                alert("Please provide at least a header row and one data row.");
                setLoading(false);
                return;
            }
            const headers = rows[0];
            const data = rows.slice(1);

            const res = await apiFormatTable({ headers, data, style: 'booktabs' });
            setGeneratedCode(res.latex);
        } catch (error) {
            console.error(error);
            alert("Failed to generate table");
        } finally {
            setLoading(false);
        }
    };

    const configPanel = (
        <div className="space-y-6">
            <div className="space-y-1">
                <h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">Table Data</h3>
                <p className="text-xs text-muted-foreground">Input your data in CSV format to generate a LaTeX table.</p>
            </div>

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label>Raw Data (CSV)</Label>
                    <Textarea
                        value={dataInput}
                        onChange={(e) => setDataInput(e.target.value)}
                        placeholder="Name, Age, Occupation&#10;John Doe, 30, Engineer&#10;Jane Smith, 25, Designer"
                        className="h-80 font-mono text-xs"
                    />
                    <p className="text-xs text-muted-foreground">Format: Header row followed by data rows.</p>
                </div>

                <Button onClick={handleGenerate} disabled={loading || !dataInput} className="w-full">
                    {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                    Format Table
                </Button>
            </div>
        </div>
    );

    return (
        <DocStudioContainer
            title="Table Architect"
            icon={TableIcon}
            iconColor="text-purple-500"
            iconBgColor="bg-purple-500/10"
            configPanel={configPanel}
            injectedCode={generatedCode}
        />
    );
};

export default TableArchitect;
