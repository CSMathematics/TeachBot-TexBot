import React, { useState } from 'react';
import { Button, Input, Select, Label } from '../components/ui';
import { LineChart, Wand2, RefreshCw } from 'lucide-react';
import { apiGeneratePgfplots } from '../services/agentApiService';
import { DocStudioContainer } from '../components/doc-studio/DocStudioContainer';

const PgfplotsWizard: React.FC = () => {
    const [loading, setLoading] = useState(false);
    const [description, setDescription] = useState('');
    const [plotType, setPlotType] = useState('2d');
    const [generatedCode, setGeneratedCode] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!description) return;
        setLoading(true);
        try {
            const res = await apiGeneratePgfplots({ description, type: plotType });
            setGeneratedCode(res.latex);
        } catch (error) {
            console.error(error);
            alert("Failed to generate PGFPlots figure");
        } finally {
            setLoading(false);
        }
    };

    const configPanel = (
        <div className="space-y-6">
            <div className="space-y-1">
                <h3 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">Plot Settings</h3>
                <p className="text-xs text-muted-foreground">Configure your PGFPlots data visualization.</p>
            </div>

            <div className="space-y-4">
                <div className="space-y-2">
                    <Label>Plot Type</Label>
                    <Select value={plotType} onChange={(e) => setPlotType(e.target.value)}>
                        <option value="2d">2D Function / Line Plot</option>
                        <option value="3d">3D Surface Plot</option>
                        <option value="bar">Bar Chart</option>
                        <option value="scatter">Scatter Plot</option>
                        <option value="heatmap">Heatmap / Contour</option>
                    </Select>
                </div>

                <div className="space-y-2">
                    <Label>Description / Function</Label>
                    <Input
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder={
                            plotType === '2d' ? "e.g. Parabola y = x^2 - 4" :
                                plotType === '3d' ? "e.g. z = sin(x) * cos(y)" :
                                    plotType === 'bar' ? "e.g. Sales per quarter (Q1: 10, Q2: 15...)" :
                                        "e.g. Describe your data or function..."
                        }
                    />
                </div>

                <Button onClick={handleGenerate} disabled={loading || !description} className="w-full">
                    {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                    Generate PGFPlots
                </Button>
            </div>
        </div>
    );

    return (
        <DocStudioContainer
            title="PGFPlots Specialist"
            icon={LineChart}
            iconColor="text-teal-500"
            iconBgColor="bg-teal-500/10"
            configPanel={configPanel}
            injectedCode={generatedCode}
        />
    );
};

export default PgfplotsWizard;
