import React from 'react';
import {Award, CalendarCheck, CalendarClock, FolderOpen, Megaphone} from 'lucide-react';
import {km} from '@/src/lib/i18n/km';
import {WorkspaceShell, type LayoutNavItem, type LayoutTopTab} from './WorkspaceShell';

const STUDENT_NAV: LayoutNavItem[] = [
  {label: km.nav.student.grades, to: '/student/grades', icon: Award},
  {label: km.nav.student.attendance, to: '/student/attendance', icon: CalendarCheck},
  {label: km.nav.student.timetable, to: '/student/timetable', icon: CalendarClock},
  {label: km.nav.student.materials, to: '/student/materials', icon: FolderOpen},
  {label: km.nav.student.announcements, to: '/announcements', icon: Megaphone},
];

const STUDENT_TOP_TABS: LayoutTopTab[] = [
  {label: km.nav.student.grades, to: '/student/grades'},
  {label: km.nav.student.attendance, to: '/student/attendance'},
  {label: km.nav.student.timetable, to: '/student/timetable'},
  {label: km.nav.student.materials, to: '/student/materials'},
];

export function StudentLayout({children}: {children: React.ReactNode}) {
  return (
    <WorkspaceShell navItems={STUDENT_NAV} topTabs={STUDENT_TOP_TABS} homePath="/student/grades">
      {children}
    </WorkspaceShell>
  );
}
