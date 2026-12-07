import React, { ReactNode, useState } from 'react';
import { cn } from '../../lib/utils';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { StudioSidebar } from './StudioSidebar';
import { Compass, FolderTree } from 'lucide-react';

interface StudioWorkspaceProps {
    /** The content for the left configuration panel */
    configPanel?: ReactNode;
    /** Pinned footer for the left panel (e.g. primary Generate action) */
    configFooter?: ReactNode;
    /** The content for the file explorer panel */
    fileExplorer?: ReactNode;
    /** The content for the middle editor panel */
    previewPanel: ReactNode;
    /** The content for the right pdf/preview panel (optional) */
    rightPanel?: ReactNode;
    /** Optional toolbar or header actions */
    actions?: ReactNode;
    /** Title of the current workspace/tool */
    title: string;
    /** Icon for the current workspace/tool */
    icon?: React.ElementType;
    iconColor?: string;
    iconBgColor?: string;
}

// Tab option definition
type TabId = 'tools' | 'files';

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = ({
    configPanel,
    configFooter,
    fileExplorer,
    previewPanel,
    rightPanel,
    actions,
    title,
    icon: Icon,
    iconColor = "text-primary",
    iconBgColor = "bg-primary/10"
}) => {
    // Determine initial tab, preferring tools by default
    const [activeTab, setActiveTab] = useState<TabId>('tools');

    return (
        <div className="flex flex-col h-full overflow-hidden bg-background">
            {/* Workspace Header */}
            <div className="h-14 border-b border-border flex items-center justify-between px-6 bg-card sticky top-0 z-10">
                <div className="flex items-center gap-3">
                    {Icon && (
                        <div className={cn("p-1.5 rounded-md", iconBgColor)}>
                            <Icon className={cn("w-4 h-4", iconColor)} aria-hidden="true" />
                        </div>
                    )}
                    <h1 className="font-medium text-lg">{title}</h1>
                </div>
                <div className="flex items-center gap-2">
                    {actions}
                </div>
            </div>

            {/* Split View Content */}
            <div className="flex-1 min-h-0 overflow-hidden relative">
                <Group orientation="horizontal">
                    {/* Left Panel */}
                    <Panel
                        defaultSize={20}
                        minSize={10}
                        className="bg-card/50 flex flex-col h-full min-h-0 overflow-hidden"
                    >
                        {/* Tabs Header */}
                        <div className="flex items-center gap-1 p-1.5 border-b border-border/40 shrink-0 bg-muted/20">
                            <button
                                type="button"
                                onClick={() => setActiveTab('tools')}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-medium rounded-md transition-colors",
                                    activeTab === 'tools' ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                )}
                            >
                                <Compass className="w-4 h-4" aria-hidden="true" />
                                <span>Εργαλεία</span>
                            </button>

                            {fileExplorer && (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('files')}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-medium rounded-md transition-colors",
                                        activeTab === 'files' ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                    )}
                                >
                                    <FolderTree className="w-4 h-4" aria-hidden="true" />
                                    <span>Αρχεία</span>
                                </button>
                            )}
                        </div>

                        {/* Tab Content */}
                        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-muted-foreground/20 hover:scrollbar-thumb-muted-foreground/40 flex flex-col p-3">
                            {activeTab === 'tools' && (
                                <div className="flex flex-col gap-5">
                                    {configPanel && (
                                        <div className="pb-4 border-b border-border/50">
                                            {configPanel}
                                        </div>
                                    )}
                                    <StudioSidebar />
                                </div>
                            )}

                            {activeTab === 'files' && fileExplorer && (
                                <div>
                                    {fileExplorer}
                                </div>
                            )}
                        </div>

                        {configFooter && (
                            <div className="p-3 border-t border-border bg-card shrink-0">
                                {configFooter}
                            </div>
                        )}
                    </Panel>

                    <Separator className="w-1.5 md:w-2 bg-border/60 hover:bg-primary/60 transition-colors cursor-col-resize active:bg-primary z-20" />

                    {/* Middle Panel: Editor */}
                    <Panel
                        defaultSize={configPanel && rightPanel ? 40 : configPanel ? 80 : 100}
                        minSize={10}
                        className="bg-muted/20 flex flex-col h-full relative"
                    >
                        {previewPanel}
                    </Panel>

                    {/* Right Panel: PDF */}
                    {rightPanel && (
                        <Separator className="w-1.5 md:w-2 bg-border/60 hover:bg-primary/60 transition-colors cursor-col-resize active:bg-primary z-20" />
                    )}

                    {rightPanel && (
                        <Panel
                            defaultSize={40}
                            minSize={5}
                            className="bg-background flex flex-col h-full overflow-hidden"
                        >
                            {rightPanel}
                        </Panel>
                    )}
                </Group>
            </div>
        </div>
    );
};
