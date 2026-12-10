import React, {useMemo} from 'react';
import {
  BookOpen,
  CalendarCheck,
  ClipboardList,
  DoorOpen,
  GraduationCap,
  LayoutDashboard,
  School,
  Sparkles,
  UserCheck,
  Award,
} from 'lucide-react';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {WorkspaceShell, type LayoutNavItem} from './WorkspaceShell';

export function AdminLayout({children}: {children: React.ReactNode}) {
  const {t} = useLanguage();

  const navItems: LayoutNavItem[] = useMemo(
    () => [
      // --- MAIN ---
      {
        group: t.navGroups.main,
        label: t.nav.admin.dashboard,
        to: '/admin/dashboard',
        icon: LayoutDashboard,
        hasSubmenu: true,
      },

      // --- PEOPLES ---
      {
        group: t.navGroups.peoples,
        label: t.nav.admin.students,
        to: '/admin/students',
        icon: GraduationCap,
        hasSubmenu: true,
      },
      {
        group: t.navGroups.peoples,
        label: t.nav.admin.teachers,
        to: '/admin/teachers',
        icon: UserCheck,
        hasSubmenu: true,
      },

      // --- ACADEMIC ---
      {
        group: t.navGroups.academic,
        label: t.nav.admin.classrooms,
        to: '/admin/classrooms',
        icon: School,
        hasSubmenu: true,
      },
      {
        group: t.navGroups.academic,
        label: t.nav.admin.rooms,
        to: '/admin/rooms',
        icon: DoorOpen,
        hasSubmenu: false,
      },
      {
        group: t.navGroups.academic,
        label: t.nav.admin.attendance,
        to: '/admin/attendance',
        icon: CalendarCheck,
        hasSubmenu: false,
      },
      {
        group: t.navGroups.academic,
        label: t.nav.admin.scores,
        to: '/admin/scores-grades',
        icon: Award,
        hasSubmenu: false,
      },
      {
        group: t.navGroups.academic,
        label: t.nav.admin.enrollment,
        to: '/admin/enrollment',
        icon: ClipboardList,
        hasSubmenu: false,
      },
      {
        group: t.navGroups.academic,
        label: t.nav.admin.subjects,
        to: '/admin/subjects',
        icon: BookOpen,
        hasSubmenu: false,
      },
    ],
    [t],
  );

  return (
    <WorkspaceShell navItems={navItems} homePath="/admin/dashboard">
      {children}
    </WorkspaceShell>
  );
}
