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
import {Input, Select, Textarea} from '@/src/components/ui/Input';
import {Modal} from '@/src/components/ui/Modal';
import {Pagination} from '@/src/components/ui/Pagination';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {parseApiError} from '@/src/lib/errorParser';
import {formatEducationLevelLabel} from '@/src/lib/utils';
import type {Subject} from '@/src/types';

const subjectSchema = z.object({
  code: z.string().min(2, 'Subject code is required'),
  name: z.string().min(2, 'Subject name is required'),
  department: z.string().min(2, 'Department is required'),
  educationLevel: z.enum(['ALL', 'PRIMARY', 'LOWER_SECONDARY', 'UPPER_SECONDARY']),
  gradeRange: z.string().min(1, 'Grade range is required'),
  credits: z.number().min(1, 'Minimum 1 credit').max(10, 'Maximum 10 credits'),
  maxScore: z.number().min(10, 'Minimum 10').max(1000, 'Maximum 1000'),
  passingThreshold: z.number().min(1, 'Minimum 1').max(1000, 'Maximum 1000'),
  weight: z.number().min(0.5, 'Minimum 0.5').max(10, 'Maximum 10'),
  description: z.string().optional(),
});

type SubjectFormValues = z.infer<typeof subjectSchema>;

export function SubjectsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState<Subject | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {data, isLoading} = useQuery({
    queryKey: ['subjects', {page, search}],
    queryFn: () => subjectsApi.list({page, size: 50, search: search || undefined, sort: 'code,asc'}),
  });

  const form = useForm<SubjectFormValues>({
    resolver: zodResolver(subjectSchema),
    defaultValues: {
      code: '',
      name: '',
      department: 'STEM',
      educationLevel: 'ALL',
      gradeRange: '1-12',
      credits: 4,
      maxScore: 100,
      passingThreshold: 50,
      weight: 1,
      description: '',
    },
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

  const allRows = data?.content || [];
  const rows = levelFilter
    ? allRows.filter((s) => (s.educationLevel || 'ALL') === levelFilter || s.educationLevel === 'ALL')
    : allRows;

  const openCreate = () => {
    setEditing(null);
    setDeleteError(null);
    form.reset({
      code: '',
      name: '',
      department: 'STEM',
      educationLevel: 'ALL',
      gradeRange: '1-12',
      credits: 4,
      maxScore: 100,
      passingThreshold: 50,
      weight: 1,
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (s: Subject) => {
    setEditing(s);
    setDeleteError(null);
    form.reset({
      code: s.code,
      name: s.name,
      department: s.department,
      educationLevel: s.educationLevel ?? 'ALL',
      gradeRange: s.gradeRange || '1-12',
      credits: s.credits,
      maxScore: s.maxScore ?? 100,
      passingThreshold: s.passingThreshold ?? 50,
      weight: s.weight ?? 1,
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
      render: (subj) => (
        <div>
          <div className="font-medium text-slate-900">{subj.name}</div>
          <div className="text-xs text-slate-500">
            {subj.department} · {formatEducationLevelLabel(subj.educationLevel || 'ALL')}
          </div>
        </div>
      ),
    },
    {
      key: 'gradeRange',
      header: 'Grades',
      cellClassName: 'text-slate-600 tabular-nums whitespace-nowrap',
      render: (subj) => `Grades ${subj.gradeRange || '1–12'}`,
    },
    {
      key: 'maxScore',
      header: 'Max / Pass',
      cellClassName: 'font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap',
      render: (subj) => `${subj.maxScore ?? 100} / ${subj.passingThreshold ?? 50}`,
    },
    {
      key: 'weight',
      header: 'Weight',
      cellClassName: 'font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap',
      render: (subj) => `${subj.weight ?? 1}x`,
    },
    {
      key: 'credits',
      header: 'Credits',
      cellClassName: 'tabular-nums text-slate-700',
      render: (subj) => subj.credits,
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
                K–12 Curriculum Subjects
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {rows.length} catalog courses with score scales &amp; coefficients
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by education level"
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value);
                setPage(0);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
            >
              <option value="">All levels</option>
              <option value="PRIMARY">Primary (1–6)</option>
              <option value="LOWER_SECONDARY">Lower Secondary (7–9)</option>
              <option value="UPPER_SECONDARY">Upper Secondary (10–12)</option>
            </select>

            <div className="relative w-52">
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
          <TableSkeleton rows={5} cols={7} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects found"
            description="Create curriculum subjects across Primary and Secondary grades."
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
              size={data?.size ?? 50}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Subject' : 'Add Subject'}
        description="Configure subject code, level applicability, max score, passing threshold, and weighted coefficient."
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Department"
              error={form.formState.errors.department?.message}
              {...form.register('department')}
            />
            <Select label="Education Level" {...form.register('educationLevel')}>
              <option value="ALL">All Levels (1–12)</option>
              <option value="PRIMARY">Primary (1–6)</option>
              <option value="LOWER_SECONDARY">Lower Secondary (7–9)</option>
              <option value="UPPER_SECONDARY">Upper Secondary (10–12)</option>
            </Select>
            <Input
              label="Grade Range"
              placeholder="10-12"
              error={form.formState.errors.gradeRange?.message}
              {...form.register('gradeRange')}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Input
              label="Max Score"
              type="number"
              error={form.formState.errors.maxScore?.message}
              {...form.register('maxScore', {valueAsNumber: true})}
            />
            <Input
              label="Pass Score"
              type="number"
              error={form.formState.errors.passingThreshold?.message}
              {...form.register('passingThreshold', {valueAsNumber: true})}
            />
            <Input
              label="Weight (Coeff)"
              type="number"
              step="0.5"
              error={form.formState.errors.weight?.message}
              {...form.register('weight', {valueAsNumber: true})}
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
            rows={2}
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
