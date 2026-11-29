import {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  Calendar,
  CalendarCheck,
  Download,
  GraduationCap,
  School,
  Search,
  UserCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {announcementsApi} from '@/src/api/announcements';
import {attendanceApi} from '@/src/api/attendance';
import {classroomsApi} from '@/src/api/classrooms';
import {dashboardApi} from '@/src/api/dashboard';
import {Avatar} from '@/src/components/ui/Avatar';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Pagination} from '@/src/components/ui/Pagination';
import {StatCard} from '@/src/components/ui/StatCard';
import {StatusText} from '@/src/components/ui/StatusText';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {
  aggregateTotalCapacity,
  buildWeeklyAttendanceSeries,
  calculateOccupancyRate,
} from '@/src/lib/adminStats';
import {
  exportToCsv,
  formatEducationLevelLabel,
  formatIsoDate,
  todayIsoDate,
} from '@/src/lib/utils';
import type {Attendance} from '@/src/types';

export function DashboardPage() {
  const [classroomId, setClassroomId] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [sortField, setSortField] = useState<'studentCode' | 'studentName' | 'date' | 'status'>(
    'date',
  );
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ['admin', 'dashboard', 'stats'],
    queryFn: dashboardApi.getStats,
  });

  const {data: classroomsPage} = useQuery({
    queryKey: ['classrooms', 'dropdown'],
    queryFn: () => classroomsApi.list({size: 50}),
  });

  const {
    data: attendancePage,
    isLoading: attendanceLoading,
    isError: attendanceError,
    refetch: refetchAttendance,
  } = useQuery({
    queryKey: [
      'attendance',
      'admin-dashboard',
      {page, classroomId, dateFilter, search, sortField, sortDir},
    ],
    queryFn: () =>
      attendanceApi.list({
        page,
        size: 8,
        classroomId: classroomId || undefined,
        date: dateFilter || undefined,
        search: search || undefined,
        sort: `${sortField},${sortDir}`,
      }),
  });

  const {data: allAttendance} = useQuery({
    queryKey: ['attendance', 'admin-trend'],
    queryFn: () => attendanceApi.list({size: 100}),
  });

  const {data: recentAnnouncements = []} = useQuery({
    queryKey: ['announcements', 'recent'],
    queryFn: announcementsApi.recent,
  });

  const chartData = useMemo(
    () => buildWeeklyAttendanceSeries(allAttendance?.content || [], 7),
    [allAttendance],
  );

  const occupancyTotals = useMemo(
    () => aggregateTotalCapacity(stats?.classroomOccupancy || []),
    [stats],
  );

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setPage(0);
  };

  const handleDownloadCsv = () => {
    const rows = (attendancePage?.content || []).map((row) => ({
      Code: row.studentCode || row.studentId,
      Student: row.studentName || '',
      Classroom: row.classroomName || '',
      Date: row.date,
      CheckIn: row.checkInTime,
      CheckOut: row.checkOutTime,
      Status: row.status,
    }));
    exportToCsv(`attendance-${todayIsoDate()}.csv`, rows);
  };

  const classrooms = classroomsPage?.content || [];
  const rows = attendancePage?.content || [];
  const levelCounts = stats?.studentsByLevel ?? {PRIMARY: 0, LOWER_SECONDARY: 0, UPPER_SECONDARY: 0};
  const genderCounts = stats?.studentsByGender ?? {MALE: 0, FEMALE: 0};
  const totalLevelStudents = Math.max(
    1,
    levelCounts.PRIMARY + levelCounts.LOWER_SECONDARY + levelCounts.UPPER_SECONDARY,
  );
  const totalGenderStudents = Math.max(1, genderCounts.MALE + genderCounts.FEMALE);
  const pendingAlerts = stats?.pendingAlerts ?? [];

  const columns: TableColumn<Attendance>[] = [
    {
      key: 'studentCode',
      header: (
        <button
          type="button"
          onClick={() => toggleSort('studentCode')}
          className="inline-flex items-center gap-1 hover:text-slate-900"
        >
          Code <ArrowUpDown className="w-3 h-3" />
        </button>
      ),
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (row) => row.studentCode || row.studentId,
    },
    {
      key: 'studentName',
      header: (
        <button
          type="button"
          onClick={() => toggleSort('studentName')}
          className="inline-flex items-center gap-1 hover:text-slate-900"
        >
          Student <ArrowUpDown className="w-3 h-3" />
        </button>
      ),
      render: (row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={row.studentName} indexOrRole={row.avatarIndex ?? 2} />
          <span className="font-medium text-slate-900 truncate">{row.studentName}</span>
        </div>
      ),
    },
    {
      key: 'classroomName',
      header: 'Classroom',
      cellClassName: 'text-slate-600 whitespace-nowrap',
      render: (row) => row.classroomName,
    },
    {
      key: 'date',
      header: (
        <button
          type="button"
          onClick={() => toggleSort('date')}
          className="inline-flex items-center gap-1 hover:text-slate-900"
        >
          Date <ArrowUpDown className="w-3 h-3" />
        </button>
      ),
      cellClassName: 'text-slate-600 tabular-nums whitespace-nowrap',
      render: (row) => formatIsoDate(row.date),
    },
    {
      key: 'checkInTime',
      header: 'Check-in',
      cellClassName: 'text-slate-700 font-mono text-xs tabular-nums whitespace-nowrap',
      render: (row) => row.checkInTime,
    },
    {
      key: 'checkOutTime',
      header: 'Check-out',
      cellClassName: 'text-slate-700 font-mono text-xs tabular-nums whitespace-nowrap',
      render: (row) => row.checkOutTime,
    },
    {
      key: 'status',
      header: (
        <button
          type="button"
          onClick={() => toggleSort('status')}
          className="inline-flex items-center gap-1 hover:text-slate-900"
        >
          Status <ArrowUpDown className="w-3 h-3" />
        </button>
      ),
      render: (row) => <StatusText status={row.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      {statsError || attendanceError ? (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-xs font-medium text-red-700">
            Unable to load some dashboard data. Please check your connection and try again.
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              refetchStats();
              refetchAttendance();
            }}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {/* Top 4-Column Admin KPI Metric Row */}
      {statsLoading ? (
        <section
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
          aria-label="Loading statistics"
        >
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="bg-white border border-slate-200/80 rounded-xl p-5 animate-pulse space-y-3"
            >
              <div className="h-4 w-24 bg-slate-100 rounded" />
              <div className="h-8 w-16 bg-slate-100 rounded" />
              <div className="h-3 w-32 bg-slate-100 rounded" />
            </div>
          ))}
        </section>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="Active Students"
            value={stats?.activeStudents ?? 0}
            icon={GraduationCap}
            delta={`${stats?.totalStudents ?? 0} total`}
            deltaTone="positive"
            context="Grades 1–12"
          />
          <StatCard
            title="Faculty"
            value={stats?.activeTeachers ?? 0}
            icon={UserCheck}
            delta={`${stats?.totalTeachers ?? 0} total`}
            deltaTone="neutral"
            context={`${stats?.totalSubjects ?? 0} subjects`}
          />
          <StatCard
            title="Attendance Rate"
            value={`${stats?.todayAttendanceRate ?? stats?.attendanceSummary.rate ?? 100}%`}
            icon={CalendarCheck}
            delta={`${stats?.attendanceSummary.rate ?? 100}% term`}
            deltaTone="positive"
            context="across active classes"
          />
          <StatCard
            title="Classrooms"
            value={stats?.totalClassrooms ?? 0}
            icon={School}
            delta={`${occupancyTotals.occupancyRate}%`}
            deltaTone="positive"
            context={`${stats?.activeEnrollments ?? 0}/${stats?.totalCapacity ?? 0} seats filled`}
          />
        </section>
      )}

      {/* K-12 Student Demographics & Pending Operational Alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Enrollment by Education Level
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Active students across Grades 1–12</p>
            </div>
            <Link
              to="/admin/students"
              className="text-xs font-medium text-[#4F5DF5] hover:underline whitespace-nowrap shrink-0"
            >
              Roster
            </Link>
          </div>

          <div className="space-y-3">
            {[
              {key: 'PRIMARY', label: 'Primary (1–6)', count: levelCounts.PRIMARY},
              {key: 'LOWER_SECONDARY', label: 'Lower Secondary (7–9)', count: levelCounts.LOWER_SECONDARY},
              {key: 'UPPER_SECONDARY', label: 'Upper Secondary (10–12)', count: levelCounts.UPPER_SECONDARY},
            ].map((item) => {
              const pct = Math.round((item.count / totalLevelStudents) * 100);
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 font-medium">{item.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#4F5DF5] rounded-full"
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Gender distribution</span>
            <span className="font-mono text-slate-700 tabular-nums">
              Female {genderCounts.FEMALE} ({Math.round((genderCounts.FEMALE / totalGenderStudents) * 100)}%) · Male{' '}
              {genderCounts.MALE} ({Math.round((genderCounts.MALE / totalGenderStudents) * 100)}%)
            </span>
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Pending Operational Alerts
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <Link
                to="/admin/academic"
                className="font-medium text-[#4F5DF5] hover:underline whitespace-nowrap"
              >
                Period Locks &amp; Promotion
              </Link>
              <Link
                to="/admin/audit-logs"
                className="font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                Audit Logs
              </Link>
            </div>
          </div>

          {pendingAlerts.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              All active classes have attendance recorded today and subject grade submissions in progress.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
              {pendingAlerts.slice(0, 8).map((alert, idx) => (
                <div
                  key={`${alert.type}-${alert.classroomId}-${idx}`}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span
                      className={
                        alert.type === 'MISSING_ATTENDANCE'
                          ? 'font-medium text-amber-700 mr-2'
                          : 'font-medium text-slate-700 mr-2'
                      }
                    >
                      {alert.type === 'MISSING_ATTENDANCE'
                        ? 'Missing Daily Attendance'
                        : 'Unsubmitted Grades'}
                    </span>
                    <span className="text-slate-600">{alert.message}</span>
                  </div>
                  <Link
                    to={`/admin/classrooms/${alert.classroomId}`}
                    className="text-[#4F5DF5] font-medium hover:underline whitespace-nowrap shrink-0"
                  >
                    Inspect
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Classroom Occupancy + Weekly Attendance Trend */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Attendance Trend
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {stats?.attendanceSummary.rate ?? 100}% overall attendance rate across{' '}
                <span className="tabular-nums">{stats?.attendanceSummary.total ?? 0}</span> logs
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" aria-hidden="true" />
                Present: {stats?.attendanceSummary.present ?? 0}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" aria-hidden="true" />
                Late: {stats?.attendanceSummary.late ?? 0}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" aria-hidden="true" />
                Absent: {stats?.attendanceSummary.absent ?? 0}
              </span>
            </div>
          </div>

          <div className="h-60 w-full">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Not enough attendance records to chart yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  barGap={4}
                  margin={{top: 8, right: 8, left: -18, bottom: 0}}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{fontSize: 11, fill: '#64748b'}}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{fontSize: 11, fill: '#64748b'}}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 10px 15px -3px rgba(15, 23, 42, 0.08)',
                      fontSize: '12px',
                      padding: '8px 12px',
                    }}
                  />
                  <Bar dataKey="Present" fill="#4F46E5" maxBarSize={24} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Late" fill="#F59E0B" maxBarSize={24} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Absent" fill="#EF4444" maxBarSize={24} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-sm text-slate-900">
              Classroom Occupancy
            </h2>
            <Link
              to="/admin/enrollment"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#4F5DF5] hover:underline whitespace-nowrap shrink-0"
            >
              Manage <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {(stats?.classroomOccupancy || []).length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No classrooms configured yet.
              </p>
            ) : (
              (stats?.classroomOccupancy || []).slice(0, 6).map((cls) => {
                const pct = calculateOccupancyRate(cls.enrolled, cls.capacity);
                return (
                  <div key={cls.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-900 truncate">{cls.name}</span>
                      <span className="font-mono text-slate-600 tabular-nums shrink-0">
                        {cls.enrolled}/{cls.capacity} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#4F5DF5] rounded-full transition-all"
                        style={{width: `${pct}%`}}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 truncate">
                      {formatEducationLevelLabel(cls.educationLevel)} · {cls.roomNumber} ·{' '}
                      {cls.homeroomTeacherName}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Main Attendance Activity & Announcements Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
                <CalendarCheck className="w-4 h-4" />
              </div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Recent Attendance Activity
              </h2>
            </div>

            <Button variant="primary" onClick={handleDownloadCsv} disabled={rows.length === 0}>
              <Download className="w-3.5 h-3.5" />
              Download data
            </Button>
          </div>

          <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filter by classroom"
                value={classroomId}
                onChange={(e) => {
                  setClassroomId(e.target.value);
                  setPage(0);
                }}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              >
                <option value="">All classrooms</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="date"
                  aria-label="Filter by date"
                  value={dateFilter}
                  onChange={(e) => {
                    setDateFilter(e.target.value);
                    setPage(0);
                  }}
                  className="pl-8 pr-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
                />
              </div>

              {dateFilter || classroomId || search ? (
                <button
                  type="button"
                  onClick={() => {
                    setClassroomId('');
                    setDateFilter('');
                    setSearch('');
                    setPage(0);
                  }}
                  className="px-2.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Reset
                </button>
              ) : null}
            </div>

            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search attendance records"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search student..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              />
            </div>
          </div>

          {attendanceLoading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="No attendance records found"
              description="Adjust the classroom, date, or search filters to view recorded sessions."
            />
          ) : (
            <>
              <div className="hidden md:block">
                <Table data={rows} columns={columns} keyExtractor={(r) => r.id} />
              </div>

              <div className="md:hidden divide-y divide-slate-100">
                {rows.map((row) => (
                  <div key={row.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={row.studentName} indexOrRole={row.avatarIndex ?? 2} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {row.studentName}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {row.studentCode} · {row.classroomName} · {formatIsoDate(row.date)}
                        </p>
                      </div>
                    </div>
                    <StatusText status={row.status} />
                  </div>
                ))}
              </div>

              <Pagination
                page={attendancePage?.number ?? 0}
                totalPages={attendancePage?.totalPages ?? 1}
                totalElements={attendancePage?.totalElements ?? 0}
                size={attendancePage?.size ?? 8}
                onPageChange={setPage}
              />
            </>
          )}
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-sm text-slate-900">Announcements</h2>
            <Link to="/announcements" className="text-xs font-medium text-[#4F5DF5] hover:underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {recentAnnouncements.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No announcements published yet.
              </p>
            ) : (
              recentAnnouncements.slice(0, 4).map((ann) => (
                <div key={ann.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-900 line-clamp-1">
                      {ann.title}
                    </span>
                    <StatusText status={ann.category} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2">{ann.content}</p>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    {ann.authorName} · {formatIsoDate(ann.publishedDate)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
