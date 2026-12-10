import {BrowserRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {Toaster} from 'sonner';
import {AdminLayout} from '@/src/components/layout/AdminLayout';
import {
  ProtectedRoute,
  PublicOnlyRoute,
  RoleHomeRedirect,
} from '@/src/components/layout/RouteGuards';
import {StudentLayout} from '@/src/components/layout/StudentLayout';
import {TeacherLayout} from '@/src/components/layout/TeacherLayout';
import {AuthProvider, useAuth} from '@/src/hooks/useAuth';
import {ThemeProvider} from '@/src/lib/theme';
import {useTheme} from '@/src/lib/theme';
import {AnnouncementsPage} from '@/src/pages/AnnouncementsPage';
import {ForbiddenPage} from '@/src/pages/ForbiddenPage';
import {LoginPage} from '@/src/pages/LoginPage';
import {NotFoundPage} from '@/src/pages/NotFoundPage';
import {ProfilePage} from '@/src/pages/ProfilePage';
import {StudyMaterialsPage} from '@/src/pages/StudyMaterialsPage';
import {TimetableViewPage} from '@/src/pages/TimetableViewPage';
import {AcademicConfigPage as AdminAcademicConfigPage} from '@/src/pages/admin/AcademicConfigPage';
import {ApplicationsPage as AdminApplicationsPage} from '@/src/pages/admin/ApplicationsPage';
import {AttendancePage as AdminAttendancePage} from '@/src/pages/admin/AttendancePage';
import {AuditLogsPage as AdminAuditLogsPage} from '@/src/pages/admin/AuditLogsPage';
import {ClassroomDetailPage as AdminClassroomDetailPage} from '@/src/pages/admin/ClassroomDetailPage';
import {ClassroomsPage as AdminClassroomsPage} from '@/src/pages/admin/ClassroomsPage';
import {DashboardPage as AdminDashboardPage} from '@/src/pages/admin/DashboardPage';
import {EnrollmentPage as AdminEnrollmentPage} from '@/src/pages/admin/EnrollmentPage';
import {ExaminationsPage as AdminExaminationsPage} from '@/src/pages/admin/ExaminationsPage';
import {ParentsPage as AdminParentsPage} from '@/src/pages/admin/ParentsPage';
import {RoomsPage as AdminRoomsPage} from '@/src/pages/admin/RoomsPage';
import {ScoresGradesPage as AdminScoresGradesPage} from '@/src/pages/admin/ScoresGradesPage';
import {StudentsPage as AdminStudentsPage} from '@/src/pages/admin/StudentsPage';
import {SubjectsPage as AdminSubjectsPage} from '@/src/pages/admin/SubjectsPage';
import {TeachersPage as AdminTeachersPage} from '@/src/pages/admin/TeachersPage';
import {UsersPage as AdminUsersPage} from '@/src/pages/admin/UsersPage';
import {MyAttendancePage as StudentAttendancePage} from '@/src/pages/student/MyAttendancePage';
import {MyGradesPage as StudentGradesPage} from '@/src/pages/student/MyGradesPage';
import {AttendancePage as TeacherAttendancePage} from '@/src/pages/teacher/AttendancePage';
import {GradesPage as TeacherGradesPage} from '@/src/pages/teacher/GradesPage';
import {HomeroomPage as TeacherHomeroomPage} from '@/src/pages/teacher/HomeroomPage';
import {MyClassesPage as TeacherClassesPage} from '@/src/pages/teacher/MyClassesPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
      refetchOnWindowFocus: false,
    },
  },
});

function RoleShell({children}: {children: React.ReactNode}) {
  const {user} = useAuth();
  if (user?.role === 'ADMIN') return <AdminLayout>{children}</AdminLayout>;
  if (user?.role === 'TEACHER') return <TeacherLayout>{children}</TeacherLayout>;
  return <StudentLayout>{children}</StudentLayout>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
          <Toaster position="top-right" richColors closeButton />
          <Routes>
            <Route path="/" element={<RoleHomeRedirect />} />
            <Route path="/dashboard" element={<RoleHomeRedirect />} />

            {/* Public routes */}
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route path="/forbidden" element={<ForbiddenPage />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <RoleShell>
                    <ProfilePage />
                  </RoleShell>
                </ProtectedRoute>
              }
            />
            <Route
              path="/announcements"
              element={
                <ProtectedRoute>
                  <RoleShell>
                    <AnnouncementsPage />
                  </RoleShell>
                </ProtectedRoute>
              }
            />

            {/* Admin routes */}
            <Route path="/admin" element={<RoleHomeRedirect />} />
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminDashboardPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminUsersPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/applications"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminApplicationsPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/parents"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminParentsPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/examinations"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminExaminationsPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/attendance"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminAttendancePage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/scores-grades"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminScoresGradesPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/designation"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/academic"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminAcademicConfigPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/subjects"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminSubjectsPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/teachers"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminTeachersPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/students"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminStudentsPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/classrooms"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminClassroomsPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/classrooms/:id"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminClassroomDetailPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/rooms"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminRoomsPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/enrollment"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminEnrollmentPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/timetable"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                  </AdminLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminLayout>
                    <AdminAuditLogsPage />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />

            {/* Teacher routes */}
            <Route
              path="/teacher/classes"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherLayout>
                    <TeacherClassesPage />
                  </TeacherLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/attendance"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherLayout>
                    <TeacherAttendancePage />
                  </TeacherLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/grades"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherLayout>
                    <TeacherGradesPage />
                  </TeacherLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/homeroom"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherLayout>
                    <TeacherHomeroomPage />
                  </TeacherLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/timetable"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherLayout>
                    <TimetableViewPage />
                  </TeacherLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/materials"
              element={
                <ProtectedRoute allowedRoles={['TEACHER']}>
                  <TeacherLayout>
                    <StudyMaterialsPage />
                  </TeacherLayout>
                </ProtectedRoute>
              }
            />

            {/* Student routes */}
            <Route
              path="/student/attendance"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentLayout>
                    <StudentAttendancePage />
                  </StudentLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/grades"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentLayout>
                    <StudentGradesPage />
                  </StudentLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/timetable"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentLayout>
                    <TimetableViewPage />
                  </StudentLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/materials"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentLayout>
                    <StudyMaterialsPage />
                  </StudentLayout>
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
