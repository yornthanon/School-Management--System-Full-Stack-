import React from 'react';
import {
  BookOpen,
  CalendarClock,
  ClipboardList,
  GraduationCap,
  History,
  LayoutDashboard,
  Megaphone,
  School,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import {km} from '@/src/lib/i18n/km';
import {WorkspaceShell, type LayoutNavItem, type LayoutTopTab} from './WorkspaceShell';

const ADMIN_NAV: LayoutNavItem[] = [
  {label: km.nav.admin.dashboard, to: '/admin/dashboard', icon: LayoutDashboard},
  {label: km.nav.admin.academic, to: '/admin/academic', icon: SlidersHorizontal},
  {label: km.nav.admin.subjects, to: '/admin/subjects', icon: BookOpen},
  {label: km.nav.admin.classrooms, to: '/admin/classrooms', icon: School},
  {label: km.nav.admin.timetable, to: '/admin/timetable', icon: CalendarClock},
  {label: km.nav.admin.teachers, to: '/admin/teachers', icon: UserCheck},
  {label: km.nav.admin.students, to: '/admin/students', icon: GraduationCap},
  {label: km.nav.admin.enrollment, to: '/admin/enrollment', icon: ClipboardList},
  {label: km.nav.admin.announcements, to: '/announcements', icon: Megaphone},
  {label: km.nav.admin.auditLogs, to: '/admin/audit-logs', icon: History},
];

const ADMIN_TOP_TABS: LayoutTopTab[] = [
  {label: km.nav.admin.dashboard, to: '/admin/dashboard'},
  {label: km.nav.admin.academic, to: '/admin/academic'},
  {label: km.nav.admin.classrooms, to: '/admin/classrooms'},
  {label: km.nav.admin.timetable, to: '/admin/timetable'},
  {label: km.nav.admin.students, to: '/admin/students'},
];

export function AdminLayout({children}: {children: React.ReactNode}) {
  return (
    <WorkspaceShell navItems={ADMIN_NAV} topTabs={ADMIN_TOP_TABS} homePath="/admin/dashboard">
      {children}
    </WorkspaceShell>
  );
}
