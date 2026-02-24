import React from 'react';
import { BookOpen } from 'lucide-react';
import { ExerciseBankView } from '../components/ExerciseBankView';
import { Card } from '../components/ui';

const ExerciseBankPage: React.FC = () => {
    return (
        <div className="flex flex-col h-screen overflow-hidden bg-background">
            {/* Header */}
            <header className="bg-card border-b border-border px-8 py-6 shrink-0 z-10">
                <div className="max-w-[1600px] w-full mx-auto flex items-center gap-4">
                    <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0">
                        <BookOpen className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground">Τράπεζα Ασκήσεων</h1>
                        <p className="text-muted-foreground text-sm mt-1">
                            Μια κεντρική βιβλιοθήκη με όλες τις αποθηκευμένες σας ασκήσεις. Μπορείτε να τις εισάγετε σε μελλοντικά διαγωνίσματα.
                        </p>
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <div className="flex-1 overflow-hidden p-8">
                <div className="max-w-[1600px] w-full mx-auto h-full pb-8">
                    <Card className="h-full border-border shadow-sm overflow-hidden flex flex-col">
                        <ExerciseBankView />
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default ExerciseBankPage;
