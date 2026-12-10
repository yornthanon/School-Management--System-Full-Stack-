import {useEffect, useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  FolderOpen,
  School,
  Search,
  Users,
} from 'lucide-react';
import {teacherApi} from '@/src/api/teacher';
import {Avatar} from '@/src/components/ui/Avatar';
import {Button} from '@/src/components/ui/Button';
import {EmptyState} from '@/src/components/ui/EmptyState';
import {Table, type TableColumn} from '@/src/components/ui/Table';
import {TableSkeleton} from '@/src/components/ui/TableSkeleton';
import {
  cn,
  formatEducationLevelLabel,
  formatIsoDate,
  formatStreamLabel,
} from '@/src/lib/utils';
import type {TeacherClassSummary, TeacherStudentRosterItem} from '@/src/types';

export function MyClassesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selectedClassroomId, setSelectedClassroomId] = useState<number | null>(null);

  const {
    data: classes = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['teacher', 'classes'],
    queryFn: teacherApi.getClasses,
  });

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classes;
    return classes.filter(
      (c) =>
        c.classroomName.toLowerCase().includes(q) ||
        c.academicYear.toLowerCase().includes(q) ||
        c.roomNumber.toLowerCase().includes(q) ||
        c.subjects.some(
          (s) =>
            s.subjectName.toLowerCase().includes(q) || s.subjectCode.toLowerCase().includes(q),
        ),
    );
  }, [classes, search]);

  useEffect(() => {
    if (filteredClasses.length === 0) {
      setSelectedClassroomId(null);
      return;
    }
    if (
      selectedClassroomId === null ||
      !filteredClasses.some((c) => c.classroomId === selectedClassroomId)
    ) {
      setSelectedClassroomId(filteredClasses[0].classroomId);
    }
  }, [filteredClasses, selectedClassroomId]);

  const selectedClass: TeacherClassSummary | null = useMemo(
    () => classes.find((c) => c.classroomId === selectedClassroomId) || null,
    [classes, selectedClassroomId],
  );

  const {
    data: roster = [],
    isLoading: rosterLoading,
    isError: rosterError,
  } = useQuery({
    queryKey: ['teacher', 'class-students', selectedClassroomId],
    queryFn: () => teacherApi.getClassStudents(selectedClassroomId!),
    enabled: selectedClassroomId !== null,
  });

  const rosterColumns: TableColumn<TeacherStudentRosterItem>[] = [
    {
      key: 'studentCode',
      header: 'ID',
      cellClassName: 'font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap',
      render: (s) => s.studentCode,
    },
    {
      key: 'fullName',
      header: 'Student',
      render: (s) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={s.fullName} indexOrRole={s.avatarIndex ?? 2} />
          <div className="min-w-0">
            <div className="font-medium text-slate-900">{s.fullName}</div>
            <div className="text-xs text-slate-400 truncate">{s.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'gradeLevel',
      header: 'Grade Level',
      cellClassName: 'text-slate-600 tabular-nums whitespace-nowrap',
      render: (s) => `Grade ${s.gradeLevel}`,
    },
    {
      key: 'guardianPhone',
      header: 'Guardian Contact',
      cellClassName: 'text-slate-600 text-xs',
      render: (s) => s.guardianPhone || s.guardianName || '-',
    },
    {
      key: 'enrolledDate',
      header: 'Enrolled',
      cellClassName: 'text-slate-500 tabular-nums whitespace-nowrap',
      render: (s) => formatIsoDate(s.enrolledDate),
    },
  ];

  return (
    <div className="space-y-6">
      {isError ? (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
        >
          <p className="text-xs font-medium text-red-700">
            Unable to load your assigned classes. Please verify your teacher profile and try again.
          </p>
          <Button variant="secondary" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      ) : null}

      {/* Assigned Classes List */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
              <School className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-slate-900">
                My Assigned Classes
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {classes.length} {classes.length === 1 ? 'classroom' : 'classrooms'} assigned to you
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/teacher/timetable"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <CalendarClock className="w-3.5 h-3.5 text-[#4F5DF5]" />
              Timetable
            </Link>
            <Link
              to="/teacher/materials"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#4F5DF5]" />
              Materials
            </Link>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search my classes"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search classroom or subject..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#4F5DF5]"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : filteredClasses.length === 0 ? (
          <EmptyState
            icon={School}
            title="No assigned classes"
            description="Classes and subjects assigned to your teaching schedule by an administrator will appear here."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredClasses.map((cls) => {
              const isSelected = cls.classroomId === selectedClassroomId;
              return (
                <div
                  key={cls.classroomId}
                  className={cn(
                    'px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 transition-colors',
                    isSelected ? 'bg-[#F8F9FF]' : 'hover:bg-slate-50/70',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedClassroomId(cls.classroomId)}
                    aria-pressed={isSelected}
                    className="flex-1 text-left flex items-start gap-3.5 min-w-0 focus:outline-none"
                  >
                    <div
                      className={cn(
                        'w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
                        isSelected
                          ? 'bg-[#4F5DF5] text-white'
                          : 'bg-slate-100 text-slate-600',
                      )}
                    >
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-semibold text-sm text-slate-900">
                          {cls.classroomName}
                        </span>
                        {cls.isHomeroom ? (
                          <span className="text-[11px] font-semibold text-[#4F5DF5]">
                            Homeroom
                          </span>
                        ) : null}
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-600">
                          {formatEducationLevelLabel(cls.educationLevel)}
                        </span>
                        {cls.stream && cls.stream !== 'GENERAL' ? (
                          <>
                            <span className="text-xs text-slate-400">·</span>
                            <span className="text-xs text-slate-600">
                              {formatStreamLabel(cls.stream)}
                            </span>
                          </>
                        ) : null}
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-600 tabular-nums">
                          {cls.academicYear}
                        </span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-500">{cls.roomNumber}</span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs font-medium text-slate-700 tabular-nums">
                          {cls.studentCount} {cls.studentCount === 1 ? 'student' : 'students'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                        {cls.subjects.map((sub) => (
                          <span key={sub.classroomSubjectId} className="inline-flex items-center gap-1">
                            <span className="font-mono text-[11px] text-[#4F5DF5] font-medium">
                              {sub.subjectCode}
                            </span>
                            <span>{sub.subjectName}</span>
                            <span className="text-slate-400">({sub.schedule})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {cls.isHomeroom ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          navigate(`/teacher/homeroom?classroomId=${cls.classroomId}`)
                        }
                      >
                        <ClipboardList className="w-3.5 h-3.5 text-[#4F5DF5]" />
                        Homeroom
                      </Button>
                    ) : null}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        navigate(`/teacher/attendance?classroomId=${cls.classroomId}`)
                      }
                    >
                      <CalendarCheck className="w-3.5 h-3.5" />
                      Attendance
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        navigate(
                          `/teacher/grades?classroomId=${cls.classroomId}&subjectId=${cls.subjects[0]?.subjectId ?? ''}`,
                        )
                      }
                    >
                      <Award className="w-3.5 h-3.5" />
                      Grades
                    </Button>
                    <button
                      type="button"
                      onClick={() => setSelectedClassroomId(cls.classroomId)}
                      aria-label={`View students in ${cls.classroomName}`}
                      className={cn(
                        'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
                        isSelected
                          ? 'bg-[#4F5DF5] text-white'
                          : 'text-slate-600 hover:bg-slate-100',
                      )}
                    >
                      <span>Roster</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Classroom Student Roster */}
      {selectedClass ? (
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#EEF1FF] text-[#4F5DF5] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-sm text-slate-900">
                  {selectedClass.classroomName} — Student Roster
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedClass.academicYear} · {formatEducationLevelLabel(selectedClass.educationLevel)} ·{' '}
                  {selectedClass.attendanceMode === 'PER_PERIOD' ? 'Per-period attendance' : 'Daily attendance'} ·{' '}
                  {roster.length} enrolled {roster.length === 1 ? 'student' : 'students'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/teacher/attendance?classroomId=${selectedClass.classroomId}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-[#4F5DF5] hover:bg-[#434EE4] transition-colors"
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                Take Attendance
              </Link>
              {selectedClass.subjects.map((sub) => (
                <Link
                  key={sub.classroomSubjectId}
                  to={`/teacher/grades?classroomId=${selectedClass.classroomId}&subjectId=${sub.subjectId}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
                >
                  <Award className="w-3.5 h-3.5 text-[#4F5DF5]" />
                  Grade {sub.subjectName}
                </Link>
              ))}
            </div>
          </div>

          {rosterError ? (
            <div role="alert" className="px-5 py-4 text-xs text-red-700 bg-red-50">
              Unable to load enrolled students for {selectedClass.classroomName}.
            </div>
          ) : rosterLoading ? (
            <TableSkeleton rows={4} cols={5} />
          ) : roster.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No students enrolled yet"
              description="Once an administrator enrolls students into this classroom, they will appear here."
            />
          ) : (
            <Table data={roster} columns={rosterColumns} keyExtractor={(s) => s.id} />
          )}
        </div>
      ) : null}
    </div>
  );
}
