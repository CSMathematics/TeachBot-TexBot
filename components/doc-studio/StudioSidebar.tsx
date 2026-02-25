import React from 'react';
import { NavLink } from 'react-router-dom';
import {
    FileText,
    Layout,
    Image,
    Table as TableIcon,
    Presentation,
    BookOpen,
    LayoutTemplate,
    Home,
    Settings,
    ChevronRight,
    LineChart,
    LucideIcon
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../ui';

interface ToolItem {
    type?: 'separator';
    title: string;
    icon?: LucideIcon;
    href?: string;
    description?: string;
    end?: boolean;
    color?: string;
}

export const StudioSidebar: React.FC = React.memo(() => {
    const tools: ToolItem[] = [
        {
            title: 'Article Writer',
            icon: FileText,
            href: '/studio/document',
            description: 'Write articles & reports',
            color: 'text-orange-500'
        },
        {
            title: 'Presentation Maker',
            icon: Presentation,
            href: '/studio/presentation',
            description: 'Create slide decks',
            color: 'text-blue-500'
        },
        {
            type: 'separator',
            title: 'Assets'
        },
        {
            title: 'Figure Wizard',
            icon: Image,
            href: '/studio/figure',
            description: 'Generate diagrams',
            color: 'text-green-500'
        },
        {
            title: 'PGFPlots Specialist',
            icon: LineChart,
            href: '/studio/pgfplots',
            description: 'Advanced data plots',
            color: 'text-teal-500'
        },
        {
            title: 'Table Architect',
            icon: TableIcon,
            href: '/studio/table',
            description: 'Format complex tables',
            color: 'text-purple-500'
        },
        {
            title: 'Bibliography Manager',
            icon: BookOpen,
            href: '/studio/bibliography',
            description: 'Manage citations',
            color: 'text-yellow-500'
        },
        {
            type: 'separator',
            title: 'Resources'
        },
        {
            title: 'Template Curator',
            icon: LayoutTemplate,
            href: '/studio/template',
            description: 'Browse templates',
            color: 'text-pink-500'
        },
    ];

    return (
        <div className="flex flex-col gap-1 w-full">
            <nav className="flex-1 space-y-1">
                {tools.map((tool, index) => {
                    if (tool.type === 'separator') {
                        return (
                            <div key={index} className="px-2 py-2 mt-4 first:mt-0">
                                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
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
                                "group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 relative",
                                isActive
                                    ? "bg-primary/10 text-primary shadow-sm ring-1 ring-primary/20"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            )}
                        >
                            {({ isActive }) => (
                                <>
                                    <Icon className={cn(
                                        "w-4 h-4 transition-colors shrink-0",
                                        isActive ? "text-primary" : tool.color || "text-muted-foreground group-hover:text-foreground"
                                    )} />
                                    <div className="flex-1 min-w-0">
                                        <div className="truncate">{tool.title}</div>
                                    </div>
                                    {isActive && (
                                        <ChevronRight className="w-3 h-3 text-primary/50 animate-in fade-in slide-in-from-left-1" />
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
