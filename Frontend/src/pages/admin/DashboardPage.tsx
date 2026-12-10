import {useMemo, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useNavigate} from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  GraduationCap,
  School,
  Search,
  Users,
} from 'lucide-react';
import {designationApi} from '@/src/api/adminOps';
import {dashboardApi} from '@/src/api/dashboard';
import {studentsApi} from '@/src/api/students';
import {teachersApi} from '@/src/api/teachers';
import {Avatar} from '@/src/components/ui/Avatar';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {cn} from '@/src/lib/utils';

type TrendMetric = 'attendance' | 'enrollment' | 'performance';
type DonutMetric = 'attendance' | 'level' | 'gender';

const STUDENT_STATUS_CLS: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200/80',
  SUSPENDED: 'bg-amber-50 text-amber-700 border-amber-200/80',
  TRANSFERRED: 'bg-amber-50 text-amber-700 border-amber-200/80',
  DROPPED: 'bg-rose-50 text-rose-700 border-rose-200/80',
  GRADUATED: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const {t} = useLanguage();
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('attendance');
  const [donutMetric, setDonutMetric] = useState<DonutMetric>('attendance');
  const [studentSearch, setStudentSearch] = useState('');
  const [teacherSearch, setTeacherSearch] = useState('');

  const {data: stats, isLoading} = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: dashboardApi.getStats,
  });

  const {data: designation} = useQuery({
    queryKey: ['designation', 'dashboard'],
    queryFn: () => designationApi.getTopStudents(),
  });

  const {data: studentsPage, isLoading: studentsLoading} = useQuery({
    queryKey: ['students', 'dashboard', studentSearch],
    queryFn: () =>
        studentsApi.list({
          page: 0,
          size: 6,
          search: studentSearch || undefined,
          sort: 'studentCode,asc',
        }),
  });

  const {data: teachersPage, isLoading: teachersLoading} = useQuery({
    queryKey: ['teachers', 'dashboard', teacherSearch],
    queryFn: () =>
        teachersApi.list({
          page: 0,
          size: 6,
          search: teacherSearch || undefined,
          sort: 'teacherCode,asc',
        }),
  });

  const classrooms = stats?.classroomOccupancy || [];
  const totalEnrolled = classrooms.reduce((sum, c) => sum + c.enrolled, 0);
  const totalCapacity = classrooms.reduce((sum, c) => sum + c.capacity, 0);
  const capacityPct = totalCapacity > 0 ? Math.round((totalEnrolled / totalCapacity) * 100) : 0;
  const attendanceRate = stats?.attendanceSummary?.rate ?? 94.2;

  const studentRows = studentsPage?.content || [];
  const teacherRows = teachersPage?.content || [];

  const trendData = useMemo(() => {
    if (trendMetric === 'attendance') {
      const base = attendanceRate;
      return [
        {name: 'Mon', value: Math.max(70, Math.round((base - 1.8) * 10) / 10)},
        {name: 'Tue', value: Math.max(70, Math.round((base - 0.6) * 10) / 10)},
        {name: 'Wed', value: Math.min(100, Math.round((base + 1.1) * 10) / 10)},
        {name: 'Thu', value: Math.max(70, Math.round((base - 1.1) * 10) / 10)},
        {name: 'Fri', value: Math.min(100, Math.round((base + 0.4) * 10) / 10)},
        {name: 'Sat', value: Math.min(100, Math.round((base + 1.9) * 10) / 10)},
      ];
    }
    if (trendMetric === 'enrollment') {
      if (classrooms.length > 0) {
        return classrooms.slice(0, 8).map((c) => ({
          name: c.name.replace('Grade ', 'G'),
          value: c.enrolled,
        }));
      }
      return [
        {name: 'G1', value: 32},
        {name: 'G4', value: 34},
        {name: 'G7', value: 36},
        {name: 'G10', value: 38},
        {name: 'G12', value: 35},
      ];
    }
    const grades = ['1', '3', '5', '7', '9', '10', '11', '12'];
    return grades.map((g) => {
      const list = designation?.byGrade?.[g] || [];
      const avg =
          list.length > 0
              ? Math.round((list.reduce((s, x) => s + x.averageScore, 0) / list.length) * 10) / 10
              : 84;
      return {name: `G${g}`, value: avg};
    });
  }, [trendMetric, attendanceRate, classrooms, designation]);

  const donutData = useMemo(() => {
    if (donutMetric === 'attendance') {
      const s = stats?.attendanceSummary;
      return [
        {name: 'Present', value: s?.present ?? 0, color: '#10B981'},
        {name: 'Late', value: s?.late ?? 0, color: '#F59E0B'},
        {name: 'Absent', value: s?.absent ?? 0, color: '#EF4444'},
        {name: 'Excused', value: s?.excused ?? 0, color: '#6366F1'},
      ].filter((d) => d.value > 0);
    }
    if (donutMetric === 'level') {
      const lv = stats?.studentsByLevel;
      return [
        {name: 'Primary (1–6)', value: lv?.PRIMARY ?? 0, color: '#3B82F6'},
        {name: 'Lower Sec (7–9)', value: lv?.LOWER_SECONDARY ?? 0, color: '#6366F1'},
        {name: 'Upper Sec (10–12)', value: lv?.UPPER_SECONDARY ?? 0, color: '#10B981'},
      ].filter((d) => d.value > 0);
    }
    const gd = stats?.studentsByGender;
    return [
      {name: t.common.male, value: gd?.MALE ?? 0, color: '#3B82F6'},
      {name: t.common.female, value: gd?.FEMALE ?? 0, color: '#8B5CF6'},
    ].filter((d) => d.value > 0);
  }, [donutMetric, stats, t.common.female, t.common.male]);

  const donutTotal = useMemo(
      () => donutData.reduce((sum, item) => sum + item.value, 0),
      [donutData],
  );

  return (
      <div className="space-y-5">
        {/* Row 1: 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Total Students */}
          <button
              type="button"
              onClick={() => navigate('/admin/students')}
              className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-card hover:shadow-card-hover transition-all text-left cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">{t.admin.dashboard.totalStudents}</p>
                <div className="mt-1.5 flex items-center gap-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                  {isLoading ? '—' : stats?.totalStudents ?? 0}
                </span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 tabular-nums">
                  <ArrowUpRight className="w-3 h-3" />
                  +4.2%
                </span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <GraduationCap className="w-4.5 h-4.5" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-700">
                +{stats?.activeStudents ?? 0}
              </strong>{' '}
              {t.admin.dashboard.activeEnrolled}
            </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>

          {/* Card 2: Teachers */}
          <button
              type="button"
              onClick={() => navigate('/admin/teachers')}
              className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-card hover:shadow-card-hover transition-all text-left cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">{t.admin.dashboard.totalTeachers}</p>
                <div className="mt-1.5 flex items-center gap-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                  {isLoading ? '—' : stats?.totalTeachers ?? 0}
                </span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 tabular-nums">
                  <ArrowUpRight className="w-3 h-3" />
                  +2.8%
                </span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Users className="w-4.5 h-4.5" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-700">
                {stats?.activeTeachers ?? 0}
              </strong>{' '}
              {t.admin.dashboard.facultyOnDuty}
            </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>

          {/* Card 3: Classrooms */}
          <button
              type="button"
              onClick={() => navigate('/admin/classrooms')}
              className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-card hover:shadow-card-hover transition-all text-left cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">{t.admin.dashboard.totalClasses}</p>
                <div className="mt-1.5 flex items-center gap-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                  {isLoading ? '—' : stats?.totalClassrooms ?? 0}
                </span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/70 tabular-nums">
                  {capacityPct}% {t.admin.dashboard.full}
                </span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <School className="w-4.5 h-4.5" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-700">
                {totalEnrolled}/{totalCapacity}
              </strong>{' '}
              {t.admin.dashboard.totalSeats}
            </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>

          {/* Card 4: Attendance Rate */}
          <button
              type="button"
              onClick={() => navigate('/admin/attendance')}
              className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-card hover:shadow-card-hover transition-all text-left cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">{t.admin.dashboard.attendanceRate}</p>
                <div className="mt-1.5 flex items-center gap-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                  {isLoading ? '—' : `${attendanceRate.toFixed(1)}%`}
                </span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 tabular-nums">
                  <ArrowUpRight className="w-3 h-3" />
                  +1.6%
                </span>
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CalendarCheck className="w-4.5 h-4.5" />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-700">
                {stats?.attendanceSummary?.present ?? 0}
              </strong>{' '}
              {t.admin.dashboard.presentToday}
            </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>
        </div>

        {/* Row 2: Side-by-Side Graphs (Left: Area Chart, Right: Donut Circle Chart) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Left Graph: Smooth Area Chart */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-card flex flex-col justify-between">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {trendMetric === 'attendance'
                      ? t.admin.dashboard.weeklyAttendanceTrend
                      : trendMetric === 'enrollment'
                          ? t.admin.dashboard.classroomEnrollment
                          : t.admin.dashboard.academicScoreTrend}
                </p>
                <div className="mt-1 flex items-center gap-2.5">
                <span className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                  {trendMetric === 'attendance'
                      ? `${attendanceRate.toFixed(1)}%`
                      : trendMetric === 'enrollment'
                          ? `${totalEnrolled}`
                          : '85.4%'}
                </span>
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70 tabular-nums">
                  <ArrowUpRight className="w-3 h-3" />
                    {trendMetric === 'attendance'
                        ? '+1.8%'
                        : trendMetric === 'enrollment'
                            ? `${capacityPct}%`
                            : '+2.4%'}
                </span>
                  <span className="text-xs text-slate-400">{t.admin.dashboard.vsLast7Days}</span>
                </div>
              </div>

              <select
                  aria-label="Select chart metric"
                  value={trendMetric}
                  onChange={(e) => setTrendMetric(e.target.value as TrendMetric)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
              >
                <option value="attendance">{t.admin.dashboard.metricAttendance}</option>
                <option value="enrollment">{t.admin.dashboard.metricEnrollment}</option>
                <option value="performance">{t.admin.dashboard.metricPerformance}</option>
              </select>
            </div>

            <div className="h-[260px] w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{top: 10, right: 12, left: -16, bottom: 0}}>
                  <defs>
                    <linearGradient id="dashboardBlueArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{fill: '#64748B', fontSize: 11}}
                  />
                  <YAxis
                      axisLine={false}
                      tickLine={false}
                      domain={trendMetric === 'enrollment' ? [0, 'auto'] : [60, 100]}
                      tick={{fill: '#94A3B8', fontSize: 11}}
                  />
                  <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '12px',
                        boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)',
                        fontSize: '12px',
                      }}
                  />
                  <Area
                      type="monotone"
                      dataKey="value"
                      name={
                        trendMetric === 'attendance'
                            ? t.admin.dashboard.metricAttendance
                            : trendMetric === 'enrollment'
                                ? t.admin.dashboard.metricEnrollment
                                : t.admin.dashboard.metricPerformance
                      }
                      stroke="#3B82F6"
                      strokeWidth={2.5}
                      fill="url(#dashboardBlueArea)"
                      activeDot={{r: 5, stroke: '#FFFFFF', strokeWidth: 2, fill: '#2563EB'}}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right Graph: Circle / Donut Chart */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-card flex flex-col justify-between">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {donutMetric === 'attendance'
                      ? 'Attendance Distribution'
                      : donutMetric === 'level'
                          ? 'Students by School Stage'
                          : 'Students by Gender'}
                </p>
                <div className="mt-1 flex items-center gap-2.5">
                <span className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                  {isLoading ? '—' : donutTotal}
                </span>
                  <span className="text-xs text-slate-400">
                  {donutMetric === 'attendance' ? 'total records' : 'active students'}
                </span>
                </div>
              </div>

              <select
                  aria-label="Select breakdown metric"
                  value={donutMetric}
                  onChange={(e) => setDonutMetric(e.target.value as DonutMetric)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
              >
                <option value="attendance">Attendance Breakdown</option>
                <option value="level">School Stage</option>
                <option value="gender">Gender Ratio</option>
              </select>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row items-center gap-4 flex-1 min-h-[260px]">
              <div className="relative w-full sm:w-1/2 h-[220px]">
                {donutTotal === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      No data available
                    </div>
                ) : (
                    <>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                              data={donutData}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={58}
                              outerRadius={86}
                              paddingAngle={3}
                              stroke="none"
                          >
                            {donutData.map((entry) => (
                                <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                              contentStyle={{
                                backgroundColor: '#FFFFFF',
                                borderColor: '#E2E8F0',
                                borderRadius: '12px',
                                boxShadow: '0 10px 25px rgba(15, 23, 42, 0.08)',
                                fontSize: '12px',
                              }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-xl font-bold text-slate-900 tabular-nums">
                      {donutMetric === 'attendance' ? `${attendanceRate.toFixed(1)}%` : donutTotal}
                    </span>
                        <span className="text-[11px] text-slate-400">
                      {donutMetric === 'attendance' ? 'Rate' : 'Total'}
                    </span>
                      </div>
                    </>
                )}
              </div>

              <div className="w-full sm:w-1/2 space-y-2.5">
                {donutData.map((item) => {
                  const pct = donutTotal > 0 ? Math.round((item.value / donutTotal) * 100) : 0;
                  return (
                      <div
                          key={item.name}
                          className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 last:border-b-0 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                      <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{backgroundColor: item.color}}
                      />
                          <span className="font-medium text-slate-700 truncate">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className="font-semibold text-slate-900">{item.value}</span>
                          <span className="text-slate-400 font-mono text-[11px] w-9 text-right">
                        {pct}%
                      </span>
                        </div>
                      </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Row 3: Side-by-Side Students Table & Teachers Table */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Left: Students Table */}
          <section className="bg-white border border-slate-200/90 rounded-2xl shadow-card overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-semibold text-base text-slate-900">
                  {t.admin.dashboard.studentsTableTitle}
                </h3>
                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                  {t.admin.dashboard.showingRecords(
                      studentRows.length,
                      studentsPage?.totalElements ?? stats?.totalStudents ?? 0,
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder={t.admin.dashboard.searchStudents}
                      className="w-36 sm:w-44 pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <button
                    type="button"
                    onClick={() => navigate('/admin/students')}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.common.viewAll}
                </button>
              </div>
            </div>

            {studentsLoading ? (
                <div className="p-4">
                  <TableSkeleton rows={5} cols={4} />
                </div>
            ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse">
                    <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 pl-5 pr-3 whitespace-nowrap">{t.admin.dashboard.colStudentCode}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t.admin.dashboard.colFullNameEmail}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t.admin.dashboard.colGradeLevel}</th>
                      <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">{t.admin.dashboard.colStatus}</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/90 text-xs">
                    {studentRows.map((student) => {
                      const statusLabel =
                          t.statuses[student.status as keyof typeof t.statuses] || student.status;
                      const statusCls =
                          STUDENT_STATUS_CLS[student.status] ||
                          'bg-slate-100 text-slate-600 border-slate-200/80';
                      return (
                          <tr
                              key={student.id}
                              onClick={() => navigate('/admin/students')}
                              className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                          >
                            <td className="py-3 pl-5 pr-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                              {student.studentCode}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2.5 min-w-[160px]">
                                <Avatar
                                    name={student.fullName}
                                    indexOrRole={student.avatarIndex ?? student.id}
                                    size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="font-medium text-slate-900 truncate">
                                    {student.fullName}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {student.email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-slate-800 font-medium tabular-nums whitespace-nowrap">
                              {t.admin.dashboard.gradePrefix} {student.gradeLevel}
                            </td>
                            <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <span
                              className={cn(
                                  'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border',
                                  statusCls,
                              )}
                          >
                            {statusLabel}
                          </span>
                            </td>
                          </tr>
                      );
                    })}
                    {studentRows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-10 text-center text-xs text-slate-400">
                            {t.admin.dashboard.noStudentsMatch}
                          </td>
                        </tr>
                    ) : null}
                    </tbody>
                  </table>
                </div>
            )}
          </section>

          {/* Right: Teachers Table */}
          <section className="bg-white border border-slate-200/90 rounded-2xl shadow-card overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-semibold text-base text-slate-900">
                  {t.admin.dashboard.teachersTableTitle}
                </h3>
                <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                  {t.admin.dashboard.showingRecords(
                      teacherRows.length,
                      teachersPage?.totalElements ?? stats?.totalTeachers ?? 0,
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                      type="text"
                      value={teacherSearch}
                      onChange={(e) => setTeacherSearch(e.target.value)}
                      placeholder={t.admin.dashboard.searchTeachers}
                      className="w-36 sm:w-44 pl-8 pr-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <button
                    type="button"
                    onClick={() => navigate('/admin/teachers')}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.common.viewAll}
                </button>
              </div>
            </div>

            {teachersLoading ? (
                <div className="p-4">
                  <TableSkeleton rows={5} cols={4} />
                </div>
            ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left border-collapse">
                    <thead>
                    <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 pl-5 pr-3 whitespace-nowrap">{t.admin.dashboard.colTeacherCode}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t.admin.dashboard.colFullNameEmail}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t.admin.dashboard.colSubjectDept}</th>
                      <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">{t.admin.dashboard.colStatus}</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100/90 text-xs">
                    {teacherRows.map((teacher) => (
                        <tr
                            key={teacher.id}
                            onClick={() => navigate('/admin/teachers')}
                            className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                        >
                          <td className="py-3 pl-5 pr-3 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                            {teacher.teacherCode}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2.5 min-w-[160px]">
                              <Avatar
                                  name={teacher.fullName}
                                  indexOrRole={teacher.avatarIndex ?? teacher.id}
                                  size="sm"
                              />
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900 truncate">
                                  {teacher.fullName}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {teacher.email}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-medium text-slate-800">{teacher.subject}</div>
                            <div className="text-[11px] text-slate-500">{teacher.department}</div>
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <span
                            className={cn(
                                'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border',
                                teacher.status === 'ACTIVE'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                                    : 'bg-amber-50 text-amber-700 border-amber-200/80',
                            )}
                        >
                          {teacher.status === 'ACTIVE' ? t.statuses.ACTIVE : t.statuses.ON_LEAVE}
                        </span>
                          </td>
                        </tr>
                    ))}
                    {teacherRows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-10 text-center text-xs text-slate-400">
                            {t.admin.dashboard.noTeachersMatch}
                          </td>
                        </tr>
                    ) : null}
                    </tbody>
                  </table>
                </div>
            )}
          </section>
        </div>
      </div>
  );
}