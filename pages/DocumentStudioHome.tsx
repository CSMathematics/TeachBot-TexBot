import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, Layout, Image, Table as TableIcon, Presentation, BookOpen, LayoutTemplate, LineChart } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../components/ui';

const DocumentStudioHome: React.FC = () => {
    const tools = [
        { title: 'Συγγραφέας Άρθρων', description: 'Σύνταξη ακαδημαϊκών άρθρων, αναφορών, βιογραφικών και επιστολών', icon: FileText, color: 'text-orange-500', href: '/studio/document' },
        { title: 'Δημιουργία Παρουσιάσεων', description: 'Παραγωγή διαφανειών Beamer σε LaTeX', icon: Presentation, color: 'text-blue-500', href: '/studio/presentation' },
        { title: 'Σχεδιαστής TikZ', description: 'Δημιουργία γεωμετρικών σχημάτων και διαγραμμάτων TikZ', icon: Image, color: 'text-emerald-500', href: '/studio/figure' },
        { title: 'Γραφήματα PGFPlots', description: 'Καμπύλες 2D/3D, ραβδογράμματα και γραφήματα δεδομένων', icon: LineChart, color: 'text-teal-500', href: '/studio/pgfplots' },
        { title: 'Αρχιτέκτονας Πινάκων', description: 'Μετατροπή δεδομένων CSV σε πίνακες LaTeX booktabs', icon: TableIcon, color: 'text-cyan-500', href: '/studio/table' },
        { title: 'Διαχείριση Βιβλιογραφίας', description: 'Μορφοποίηση παραπομπών και εγγραφών BibTeX', icon: BookOpen, color: 'text-amber-500', href: '/studio/bibliography' },
        { title: 'Συλλογή Προτύπων', description: 'Περιήγηση και επιλογή προτύπων LaTeX για διαγωνίσματα', icon: LayoutTemplate, color: 'text-sky-500', href: '/studio/template' },
    ];

    return (
        <div className="p-4 sm:p-8 space-y-8 max-w-7xl mx-auto h-full overflow-y-auto">
            <div className="flex items-center gap-3">
                <div className="p-3 bg-primary/10 rounded-lg">
                    <Layout className="w-4 h-4 text-primary" aria-hidden="true" />
                </div>
                <div>
                    <h1 className="text-3xl font-medium tracking-tight">Doc Studio</h1>
                    <p className="text-muted-foreground text-sm mt-0.5">
                        Εργαλεία σύνταξης LaTeX για έγγραφα, παρουσιάσεις, σχήματα, πίνακες και βιβλιογραφία.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {tools.map((tool) => (
                    <Link key={tool.title} to={tool.href} className="group focus-visible:outline-none">
                        <Card className="transition-colors hover:border-primary/40 group-focus-visible:ring-2 group-focus-visible:ring-ring h-full">
                            <CardHeader>
                                <div className="flex items-start gap-4">
                                    <div className={`p-3 rounded-md bg-secondary ${tool.color}`}>
                                        <tool.icon className="w-4 h-4" aria-hidden="true" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-lg">{tool.title}</CardTitle>
                                        <CardDescription className="mt-1">{tool.description}</CardDescription>
                                    </div>
                                </div>
                            </CardHeader>
                        </Card>
                    </Link>
                ))}
            </div>

            <div className="p-5 border border-border rounded-lg bg-card text-center">
                <p className="text-sm text-muted-foreground">
                    Επιλέξτε εργαλείο για άνοιγμα του επεξεργαστή LaTeX και προεπισκόπησης PDF.
                </p>
            </div>
        </div>
    );
};

export default DocumentStudioHome;
