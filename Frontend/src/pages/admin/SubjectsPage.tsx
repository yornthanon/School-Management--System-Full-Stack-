import {useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {BookOpen, Pencil, Plus, Search, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {subjectsApi} from '@/src/api/subjects';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Input, Textarea} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import type {Subject} from '@/src/types';

const subjectSchema = z.object({
  code: z.string().min(2, 'Subject code is required'),
  name: z.string().min(2, 'Subject name is required'),
  department: z.string().min(2, 'Department is required'),
  credits: z.number().min(1, 'Minimum 1 credit').max(10, 'Maximum 10 credits'),
  description: z.string().optional(),
});

type SubjectFormValues = z.infer<typeof subjectSchema>;

export function SubjectsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState<Subject | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {data, isLoading} = useQuery({
    queryKey: ['subjects', {page, search}],
    queryFn: () => subjectsApi.list({page, size: 12, search: search || undefined, sort: 'code,asc'}),
  });

  const form = useForm<SubjectFormValues>({
    resolver: zodResolver(subjectSchema),
    defaultValues: {code: '', name: '', department: 'STEM', credits: 4, description: ''},
  });

  const saveMutation = useMutation({
    mutationFn: (vals: SubjectFormValues) =>
      editing ? subjectsApi.update(editing.id, vals) : subjectsApi.create(vals),
    onSuccess: () => {
      toast.success(editing ? 'Subject updated' : 'Subject created');
      setDeleteError(null);
      queryClient.invalidateQueries({queryKey: ['subjects']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to save subject').message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => subjectsApi.remove(id),
    onSuccess: () => {
      toast.success('Subject deleted');
      setDeleteError(null);
      queryClient.invalidateQueries({queryKey: ['subjects']});
      queryClient.invalidateQueries({queryKey: ['admin', 'dashboard']});
      setDeleting(null);
    },
    onError: (err) => {
      const msg = parseApiError(err, 'Failed to delete subject').message;
      setDeleteError(msg);
      setDeleting(null);
    },
  });

  const rows = data?.content || [];

  const openCreate = () => {
    setEditing(null);
    setDeleteError(null);
    form.reset({code: '', name: '', department: 'STEM', credits: 4, description: ''});
    setModalOpen(true);
  };

  const openEdit = (s: Subject) => {
    setEditing(s);
    setDeleteError(null);
    form.reset({
      code: s.code,
      name: s.name,
      department: s.department,
      credits: s.credits,
      description: s.description || '',
    });
    setModalOpen(true);
  };

  const columns: TableColumn<Subject>[] = [
    {
      key: 'code',
      header: 'Code',
      cellClassName: 'font-mono text-xs text-[#4F5DF5] font-medium whitespace-nowrap',
      render: (subj) => subj.code,
    },
    {
      key: 'name',
      header: 'Subject',
      cellClassName: 'font-medium text-slate-900',
      render: (subj) => subj.name,
    },
    {
      key: 'department',
      header: 'Department',
      cellClassName: 'text-slate-600',
      render: (subj) => subj.department,
    },
    {
      key: 'credits',
      header: 'Credits',
      cellClassName: 'tabular-nums text-slate-700',
      render: (subj) => subj.credits,
    },
    {
      key: 'description',
      header: 'Description',
      cellClassName: 'text-slate-500 max-w-xs truncate',
      render: (subj) => subj.description || '-',
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (subj) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => openEdit(subj)}
            aria-label={`Edit ${subj.name}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#4F5DF5] hover:bg-[#EEF1FF] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleting(subj);
            }}
            aria-label={`Delete ${subj.name}`}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {deleteError ? (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
        >
          <p className="text-xs font-medium text-red-700">{deleteError}</p>
          <button
            type="button"
            onClick={() => setDeleteError(null)}
            className="text-xs font-medium text-red-600 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Curriculum Subjects
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {data?.totalElements ?? 0} catalog courses
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search subjects"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Search subject..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              />
            </div>

            <Button onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" />
              Add Subject
            </Button>
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects found"
            description="Create curriculum subjects to assign them to classrooms and teachers."
            actionLabel="Add Subject"
            onAction={openCreate}
          />
        ) : (
          <>
            <Table data={rows} columns={columns} keyExtractor={(s) => s.id} />
            <Pagination
              page={data?.number ?? 0}
              totalPages={data?.totalPages ?? 1}
              totalElements={data?.totalElements ?? 0}
              size={data?.size ?? 12}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Subject' : 'Add Subject'}
        description="Define course catalog codes, departments, and credit weights."
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Code"
              placeholder="MATH-301"
              error={form.formState.errors.code?.message}
              {...form.register('code')}
            />
            <Input
              label="Subject Name"
              placeholder="Mathematics"
              error={form.formState.errors.name?.message}
              {...form.register('name')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Department"
              error={form.formState.errors.department?.message}
              {...form.register('department')}
            />
            <Input
              label="Credits"
              type="number"
              min={1}
              max={10}
              error={form.formState.errors.credits?.message}
              {...form.register('credits', {valueAsNumber: true})}
            />
          </div>

          <Textarea
            label="Description"
            rows={3}
            error={form.formState.errors.description?.message}
            {...form.register('description')}
          />

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button variant="secondary" size="md" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="md" isLoading={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Subject'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Delete Subject"
        message={`Delete ${deleting?.name} (${deleting?.code})?`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
