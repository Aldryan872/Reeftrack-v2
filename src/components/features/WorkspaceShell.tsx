'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  BookOpen,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Sun,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { UserRole } from '@prisma/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/primitives';
import { ReefTrackLogo } from '@/components/icons/AnimatedIcons';
import { useThemeMode } from '@/components/providers/AppProviders';
import { QrScannerModal } from './QrScannerModal';
import { UserManualModal } from './UserManualModal';
import { SusEvaluationModal } from './SusEvaluationModal';

const SIDEBAR_STORAGE_KEY = 'reeftrack_sidebar_collapsed';

function getUserInitials(name: string): string {
  const cleaned = name
    .replace(/^(dr\.?|engr\.?|mr\.?|ms\.?|mrs\.?|prof\.?)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface NavItem {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export function WorkspaceShell({
  roleTitle,
  userName,
  userEmail,
  accent,
  navItems,
  activeTab,
  onTabChange,
  onQrFound,
  children,
}: {
  roleTitle: string;
  userName: string;
  userEmail: string;
  accent: 'teal' | 'coral';
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (key: string) => void;
  onQrFound?: (code: string) => void;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { darkMode, toggleDarkMode } = useThemeMode();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [susOpen, setSusOpen] = useState(false);
  const resizeTimerRef = useRef<number | null>(null);

  // Hydrate persisted desktop collapse state (SSR-safe)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === 'true') {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, []);

  useEffect(() => {
    return () => {
      if (resizeTimerRef.current !== null) {
        window.clearTimeout(resizeTimerRef.current);
      }
    };
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      if (resizeTimerRef.current !== null) {
        window.clearTimeout(resizeTimerRef.current);
      }
      // Notify Leaflet GIS maps and Recharts ResponsiveContainers after width animation
      resizeTimerRef.current = window.setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
        resizeTimerRef.current = null;
      }, 220);
      return next;
    });
  }, []);

  // Keyboard shortcuts: Ctrl+B / Cmd+B toggles sidebar; Escape closes mobile drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        toggleSidebarCollapsed();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebarCollapsed, mobileMenuOpen]);

  const roleKey: UserRole =
    accent === 'coral' ? 'BFAR_LGU_OFFICIAL' : 'FACULTY_RESEARCHER';

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    toast.success('Signed out of ReefTrack.');
    router.push('/login');
    router.refresh();
  };

  const bannerBg =
    accent === 'coral'
      ? 'bg-gradient-to-r from-[#d94d32] to-[#df583b]'
      : 'bg-gradient-to-r from-[#132b3a] via-[#184b5d] to-[#1d6f82]';

  const activePillBg =
    accent === 'coral'
      ? 'bg-[#fdece8] text-[#b93b21] dark:bg-[#3a1d19] dark:text-[#fca5a5]'
      : 'bg-[#e4f3f6] text-[#155a6a] dark:bg-[#143444] dark:text-[#7dd3e8]';

  const initials = getUserInitials(userName);

  // On mobile slide-over drawer (< lg), always show full labels
  const isCompactDesktop = sidebarCollapsed && !mobileMenuOpen;

  return (
      <div className="min-h-screen bg-[#f2f7f9] dark:bg-[#08151f] flex flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-30 h-16 border-b border-border bg-white/95 dark:bg-[#0b1b26]/95 backdrop-blur-md px-4 lg:px-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* Mobile Drawer Toggle (< lg) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden rounded-md p-2 hover:bg-muted cursor-pointer"
              aria-label="Toggle mobile navigation"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            {/* Desktop Collapsible Sidebar Toggle (lg+) */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={toggleSidebarCollapsed}
                  className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                  aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-expanded={!sidebarCollapsed}
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="h-4 w-4 text-[#1d6f82]" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {sidebarCollapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
              </TooltipContent>
            </Tooltip>

            <Link href="/">
              <ReefTrackLogo />
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <Button
              size="sm"
              variant="soft"
              onClick={() => setScannerOpen(true)}
              className="hidden sm:inline-flex"
            >
              <QrCode className="h-4 w-4" /> Scan QR
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setManualOpen(true)}
              className="hidden md:inline-flex text-xs"
              title="Open ACRPF User Manual"
            >
              <BookOpen className="h-4 w-4 text-[#1d6f82]" /> Manual
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSusOpen(true)}
              className="hidden md:inline-flex text-xs"
              title="Submit SUS Usability Survey (Chapter IV UAT)"
            >
              <ClipboardCheck className="h-4 w-4 text-[#df583b]" /> SUS Survey
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Badge variant={accent === 'coral' ? 'coral' : 'teal'} className="hidden lg:inline-flex">
              {roleTitle}
            </Badge>
            <Button size="sm" variant="outline" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </header>

        <div className="relative flex flex-1 w-full">
          {/* Mobile Backdrop Overlay (< lg) */}
          {mobileMenuOpen && (
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 top-16 z-30 bg-[#08151f]/45 backdrop-blur-[1px] lg:hidden"
              aria-hidden="true"
            />
          )}

          {/* Collapsible Left Sidebar Navigation */}
          <aside
            data-collapsed={isCompactDesktop ? 'true' : 'false'}
            className={`${
              mobileMenuOpen
                ? 'fixed inset-y-16 left-0 z-40 flex w-64 shadow-xl'
                : 'hidden'
            } lg:sticky lg:top-16 lg:z-20 lg:flex lg:h-[calc(100vh-4rem)] lg:shadow-none flex-col justify-between shrink-0 border-r border-border bg-white dark:bg-[#0b1b26] transition-[width] duration-200 ease-out overflow-x-hidden overflow-y-auto ${
              isCompactDesktop ? 'lg:w-[72px] p-2.5' : 'lg:w-60 xl:w-64 p-3.5 xl:p-4'
            }`}
          >
            <div>
              {/* Role Profile Banner -> Compact Monogram Avatar when collapsed */}
              {isCompactDesktop ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className={`mx-auto flex h-11 w-11 items-center justify-center rounded-xl font-display text-xs font-extrabold tracking-wide text-white shadow-xs focus:outline-none focus:ring-2 focus:ring-[#1d6f82] ${bannerBg}`}
                      aria-label={`${roleTitle}: ${userName}`}
                    >
                      {initials}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="space-y-0.5">
                    <div className="text-[10px] uppercase tracking-wider opacity-75">
                      {roleTitle}
                    </div>
                    <div className="font-bold">{userName}</div>
                    <div className="font-mono text-[10px] opacity-80">{userEmail}</div>
                  </TooltipContent>
                </Tooltip>
              ) : (
                <div className={`rounded-xl p-4 text-white shadow-xs ${bannerBg}`}>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] opacity-85">
                    {roleTitle}
                  </div>
                  <div className="mt-1 font-display text-sm font-bold truncate">
                    {userName}
                  </div>
                  <div className="text-[11px] opacity-85 truncate font-mono">{userEmail}</div>
                </div>
              )}

              {/* Navigation Items */}
              <nav className={`${isCompactDesktop ? 'mt-4' : 'mt-5'} space-y-1`}>
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.key;
                  const hasBadge = item.badge !== undefined && item.badge > 0;

                  const navButton = (
                    <button
                      type="button"
                      onClick={() => {
                        onTabChange(item.key);
                        setMobileMenuOpen(false);
                      }}
                      aria-label={item.label}
                      className={`relative flex w-full items-center rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isCompactDesktop
                          ? 'justify-center px-0 py-2.5'
                          : 'justify-between px-3 py-2.5'
                      } ${
                        isActive
                          ? activePillBg
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId={`active-sidebar-pill-${accent}`}
                          className={`absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r ${
                            accent === 'coral' ? 'bg-[#df583b]' : 'bg-[#1d6f82]'
                          }`}
                        />
                      )}

                      {isCompactDesktop ? (
                        <span className="relative flex items-center justify-center">
                          <Icon className="h-[18px] w-[18px] shrink-0" />
                          {hasBadge && (
                            <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#df583b] px-1 font-mono text-[9px] font-bold text-white ring-2 ring-white dark:ring-[#0b1b26]">
                              {item.badge}
                            </span>
                          )}
                        </span>
                      ) : (
                        <>
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {hasBadge && (
                            <span className="rounded-full bg-[#df583b] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shrink-0">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );

                  if (isCompactDesktop) {
                    return (
                      <Tooltip key={item.key}>
                        <TooltipTrigger asChild>{navButton}</TooltipTrigger>
                        <TooltipContent side="right" className="flex items-center gap-2">
                          <span>{item.label}</span>
                          {hasBadge && (
                            <span className="rounded-full bg-[#df583b] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                              {item.badge}
                            </span>
                          )}
                        </TooltipContent>
                      </Tooltip>
                    );
                  }

                  return <React.Fragment key={item.key}>{navButton}</React.Fragment>;
                })}
              </nav>

              <div className="mt-6 sm:hidden">
                <Button
                  size="sm"
                  variant="soft"
                  className="w-full"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setScannerOpen(true);
                  }}
                >
                  <QrCode className="h-4 w-4" /> Scan Batch QR
                </Button>
              </div>
            </div>

            {/* Bottom Desktop Collapse / Expand Footer Button */}
            <div className="hidden lg:block pt-3 mt-4 border-t border-border/80">
              {isCompactDesktop ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={toggleSidebarCollapsed}
                      aria-label="Expand sidebar"
                      className="flex w-full items-center justify-center rounded-lg py-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Expand sidebar (Ctrl+B)</TooltipContent>
                </Tooltip>
              ) : (
                <button
                  type="button"
                  onClick={toggleSidebarCollapsed}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <ChevronsLeft className="h-4 w-4" />
                    Collapse Sidebar
                  </span>
                  <kbd className="rounded border border-border bg-muted/70 px-1.5 py-0.5 font-mono text-[10px]">
                    Ctrl+B
                  </kbd>
                </button>
              )}
            </div>
          </aside>

          {/* Full-Width Fluid Workspace Canvas */}
          <main id="main-content" className="flex-1 min-w-0 p-4 sm:p-6 xl:px-8 xl:py-7">
            <div className="mx-auto w-full max-w-[1640px]">{children}</div>
          </main>
        </div>

        <QrScannerModal
          open={scannerOpen}
          onOpenChange={setScannerOpen}
          onScannedBatchCode={onQrFound}
        />
        <UserManualModal role={roleKey} open={manualOpen} onOpenChange={setManualOpen} />
        <SusEvaluationModal open={susOpen} onOpenChange={setSusOpen} />
      </div>
  );
}
