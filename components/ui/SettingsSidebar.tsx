"use client";

import React from 'react';
import { cn } from '@/lib/utils';

interface SidebarItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  description?: string;
  badge?: string;
}

interface SettingsSidebarProps {
  items: readonly SidebarItem[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}

export function SettingsSidebar({
  items,
  activeId,
  onSelect,
  className,
}: SettingsSidebarProps) {
  return (
    <aside className={cn('w-64 flex-shrink-0 hidden lg:block', className)}>
      <nav className="space-y-1 p-1" aria-label="Ενότητες ρυθμίσεων">
        {items.map((item) => {
          const isActive = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'w-full min-h-11 flex items-start gap-3 px-3 py-2.5 rounded-md text-left transition-colors',
                isActive
                  ? 'bg-accent text-foreground font-medium'
                  : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
              )}
            >
              <span
                className={cn('flex-shrink-0 w-4 h-4 mt-0.5', isActive ? 'text-primary' : 'text-muted-foreground')}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <div className="flex-1 min-w-0">
                <span className="text-sm truncate block">{item.label}</span>
                {item.description && (
                  <span className="text-xs text-muted-foreground truncate block mt-0.5">
                    {item.description}
                  </span>
                )}
                {item.badge && (
                  <span className="inline-block mt-1 px-1.5 py-0.5 text-xs font-medium rounded-md bg-primary/10 text-primary">
                    {item.badge}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
