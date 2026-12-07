import React, { useState, useEffect } from 'react';
import { Button, Textarea, Card, CardHeader, CardTitle, CardContent } from '../components/ui';
import { RefreshCw, CheckCircle, AlertTriangle, Wand2, Copy } from 'lucide-react';
import { apiFixLatex } from '../services/agentApiService';

interface LatexFixerProps {
    code?: string;
    onFix?: (fixedCode: string) => void;
}

const LatexFixer: React.FC<LatexFixerProps> = ({ code: propCode = '', onFix }) => {
    const [code, setCode] = useState(propCode);
    const [errorLog, setErrorLog] = useState('');
    const [loading, setLoading] = useState(false);
    const [fixedCode, setFixedCode] = useState('');

    useEffect(() => {
        setCode(propCode);
    }, [propCode]);

    const handleFix = async () => {
        if (!code) return;
        setLoading(true);
        try {
            const res = await apiFixLatex({ latexCode: code, errorMessage: errorLog });
            setFixedCode(res.latex);
            if (onFix) onFix(res.latex);
        } catch (error) {
            console.error(error);
            alert("Failed to fix LaTeX");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card className="w-full">
            <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                    <Wand2 className="w-4 h-4 text-primary" />
                    LaTeX Fixer
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">Κώδικας με σφάλματα</label>
                        <Textarea
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            placeholder="Επικόλλησε τον κώδικα LaTeX"
                            className="h-40 font-mono text-xs"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">Αρχείο σφαλμάτων (προαιρετικό)</label>
                        <Textarea
                            value={errorLog}
                            onChange={(e) => setErrorLog(e.target.value)}
                            placeholder="Επικόλλησε το αρχείο σφαλμάτων του μεταγλωττιστή"
                            className="h-40 font-mono text-xs text-red-500/80"
                        />
                    </div>
                </div>

                <Button onClick={handleFix} disabled={loading || !code} className="w-full">
                    {loading ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                    Διόρθωση
                </Button>

                {fixedCode && (
                    <div className="space-y-2 pt-4 border-t">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-medium text-green-600">Διορθωμένο αποτέλεσμα</label>
                            <Button variant="ghost" size="sm" onClick={() => navigator.clipboard.writeText(fixedCode)}>
                                <Copy className="w-4 h-4 mr-2" /> Αντιγραφή
                            </Button>
                        </div>
                        <pre className="p-4 bg-muted rounded-md overflow-x-auto text-xs font-mono">
                            {fixedCode}
                        </pre>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};

export default LatexFixer;
