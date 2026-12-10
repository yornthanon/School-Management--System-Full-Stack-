import {useMemo, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {
  Activity,
  Calendar,
  Download,
  History,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {academicApi} from '@/src/api/academic';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Pagination} from '@/src/components/ui/Pagination';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {cn, exportToCsv, todayIsoDate} from '@/src/lib/utils';
import type {AuditLog} from '@/src/types';

export function AuditLogsPage() {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const {data, isLoading} = useQuery({
    queryKey: ['admin', 'audit-logs', {page, search, actionFilter, roleFilter}],
    queryFn: () =>
      academicApi.getAuditLogs({
        page,
        size: 15,
        search: search || undefined,
        action: actionFilter || undefined,
        actorRole: roleFilter || undefined,
      }),
  });

  const rows = data?.content || [];

  const kpi = useMemo(() => {
    const total = data?.totalElements ?? rows.length;
    const adminEvents = rows.filter((r) => r.actorRole === 'ADMIN').length;
    const teacherEvents = rows.filter((r) => r.actorRole === 'TEACHER').length;
    const uniqueEntities = new Set(rows.map((r) => r.entityType)).size;
    return {total, adminEvents, teacherEvents, uniqueEntities};
  }, [data, rows]);

  const columns: TableColumn<AuditLog>[] = [
    {
      key: 'id',
      header: 'Log ID',
      cellClassName: 'font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap',
      render: (row) => `#${String(row.id).padStart(4, '0')}`,
    },
    {
      key: 'timestamp',
      header: 'Timestamp',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (row) => row.timestamp.replace('T', ' ').slice(0, 19),
    },
    {
      key: 'actorName',
      header: 'Actor',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.actorName}</div>
          <div className="text-[11px] text-slate-500">{row.actorRole}</div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action Event',
      cellClassName: 'whitespace-nowrap',
      render: (row) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/80">
          {row.action}
        </span>
      ),
    },
    {
      key: 'entityType',
      header: 'Target Entity',
      cellClassName: 'text-xs text-slate-600 whitespace-nowrap tabular-nums',
      render: (row) => `${row.entityType} #${row.entityId}`,
    },
    {
      key: 'details',
      header: 'Details',
      cellClassName: 'text-xs text-slate-700 max-w-md',
      render: (row) => row.details,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900 tracking-tight">
            System Audit Log
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track administrative changes, academic grade updates, period locks, and enrollment history.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-xl shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {new Date().toLocaleDateString('en-US', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
          </div>
          <Button
            variant="secondary"
            disabled={rows.length === 0}
            onClick={() =>
              exportToCsv(
                `audit-logs-${todayIsoDate()}.csv`,
                rows.map((r) => ({
                  LogID: r.id,
                  Timestamp: r.timestamp,
                  ActorName: r.actorName,
                  ActorRole: r.actorRole,
                  Action: r.action,
                  EntityType: r.entityType,
                  EntityID: r.entityId,
                  Details: r.details,
                })),
              )
            }
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Audit Events',
            value: kpi.total,
            icon: History,
            cls: 'bg-indigo-50 text-indigo-600',
          },
          {
            label: 'Admin Actions (Page)',
            value: kpi.adminEvents,
            icon: ShieldCheck,
            cls: 'bg-emerald-50 text-emerald-600',
          },
          {
            label: 'Teacher Actions (Page)',
            value: kpi.teacherEvents,
            icon: UserCheck,
            cls: 'bg-sky-50 text-sky-600',
          },
          {
            label: 'Entity Domains Touched',
            value: kpi.uniqueEntities,
            icon: Activity,
            cls: 'bg-amber-50 text-amber-600',
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-card"
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <span className={cn('w-5 h-5 rounded-md flex items-center justify-center', stat.cls)}>
                  <Icon className="w-3 h-3" />
                </span>
                {stat.label}
              </div>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-2">{stat.value}</p>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search audit logs"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search actor, entity, details..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by actor role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Roles</option>
              <option value="ADMIN">Admin</option>
              <option value="TEACHER">Teacher</option>
              <option value="STUDENT">Student</option>
            </select>

            <select
              aria-label="Filter by event type"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All events</option>
              <option value="GRADE_SAVED">Grade Saved</option>
              <option value="ATTENDANCE_SAVED">Attendance Saved</option>
              <option value="ATTENDANCE_OVERRIDDEN">Attendance Overridden</option>
              <option value="PERIOD_LOCKED">Period Locked</option>
              <option value="STUDENTS_PROMOTED">Students Promoted</option>
              <option value="STUDENT_SOFT_DELETED">Student Archived</option>
              <option value="TIMETABLE_SLOT_CREATED">Timetable Scheduled</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="p-5">
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={History}
            title="No matching audit events"
            description="Operational events such as grade updates, period locks, and promotions appear here automatically."
          />
        ) : (
          <>
            <Table data={rows} columns={columns} keyExtractor={(r) => r.id} />
            <Pagination
              page={data?.number ?? 0}
              totalPages={data?.totalPages ?? 1}
              totalElements={data?.totalElements ?? 0}
              size={data?.size ?? 15}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
