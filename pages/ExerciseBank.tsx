import React, { useState } from 'react';
import { BookOpen, Tag } from 'lucide-react';
import { ExerciseBankView } from '../components/ExerciseBankView';
import { Card, Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { TagManager } from '../components/TagManager';

const ExerciseBankPage: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const initialTag = searchParams.get('tag') || '';
    const [tagManagerOpen, setTagManagerOpen] = useState(false);

    return (
        <div className="flex flex-col h-full overflow-hidden bg-background">
            <header className="bg-card border-b border-border px-4 sm:px-8 py-5 shrink-0 z-10">
                <div className="max-w-[1600px] w-full mx-auto flex items-center gap-4">
                    <div className="w-11 h-11 bg-primary/10 text-primary rounded-lg flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="flex-1">
                        <h1 className="text-2xl font-medium tracking-tight text-foreground">Τράπεζα Ασκήσεων</h1>
                        <p className="text-muted-foreground text-sm mt-1">
                            Αποθηκευμένες ασκήσεις με φίλτρα ανά κεφάλαιο, δυσκολία και λύση για άμεση εισαγωγή σε διαγωνίσματα.
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        className="gap-2 min-h-11 shrink-0"
                        onClick={() => setTagManagerOpen(true)}
                        aria-label="Διαχείριση ετικετών"
                    >
                        <Tag className="w-4 h-4" aria-hidden="true" />
                        Ετικέτες
                    </Button>
                </div>
            </header>

            <div className="flex-1 overflow-hidden p-4 sm:p-6">
                <div className="max-w-[1600px] w-full mx-auto h-full">
                    <Card className="h-full border-border overflow-hidden flex flex-col">
                        <ExerciseBankView initialFilterTag={initialTag} />
                    </Card>
                </div>
            </div>

            <Dialog open={tagManagerOpen} onOpenChange={setTagManagerOpen}>
                <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Διαχείριση Ετικετών</DialogTitle>
                    </DialogHeader>
                    <TagManager
                        compact
                        onViewInBank={(tag) => {
                            setTagManagerOpen(false);
                            navigate(`/exercise-bank?tag=${encodeURIComponent(tag)}`);
                        }}
                    />
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default ExerciseBankPage;
