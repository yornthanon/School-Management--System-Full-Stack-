import React, {useMemo} from 'react';
import {
  LayoutDashboard,
  AppWindow,
  Users,
  UserCheck,
  Shield,
  School,
  DoorOpen,
  CalendarClock,
  FileCheck2,
  CalendarCheck,
  Award,
  Wallet,
} from 'lucide-react';
import {WorkspaceShell, type LayoutNavItem} from './WorkspaceShell';

export function AdminLayout({children}: {children: React.ReactNode}) {
  const navItems: LayoutNavItem[] = useMemo(() => [
    // --- MAIN ---
    {
      group: 'Main',
      label: 'Dashboard',
      to: '/admin/dashboard',
      icon: LayoutDashboard,
      hasSubmenu: true,
    },
    {
      group: 'Main',
      label: 'Applications',
      to: '/admin/applications',
      icon: AppWindow,
      hasSubmenu: false,
    },

    // --- PEOPLES ---
    {
      group: 'Peoples',
      label: 'Students',
      to: '/admin/students',
      icon: Users,
      hasSubmenu: true,
    },
    {
      group: 'Peoples',
      label: 'Parents',
      to: '/admin/parents',
      icon: Users,
      hasSubmenu: false,
    },
    {
      group: 'Peoples',
      label: 'Guardians',
      to: '/admin/guardians',
      icon: Shield,
      hasSubmenu: false,
    },
    {
      group: 'Peoples',
      label: 'Teachers',
      to: '/admin/teachers',
      icon: UserCheck,
      hasSubmenu: true,
    },

    // --- ACADEMIC ---
    {
      group: 'Academic',
      label: 'Classes',
      to: '/admin/classrooms',
      icon: School,
      hasSubmenu: true,
    },
    {
      group: 'Academic',
      label: 'Class Room',
      to: '/admin/rooms',
      icon: DoorOpen,
      hasSubmenu: false,
    },
    {
      group: 'Academic',
      label: 'Time Table',
      to: '/admin/timetable',
      icon: CalendarClock,
      hasSubmenu: false,
    },
    {
      group: 'Academic',
      label: 'Examinations',
      to: '/admin/examinations',
      icon: FileCheck2,
      hasSubmenu: true,
    },
    {
      group: 'Academic',
      label: 'Enrollment',
      to: '/admin/enrollment',
      icon: Users,
      hasSubmenu: false,
    },
    {
      group: 'Academic',
      label: 'Attendance',
      to: '/admin/attendance',
      icon: CalendarCheck,
      hasSubmenu: false,
    },
    {
      group: 'Academic',
      label: 'Designation',
      to: '/admin/designation',
      icon: Award,
      hasSubmenu: false,
    },

    // --- FINANCE & ACCOUNTS ---
    {
      group: 'Finance & Accounts',
      label: 'Accounts',
      to: '/admin/accounts',
      icon: Wallet,
      hasSubmenu: true,
    },
  ], []);

  return (
    <WorkspaceShell navItems={navItems} homePath="/admin/dashboard">
      {children}
    </WorkspaceShell>
  );
}
