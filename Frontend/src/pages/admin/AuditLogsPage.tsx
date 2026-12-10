import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {History, Search} from 'lucide-react';
import {academicApi} from '@/src/api/academic';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Pagination} from '@/src/components/ui/Pagination';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import type {AuditLog} from '@/src/types';

export function AuditLogsPage() {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');

  const {data, isLoading} = useQuery({
    queryKey: ['admin', 'audit-logs', {page, search, actionFilter}],
    queryFn: () =>
      academicApi.getAuditLogs({
        page,
        size: 15,
        search: search || undefined,
        action: actionFilter || undefined,
      }),
  });

  const rows = data?.content || [];

  const columns: TableColumn<AuditLog>[] = [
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
      header: 'Event',
      cellClassName: 'font-mono text-xs text-[#4F5DF5] font-medium whitespace-nowrap',
      render: (row) => row.action,
    },
    {
      key: 'entityType',
      header: 'Entity',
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
    <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
            <History className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display font-semibold text-sm text-slate-900">
              System Audit Trail
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              {data?.totalElements ?? 0} recorded security &amp; academic events
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by event type"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(0);
            }}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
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

          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search actor or details..."
              className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            />
          </div>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={6} cols={5} />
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
  );
}
