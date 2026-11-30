import React, {useEffect, useMemo, useRef, useState} from 'react';
import {NavLink, useLocation, useNavigate} from 'react-router-dom';
import {
  Award,
  BookOpen,
  Building,
  Check,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Landmark,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  School,
  Search,
  Sparkles,
  UserCog,
  X,
} from 'lucide-react';
import {Avatar} from '@/src/components/ui/Avatar';
import {Modal} from '@/src/components/ui/Modal';
import {useAuth} from '@/src/hooks/useAuth';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {LanguageSwitcher} from '@/src/components/common/LanguageSwitcher';
import {cn} from '@/src/lib/utils';

export interface LayoutNavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{className?: string}>;
  group?: string;
  badge?: string | number;
  hasSubmenu?: boolean;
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

function resolvePageTitle(pathname: string, t: any): string {
  if (pathname.includes('/admin/dashboard')) return t.pageTitles.adminDashboard;
  if (pathname.includes('/admin/academic')) return t.pageTitles.adminAcademic;
  if (pathname.includes('/admin/subjects')) return t.pageTitles.adminSubjects;
  if (pathname.includes('/admin/teachers')) return t.pageTitles.adminTeachers;
  if (pathname.includes('/admin/students')) return t.pageTitles.adminStudents;
  if (pathname.includes('/admin/classrooms/')) return t.pageTitles.adminClassroomDetail;
  if (pathname.includes('/admin/classrooms')) return t.pageTitles.adminClassrooms;
  if (pathname.includes('/admin/enrollment')) return t.pageTitles.adminEnrollment;
  if (pathname.includes('/admin/timetable')) return t.pageTitles.adminTimetable;
  if (pathname.includes('/admin/audit-logs')) return t.pageTitles.adminAuditLogs;
  if (pathname.includes('/teacher/classes')) return t.pageTitles.teacherClasses;
  if (pathname.includes('/teacher/attendance')) return t.pageTitles.teacherAttendance;
  if (pathname.includes('/teacher/grades')) return t.pageTitles.teacherGrades;
  if (pathname.includes('/teacher/homeroom')) return t.pageTitles.teacherHomeroom;
  if (pathname.includes('/teacher/timetable')) return t.pageTitles.teacherTimetable;
  if (pathname.includes('/teacher/materials')) return t.pageTitles.teacherMaterials;
  if (pathname.includes('/student/attendance')) return t.pageTitles.studentAttendance;
  if (pathname.includes('/student/grades')) return t.pageTitles.studentGrades;
  if (pathname.includes('/student/timetable')) return t.pageTitles.studentTimetable;
  if (pathname.includes('/student/materials')) return t.pageTitles.studentMaterials;
  if (pathname.includes('/announcements')) return t.pageTitles.announcements;
  if (pathname.includes('/profile')) return t.pageTitles.profile;
  return t.pageTitles.fallback;
}

export function WorkspaceShell({
  navItems,
  topTabs,
  homePath,
  children,
}: WorkspaceShellProps) {
  const {user, logout} = useAuth();
  const {t} = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [schoolMenuOpen, setSchoolMenuOpen] = useState(false);
  const [schoolLevel, setSchoolLevel] = useState<'all' | 'primary' | 'secondary' | 'high'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const userMenuRef = useRef<HTMLDivElement>(null);
  const schoolMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
    setSchoolMenuOpen(false);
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
      if (schoolMenuRef.current && !schoolMenuRef.current.contains(e.target as Node)) {
        setSchoolMenuOpen(false);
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

  const pageTitle = resolvePageTitle(location.pathname, t);
  const roleLabel = user ? t.roles[user.role] : '';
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
        {/* Brand Header */}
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
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:bg-blue-700 transition-colors">
              <GraduationCap className="w-5 h-5" />
            </div>
            {!collapsed ? (
              <span className="font-display font-extrabold text-xl tracking-tight text-slate-900 whitespace-nowrap leading-tight">
                Pre<span className="text-blue-600">Skool</span>
              </span>
            ) : null}
          </NavLink>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label={t.common.collapseSidebar}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        {/* School Campus & Level Selector (Clean, Minimal, No heavy colors) */}
        {!collapsed ? (
          <div className="px-3 pt-3 pb-2 relative" ref={schoolMenuRef}>
            <button
              type="button"
              onClick={() => setSchoolMenuOpen((prev) => !prev)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/90 flex items-center justify-between text-xs font-medium text-slate-700 hover:bg-slate-100/80 transition-all cursor-pointer shadow-2xs hover:border-slate-300"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-slate-200/70 text-slate-600 flex items-center justify-center shrink-0">
                  <Building className="w-3.5 h-3.5" />
                </div>
                <div className="text-left min-w-0">
                  <p className="truncate font-semibold text-slate-800 text-xs leading-tight">
                    {schoolLevel === 'primary'
                      ? 'Primary School'
                      : schoolLevel === 'secondary'
                      ? 'Secondary School'
                      : schoolLevel === 'high'
                      ? 'High School'
                      : 'All Sections'}
                  </p>
                  <p className="text-[10px] text-slate-400 font-normal leading-none mt-0.5">
                    {schoolLevel === 'primary'
                      ? 'Grades 1 – 6'
                      : schoolLevel === 'secondary'
                      ? 'Grades 7 – 9'
                      : schoolLevel === 'high'
                      ? 'Grades 10 – 12'
                      : 'Grades 1 – 12'}
                  </p>
                </div>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
                schoolMenuOpen ? 'rotate-180 text-slate-700' : ''
              }`} />
            </button>

            {/* Dropdown Menu (Clean Monochrome) */}
            {schoolMenuOpen ? (
              <div className="absolute left-3 right-3 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-modal py-1 z-40 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Select Section
                </div>

                {/* Option: All Sections */}
                <button
                  type="button"
                  onClick={() => {
                    setSchoolLevel('all');
                    setSchoolMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-slate-50 transition-colors ${
                    schoolLevel === 'all' ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Building className="w-3.5 h-3.5 text-slate-500" />
                    <div>
                      <p className="leading-tight">All Sections</p>
                      <p className="text-[10px] text-slate-400 font-normal">Grades 1 – 12</p>
                    </div>
                  </div>
                  {schoolLevel === 'all' ? (
                    <Check className="w-3.5 h-3.5 text-slate-800" />
                  ) : null}
                </button>

                {/* Option 1: Primary School */}
                <button
                  type="button"
                  onClick={() => {
                    setSchoolLevel('primary');
                    setSchoolMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-slate-50 transition-colors ${
                    schoolLevel === 'primary' ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                    <div>
                      <p className="leading-tight">Primary School</p>
                      <p className="text-[10px] text-slate-400 font-normal">Grades 1 – 6</p>
                    </div>
                  </div>
                  {schoolLevel === 'primary' ? (
                    <Check className="w-3.5 h-3.5 text-slate-800" />
                  ) : null}
                </button>

                {/* Option 2: Secondary School */}
                <button
                  type="button"
                  onClick={() => {
                    setSchoolLevel('secondary');
                    setSchoolMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-slate-50 transition-colors ${
                    schoolLevel === 'secondary' ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Award className="w-3.5 h-3.5 text-slate-500" />
                    <div>
                      <p className="leading-tight">Secondary School</p>
                      <p className="text-[10px] text-slate-400 font-normal">Grades 7 – 9</p>
                    </div>
                  </div>
                  {schoolLevel === 'secondary' ? (
                    <Check className="w-3.5 h-3.5 text-slate-800" />
                  ) : null}
                </button>

                {/* Option 3: High School */}
                <button
                  type="button"
                  onClick={() => {
                    setSchoolLevel('high');
                    setSchoolMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-slate-50 transition-colors ${
                    schoolLevel === 'high' ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                    <div>
                      <p className="leading-tight">High School</p>
                      <p className="text-[10px] text-slate-400 font-normal">Grades 10 – 12</p>
                    </div>
                  </div>
                  {schoolLevel === 'high' ? (
                    <Check className="w-3.5 h-3.5 text-slate-800" />
                  ) : null}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Navigation with Category Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4" aria-label={t.common.primaryNav}>
          {(() => {
            // Group items by group property
            const groups: {name?: string; items: LayoutNavItem[]}[] = [];
            let currentGroup: {name?: string; items: LayoutNavItem[]} | null = null;

            navItems.forEach((item) => {
              if (!currentGroup || currentGroup.name !== item.group) {
                currentGroup = {name: item.group, items: [item]};
                groups.push(currentGroup);
              } else {
                currentGroup.items.push(item);
              }
            });

            return groups.map((g, idx) => (
              <div key={idx} className="space-y-1">
                {g.name && !collapsed ? (
                  <div className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {g.name}
                  </div>
                ) : null}
                {g.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={collapsed ? item.label : undefined}
                      className={({isActive}) =>
                        cn(
                          'flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 whitespace-nowrap group',
                          collapsed ? 'justify-center px-2 py-2.5' : '',
                          isActive
                            ? 'bg-blue-50 text-blue-600 font-semibold shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50',
                        )
                      }
                    >
                      {({isActive}) => (
                        <>
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={cn(
                                'w-4 h-4 shrink-0 transition-colors',
                                isActive
                                  ? 'text-blue-600'
                                  : 'text-slate-400 group-hover:text-slate-600',
                              )}
                            />
                            {!collapsed ? (
                              <span className="truncate">{item.label}</span>
                            ) : null}
                          </div>
                          {!collapsed ? (
                            <div className="flex items-center gap-1 shrink-0 ml-2">
                              {item.badge ? (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-blue-100 text-blue-700">
                                  {item.badge}
                                </span>
                              ) : null}
                              {item.hasSubmenu !== false ? (
                                <ChevronRight
                                  className={cn(
                                    'w-3.5 h-3.5 transition-transform',
                                    isActive
                                      ? 'text-blue-600 translate-x-0.5 opacity-100'
                                      : 'text-slate-300 opacity-60 group-hover:opacity-100 group-hover:text-slate-500',
                                  )}
                                />
                              ) : null}
                            </div>
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            ));
          })()}
        </nav>

        <div className="p-3 border-t border-slate-100">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label={t.common.expandSidebar}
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
                <span>{t.common.signOut}</span>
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
                  {t.brand.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t.common.closeMenu}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
              {(() => {
                const groups: {name?: string; items: LayoutNavItem[]}[] = [];
                let currentGroup: {name?: string; items: LayoutNavItem[]} | null = null;

                navItems.forEach((item) => {
                  if (!currentGroup || currentGroup.name !== item.group) {
                    currentGroup = {name: item.group, items: [item]};
                    groups.push(currentGroup);
                  } else {
                    currentGroup.items.push(item);
                  }
                });

                return groups.map((g, idx) => (
                  <div key={idx} className="space-y-1">
                    {g.name ? (
                      <div className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {g.name}
                      </div>
                    ) : null}
                    {g.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          className={({isActive}) =>
                            cn(
                              'flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors',
                              isActive
                                ? 'bg-indigo-50 text-indigo-700 font-semibold'
                                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                            )
                          }
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                        </NavLink>
                      );
                    })}
                  </div>
                ));
              })()}
            </nav>
            <div className="p-3 border-t border-slate-100">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.common.signOut}</span>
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
              aria-label={t.common.openMenu}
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
            aria-label={t.common.workspaceTabs}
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
            <LanguageSwitcher />

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200/80 bg-slate-50 text-slate-500 hover:text-slate-800 hover:border-slate-300 hover:bg-white transition-all text-xs whitespace-nowrap shrink-0 shadow-2xs"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span className="pr-1 text-slate-600">{t.common.quickJump}</span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white border border-slate-200 rounded text-slate-500 shadow-2xs">
                ⌘K
              </kbd>
            </button>

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-label={t.common.accountMenu}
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
                    <span>{t.common.signOut}</span>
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
        title={t.common.quickNavTitle}
        description={t.common.quickNavDesc}
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder={t.common.searchModules}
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
              <p className="py-6 text-center text-xs text-slate-500">{t.common.noModulesFound}</p>
            ) : null}
          </div>
        </div>
      </Modal>
    </div>
  );
}
