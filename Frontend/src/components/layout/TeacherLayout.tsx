import React, {useMemo} from 'react';
import {
  Award,
  CalendarCheck,
  CalendarClock,
  FileSpreadsheet,
  FolderOpen,
  Megaphone,
  School,
} from 'lucide-react';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {WorkspaceShell, type LayoutNavItem, type LayoutTopTab} from './WorkspaceShell';

export function TeacherLayout({children}: {children: React.ReactNode}) {
  const {t} = useLanguage();

  const navItems: LayoutNavItem[] = useMemo(() => [
    {
      group: t.navGroups.academic,
      label: t.nav.teacher.classes,
      to: '/teacher/classes',
      icon: School,
    },
    {
      group: t.navGroups.academic,
      label: t.nav.teacher.attendance,
      to: '/teacher/attendance',
      icon: CalendarCheck,
    },
    {
      group: t.navGroups.academic,
      label: t.nav.teacher.grades,
      to: '/teacher/grades',
      icon: Award,
    },
    {
      group: t.navGroups.academic,
      label: t.nav.teacher.homeroom,
      to: '/teacher/homeroom',
      icon: FileSpreadsheet,
    },
    {
      group: t.navGroups.academic,
      label: t.nav.teacher.timetable,
      to: '/teacher/timetable',
      icon: CalendarClock,
    },
    {
      group: t.navGroups.management,
      label: t.nav.teacher.materials,
      to: '/teacher/materials',
      icon: FolderOpen,
    },
    {
      group: t.navGroups.management,
      label: t.nav.teacher.announcements,
      to: '/announcements',
      icon: Megaphone,
    },
  ], [t]);

  const topTabs: LayoutTopTab[] = useMemo(() => [
    {label: t.nav.teacher.classes, to: '/teacher/classes'},
    {label: t.nav.teacher.attendance, to: '/teacher/attendance'},
    {label: t.nav.teacher.grades, to: '/teacher/grades'},
    {label: t.nav.teacher.homeroom, to: '/teacher/homeroom'},
    {label: t.nav.teacher.timetable, to: '/teacher/timetable'},
  ], [t]);

  return (
    <WorkspaceShell navItems={navItems} topTabs={topTabs} homePath="/teacher/classes">
      {children}
    </WorkspaceShell>
  );
}
