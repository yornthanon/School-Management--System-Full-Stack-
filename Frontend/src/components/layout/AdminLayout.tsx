import React from 'react';
import {
  BookOpen,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  School,
  UserCheck,
} from 'lucide-react';
import {km} from '@/src/lib/i18n/km';
import {WorkspaceShell, type LayoutNavItem, type LayoutTopTab} from './WorkspaceShell';

const ADMIN_NAV: LayoutNavItem[] = [
  {label: km.nav.admin.dashboard, to: '/admin/dashboard', icon: LayoutDashboard},
  {label: km.nav.admin.subjects, to: '/admin/subjects', icon: BookOpen},
  {label: km.nav.admin.classrooms, to: '/admin/classrooms', icon: School},
  {label: km.nav.admin.teachers, to: '/admin/teachers', icon: UserCheck},
  {label: km.nav.admin.students, to: '/admin/students', icon: GraduationCap},
  {label: km.nav.admin.enrollment, to: '/admin/enrollment', icon: ClipboardList},
];

const ADMIN_TOP_TABS: LayoutTopTab[] = [
  {label: km.nav.admin.dashboard, to: '/admin/dashboard'},
  {label: km.nav.admin.subjects, to: '/admin/subjects'},
  {label: km.nav.admin.classrooms, to: '/admin/classrooms'},
  {label: km.nav.admin.teachers, to: '/admin/teachers'},
  {label: km.nav.admin.students, to: '/admin/students'},
  {label: km.nav.admin.enrollment, to: '/admin/enrollment'},
];

export function AdminLayout({children}: {children: React.ReactNode}) {
  return (
    <WorkspaceShell navItems={ADMIN_NAV} topTabs={ADMIN_TOP_TABS} homePath="/admin/dashboard">
      {children}
    </WorkspaceShell>
  );
}
