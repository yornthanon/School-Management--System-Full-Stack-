import {useEffect, useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {useSearchParams} from 'react-router-dom';
import {
  Building2,
  Calendar,
  Clock,
  Download,
  Eye,
  Pencil,
  Plus,
  School,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {timetableApi} from '@/src/api/timetable';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import {useLanguage} from '@/src/lib/i18n/LanguageContext';
import {cn, exportToCsv, todayIsoDate} from '@/src/lib/utils';
import type {Classroom, DayOfWeek} from '@/src/types';

const DAYS: Array<{key: DayOfWeek; label: string}> = [
  {key: 'MON', label: 'Mon'},
  {key: 'TUE', label: 'Tue'},
  {key: 'WED', label: 'Wed'},
  {key: 'THU', label: 'Thu'},
  {key: 'FRI', label: 'Fri'},
  {key: 'SAT', label: 'Sat'},
];

const ROOM_TYPES = [
  {key: 'CLASSROOM', label: 'Standard Classroom'},
  {key: 'SCIENCE_LAB', label: 'Science Lab'},
  {key: 'COMPUTER_LAB', label: 'Computer Lab'},
  {key: 'STUDIO', label: 'Art / Media Studio'},
];

const inferRoomType = (room: Classroom): string => {
  const n = `${room.name} ${room.roomNumber}`.toLowerCase();
  if (n.includes('lab') && n.includes('comp')) return 'COMPUTER_LAB';
  if (n.includes('lab') || n.includes('chem') || n.includes('bio') || n.includes('phys'))
    return 'SCIENCE_LAB';
  if (n.includes('studio') || n.includes('art') || n.includes('hall')) return 'STUDIO';
  return 'CLASSROOM';
};

const roomTypeLabel = (type: string): string =>
  ROOM_TYPES.find((r) => r.key === type)?.label || 'Standard Classroom';

const roomSchema = z.object({
  name: z.string().min(2, 'Room name is required'),
  roomNumber: z.string().min(1, 'Room code is required'),
  grade: z.string().min(1, 'Grade is required'),
  capacity: z.number().min(1, 'Capacity must be at least 1').max(500),
  academicYear: z.string().min(4, 'Academic year is required'),
});

type RoomFormValues = z.infer<typeof roomSchema>;

export function RoomsPage() {
  const queryClient = useQueryClient();
  const {t} = useLanguage();

  const [view, setView] = useState<'directory' | 'occupancy'>('directory');
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [roomTypeFilter, setRoomTypeFilter] = useState('');
  const [urlSearchParams, setUrlSearchParams] = useSearchParams();
  const [classroomFilter, setClassroomFilter] = useState(
    urlSearchParams.get('classroomFilter') || '',
  );

  useEffect(() => {
    if (classroomFilter) {
      setUrlSearchParams({classroomFilter}, {replace: true});
    } else {
      setUrlSearchParams({}, {replace: true});
    }
  }, [classroomFilter, setUrlSearchParams]);

  const [modalOpen, setModalOpen] = useState(false);
  const [viewing, setViewing] = useState<Classroom | null>(null);
  const [editing, setEditing] = useState<Classroom | null>(null);
  const [deleting, setDeleting] = useState<Classroom | null>(null);

  const {data: roomsPage, isLoading} = useQuery({
    queryKey: ['rooms', 'directory'],
    queryFn: () =>
      classroomsApi.list({
        page: 0,
        size: 100,
        sort: 'roomNumber,asc',
      }),
  });

  const {data: allSlots = []} = useQuery({
    queryKey: ['timetable', 'all'],
    queryFn: () => timetableApi.list({}),
  });

  const allRooms: Classroom[] = roomsPage?.content || [];

  const occupancy = useMemo(() => {
    const map = new Map<number, Record<DayOfWeek, number>>();
    for (const s of allSlots) {
      if (!map.has(s.classroomId)) {
        map.set(s.classroomId, {MON: 0, TUE: 0, WED: 0, THU: 0, FRI: 0, SAT: 0});
      }
      const dayMap = map.get(s.classroomId)!;
      dayMap[s.dayOfWeek] = (dayMap[s.dayOfWeek] || 0) + 1;
    }
    return map;
  }, [allSlots]);

  const filteredRooms = useMemo(() => {
    let list = allRooms;
    if (classroomFilter) {
      list = list.filter((r) => String(r.id) === classroomFilter || r.name === classroomFilter);
    }
    if (roomTypeFilter) {
      list = list.filter((r) => inferRoomType(r) === roomTypeFilter);
    }
    if (search.trim()) {
      const s = search.toLowerCase();
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(s) ||
          r.roomNumber.toLowerCase().includes(s) ||
          (r.homeroomTeacherName || '').toLowerCase().includes(s),
      );
    }
    return list;
  }, [allRooms, search, classroomFilter, roomTypeFilter]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filteredRooms.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pagedRooms = filteredRooms.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const kpi = useMemo(() => {
    const totalRooms = allRooms.length;
    const totalSeats = allRooms.reduce((sum, r) => sum + (r.capacity || 0), 0);
    const totalBookedPeriods = allSlots.length;
    const assignedRooms = allRooms.filter((r) => Boolean(r.homeroomTeacherName)).length;
    return {totalRooms, totalSeats, totalBookedPeriods, assignedRooms};
  }, [allRooms, allSlots]);

  const form = useForm<RoomFormValues>({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      name: '',
      roomNumber: 'Room 101',
      grade: '10',
      capacity: 35,
      academicYear: '2026-2027',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (vals: RoomFormValues) =>
      editing
        ? classroomsApi.update(editing.id, vals)
        : classroomsApi.create({
            ...vals,
            attendanceMode: 'PER_PERIOD',
          }),
    onSuccess: () => {
      toast.success(editing ? 'Room updated' : 'Room created');
      queryClient.invalidateQueries({queryKey: ['rooms']});
      queryClient.invalidateQueries({queryKey: ['classrooms']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to save room').message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => classroomsApi.remove(id),
    onSuccess: () => {
      toast.success('Room deleted');
      queryClient.invalidateQueries({queryKey: ['rooms']});
      queryClient.invalidateQueries({queryKey: ['classrooms']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to delete room').message);
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      roomNumber: 'Room 101',
      grade: '10',
      capacity: 35,
      academicYear: '2026-2027',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Classroom) => {
    setEditing(c);
    form.reset({
      name: c.name,
      roomNumber: c.roomNumber,
      grade: c.grade,
      capacity: c.capacity,
      academicYear: c.academicYear,
    });
    setModalOpen(true);
  };

  const columns: TableColumn<Classroom>[] = [
    {
      key: 'id',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (room) => `RM-${String(room.id).padStart(3, '0')}`,
    },
    {
      key: 'roomNumber',
      header: 'Room Code',
      cellClassName: 'font-mono text-xs font-medium text-slate-900 whitespace-nowrap',
      render: (room) => room.roomNumber,
    },
    {
      key: 'name',
      header: 'Assigned Class',
      render: (room) => (
        <div>
          <div className="text-sm font-medium text-slate-900">{room.name}</div>
          <div className="text-[11px] text-slate-500">
            Grade {room.grade} · {room.homeroomTeacherName || 'No Homeroom Assigned'}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Facility Type',
      cellClassName: 'text-xs text-slate-600 whitespace-nowrap',
      render: (room) => roomTypeLabel(inferRoomType(room)),
    },
    {
      key: 'capacity',
      header: 'Seat Capacity',
      cellClassName: 'text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap',
      render: (room) => `${room.capacity} seats`,
    },
    {
      key: 'weeklyPeriods',
      header: 'Weekly Periods',
      cellClassName: 'text-xs text-slate-700 tabular-nums whitespace-nowrap',
      render: (room) => {
        const dayMap = occupancy.get(room.id);
        const total = dayMap ? DAYS.reduce((s, d) => s + (dayMap[d.key] || 0), 0) : 0;
        return `${total} / 42 periods`;
      },
    },
    {
      key: 'status',
      header: 'Status',
      cellClassName: 'whitespace-nowrap',
      render: () => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80">
          Available
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      render: (room) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewing(room)}
            aria-label={`View ${room.roomNumber}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            View
          </button>
          <button
            type="button"
            onClick={() => openEdit(room)}
            aria-label={`Edit ${room.roomNumber}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeleting(room)}
            aria-label={`Delete ${room.roomNumber}`}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900 tracking-tight">
            {t.admin.rooms.title}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {t.admin.rooms.subtitle}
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
          <Button onClick={openCreate} size="md">
            <Plus className="w-4 h-4" />
            {t.admin.rooms.addButton}
          </Button>
        </div>
      </div>

      {/* Directory & Occupancy Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setView('directory')}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer',
                  view === 'directory' ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-600',
                )}
              >
                Directory List
              </button>
              <button
                type="button"
                onClick={() => setView('occupancy')}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer',
                  view === 'occupancy' ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-600',
                )}
              >
                Mon–Sat Occupancy
              </button>
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search rooms"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search room code, class..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by classroom"
              value={classroomFilter}
              onChange={(e) => {
                setClassroomFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Classrooms</option>
              {allRooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.roomNumber} — {c.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by room type"
              value={roomTypeFilter}
              onChange={(e) => {
                setRoomTypeFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All Room Types</option>
              {ROOM_TYPES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="secondary"
            disabled={filteredRooms.length === 0}
            onClick={() =>
              exportToCsv(
                `classrooms-rooms-${todayIsoDate()}.csv`,
                filteredRooms.map((r) => {
                  const dayMap = occupancy.get(r.id);
                  const total = dayMap ? DAYS.reduce((s, d) => s + (dayMap[d.key] || 0), 0) : 0;
                  return {
                    RoomCode: r.roomNumber,
                    AssignedClass: r.name,
                    Grade: r.grade,
                    Type: roomTypeLabel(inferRoomType(r)),
                    Capacity: r.capacity,
                    HomeroomTeacher: r.homeroomTeacherName || 'Unassigned',
                    BookedPeriods: total,
                  };
                }),
              )
            }
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
        </div>

        {isLoading ? (
          <div className="p-5">
            <TableSkeleton rows={6} cols={7} />
          </div>
        ) : filteredRooms.length === 0 ? (
          <EmptyState
            icon={School}
            title="No rooms found"
            description="No room records match your current search or filter criteria."
            actionLabel="Add Room"
            onAction={openCreate}
          />
        ) : view === 'directory' ? (
          <>
            <Table data={pagedRooms} columns={columns} keyExtractor={(r) => String(r.id)} />
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalElements={filteredRooms.length}
              size={pageSize}
              onPageChange={setPage}
            />
          </>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8F9FB] border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 w-52">Room & Class</th>
                    {DAYS.map((d) => (
                      <th key={d.key} className="px-3 py-3 text-center">
                        {d.label}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right">Weekly Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {pagedRooms.map((room) => {
                    const dayCounts = occupancy.get(room.id) || {
                      MON: 0,
                      TUE: 0,
                      WED: 0,
                      THU: 0,
                      FRI: 0,
                      SAT: 0,
                    };
                    const total = DAYS.reduce((sum, d) => sum + (dayCounts[d.key] || 0), 0);
                    return (
                      <tr key={room.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{room.roomNumber}</div>
                          <div className="text-[11px] text-slate-500">{room.name}</div>
                        </td>
                        {DAYS.map((d) => {
                          const count = dayCounts[d.key] || 0;
                          const pct = Math.min(100, Math.round((count / 7) * 100));
                          return (
                            <td key={d.key} className="px-3 py-3 text-center border-l border-slate-100">
                              <div className="flex flex-col items-center gap-1">
                                <span className="font-medium text-slate-800 tabular-nums">
                                  {count}
                                  <span className="text-[10px] text-slate-400">/7</span>
                                </span>
                                <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className={cn(
                                      'h-full rounded-full',
                                      count >= 7
                                        ? 'bg-rose-500'
                                        : count >= 4
                                          ? 'bg-amber-500'
                                          : count > 0
                                            ? 'bg-emerald-500'
                                            : 'bg-slate-200',
                                    )}
                                    style={{width: `${pct}%`}}
                                  />
                                </div>
                              </div>
                            </td>
                          );
                        })}
                        <td className="px-4 py-3 text-right font-semibold text-slate-800 tabular-nums">
                          {total} / 42
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalElements={filteredRooms.length}
              size={pageSize}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* View Room Details Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? `${viewing.roomNumber} — ${viewing.name}` : 'Room Details'}
        description="Physical facility details and weekly timetable load."
      >
        {viewing ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Room Code', viewing.roomNumber],
                ['Facility Type', roomTypeLabel(inferRoomType(viewing))],
                ['Assigned Class', `${viewing.name} (Grade ${viewing.grade})`],
                ['Seat Capacity', `${viewing.capacity} seats`],
                ['Homeroom Teacher', viewing.homeroomTeacherName || 'Unassigned'],
                ['Academic Year', viewing.academicYear],
              ].map(([label, val]) => (
                <div key={label} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                  <div className="text-[11px] text-slate-400">{label}</div>
                  <div className="font-medium text-slate-900 mt-0.5 tabular-nums">{val}</div>
                </div>
              ))}
            </div>
            <div className="pt-2 flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setViewing(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  const target = viewing;
                  setViewing(null);
                  openEdit(target);
                }}
              >
                Edit Room
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Add/Edit Room Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Room' : 'Add Room'}
        description="Manage room code, assigned class name, grade level, and seating capacity."
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Assigned Class / Room Name"
              placeholder="Grade 10-A or Physics Lab"
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
            <Input
              label="Room Code"
              placeholder="Room 101"
              error={form.formState.errors.roomNumber?.message}
              {...form.register('roomNumber')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select label="Grade (1–12)" {...form.register('grade')}>
              {Array.from({length: 12}, (_, i) => String(i + 1)).map((g) => (
                <option key={g} value={g}>
                  Grade {g}
                </option>
              ))}
            </Select>
            <Input
              label="Seat Capacity"
              type="number"
              error={form.formState.errors.capacity?.message}
              {...form.register('capacity', {valueAsNumber: true})}
            />
            <Input
              label="Academic Year"
              error={form.formState.errors.academicYear?.message}
              {...form.register('academicYear')}
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Save Room'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete Room"
        message={`Delete ${deleting?.roomNumber} (${deleting?.name})? This cannot be undone.`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
