import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Wand2, BookOpen, GraduationCap, Settings, Bot, FileText, GitBranch, Layout, LayoutTemplate, Square, SquarePen, Database, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '../lib/utils';
import { AGENT_REGISTRY } from '../services/agentRegistry';

const links = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/agents', icon: Bot, label: 'Agent Hub' },
  { to: '/studio', icon: Layout, label: 'Doc Studio' },
  { to: '/create', icon: Wand2, label: 'Exam Creator' },
  { to: '/worksheet', icon: FileText, label: 'Worksheet' },
  { to: '/exercise-creator', icon: SquarePen, label: 'Exercise Creator' },
  { to: '/flowchart', icon: GitBranch, label: 'Flowchart' },
  { to: '/studio/template', icon: LayoutTemplate, label: 'Templates' },
  { to: '/library', icon: BookOpen, label: 'Library' },
  { to: '/exercise-bank', icon: Database, label: 'Exercise Bank' },
  { to: '/curriculum', icon: GraduationCap, label: 'Curriculum' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ collapsed = false, onToggle }) => {
  const location = useLocation();

  return (
    <aside className={cn(
      "h-screen glass border-r border-white/20 dark:border-white/5 flex flex-col z-50 relative transition-all duration-300 ease-in-out",
      collapsed ? "w-16" : "w-64"
    )} style={{ willChange: 'width' }}>
      {/* Logo */}
      <div className="p-4 border-b border-white/10 dark:border-white/5 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20 shadow-inner shrink-0">
            <Bot className="w-5 h-5 text-primary" />
          </div>
          {!collapsed && (
            <div className="flex flex-col overflow-hidden">
              <span className="font-bold text-lg tracking-tight leading-none text-foreground">EduTeX</span>
              <span className="text-[10px] font-medium text-muted-foreground ml-0.5 tracking-wider uppercase">AI Assistant</span>
            </div>
          )}
        </Link>
        {onToggle && (
          <button
            onClick={onToggle}
            className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-1 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
        {links.map(link => {
          const isActive = location.pathname === link.to;
          const Icon = link.icon;
          return (
            <Link
              key={link.to}
              to={link.to}
              title={collapsed ? link.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl text-sm font-medium transition-all duration-200 group relative overflow-hidden",
                collapsed ? "px-0 py-2.5 justify-center" : "px-3.5 py-3",
                isActive
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/25"
                  : "text-muted-foreground hover:bg-white/50 dark:hover:bg-white/5 hover:text-foreground hover:shadow-sm"
              )}
            >
              <Icon className={cn("w-5 h-5 transition-transform duration-200 group-hover:scale-110 shrink-0", isActive && "bg-transparent")} />
              {!collapsed && <span className="relative z-10 truncate">{link.label}</span>}
              {isActive && <div className="absolute inset-0 bg-gradient-to-r from-primary to-primary/90 opacity-100 -z-0" />}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-white/10 dark:border-white/5 bg-white/30 dark:bg-black/20 backdrop-blur-sm">
        {collapsed ? (
          <div className="flex justify-center">
            <span className="text-[9px] bg-primary/10 text-primary px-1 py-0.5 rounded-full border border-primary/10">
              {AGENT_REGISTRY.length}
            </span>
          </div>
        ) : (
          <div className="text-xs text-muted-foreground px-2 flex justify-between items-center">
            <span className="font-medium opacity-80">EduTeX v2.1</span>
            <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full border border-primary/10">
              {AGENT_REGISTRY.length} Agents
            </span>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;