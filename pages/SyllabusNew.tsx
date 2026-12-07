import React, { useState } from 'react';
import { Card, CardContent, Button, Input, Label, Select } from '../components/ui';
import { ArrowLeft, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { saveSyllabus } from '../services/syllabusStorage';
import { useUser } from '../contexts/UserContext';
import { cn } from '../lib/utils';

const SyllabusNew: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useUser();
    const [name, setName] = useState('');
    const [type, setType] = useState<'PERSONAL' | 'ORGANIZATION'>('PERSONAL');
    const [gradeLevel, setGradeLevel] = useState("Γ' Λυκείου");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            if (!user?.id) throw new Error('Δεν βρέθηκε ενεργός χρήστης.');

            const newSyllabus = {
                id: crypto.randomUUID(),
                name: name.trim(),
                type,
                gradeLevel,
                description: null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                ownerId: user.id,
                orgId: type === 'ORGANIZATION' ? user.id : null,
            };

            saveSyllabus(newSyllabus);
            navigate('/curriculum');
        } catch (err) {
            console.error(err);
            setError(`Αποτυχία δημιουργίας ύλης: ${(err as Error).message}`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-4 sm:p-8 max-w-2xl mx-auto space-y-6">
            <header>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate('/curriculum')}
                    className="gap-1.5 -ml-2 mb-2 text-muted-foreground"
                >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Πίσω στη διαχείριση ύλης
                </Button>
                <h1 className="text-3xl font-medium tracking-tight">Δημιουργία νέας ύλης</h1>
                <p className="text-muted-foreground mt-1 text-sm">
                    Ορίστε όνομα, βαθμίδα και δικαιώματα πρόσβασης για το νέο πρόγραμμα σπουδών.
                </p>
            </header>

            <Card>
                <CardContent className="p-6">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="syllabus-name">Όνομα ύλης</Label>
                            <Input
                                id="syllabus-name"
                                type="text"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                placeholder="π.χ. Μαθηματικά Γ' Λυκείου 2025"
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="syllabus-grade">Βαθμίδα / Τάξη</Label>
                            <Select
                                id="syllabus-grade"
                                value={gradeLevel}
                                onChange={e => setGradeLevel(e.target.value)}
                            >
                                <option>Α' Γυμνασίου</option>
                                <option>Β' Γυμνασίου</option>
                                <option>Γ' Γυμνασίου</option>
                                <option>Α' Λυκείου</option>
                                <option>Β' Λυκείου</option>
                                <option>Γ' Λυκείου</option>
                            </Select>
                            <p className="text-xs text-muted-foreground">
                                Καθορίζει τη δυσκολία και το ύφος του παραγόμενου περιεχομένου.
                            </p>
                        </div>

                        <div className="space-y-2">
                            <span className="text-sm font-medium block">Τύπος</span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    aria-pressed={type === 'PERSONAL'}
                                    onClick={() => setType('PERSONAL')}
                                    className={cn(
                                        'p-4 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        type === 'PERSONAL'
                                            ? 'border-primary bg-primary/10'
                                            : 'border-border hover:border-primary/40'
                                    )}
                                >
                                    <div className="font-medium text-sm mb-1">Προσωπική</div>
                                    <div className="text-xs text-muted-foreground">Μόνο για τον λογαριασμό σας</div>
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={type === 'ORGANIZATION'}
                                    onClick={() => setType('ORGANIZATION')}
                                    className={cn(
                                        'p-4 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        type === 'ORGANIZATION'
                                            ? 'border-primary bg-primary/10'
                                            : 'border-border hover:border-primary/40'
                                    )}
                                >
                                    <div className="font-medium text-sm mb-1">Οργανισμού</div>
                                    <div className="text-xs text-muted-foreground">Κοινόχρηστη στον οργανισμό</div>
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm font-medium">
                                {error}
                            </div>
                        )}

                        <div className="pt-2">
                            <Button
                                type="submit"
                                disabled={loading || !name.trim()}
                                className="w-full gap-2"
                            >
                                <Save className="w-4 h-4" aria-hidden="true" />
                                {loading ? 'Δημιουργία...' : 'Δημιουργία ύλης'}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
};

export default SyllabusNew;
