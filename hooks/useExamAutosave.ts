import { useCallback, useEffect, useRef, useState } from 'react';
import { Exam } from '../types';
import { saveExam } from '../services/storageService';

export type ExamSaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

/** Debounced localStorage autosave with an immediate save action for the Library editor. */
export function useExamAutosave(exam: Exam | null, delay = 800) {
    const examRef = useRef(exam);
    const savedIdRef = useRef(exam?.id ?? null);
    const savedSnapshotRef = useRef(exam ? JSON.stringify(exam) : '');
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [status, setStatus] = useState<ExamSaveStatus>('saved');

    examRef.current = exam;

    const flush = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        const current = examRef.current;
        if (!current) return true;

        const snapshot = JSON.stringify(current);
        if (snapshot === savedSnapshotRef.current) {
            setStatus('saved');
            return true;
        }

        setStatus('saving');
        try {
            const didSave = saveExam(current);
            if (!didSave) throw new Error('Αποτυχία αποθήκευσης');
            savedSnapshotRef.current = snapshot;
            setStatus('saved');
            return true;
        } catch {
            setStatus('error');
            return false;
        }
    }, []);

    useEffect(() => {
        if (!exam) {
            savedSnapshotRef.current = '';
            setStatus('saved');
            return;
        }

        if (exam.id !== savedIdRef.current) {
            savedIdRef.current = exam.id;
            savedSnapshotRef.current = JSON.stringify(exam);
            setStatus('saved');
            return;
        }

        const snapshot = JSON.stringify(exam);
        if (snapshot === savedSnapshotRef.current) return;

        setStatus('dirty');
        timerRef.current = setTimeout(() => {
            timerRef.current = null;
            flush();
        }, delay);

        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
        };
    }, [exam, delay, flush]);

    useEffect(() => {
        const handleBeforeUnload = () => {
            const current = examRef.current;
            if (current && JSON.stringify(current) !== savedSnapshotRef.current) {
                if (!saveExam(current)) setStatus('error');
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, []);

    return { status, saveNow: flush };
}
