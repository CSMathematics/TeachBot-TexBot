import React, { ReactNode, useState } from 'react';
import { cn } from '../../lib/utils';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { StudioSidebar } from './StudioSidebar';
import { ChevronDown, ChevronRight, Compass, FolderTree, Settings2 } from 'lucide-react';

interface StudioWorkspaceProps {
    /** The content for the left configuration panel */
    configPanel?: ReactNode;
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
        <div className="flex flex-col h-full overflow-hidden bg-background/50 backdrop-blur-sm">
            {/* Workspace Header */}
            <div className="h-14 border-b flex items-center justify-between px-6 bg-background/95 sticky top-0 z-10">
                <div className="flex items-center gap-3">
                    {Icon && (
                        <div className={cn("p-1.5 rounded-md", iconBgColor)}>
                            <Icon className={cn("w-5 h-5", iconColor)} />
                        </div>
                    )}
                    <h1 className="font-semibold text-lg tracking-tight">{title}</h1>
                </div>
                <div className="flex items-center gap-2">
                    {actions}
                </div>
            </div>

            {/* Split View Content */}
            <div className="flex-1 overflow-hidden relative">
                <Group direction="horizontal">
                    {/* Left Panel */}
                    <Panel
                        defaultSize={20}
                        minSize={10}
                        className="bg-card/50 flex flex-col h-full"
                    >
                        {/* Tabs Header */}
                        <div className="flex items-center gap-1 p-1.5 border-b border-border/40 shrink-0 bg-muted/20">
                            <button
                                onClick={() => setActiveTab('tools')}
                                className={cn(
                                    "flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-medium rounded-md transition-all",
                                    activeTab === 'tools' ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                )}
                            >
                                <Compass className="w-3.5 h-3.5" />
                                <span>Tools</span>
                            </button>

                            {fileExplorer && (
                                <button
                                    onClick={() => setActiveTab('files')}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-medium rounded-md transition-all",
                                        activeTab === 'files' ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                                    )}
                                >
                                    <FolderTree className="w-3.5 h-3.5" />
                                    <span>Files</span>
                                </button>
                            )}
                        </div>

                        {/* Tab Content */}
                        <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-muted-foreground/20 hover:scrollbar-thumb-muted-foreground/40 flex flex-col p-2">
                            {activeTab === 'tools' && (
                                <div className="animate-in fade-in slide-in-from-bottom-2 duration-200 flex flex-col gap-6">
                                    <StudioSidebar />
                                    {configPanel && (
                                        <div className="pb-6 border-b border-border/40">
                                            {configPanel}
                                        </div>
                                    )}
                                </div>
                            )}

                            {activeTab === 'files' && fileExplorer && (
                                <div className="animate-in fade-in slide-in-from-bottom-2 duration-200">
                                    {fileExplorer}
                                </div>
                            )}
                        </div>
                    </Panel>

                    <Separator className="w-1.5 md:w-2 bg-slate-200 dark:bg-slate-800 hover:bg-orange-500/80 transition-colors cursor-col-resize active:bg-orange-500 z-20" />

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
                        <Separator className="w-1.5 md:w-2 bg-slate-200 dark:bg-slate-800 hover:bg-orange-500/80 transition-colors cursor-col-resize active:bg-orange-500 z-20" />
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
