import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui';
import { BookOpen } from 'lucide-react';
import { ExerciseBankView } from './ExerciseBankView';

interface ExerciseBankModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSelect: (exercise: any) => void;
}

export function ExerciseBankModal({ open, onOpenChange, onSelect }: ExerciseBankModalProps) {
    const handleSelect = (ex: any) => {
        onSelect(ex);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-6xl w-full h-[85vh] flex flex-col p-0 gap-0 overflow-hidden bg-background">
                <DialogHeader className="px-6 py-4 border-b border-border bg-card flex-none shrink-0">
                    <DialogTitle className="text-xl flex items-center gap-2 text-foreground">
                        <BookOpen className="w-4 h-4 text-primary" />
                        Τράπεζα Ασκήσεων
                    </DialogTitle>
                    <DialogDescription className="text-muted-foreground">
                        Αναζητήστε και επιλέξτε ασκήσεις από τη συλλογή σας ή από το κοινό αποθετήριο.
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-hidden relative">
                    {/* Render the view conditionally so it cleanly mounts/unmounts and refetches whenever opened */}
                    {open && <ExerciseBankView embedded={true} onSelect={handleSelect} />}
                </div>
            </DialogContent>
        </Dialog>
    );
}
