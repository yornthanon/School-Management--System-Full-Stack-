import React, {useEffect, useMemo, useRef, useState} from 'react';
import {NavLink, useLocation, useNavigate} from 'react-router-dom';
import {
  ChevronDown,
  GraduationCap,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  UserCog,
  X,
} from 'lucide-react';
import {Avatar} from '@/src/components/ui/Avatar';
import {Modal} from '@/src/components/ui/Modal';
import {useAuth} from '@/src/hooks/useAuth';
import {km} from '@/src/lib/i18n/km';
import {cn} from '@/src/lib/utils';

export interface LayoutNavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{className?: string}>;
}

export interface LayoutTopTab {
  label: string;
  to: string;
}

interface WorkspaceShellProps {
  navItems: LayoutNavItem[];
  topTabs: LayoutTopTab[];
  homePath: string;
  children: React.ReactNode;
}

function resolvePageTitle(pathname: string): string {
  if (pathname.includes('/admin/dashboard')) return km.pageTitles.adminDashboard;
  if (pathname.includes('/admin/academic')) return km.pageTitles.adminAcademic;
  if (pathname.includes('/admin/subjects')) return km.pageTitles.adminSubjects;
  if (pathname.includes('/admin/teachers')) return km.pageTitles.adminTeachers;
  if (pathname.includes('/admin/students')) return km.pageTitles.adminStudents;
  if (pathname.includes('/admin/classrooms/')) return km.pageTitles.adminClassroomDetail;
  if (pathname.includes('/admin/classrooms')) return km.pageTitles.adminClassrooms;
  if (pathname.includes('/admin/enrollment')) return km.pageTitles.adminEnrollment;
  if (pathname.includes('/admin/timetable')) return km.pageTitles.adminTimetable;
  if (pathname.includes('/admin/audit-logs')) return km.pageTitles.adminAuditLogs;
  if (pathname.includes('/teacher/classes')) return km.pageTitles.teacherClasses;
  if (pathname.includes('/teacher/attendance')) return km.pageTitles.teacherAttendance;
  if (pathname.includes('/teacher/grades')) return km.pageTitles.teacherGrades;
  if (pathname.includes('/teacher/homeroom')) return km.pageTitles.teacherHomeroom;
  if (pathname.includes('/teacher/timetable')) return km.pageTitles.teacherTimetable;
  if (pathname.includes('/teacher/materials')) return km.pageTitles.teacherMaterials;
  if (pathname.includes('/student/attendance')) return km.pageTitles.studentAttendance;
  if (pathname.includes('/student/grades')) return km.pageTitles.studentGrades;
  if (pathname.includes('/student/timetable')) return km.pageTitles.studentTimetable;
  if (pathname.includes('/student/materials')) return km.pageTitles.studentMaterials;
  if (pathname.includes('/announcements')) return km.pageTitles.announcements;
  if (pathname.includes('/profile')) return km.pageTitles.profile;
  return km.pageTitles.fallback;
}

export function WorkspaceShell({
  navItems,
  topTabs,
  homePath,
  children,
}: WorkspaceShellProps) {
  const {user, logout} = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredQuickNav = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [quickQuery, navItems]);

  const pageTitle = resolvePageTitle(location.pathname);
  const roleLabel = user ? km.roles[user.role] : '';
  const displayName = user?.fullName || user?.username || '';
  const secondaryLine = user?.email || user?.username || '';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex print:bg-white">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col bg-white border-r border-slate-200/90 shrink-0 transition-all duration-200 sticky top-0 h-screen z-20 print:hidden',
          collapsed ? 'w-[72px]' : 'w-[264px]',
        )}
      >
        <div
          className={cn(
            'h-16 px-4 flex items-center border-b border-slate-100',
            collapsed ? 'justify-center' : 'justify-between',
          )}
        >
          <NavLink
            to={homePath}
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none group"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:shadow-sm transition-shadow">
              <GraduationCap className="w-4 h-4" />
            </div>
            {!collapsed ? (
              <div className="flex flex-col min-w-0">
                <span className="font-display font-bold text-base tracking-tight text-slate-900 whitespace-nowrap leading-tight">
                  {km.brand.name}
                </span>
                <span className="text-[10px] text-slate-400 font-medium tracking-wide uppercase">
                  School System
                </span>
              </div>
            ) : null}
          </NavLink>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label={km.common.collapseSidebar}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label={km.common.primaryNav}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={({isActive}) =>
                  cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all duration-150 whitespace-nowrap group',
                    collapsed ? 'justify-center px-2' : '',
                    isActive
                      ? 'bg-indigo-50/90 text-indigo-700 font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50/80',
                  )
                }
              >
                {({isActive}) => (
                  <>
                    <Icon
                      className={cn(
                        'w-4 h-4 shrink-0 transition-colors',
                        isActive
                          ? 'text-indigo-600'
                          : 'text-slate-400 group-hover:text-slate-600',
                      )}
                    />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label={km.common.expandSidebar}
              className="w-full flex items-center justify-center p-2.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          ) : (
            <div className="space-y-1.5">
              <div className="px-2 py-1.5 rounded-lg bg-slate-50/80 border border-slate-100 flex items-center gap-2.5">
                <Avatar name={displayName} indexOrRole={user?.role} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-800 truncate leading-none">
                    {displayName}
                  </p>
                  <p className="text-[10px] text-indigo-600 font-medium uppercase tracking-wider mt-1 leading-none">
                    {roleLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50/80 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>{km.common.signOut}</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[270px] max-w-[82vw] bg-white h-full flex flex-col border-r border-slate-200 shadow-modal">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white flex items-center justify-center shadow-xs">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <span className="font-display font-bold text-base text-slate-900">
                  {km.brand.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={km.common.closeMenu}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({isActive}) =>
                      cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 font-semibold'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                      )
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-100">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>{km.common.signOut}</span>
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between gap-6 sticky top-0 z-30 print:hidden shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={km.common.openMenu}
              className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display font-semibold text-lg text-slate-900 truncate whitespace-nowrap">
              {pageTitle}
            </h1>
          </div>

          <nav
            className="hidden xl:flex items-center gap-5 h-full"
            aria-label={km.common.workspaceTabs}
          >
            {topTabs.map((tab) => {
              const active =
                location.pathname === tab.to || location.pathname.startsWith(`${tab.to}/`);
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  className={cn(
                    'h-full inline-flex items-center text-[13px] font-medium border-b-2 transition-all whitespace-nowrap shrink-0',
                    active
                      ? 'border-indigo-600 text-indigo-600 font-semibold'
                      : 'border-transparent text-slate-500 hover:text-slate-900',
                  )}
                >
                  {tab.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200/80 bg-slate-50 text-slate-500 hover:text-slate-800 hover:border-slate-300 hover:bg-white transition-all text-xs whitespace-nowrap shrink-0 shadow-2xs"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span className="pr-1 text-slate-600">{km.common.quickJump}</span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white border border-slate-200 rounded text-slate-500 shadow-2xs">
                ⌘K
              </kbd>
            </button>

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-label={km.common.accountMenu}
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-slate-100/80 transition-colors whitespace-nowrap shrink-0 border border-transparent hover:border-slate-200/60"
              >
                <Avatar name={displayName} indexOrRole={user?.role} size="sm" />
                <div className="hidden md:block text-left">
                  <div className="text-xs font-semibold text-slate-900 leading-none">
                    {displayName}
                  </div>
                  <div className="text-[10px] text-slate-500 font-medium leading-none mt-1">
                    {roleLabel}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
              {userMenuOpen ? (
                <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200/90 rounded-xl shadow-modal py-1.5 z-40 transition-all duration-150">
                  <div className="px-3.5 py-2.5 border-b border-slate-100 bg-slate-50/50">
                    <p className="text-xs font-semibold text-slate-900 truncate">{displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{secondaryLine}</p>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                      {roleLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      navigate('/profile');
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <UserCog className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Profile &amp; Password</span>
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full text-left px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50/80 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span>{km.common.signOut}</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto print:p-0 print:max-w-none">
          {children}
        </main>
      </div>

      <Modal
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          setQuickQuery('');
        }}
        title={km.common.quickNavTitle}
        description={km.common.quickNavDesc}
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder={km.common.searchModules}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {filteredQuickNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    setSearchOpen(false);
                    setQuickQuery('');
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 rounded-lg transition-colors group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-indigo-600" />
                    <span className="font-medium">{item.label}</span>
                  </div>
                  <kbd className="text-[10px] text-slate-400 group-hover:text-indigo-500 font-mono">
                    ↵
                  </kbd>
                </button>
              );
            })}
            {filteredQuickNav.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">{km.common.noModulesFound}</p>
            ) : null}
          </div>
        </div>
      </Modal>
    </div>
  );
}
