import React, {useMemo} from 'react';
import {Award, CalendarCheck, CalendarClock, FolderOpen, Megaphone} from 'lucide-react';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {WorkspaceShell, type LayoutNavItem, type LayoutTopTab} from './WorkspaceShell';

export function StudentLayout({children}: {children: React.ReactNode}) {
  const {t} = useLanguage();

  const navItems: LayoutNavItem[] = useMemo(() => [
    {
      group: t.navGroups.academic,
      label: t.nav.student.grades,
      to: '/student/grades',
      icon: Award,
    },
    {
      group: t.navGroups.academic,
      label: t.nav.student.attendance,
      to: '/student/attendance',
      icon: CalendarCheck,
    },
    {
      group: t.navGroups.academic,
      label: t.nav.student.timetable,
      to: '/student/timetable',
      icon: CalendarClock,
    },
    {
      group: t.navGroups.management,
      label: t.nav.student.materials,
      to: '/student/materials',
      icon: FolderOpen,
    },
    {
      group: t.navGroups.management,
      label: t.nav.student.announcements,
      to: '/announcements',
      icon: Megaphone,
    },
  ], [t]);

  const topTabs: LayoutTopTab[] = useMemo(() => [
    {label: t.nav.student.grades, to: '/student/grades'},
    {label: t.nav.student.attendance, to: '/student/attendance'},
    {label: t.nav.student.timetable, to: '/student/timetable'},
    {label: t.nav.student.materials, to: '/student/materials'},
  ], [t]);

  return (
    <WorkspaceShell navItems={navItems} topTabs={topTabs} homePath="/student/grades">
      {children}
    </WorkspaceShell>
  );
}
