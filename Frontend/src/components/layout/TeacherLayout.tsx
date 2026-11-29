import React from 'react';
import {
  Award,
  CalendarCheck,
  CalendarClock,
  FileSpreadsheet,
  FolderOpen,
  Megaphone,
  School,
} from 'lucide-react';
import {km} from '@/src/lib/i18n/km';
import {WorkspaceShell, type LayoutNavItem, type LayoutTopTab} from './WorkspaceShell';

const TEACHER_NAV: LayoutNavItem[] = [
  {label: km.nav.teacher.classes, to: '/teacher/classes', icon: School},
  {label: km.nav.teacher.attendance, to: '/teacher/attendance', icon: CalendarCheck},
  {label: km.nav.teacher.grades, to: '/teacher/grades', icon: Award},
  {label: km.nav.teacher.homeroom, to: '/teacher/homeroom', icon: FileSpreadsheet},
  {label: km.nav.teacher.timetable, to: '/teacher/timetable', icon: CalendarClock},
  {label: km.nav.teacher.materials, to: '/teacher/materials', icon: FolderOpen},
  {label: km.nav.teacher.announcements, to: '/announcements', icon: Megaphone},
];

const TEACHER_TOP_TABS: LayoutTopTab[] = [
  {label: km.nav.teacher.classes, to: '/teacher/classes'},
  {label: km.nav.teacher.attendance, to: '/teacher/attendance'},
  {label: km.nav.teacher.grades, to: '/teacher/grades'},
  {label: km.nav.teacher.homeroom, to: '/teacher/homeroom'},
  {label: km.nav.teacher.timetable, to: '/teacher/timetable'},
];

export function TeacherLayout({children}: {children: React.ReactNode}) {
  return (
    <WorkspaceShell navItems={TEACHER_NAV} topTabs={TEACHER_TOP_TABS} homePath="/teacher/classes">
      {children}
    </WorkspaceShell>
  );
}
