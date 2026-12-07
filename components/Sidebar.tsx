import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  FileCheck,
  BookOpen,
  GraduationCap,
  Settings,
  Bot,
  FileText,
  GitBranch,
  Layout,
  LayoutTemplate,
  SquarePen,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { cn } from '../lib/utils';

interface NavItem {
  to: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  label: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Δημιουργία',
    items: [
      { to: '/', icon: LayoutDashboard, label: 'Αρχική' },
      { to: '/create', icon: FileCheck, label: 'Διαγωνίσματα' },
      { to: '/worksheet', icon: FileText, label: 'Φυλλάδια' },
      { to: '/exercise-creator', icon: SquarePen, label: 'Δημιουργία Άσκησης' },
    ],
  },
  {
    title: 'Περιεχόμενο',
    items: [
      { to: '/library', icon: BookOpen, label: 'Βιβλιοθήκη' },
      { to: '/exercise-bank', icon: Database, label: 'Τράπεζα Ασκήσεων' },
      { to: '/curriculum', icon: GraduationCap, label: 'Διδακτέα Ύλη' },
    ],
  },
  {
    title: 'Εργαλεία',
    items: [
      { to: '/studio', icon: Layout, label: 'Doc Studio' },
      { to: '/studio/template', icon: LayoutTemplate, label: 'Πρότυπα' },
      { to: '/flowchart', icon: GitBranch, label: 'Διαγράμματα Ροής' },
      { to: '/agents', icon: Bot, label: 'Agents AI' },
    ],
  },
];

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
  mobile?: boolean;
  onClose?: () => void;
  className?: string;
}

const Sidebar: React.FC<SidebarProps> = ({
  collapsed = false,
  onToggle,
  mobile = false,
  onClose,
  className,
}) => {
  const location = useLocation();
  const isCollapsed = mobile ? false : collapsed;
  const settingsActive = location.pathname === '/settings';

  return (
    <aside
      className={cn(
        'h-full bg-card border-r border-border flex flex-col shrink-0',
        isCollapsed ? 'w-16' : 'w-64',
        className
      )}
    >
      {/* Header */}
      <div className="h-14 px-3 border-b border-border flex items-center justify-between gap-2 shrink-0">
        <Link
          to="/"
          onClick={onClose}
          className={cn(
            'flex items-center gap-2.5 min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isCollapsed && 'mx-auto'
          )}
          aria-label={isCollapsed ? 'Αρχική EduTeX' : undefined}
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center font-sans font-medium text-base shrink-0"
          >
            Σ
          </span>
          {!isCollapsed && (
            <span className="font-medium text-base text-foreground truncate">
              EduTeX
            </span>
          )}
        </Link>

        {mobile && onClose && (
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="min-h-11 min-w-11 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0"
            aria-label="Κλείσιμο μενού"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {!mobile && onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className="p-2 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors shrink-0"
            aria-label={isCollapsed ? 'Ανάπτυξη μενού' : 'Σύμπτυξη μενού'}
            title={isCollapsed ? 'Ανάπτυξη μενού' : 'Σύμπτυξη μενού'}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        aria-label="Κύριο μενού"
        className="flex-1 overflow-y-auto px-2 py-3 space-y-6"
      >
        {NAV_GROUPS.map((group, groupIdx) => (
          <div key={group.title} className="space-y-1">
            {!isCollapsed ? (
              <p className="px-2.5 pb-2 text-xs font-medium text-muted-foreground">
                {group.title}
              </p>
            ) : (
              groupIdx > 0 && <div className="mx-2 border-t border-border my-2" aria-hidden="true" />
            )}

            <ul className="space-y-0.5">
              {group.items.map(link => {
                const isActive =
                  link.to === '/'
                    ? location.pathname === '/'
                    : location.pathname === link.to ||
                      (link.to === '/studio' &&
                        location.pathname.startsWith('/studio/') &&
                        location.pathname !== '/studio/template');
                const Icon = link.icon;
                return (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      onClick={onClose}
                      title={isCollapsed ? link.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-2 rounded-md text-sm transition-colors min-w-0',
                        isCollapsed ? 'justify-center px-0 py-2.5' : 'px-2.5 py-2',
                        isActive
                          ? 'bg-accent text-foreground font-medium'
                          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                      )}
                    >
                      <Icon
                        className={cn(
                          'w-4 h-4 shrink-0',
                          isActive ? 'text-primary' : 'text-muted-foreground'
                        )}
                        aria-hidden={true}
                      />
                      {!isCollapsed && (
                        <span className="truncate">{link.label}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-border shrink-0">
        <Link
          to="/settings"
          onClick={onClose}
          title={isCollapsed ? 'Ρυθμίσεις' : undefined}
          aria-current={settingsActive ? 'page' : undefined}
          className={cn(
            'flex items-center gap-2 rounded-md text-sm transition-colors min-w-0',
            isCollapsed ? 'justify-center px-0 py-2.5' : 'px-2.5 py-2',
            settingsActive
              ? 'bg-accent text-foreground font-medium'
              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
          )}
        >
          <Settings
            className={cn(
              'w-4 h-4 shrink-0',
              settingsActive ? 'text-primary' : 'text-muted-foreground'
            )}
            aria-hidden="true"
          />
          {!isCollapsed && <span className="truncate">Ρυθμίσεις</span>}
        </Link>
      </div>
    </aside>
  );
};

export default Sidebar;
