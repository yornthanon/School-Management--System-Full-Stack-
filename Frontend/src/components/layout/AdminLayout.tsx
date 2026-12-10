import React, {useMemo} from 'react';
import {
  LayoutDashboard,
  AppWindow,
  Users,
  UserCheck,
  Shield,
  School,
  DoorOpen,
  CalendarCheck,
  BookOpen,
  CalendarClock,
  BookMarked,
  FileCheck2,
  Receipt,
  Library,
  Bed,
  Bus,
  Briefcase,
  Layers,
  Award,
  CalendarRange,
  DollarSign,
  Wallet,
} from 'lucide-react';
import {WorkspaceShell, type LayoutNavItem, type LayoutTopTab} from './WorkspaceShell';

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
      label: 'Class Routine',
      to: '/admin/routine',
      icon: CalendarCheck,
      hasSubmenu: false,
    },
    {
      group: 'Academic',
      label: 'Subject',
      to: '/admin/subjects',
      icon: BookOpen,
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
      label: 'Home Work',
      to: '/admin/homework',
      icon: BookMarked,
      hasSubmenu: false,
    },
    {
      group: 'Academic',
      label: 'Examinations',
      to: '/admin/examinations',
      icon: FileCheck2,
      hasSubmenu: true,
    },

    // --- MANAGEMENT ---
    {
      group: 'Management',
      label: 'Fees Collection',
      to: '/admin/fees',
      icon: Receipt,
      hasSubmenu: true,
    },
    {
      group: 'Management',
      label: 'Library',
      to: '/admin/library',
      icon: Library,
      hasSubmenu: true,
    },
    {
      group: 'Management',
      label: 'Hostel',
      to: '/admin/hostel',
      icon: Bed,
      hasSubmenu: false,
    },
    {
      group: 'Management',
      label: 'Transport',
      to: '/admin/transport',
      icon: Bus,
      hasSubmenu: true,
    },

    // --- HRM ---
    {
      group: 'HRM',
      label: 'Staffs',
      to: '/admin/staffs',
      icon: Briefcase,
      hasSubmenu: true,
    },
    {
      group: 'HRM',
      label: 'Departments',
      to: '/admin/departments',
      icon: Layers,
      hasSubmenu: false,
    },
    {
      group: 'HRM',
      label: 'Designation',
      to: '/admin/designation',
      icon: Award,
      hasSubmenu: false,
    },
    {
      group: 'HRM',
      label: 'Attendance',
      to: '/admin/staff-attendance',
      icon: CalendarCheck,
      hasSubmenu: true,
    },
    {
      group: 'HRM',
      label: 'Leaves',
      to: '/admin/leaves',
      icon: CalendarRange,
      hasSubmenu: true,
    },
    {
      group: 'HRM',
      label: 'Payroll',
      to: '/admin/payroll',
      icon: DollarSign,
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

  const topTabs: LayoutTopTab[] = useMemo(() => [
    {label: 'Dashboard', to: '/admin/dashboard'},
    {label: 'Classes', to: '/admin/classrooms'},
    {label: 'Students', to: '/admin/students'},
    {label: 'Teachers', to: '/admin/teachers'},
    {label: 'Subject', to: '/admin/subjects'},
  ], []);

  return (
    <WorkspaceShell navItems={navItems} topTabs={topTabs} homePath="/admin/dashboard">
      {children}
    </WorkspaceShell>
  );
}
