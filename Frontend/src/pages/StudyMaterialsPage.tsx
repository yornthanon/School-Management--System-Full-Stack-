import {useMemo, useState} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {ExternalLink, FileText, FolderOpen, Link2, Plus, Search, Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {materialsApi} from '@/src/api/materials';
import {teacherApi} from '@/src/api/teacher';
import {Button} from '@/src/components/ui/Button';
import {ConfirmDialog} from '@/src/components/ui/ConfirmDialog';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Modal} from '@/src/components/ui/Modal';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {useAuth} from '@/src/hooks/useAuth';
import {parseApiError} from '@/src/lib/errorParser';
import {formatIsoDate} from '@/src/lib/utils';
import type {StudyMaterial} from '@/src/types';

export function StudyMaterialsPage() {
  const {user} = useAuth();
  const queryClient = useQueryClient();
  const isTeacher = user?.role === 'TEACHER';
  const canManage = user?.role === 'TEACHER' || user?.role === 'ADMIN';

  const [classroomFilter, setClassroomFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleting, setDeleting] = useState<StudyMaterial | null>(null);

  const [formClassroomId, setFormClassroomId] = useState('');
  const [formSubjectId, setFormSubjectId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState<'PDF' | 'LINK' | 'DOCUMENT'>('PDF');
  const [formUrl, setFormUrl] = useState('');
  const [formDescription, setFormDescription] = useState('');

  const {data: materials = [], isLoading} = useQuery({
    queryKey: ['materials', classroomFilter],
    queryFn: () => materialsApi.list(classroomFilter ? Number(classroomFilter) : undefined),
  });

  const {data: teacherClasses = []} = useQuery({
    queryKey: ['teacher', 'classes'],
    queryFn: teacherApi.getClasses,
    enabled: isTeacher,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (typeFilter && m.resourceType !== typeFilter) return false;
      if (q) {
        const hay = `${m.title} ${m.description} ${m.subjectName || ''} ${m.classroomName || ''} ${m.teacherName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [materials, typeFilter, search]);

  const selectedFormClass = useMemo(
    () => teacherClasses.find((c) => String(c.classroomId) === formClassroomId) || null,
    [teacherClasses, formClassroomId],
  );

  const createMutation = useMutation({
    mutationFn: () =>
      materialsApi.create({
        classroomId: Number(formClassroomId),
        subjectId: formSubjectId ? Number(formSubjectId) : undefined,
        title: formTitle.trim(),
        description: formDescription.trim(),
        resourceType: formType,
        resourceUrl: formUrl.trim(),
      }),
    onSuccess: () => {
      toast.success('Study resource published');
      queryClient.invalidateQueries({queryKey: ['materials']});
      setModalOpen(false);
      setFormTitle('');
      setFormUrl('');
      setFormDescription('');
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to publish study material').message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => materialsApi.remove(id),
    onSuccess: () => {
      toast.success('Resource removed');
      queryClient.invalidateQueries({queryKey: ['materials']});
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(parseApiError(err, 'Failed to delete resource').message);
    },
  });

  const openCreateModal = () => {
    if (teacherClasses.length > 0 && !formClassroomId) {
      setFormClassroomId(String(teacherClasses[0].classroomId));
      if (teacherClasses[0].subjects[0]) {
        setFormSubjectId(String(teacherClasses[0].subjects[0].subjectId));
      }
    }
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <FolderOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                Class Study Materials &amp; Resources
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {filtered.length} learning {filtered.length === 1 ? 'resource' : 'resources'} available
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isTeacher && teacherClasses.length > 0 ? (
              <select
                aria-label="Filter by classroom"
                value={classroomFilter}
                onChange={(e) => setClassroomFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg"
              >
                <option value="">All Classes</option>
                {teacherClasses.map((c) => (
                  <option key={c.classroomId} value={c.classroomId}>
                    {c.classroomName}
                  </option>
                ))}
              </select>
            ) : null}

            <select
              aria-label="Filter by resource type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg"
            >
              <option value="">All Types</option>
              <option value="PDF">PDF</option>
              <option value="DOCUMENT">Document</option>
              <option value="LINK">Web Link</option>
            </select>

            <div className="relative w-48 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search resources..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              />
            </div>

            {canManage ? (
              <Button size="sm" onClick={openCreateModal}>
                <Plus className="w-3.5 h-3.5" />
                Add Resource
              </Button>
            ) : null}
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton rows={4} cols={4} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="No study materials yet"
            description={
              canManage
                ? 'Share reading guides, worksheets, PDFs, or reference links with your classes.'
                : 'Course handouts and links published by your teachers will appear here.'
            }
            actionLabel={canManage ? 'Add Resource' : undefined}
            onAction={canManage ? openCreateModal : undefined}
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-slate-50/50 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 mt-0.5">
                    {item.resourceType === 'LINK' ? (
                      <Link2 className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-semibold text-sm text-slate-900">
                        {item.title}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-medium text-[#4F5DF5]">
                        {item.classroomName}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-600">{item.subjectName}</span>
                    </div>
                    {item.description ? (
                      <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                    ) : null}
                    <div className="text-[11px] text-slate-400">
                      {item.resourceType} · Shared by {item.teacherName} ·{' '}
                      {formatIsoDate(item.publishedDate)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={item.resourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#4F5DF5]" />
                    Open
                  </a>
                  {canManage ? (
                    <button
                      type="button"
                      onClick={() => setDeleting(item)}
                      aria-label={`Delete ${item.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Publish Study Resource"
        description="Share a syllabus, worksheet, PDF, or external reading link with enrolled students"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Classroom</label>
              <select
                required
                value={formClassroomId}
                onChange={(e) => {
                  setFormClassroomId(e.target.value);
                  setFormSubjectId('');
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value="">Select class...</option>
                {teacherClasses.map((c) => (
                  <option key={c.classroomId} value={c.classroomId}>
                    {c.classroomName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Subject (Optional)
              </label>
              <select
                value={formSubjectId}
                onChange={(e) => setFormSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value="">General Class Resource</option>
                {(selectedFormClass?.subjects || []).map((s) => (
                  <option key={s.subjectId} value={s.subjectId}>
                    {s.subjectName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
              <input
                required
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Chapter 4 Practice Worksheet"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as 'PDF' | 'LINK' | 'DOCUMENT')}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value="PDF">PDF</option>
                <option value="DOCUMENT">Document</option>
                <option value="LINK">Web Link</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Resource URL or Path
            </label>
            <input
              required
              type="text"
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="https://example.org/worksheet.pdf"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={3}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Brief instructions or chapter coverage..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={createMutation.isPending}>
              Publish Resource
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        title="Remove Study Material"
        message={`Remove "${deleting?.title}" from ${deleting?.classroomName}?`}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
