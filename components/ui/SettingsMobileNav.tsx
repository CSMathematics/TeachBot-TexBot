"use client";

import React from 'react';
import { cn } from '@/lib/utils';
import { Select } from '../ui';

interface SidebarItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  description?: string;
  badge?: string;
}

interface SettingsMobileNavProps {
  items: readonly SidebarItem[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
}

export function SettingsMobileNav({
  items,
  activeId,
  onSelect,
  className,
}: SettingsMobileNavProps) {
  const activeItem = items.find((i) => i.id === activeId);

  return (
    <div className={cn('lg:hidden mb-6', className)}>
      <label htmlFor="settings-nav-select" className="sr-only">
        Επιλέξτε ενότητα ρυθμίσεων
      </label>
      <Select
        id="settings-nav-select"
        value={activeId}
        onChange={(e) => onSelect(e.target.value)}
        className="min-h-11 font-medium"
      >
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </Select>
      {activeItem && activeItem.description && (
        <p className="mt-1.5 text-xs text-muted-foreground">{activeItem.description}</p>
      )}
    </div>
  );
}
