import {useState, useMemo, useCallback} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {Calendar, Download, Grid, LayoutGrid, Plus, Search, School, Upload, Users, Clock} from 'lucide-react';
import {toast} from 'sonner';
import {classroomsApi} from '@/src/api/classrooms';
import {teachersApi} from '@/src/api/teachers';
import {timetableApi} from '@/src/api/timetable';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Select} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {StatusText} from '@/src/components/ui/StatusText';
import {parseApiError} from '@/src/lib/errorParser';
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
  {key: 'CLASSROOM', label: 'Classroom'},
  {key: 'SCIENCE_LAB', label: 'Science Lab'},
  {key: 'COMPUTER_LAB', label: 'Computer Lab'},
  {key: 'STUDIO', label: 'Studio'},
];

const roomSchema = z.object({
  name: z.string().min(2, 'Room name is required'),
  roomNumber: z.string().min(1, 'Room code is required'),
  type: z.string().min(1, 'Room type is required'),
  capacity: z.number().min(1, 'Capacity must be at least 1').max(500),
  homeClass: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  imageUrl: z.string().optional(),
});

type RoomFormValues = z.infer<typeof roomSchema>;

export function RoomsPage() {
  const queryClient = useQueryClient();

  const [view, setView] = useState<'directory' | 'occupancy'>('directory');
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Classroom | null>(null);
  const [deleting, setDeleting] = useState<Classroom | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const {data: roomsPage, isLoading} = useQuery({
    queryKey: ['rooms', {page, search}],
    queryFn: () =>
      classroomsApi.list({
        page,
        size: 20,
        search: search || undefined,
        sort: 'name,asc',
      }),
  });

  const {data: teachersPage} = useQuery({
    queryKey: ['teachers', 'dropdown'],
    queryFn: () => teachersApi.list({size: 50}),
  });

  const {data: allSlots = []} = useQuery({
    queryKey: ['timetable', 'all'],
    queryFn: () => timetableApi.list({}),
  });

  const rooms = roomsPage?.content || [];

  const occupancy = useMemo(() => {
    const map = new Map<number, Record<DayOfWeek, number>>();
    for (const s of allSlots) {
      if (!map.has(s.classroomId)) map.set(s.classroomId, {MON: 0, TUE: 0, WED: 0, THU: 0, FRI: 0, SAT: 0});
      const dayMap = map.get(s.classroomId)!;
      dayMap[s.dayOfWeek] = (dayMap[s.dayOfWeek] || 0) + 1;
    }
    return map;
  }, [allSlots]);

  const form = useForm<RoomFormValues>({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      name: '',
      roomNumber: 'Room 101',
      type: 'CLASSROOM',
      capacity: 30,
      homeClass: '',
      status: 'ACTIVE',
      imageUrl: '',
    },
  });

  const saveMutation = useMutation({
    mutationFn: (vals: RoomFormValues) => {
      const payload = {
        ...vals,
        homeroomTeacherId: undefined,
        imageUrl: vals.imageUrl,
      };
      return editing ? classroomsApi.update(editing.id, payload) : classroomsApi.create(payload);
    },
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
    setImageFile(null);
    setImagePreview(null);
    form.reset({
      name: '',
      roomNumber: 'Room 101',
      type: 'CLASSROOM',
      capacity: 30,
      homeClass: '',
      status: 'ACTIVE',
      imageUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (c: Classroom) => {
    setEditing(c);
    setImageFile(null);
    setImagePreview(c.imageUrl || null);
    form.reset({
      name: c.name,
      roomNumber: c.roomNumber,
      type: c.stream ?? 'CLASSROOM',
      capacity: c.capacity,
      homeClass: c.homeroomTeacherName ?? '',
      status: 'ACTIVE',
      imageUrl: c.imageUrl || '',
    });
    setModalOpen(true);
  };

  const roomOccupied = (id: number, day: DayOfWeek) => {
    return occupancy.get(id)?.[day] || 0;
  };

  const typeLabel = (t: string) => {
    return ROOM_TYPES.find((r) => r.key === t)?.label || t;
  };

  const typeColor = (t: string) => {
    if (t === 'SCIENCE_LAB') return 'bg-amber-50 text-amber-700 border-amber-200/80';
    if (t === 'COMPUTER_LAB') return 'bg-indigo-50 text-indigo-700 border-indigo-200/80';
    if (t === 'STUDIO') return 'bg-rose-50 text-rose-700 border-rose-200/80';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display font-semibold text-sm text-slate-900">
              Class Rooms
            </h2>
            <p className="text-xs text-slate-500 leading-none mt-1">
              Manage physical rooms for study (Grades 1–12).
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="w-3 h-3" />
              <span>{new Date().toLocaleDateString('en-KH', {year: 'numeric', month: 'long', day: 'numeric'})}</span>
            </div>
            <Button onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" />
              Add Room
            </Button>
          </div>
        </div>
      </div>

      {/* View toggle */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-card">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              View
            </span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setView('directory')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  view === 'directory'
                    ? 'bg-[#4F5DF5] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Directory Grid
              </button>
              <button
                type="button"
                onClick={() => setView('occupancy')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  view === 'occupancy'
                    ? 'bg-[#4F5DF5] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Mon–Sat Occupancy
              </button>
            </div>
          </div>

          <div className="relative w-full sm:w-96">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search rooms"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search room name, code, teacher..."
              className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(true);
                setEditing(null);
                form.reset({
                  name: '',
                  roomNumber: 'Room 101',
                  type: 'CLASSROOM',
                  capacity: 30,
                  homeClass: '',
                  status: 'ACTIVE',
                  imageUrl: '',
                });
              }}
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </Button>

            <Button variant="secondary">
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>
          </div>
        </div>
      </div>

      {/* Grid Cards */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Rooms
            </span>
            <span className="text-xs font-medium text-slate-600">
              {rooms.length} room{rooms.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm animate-pulse">
                  <div className="h-20 bg-slate-200/40 border-b border-slate-100" />
                  <div className="p-3">
                    <div className="h-3 bg-slate-200/60 rounded w-2/3 mb-2" />
                    <div className="h-2 bg-slate-200/60 rounded w-1/2 mb-1" />
                    <div className="flex gap-1 mb-2">
                      <div className="h-4 bg-slate-200/60 rounded-full w-12" />
                      <div className="h-4 bg-slate-200/60 rounded-full w-12" />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-2 bg-slate-200/60 rounded w-12" />
                      <div className="h-2 bg-slate-200/60 rounded w-24" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : view === 'directory' ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7 gap-4 p-4">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-card hover:shadow-md transition-all duration-200 group"
                >
                  <div className="h-20 bg-slate-50/60 flex items-center justify-center border-b border-slate-100">
                    <div className="w-10 h-10 rounded-full bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
                      <School className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="font-mono text-xs text-slate-500 tabular-nums">{room.id}</div>
                      <StatusText status="ACTIVE" className="ml-auto text-[10px] px-2 py-0.5" />
                    </div>
                    <div className="mb-2">
                      <div className="text-sm font-semibold text-slate-900 leading-none">{room.roomNumber}</div>
                      <div className="text-xs text-slate-500 leading-none">{room.name}</div>
                    </div>
                    <div className="flex gap-1 mb-2">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-medium border ${typeColor(room.stream ?? 'CLASSROOM')}`}>
                    {typeLabel(room.stream ?? 'CLASSROOM')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-600 mb-3">
                      <span className="text-slate-400">👥</span>
                      <span>{room.capacity}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(room)}
                        aria-label={`View ${room.roomNumber}`}
                        className="flex-1 py-1 text-xs font-medium text-[#4F5DF5] hover:bg-[#EEF1FF] rounded transition-colors"
                      >
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(room)}
                        aria-label={`Edit ${room.roomNumber}`}
                        className="ml-1 p-1 text-[#4F5DF5] hover:bg-[#EEF1FF] rounded transition-colors"
                      >
                        <span className="text-[10px]">✎</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(room)}
                        aria-label={`Delete ${room.roomNumber}`}
                        className="ml-1 p-1 text-slate-400 hover:bg-slate-100 rounded transition-colors"
                      >
                        <span className="text-[10px]">···</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-500 font-medium">
                Showing {rooms.length} of {roomsPage?.totalElements ?? 0}
              </div>
              <Pagination
                page={roomsPage?.number ?? 0}
                totalPages={roomsPage?.totalPages ?? 1}
                totalElements={roomsPage?.totalElements ?? 0}
                size={roomsPage?.size ?? 20}
                onPageChange={setPage}
              />
              <div className="flex items-center gap-1 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page <= 0}
                  className="px-2 py-1 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page + 1 >= (roomsPage?.totalPages ?? 1)}
                  className="px-2 py-1 rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Occupancy Matrix */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F8F9FB] border-b border-slate-200 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-3 w-40">Room</th>
                    {DAYS.map((d) => (
                      <th key={d.key} className="px-2 py-3 text-center">
                        {d.label}
                      </th>
                    ))}
                    <th className="px-3 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {rooms.map((room) => {
                    const dayCounts = occupancy.get(room.id) || {MON: 0, TUE: 0, WED: 0, THU: 0, FRI: 0, SAT: 0};
                    const total = DAYS.reduce((sum, d) => sum + (dayCounts[d.key] || 0), 0);
                    return (
                      <tr key={room.id} className="hover:bg-slate-50/40 align-top group">
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center shrink-0">
                              <School className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 leading-none">{room.roomNumber}</div>
                              <div className="text-[10px] text-slate-500">{room.name}</div>
                            </div>
                          </div>
                        </td>
                        {DAYS.map((d) => {
                          const count = dayCounts[d.key] || 0;
                          const pct = Math.round((count / 7) * 100);
                          const isFull = count >= 7;
                          return (
                            <td key={d.key} className="px-2 py-3 text-center border-l border-slate-100">
                              <div className="flex flex-col items-center gap-0.5">
                                <span className={`text-xs font-medium ${isFull ? 'text-red-600' : 'text-slate-700'}`}>
                                  {count}
                                </span>
                                <span className="text-[9px] text-slate-400">/7</span>
                                <div className="w-10 h-1 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${
                                      isFull ? 'bg-red-500' : pct > 50 ? 'bg-amber-500' : pct > 0 ? 'bg-emerald-500' : 'bg-slate-200'
                                    }`}
                                    style={{width: `${Math.min(100, pct)}%`}}
                                  />
                                </div>
                              </div>
                            </td>
                          );
                        })}
                        <td className="px-3 py-3 text-right text-[10px] font-medium text-slate-600">
                          {total}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
              <div className="text-xs text-slate-500 font-medium">
                {rooms.length} room{rooms.length === 1 ? '' : 's'} · 7 periods/day
              </div>
              <div className="flex items-center gap-1 text-[10px] text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                  Free
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-full bg-amber-500" />
                  Partial
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-full bg-red-500" />
                  Full
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Room Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        title={editing ? 'Edit Room' : 'Add Room'}
        description="Manage room name, grade, level, capacity, and homeroom teacher."
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Room Name"
              placeholder="Room 101"
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
            <Input
              label="Room Number"
              placeholder="Room 101"
              error={form.formState.errors.roomNumber?.message}
              {...form.register('roomNumber')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="Room Type" {...form.register('type')}>
              {ROOM_TYPES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </Select>
            <Input
              label="Capacity"
              type="number"
              error={form.formState.errors.capacity?.message}
              {...form.register('capacity', {valueAsNumber: true})}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Home Class"
              placeholder="Grade 10-A or Shared"
              error={form.formState.errors.homeClass?.message}
              {...form.register('homeClass')}
            />
            <Select label="Status" {...form.register('status')}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Room'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete Room"
        message={`Delete ${deleting?.name}? All student enrollments for this room will be removed.`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}

function cn(...classes: (string | undefined | null | boolean)[]): string {
  return classes.filter(Boolean).join(' ');
}
