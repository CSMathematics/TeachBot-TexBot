import React from 'react';
import { NavLink } from 'react-router-dom';
import {
    FileText,
    Image,
    Table as TableIcon,
    Presentation,
    BookOpen,
    LayoutTemplate,
    ChevronRight,
    LineChart,
    LucideIcon
} from 'lucide-react';
import { cn } from '../../lib/utils';

interface ToolItem {
    type?: 'separator';
    title: string;
    icon?: LucideIcon;
    href?: string;
    end?: boolean;
    color?: string;
}

export const StudioSidebar: React.FC = React.memo(() => {
    const tools: ToolItem[] = [
        {
            title: 'Συγγραφέας Άρθρων',
            icon: FileText,
            href: '/studio/document',
            color: 'text-orange-500'
        },
        {
            title: 'Δημιουργία Παρουσιάσεων',
            icon: Presentation,
            href: '/studio/presentation',
            color: 'text-blue-500'
        },
        {
            type: 'separator',
            title: 'Στοιχεία'
        },
        {
            title: 'Σχεδιαστής TikZ',
            icon: Image,
            href: '/studio/figure',
            color: 'text-emerald-500'
        },
        {
            title: 'Γραφήματα PGFPlots',
            icon: LineChart,
            href: '/studio/pgfplots',
            color: 'text-teal-500'
        },
        {
            title: 'Αρχιτέκτονας Πινάκων',
            icon: TableIcon,
            href: '/studio/table',
            color: 'text-cyan-500'
        },
        {
            title: 'Διαχείριση Βιβλιογραφίας',
            icon: BookOpen,
            href: '/studio/bibliography',
            color: 'text-amber-500'
        },
        {
            type: 'separator',
            title: 'Πόροι'
        },
        {
            title: 'Συλλογή Προτύπων',
            icon: LayoutTemplate,
            href: '/studio/template',
            color: 'text-sky-500'
        },
    ];

    return (
        <div className="flex flex-col gap-1 w-full">
            <nav aria-label="Εργαλεία Doc Studio" className="flex-1 space-y-1">
                {tools.map((tool, index) => {
                    if (tool.type === 'separator') {
                        return (
                            <div key={index} className="px-2 py-2 mt-4 first:mt-0">
                                <h3 className="text-xs font-medium text-muted-foreground">
                                    {tool.title}
                                </h3>
                            </div>
                        );
                    }

                    const Icon = tool.icon!;

                    return (
                        <NavLink
                            key={tool.href}
                            to={tool.href!}
                            end={tool.end}
                            className={({ isActive }) => cn(
                                "group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200 relative",
                                isActive
                                    ? "bg-primary/10 text-primary shadow-sm ring-1 ring-primary/20"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    <Icon
                                        aria-hidden="true"
                                        className={cn(
                                            "w-4 h-4 transition-colors shrink-0",
                                            isActive ? "text-primary" : tool.color || "text-muted-foreground group-hover:text-foreground"
                                        )}
                                    />
                                    <div className="flex-1 min-w-0">
                                        <div className="truncate">{tool.title}</div>
                                    </div>
                                    {isActive && (
                                        <ChevronRight className="w-4 h-4 text-primary/50" aria-hidden="true" />
                                    )}
                                </>
                            )}
                        </NavLink>
                    );
                })}
            </nav>
        </div>
    );
});
