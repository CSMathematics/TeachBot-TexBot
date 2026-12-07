import React, { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from '../Sidebar';

const MainLayout: React.FC = () => {
  const location = useLocation();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openMobileDrawer = () => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    setMobileMenuOpen(true);
  };

  const closeMobileDrawer = () => {
    const dialog = drawerRef.current;
    if (dialog?.open) {
      dialog.close();
    }
    setMobileMenuOpen(false);
  };

  // Close mobile drawer automatically on navigation
  useEffect(() => {
    closeMobileDrawer();
  }, [location.pathname]);

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground overflow-hidden lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Μετάβαση στο περιεχόμενο
      </a>

      {/* Mobile header bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card px-3 lg:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openMobileDrawer}
            aria-label="Άνοιγμα μενού"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="min-h-11 min-w-11 -ml-1.5 flex items-center justify-center rounded-md text-foreground hover:bg-accent transition-colors"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>
          <Link to="/" className="flex items-center gap-2 font-medium text-base">
            <span
              aria-hidden="true"
              className="w-6 h-6 rounded bg-primary text-primary-foreground flex items-center justify-center font-sans font-medium text-xs"
            >
              Σ
            </span>
            <span>EduTeX</span>
          </Link>
        </div>
      </header>

      {/* Desktop persistent sidebar */}
      <div className="hidden lg:flex lg:h-full">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(prev => !prev)}
        />
      </div>

      {/* Mobile modal drawer */}
      <dialog
        ref={drawerRef}
        id="mobile-nav-drawer"
        aria-label="Ενότητες εφαρμογής"
        onClose={() => setMobileMenuOpen(false)}
        onClick={(e) => {
          if (e.target === drawerRef.current) {
            closeMobileDrawer();
          }
        }}
        className="m-0 h-dvh max-h-none w-fit max-w-[85vw] border-0 bg-transparent p-0 backdrop:bg-black/50 lg:hidden"
      >
        <Sidebar mobile onClose={closeMobileDrawer} className="h-dvh shadow-xl" />
      </dialog>

      <main id="main-content" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-y-auto focus:outline-none">
        <Outlet />
      </main>
    </div>
  );
};

export default MainLayout;
