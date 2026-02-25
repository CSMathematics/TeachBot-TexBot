import React, { useState } from 'react';
import { Button, Input } from '../ui';
import {
    FileText,
    Folder,
    Plus,
    Trash2,
    Edit2,
    Check,
    X,
    FileImage
} from 'lucide-react';
import { cn } from '../../lib/utils';

export interface FileItem {
    id: string;
    name: string;
    content: string;
    timestamp?: number;
}

interface StudioFileExplorerProps {
    files: FileItem[];
    activeFileId: string | null;
    onAddFile: (name: string) => void;
    onDeleteFile: (id: string) => void;
    onRenameFile: (id: string, newName: string) => void;
    onSelectFile: (id: string) => void;
}

export const StudioFileExplorer: React.FC<StudioFileExplorerProps> = React.memo(({
    files,
    activeFileId,
    onAddFile,
    onDeleteFile,
    onRenameFile,
    onSelectFile
}) => {
    const [isAdding, setIsAdding] = useState(false);
    const [newFileName, setNewFileName] = useState('');
    const [renamingId, setRenamingId] = useState<string | null>(null);
    const [renameValue, setRenameValue] = useState('');

    const handleAddSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (newFileName.trim()) {
            // Auto append .tex if no extension provided
            const finalName = newFileName.includes('.') ? newFileName : `${newFileName}.tex`;
            onAddFile(finalName);
            setNewFileName('');
            setIsAdding(false);
        }
    };

    const handleRenameSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (renamingId && renameValue.trim()) {
            const finalName = renameValue.includes('.') ? renameValue : `${renameValue}.tex`;
            onRenameFile(renamingId, finalName);
            setRenamingId(null);
        }
    };

    const getFileIcon = (name: string) => {
        if (name.endsWith('.tex') || name.endsWith('.sty') || name.endsWith('.cls')) {
            return <FileText className="w-4 h-4 text-orange-500" />;
        }
        if (name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.pdf')) {
            return <FileImage className="w-4 h-4 text-blue-500" />;
        }
        return <FileText className="w-4 h-4 text-muted-foreground" />;
    };

    return (
        <div className="flex flex-col w-full">
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <Folder className="w-3.5 h-3.5" />
                    Project Files
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 hover:bg-primary/10 hover:text-primary"
                    onClick={() => setIsAdding(true)}
                >
                    <Plus className="w-4 h-4" />
                </Button>
            </div>

            <div className="space-y-0.5">
                {isAdding && (
                    <form onSubmit={handleAddSubmit} className="flex items-center gap-1 px-2 py-1.5 bg-muted/50 rounded-md">
                        <FileText className="w-4 h-4 text-orange-500 shrink-0" />
                        <Input
                            autoFocus
                            value={newFileName}
                            onChange={(e) => setNewFileName(e.target.value)}
                            placeholder="filename.tex"
                            className="h-6 text-xs px-1.5 bg-background border-none focus-visible:ring-1 focus-visible:ring-primary shadow-sm"
                            onBlur={() => setIsAdding(false)}
                            onKeyDown={(e) => {
                                if (e.key === 'Escape') setIsAdding(false);
                            }}
                        />
                    </form>
                )}

                {files.length === 0 && !isAdding && (
                    <div className="text-xs text-muted-foreground italic text-center py-4 bg-muted/30 rounded-md">
                        No files in project.
                    </div>
                )}

                {files.map(file => {
                    const isActive = file.id === activeFileId;
                    const isRenaming = file.id === renamingId;
                    const isMain = file.name === 'main.tex';

                    if (isRenaming) {
                        return (
                            <form key={file.id} onSubmit={handleRenameSubmit} className="flex items-center gap-1 px-2 py-1 bg-muted/50 rounded-md">
                                {getFileIcon(file.name)}
                                <Input
                                    autoFocus
                                    value={renameValue}
                                    onChange={(e) => setRenameValue(e.target.value)}
                                    className="h-6 text-xs px-1.5 bg-background border-none focus-visible:ring-1 focus-visible:ring-primary shadow-sm flex-1"
                                    onBlur={() => setRenamingId(null)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Escape') setRenamingId(null);
                                    }}
                                />
                                <Button type="submit" variant="ghost" size="sm" className="h-5 w-5 p-0 hover:text-green-500 shrink-0">
                                    <Check className="w-3.5 h-3.5" />
                                </Button>
                            </form>
                        );
                    }

                    return (
                        <div
                            key={file.id}
                            className={cn(
                                "group flex items-center justify-between px-2 py-1.5 text-sm rounded-md cursor-pointer transition-colors",
                                isActive
                                    ? "bg-primary/10 text-primary font-medium"
                                    : "text-muted-foreground hover:bg-muted"
                            )}
                            onClick={() => onSelectFile(file.id)}
                        >
                            <div className="flex items-center gap-2 truncate flex-1 min-w-0">
                                <span className="shrink-0">{getFileIcon(file.name)}</span>
                                <span className={cn("truncate", isMain && "font-semibold")}>
                                    {file.name}
                                </span>
                            </div>

                            <div className={cn(
                                "flex items-center gap-0.5 shrink-0 opacity-0 transition-opacity",
                                isActive ? "opacity-100" : "group-hover:opacity-100"
                            )}>
                                {!isMain && (
                                    <>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-6 w-6 p-0 hover:bg-background hover:text-primary transition-colors"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setRenameValue(file.name);
                                                setRenamingId(file.id);
                                            }}
                                        >
                                            <Edit2 className="w-3 h-3" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="h-6 w-6 p-0 hover:bg-destructive/10 hover:text-destructive transition-colors"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onDeleteFile(file.id);
                                            }}
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </Button>
                                    </>
                                )}
                                {isMain && (
                                    <span className="text-[10px] uppercase font-bold text-primary/70 px-1">MAIN</span>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
});
