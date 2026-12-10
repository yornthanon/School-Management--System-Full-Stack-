import type {Router} from 'express';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAuth,
  requireRole,
} from './auth.ts';
import {computeWeightedSummary, getActiveAcademicYearName, recordAudit} from './audit.ts';
import {paginateAndSort, sendNotFound, sendValidationError} from './pagination.ts';
import {
  computeLetterGrade,
  inferEducationLevel,
  inferStreamFromName,
  store,
} from './store.ts';
import type {
  AcademicStream,
  DayOfWeek,
  Gender,
  HomeroomRemarkRecord,
  StudentStatus,
  TimetableSlotRecord,
} from './types.ts';

const VALID_DAYS: DayOfWeek[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const VALID_STUDENT_STATUSES: StudentStatus[] = [
  'ACTIVE',
  'INACTIVE',
  'SUSPENDED',
  'TRANSFERRED',
  'DROPPED',
  'GRADUATED',
];

function findTeacherForCurrentUser(user: {id: number; username: string; email: string}) {
  const db = store.getState();
  return db.teachers.find(
    (t) =>
      !t.deletedAt &&
      (t.userId === user.id ||
        t.username.toLowerCase() === user.username.toLowerCase() ||
        t.email.toLowerCase() === user.email.toLowerCase()),
  );
}

function findStudentForCurrentUser(user: {id: number; username: string; email: string}) {
  const db = store.getState();
  return db.students.find(
    (s) =>
      !s.deletedAt &&
      (s.userId === user.id ||
        s.username.toLowerCase() === user.username.toLowerCase() ||
        s.email.toLowerCase() === user.email.toLowerCase()),
  );
}

function enrichTimetableSlot(slot: TimetableSlotRecord) {
  const db = store.getState();
  const classroom = db.classrooms.find((c) => c.id === slot.classroomId);
  const subject = db.subjects.find((s) => s.id === slot.subjectId);
  const teacher = db.teachers.find((t) => t.id === slot.teacherId);
  return {
    ...slot,
    classroomName: classroom?.name ?? `Classroom #${slot.classroomId}`,
    grade: classroom?.grade ?? '',
    educationLevel: classroom?.educationLevel ?? 'UPPER_SECONDARY',
    subjectName: subject?.name ?? `Subject #${slot.subjectId}`,
    subjectCode: subject?.code ?? '',
    teacherName: teacher?.fullName ?? `Teacher #${slot.teacherId}`,
  };
}

export function registerK12Routes(router: Router): void {
  // ========================
  // ACADEMIC YEARS, GRADING PERIODS & RULES
  // ========================
  router.get('/academic/years', requireAuth, (_req, res) => {
    const years = [...store.getState().academicYears].sort((a, b) =>
      b.name.localeCompare(a.name),
    );
    res.json(years);
  });

  router.post(
    '/academic/years',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const {name, startDate, endDate, active} = req.body ?? {};
      const cleanName = typeof name === 'string' ? name.trim() : '';
      const details: Record<string, string> = {};
      if (!cleanName) details.name = 'Academic year name is required (e.g. 2027-2028)';
      if (!startDate) details.startDate = 'Start date is required';
      if (!endDate) details.endDate = 'End date is required';
      if (Object.keys(details).length > 0) {
        sendValidationError(res, req.path, details);
        return;
      }

      const db = store.getState();
      if (db.academicYears.some((y) => y.name.toLowerCase() === cleanName.toLowerCase())) {
        sendValidationError(res, req.path, {name: 'Academic year already exists'});
        return;
      }

      if (active) {
        db.academicYears.forEach((y) => {
          y.active = false;
        });
      }

      const year = {
        id: store.nextId(),
        name: cleanName,
        startDate: String(startDate),
        endDate: String(endDate),
        active: Boolean(active),
      };
      db.academicYears.push(year);
      recordAudit(
        req.currentUser,
        'ACADEMIC_YEAR_CREATED',
        'AcademicYear',
        year.id,
        `Created academic year ${year.name}`,
      );
      store.commit();
      res.status(201).json(year);
    },
  );

  router.put(
    '/academic/years/:id/activate',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const id = Number(req.params.id);
      const db = store.getState();
      const target = db.academicYears.find((y) => y.id === id);
      if (!target) {
        sendNotFound(res, req.path, 'Academic year not found');
        return;
      }
      db.academicYears.forEach((y) => {
        y.active = y.id === id;
      });
      recordAudit(
        req.currentUser,
        'ACADEMIC_YEAR_ACTIVATED',
        'AcademicYear',
        target.id,
        `Activated academic year ${target.name}`,
      );
      store.commit();
      res.json(target);
    },
  );

  router.get('/academic/periods', requireAuth, (req, res) => {
    const yearFilter =
      typeof req.query.academicYear === 'string' ? req.query.academicYear.trim() : '';
    let periods = store.getState().gradingPeriods;
    if (yearFilter) {
      periods = periods.filter((p) => p.academicYear === yearFilter);
    }
    res.json(periods);
  });

  router.post(
    '/academic/periods',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const {academicYear, name, type, monthPrefix, startDate, endDate} = req.body ?? {};
      const details: Record<string, string> = {};
      if (!name || typeof name !== 'string' || !name.trim()) {
        details.name = 'Grading period name is required';
      }
      if (!startDate) details.startDate = 'Start date is required';
      if (!endDate) details.endDate = 'End date is required';
      if (Object.keys(details).length > 0) {
        sendValidationError(res, req.path, details);
        return;
      }

      const db = store.getState();
      const yearName = String(academicYear || getActiveAcademicYearName());
      const yearObj = db.academicYears.find((y) => y.name === yearName);
      const period = {
        id: store.nextId(),
        academicYearId: yearObj?.id ?? 0,
        academicYear: yearName,
        name: name.trim(),
        type: (type || 'MONTHLY') as 'MONTHLY' | 'SEMESTER_1' | 'SEMESTER_2' | 'ANNUAL',
        monthPrefix: monthPrefix ? String(monthPrefix) : undefined,
        startDate: String(startDate),
        endDate: String(endDate),
        attendanceLocked: false,
        gradesLocked: false,
      };
      db.gradingPeriods.push(period);
      recordAudit(
        req.currentUser,
        'GRADING_PERIOD_CREATED',
        'GradingPeriod',
        period.id,
        `Created period "${period.name}" (${period.academicYear})`,
      );
      store.commit();
      res.status(201).json(period);
    },
  );

  router.put(
    '/academic/periods/:id/lock',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const id = Number(req.params.id);
      const db = store.getState();
      const period = db.gradingPeriods.find((p) => p.id === id);
      if (!period) {
        sendNotFound(res, req.path, 'Grading period not found');
        return;
      }
      const {attendanceLocked, gradesLocked} = req.body ?? {};
      if (typeof attendanceLocked === 'boolean') period.attendanceLocked = attendanceLocked;
      if (typeof gradesLocked === 'boolean') period.gradesLocked = gradesLocked;

      recordAudit(
        req.currentUser,
        period.attendanceLocked || period.gradesLocked ? 'PERIOD_LOCKED' : 'PERIOD_UNLOCKED',
        'GradingPeriod',
        period.id,
        `${period.name} (${period.academicYear}) — Attendance: ${period.attendanceLocked ? 'Locked' : 'Open'}, Grades: ${period.gradesLocked ? 'Locked' : 'Open'}`,
      );
      store.commit();
      res.json(period);
    },
  );

  router.get('/academic/grading-rules', requireAuth, (_req, res) => {
    res.json(store.getState().gradingRules);
  });

  router.put(
    '/academic/grading-rules',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const {scale, passingPercent, primaryCompetencyLabels} = req.body ?? {};
      const db = store.getState();
      if (Array.isArray(scale) && scale.length > 0) {
        db.gradingRules.scale = scale.map((b) => ({
          letter: b.letter,
          minPercent: Number(b.minPercent),
          label: String(b.label || ''),
        }));
      }
      if (typeof passingPercent === 'number' && Number.isFinite(passingPercent)) {
        db.gradingRules.passingPercent = passingPercent;
      }
      if (Array.isArray(primaryCompetencyLabels) && primaryCompetencyLabels.length > 0) {
        db.gradingRules.primaryCompetencyLabels = primaryCompetencyLabels.map(String);
      }

      // Recompute letter grades against updated grading scale
      for (const g of db.grades) {
        g.letterGrade = computeLetterGrade(g.score, g.maxScore, db.gradingRules);
      }

      recordAudit(
        req.currentUser,
        'GRADING_RULES_UPDATED',
        'GradingRules',
        'config',
        `Updated grading scale & passing threshold (${db.gradingRules.passingPercent}%)`,
      );
      store.commit();
      res.json(db.gradingRules);
    },
  );

  // ========================
  // TIMETABLE & CONFLICT DETECTION
  // ========================
  router.get('/timetable', requireAuth, (req, res) => {
    const db = store.getState();
    const classroomId = req.query.classroomId ? Number(req.query.classroomId) : null;
    const teacherId = req.query.teacherId ? Number(req.query.teacherId) : null;
    const academicYear =
      typeof req.query.academicYear === 'string' ? req.query.academicYear.trim() : '';

    let slots = db.timetableSlots;
    if (classroomId) slots = slots.filter((s) => s.classroomId === classroomId);
    if (teacherId) slots = slots.filter((s) => s.teacherId === teacherId);
    if (academicYear) slots = slots.filter((s) => s.academicYear === academicYear);

    const enriched = slots
      .map(enrichTimetableSlot)
      .sort(
        (a, b) =>
          VALID_DAYS.indexOf(a.dayOfWeek) - VALID_DAYS.indexOf(b.dayOfWeek) ||
          a.periodNumber - b.periodNumber,
      );
    res.json(enriched);
  });

  router.post(
    '/timetable',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const {
        academicYear,
        classroomId,
        dayOfWeek,
        periodNumber,
        startTime,
        endTime,
        subjectId,
        teacherId,
        roomNumber,
      } = req.body ?? {};
      const db = store.getState();
      const cid = Number(classroomId);
      const sid = Number(subjectId);
      const tid = Number(teacherId);
      const periodNum = Number(periodNumber);
      const day = String(dayOfWeek || '').toUpperCase() as DayOfWeek;

      const classroom = db.classrooms.find((c) => c.id === cid);
      const subject = db.subjects.find((s) => s.id === sid);
      const teacher = db.teachers.find((t) => t.id === tid && !t.deletedAt);

      const details: Record<string, string> = {};
      if (!classroom) details.classroomId = 'Valid classroom is required';
      if (!subject) details.subjectId = 'Valid subject is required';
      if (!teacher) details.teacherId = 'Valid teacher is required';
      if (!VALID_DAYS.includes(day)) details.dayOfWeek = 'Day must be MON–SAT';
      if (!Number.isFinite(periodNum) || periodNum < 1 || periodNum > 8) {
        details.periodNumber = 'Period must be between 1 and 8';
      }
      if (Object.keys(details).length > 0) {
        sendValidationError(res, req.path, details);
        return;
      }

      const yearName = String(academicYear || classroom!.academicYear || getActiveAcademicYearName());
      const cleanRoom = String(roomNumber || classroom!.roomNumber || 'Room 101').trim();

      // Conflict 1: Classroom double-booked in same day + period + academicYear
      const classroomConflict = db.timetableSlots.find(
        (s) =>
          s.academicYear === yearName &&
          s.classroomId === cid &&
          s.dayOfWeek === day &&
          s.periodNumber === periodNum,
      );
      if (classroomConflict) {
        const conflictSubj = db.subjects.find((x) => x.id === classroomConflict.subjectId);
        res.status(409).json({
          status: 409,
          error: 'Scheduling Conflict',
          message: `${classroom!.name} already has ${conflictSubj?.name || 'a class'} scheduled on ${day} Period ${periodNum}.`,
        });
        return;
      }

      // Conflict 2: Teacher double-booked in same day + period + academicYear
      const teacherConflict = db.timetableSlots.find(
        (s) =>
          s.academicYear === yearName &&
          s.teacherId === tid &&
          s.dayOfWeek === day &&
          s.periodNumber === periodNum,
      );
      if (teacherConflict) {
        const conflictRoom = db.classrooms.find((c) => c.id === teacherConflict.classroomId);
        res.status(409).json({
          status: 409,
          error: 'Scheduling Conflict',
          message: `Teacher conflict: ${teacher!.fullName} is already teaching ${conflictRoom?.name || 'another class'} on ${day} Period ${periodNum}.`,
        });
        return;
      }

      // Conflict 3: Physical room double-booked in same day + period + academicYear
      const roomConflict = db.timetableSlots.find(
        (s) =>
          s.academicYear === yearName &&
          s.roomNumber.toLowerCase() === cleanRoom.toLowerCase() &&
          s.dayOfWeek === day &&
          s.periodNumber === periodNum,
      );
      if (roomConflict) {
        const conflictRoom = db.classrooms.find((c) => c.id === roomConflict.classroomId);
        res.status(409).json({
          status: 409,
          error: 'Scheduling Conflict',
          message: `Room conflict: ${cleanRoom} is already occupied by ${conflictRoom?.name || 'another class'} on ${day} Period ${periodNum}.`,
        });
        return;
      }

      const slot: TimetableSlotRecord = {
        id: store.nextId(),
        academicYear: yearName,
        classroomId: cid,
        dayOfWeek: day,
        periodNumber: periodNum,
        startTime: String(startTime || `${String(7 + periodNum).padStart(2, '0')}:00`),
        endTime: String(endTime || `${String(7 + periodNum).padStart(2, '0')}:50`),
        subjectId: sid,
        teacherId: tid,
        roomNumber: cleanRoom,
      };
      db.timetableSlots.push(slot);

      recordAudit(
        req.currentUser,
        'TIMETABLE_SLOT_CREATED',
        'TimetableSlot',
        slot.id,
        `Scheduled ${classroom!.name} · ${subject!.name} with ${teacher!.fullName} on ${day} P${periodNum} (${cleanRoom})`,
      );
      store.commit();
      res.status(201).json(enrichTimetableSlot(slot));
    },
  );

  router.delete(
    '/timetable/:id',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const id = Number(req.params.id);
      const db = store.getState();
      const idx = db.timetableSlots.findIndex((s) => s.id === id);
      if (idx === -1) {
        sendNotFound(res, req.path, 'Timetable slot not found');
        return;
      }
      const removed = db.timetableSlots[idx];
      db.timetableSlots.splice(idx, 1);
      recordAudit(
        req.currentUser,
        'TIMETABLE_SLOT_DELETED',
        'TimetableSlot',
        id,
        `Removed slot on ${removed.dayOfWeek} P${removed.periodNumber}`,
      );
      store.commit();
      res.json({message: 'Timetable slot deleted'});
    },
  );

  router.get(
    '/teacher/timetable',
    requireAuth,
    requireRole('TEACHER'),
    (req: AuthenticatedRequest, res) => {
      const teacher = findTeacherForCurrentUser(req.currentUser!);
      if (!teacher) {
        res.json([]);
        return;
      }
      const slots = store
        .getState()
        .timetableSlots.filter((s) => s.teacherId === teacher.id)
        .map(enrichTimetableSlot)
        .sort(
          (a, b) =>
            VALID_DAYS.indexOf(a.dayOfWeek) - VALID_DAYS.indexOf(b.dayOfWeek) ||
            a.periodNumber - b.periodNumber,
        );
      res.json(slots);
    },
  );

  router.get(
    '/student/me/timetable',
    requireAuth,
    requireRole('STUDENT'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      const student = findStudentForCurrentUser(req.currentUser!);
      if (!student) {
        res.json([]);
        return;
      }
      const activeEnrollment = db.studentClasses.find(
        (sc) => sc.studentId === student.id && sc.status === 'ENROLLED',
      );
      if (!activeEnrollment) {
        res.json([]);
        return;
      }
      const slots = db.timetableSlots
        .filter((s) => s.classroomId === activeEnrollment.classroomId)
        .map(enrichTimetableSlot)
        .sort(
          (a, b) =>
            VALID_DAYS.indexOf(a.dayOfWeek) - VALID_DAYS.indexOf(b.dayOfWeek) ||
            a.periodNumber - b.periodNumber,
        );
      res.json(slots);
    },
  );

  // ========================
  // YEAR-END BATCH STUDENT PROMOTION
  // ========================
  router.post(
    '/admin/promotions',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const {sourceClassroomId, targetClassroomId, graduate, studentIds} = req.body ?? {};
      const db = store.getState();
      const srcId = Number(sourceClassroomId);
      const sourceRoom = db.classrooms.find((c) => c.id === srcId);
      if (!sourceRoom) {
        sendValidationError(res, req.path, {sourceClassroomId: 'Source classroom is required'});
        return;
      }

      const ids = Array.isArray(studentIds)
        ? Array.from(new Set(studentIds.map(Number).filter((x) => Number.isFinite(x) && x > 0)))
        : [];
      if (ids.length === 0) {
        sendValidationError(res, req.path, {studentIds: 'Select at least one student to promote'});
        return;
      }

      let targetRoom = null;
      if (!graduate) {
        const tgtId = Number(targetClassroomId);
        targetRoom = db.classrooms.find((c) => c.id === tgtId) || null;
        if (!targetRoom) {
          sendValidationError(res, req.path, {targetClassroomId: 'Target classroom is required'});
          return;
        }
        if (targetRoom.id === sourceRoom.id) {
          sendValidationError(res, req.path, {
            targetClassroomId: 'Target classroom must differ from source classroom',
          });
          return;
        }
      }

      const promoted: string[] = [];
      const errors: string[] = [];
      const today = new Date().toISOString().slice(0, 10);

      for (const sid of ids) {
        const student = db.students.find((s) => s.id === sid && !s.deletedAt);
        if (!student) {
          errors.push(`Student #${sid} not found`);
          continue;
        }

        const currentEnroll = db.studentClasses.find(
          (sc) => sc.studentId === sid && sc.classroomId === srcId && sc.status === 'ENROLLED',
        );

        if (graduate) {
          if (currentEnroll) currentEnroll.status = 'COMPLETED';
          student.status = 'GRADUATED';
          promoted.push(student.fullName);
        } else if (targetRoom) {
          // Check duplicate active enrollment in target classroom's academic year
          const duplicateSameYear = db.studentClasses.some((sc) => {
            if (sc.studentId !== sid || sc.status !== 'ENROLLED') return false;
            if (sc.id === currentEnroll?.id) return false;
            const cls = db.classrooms.find((c) => c.id === sc.classroomId);
            return cls?.academicYear === targetRoom!.academicYear;
          });
          if (duplicateSameYear) {
            errors.push(
              `${student.fullName} already has an active enrollment in ${targetRoom.academicYear}`,
            );
            continue;
          }
          const seatsUsed = db.studentClasses.filter(
            (sc) => sc.classroomId === targetRoom!.id && sc.status === 'ENROLLED',
          ).length;
          if (seatsUsed >= targetRoom.capacity) {
            errors.push(`${targetRoom.name} reached capacity (${targetRoom.capacity})`);
            continue;
          }

          if (currentEnroll) currentEnroll.status = 'COMPLETED';
          db.studentClasses.push({
            id: store.nextId(),
            studentId: sid,
            classroomId: targetRoom.id,
            enrolledDate: today,
            status: 'ENROLLED',
          });
          student.gradeLevel = targetRoom.grade;
          promoted.push(student.fullName);
        }
      }

      recordAudit(
        req.currentUser,
        graduate ? 'STUDENTS_GRADUATED' : 'STUDENTS_PROMOTED',
        'Promotion',
        sourceRoom.id,
        graduate
          ? `Graduated ${promoted.length} student(s) from ${sourceRoom.name}`
          : `Promoted ${promoted.length} student(s) from ${sourceRoom.name} to ${targetRoom?.name} (${targetRoom?.academicYear})`,
      );
      store.commit();
      res.json({
        promotedCount: promoted.length,
        promotedStudents: promoted,
        errors,
      });
    },
  );

  // ========================
  // BULK CSV IMPORT (STUDENTS & TEACHERS)
  // ========================
  router.post(
    '/students/import',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const {rows} = req.body ?? {};
      if (!Array.isArray(rows) || rows.length === 0) {
        sendValidationError(res, req.path, {rows: 'Provide at least one student row to import'});
        return;
      }

      const db = store.getState();
      const created: unknown[] = [];
      const errors: Array<{row: number; message: string}> = [];
      const today = new Date().toISOString().slice(0, 10);

      rows.forEach((raw, idx) => {
        const rowNum = idx + 1;
        const fullName = String(raw?.fullName || '').trim();
        const email = String(raw?.email || '').trim().toLowerCase();
        const rawUsername = String(raw?.username || '').trim().toLowerCase();
        const username = rawUsername || (email ? email.split('@')[0] : '');
        const gradeLevel = String(raw?.gradeLevel || '10').trim();
        const genderRaw = String(raw?.gender || 'MALE').trim().toUpperCase();
        const gender: Gender = genderRaw === 'FEMALE' || genderRaw === 'F' ? 'FEMALE' : 'MALE';
        const statusRaw = String(raw?.status || 'ACTIVE').trim().toUpperCase() as StudentStatus;
        const status: StudentStatus = VALID_STUDENT_STATUSES.includes(statusRaw)
          ? statusRaw
          : 'ACTIVE';

        if (!fullName || !email || !email.includes('@') || username.length < 3) {
          errors.push({row: rowNum, message: 'Missing valid fullName, email, or username'});
          return;
        }
        if (db.students.some((s) => !s.deletedAt && s.email.toLowerCase() === email)) {
          errors.push({row: rowNum, message: `Duplicate email: ${email}`});
          return;
        }
        if (db.students.some((s) => !s.deletedAt && s.username.toLowerCase() === username)) {
          errors.push({row: rowNum, message: `Duplicate username: ${username}`});
          return;
        }

        let linkedUserId: number | undefined;
        if (raw?.password && String(raw.password).length >= 6) {
          if (!db.users.some((u) => u.email.toLowerCase() === email || u.username === username)) {
            linkedUserId = store.nextId();
            db.users.push({
              id: linkedUserId,
              username,
              fullName,
              email,
              role: 'STUDENT',
              passwordHash: hashPassword(String(raw.password)),
              active: true,
              createdAt: new Date().toISOString(),
            });
          }
        }

        const sid = store.nextId();
        const student = {
          id: sid,
          userId: linkedUserId,
          studentCode: raw?.studentCode ? String(raw.studentCode).trim() : `S${120 + sid}`,
          username,
          fullName,
          email,
          gender,
          gradeLevel,
          guardianName: String(raw?.guardianName || '').trim(),
          guardianPhone: String(raw?.guardianPhone || '').trim(),
          dateOfBirth: String(raw?.dateOfBirth || '2010-01-01'),
          admissionDate: String(raw?.admissionDate || today),
          status,
          avatarIndex: gender === 'FEMALE' ? 3 : 2,
          deletedAt: null,
          createdAt: new Date().toISOString(),
        };
        db.students.push(student);
        created.push(student);
      });

      recordAudit(
        req.currentUser,
        'STUDENTS_BULK_IMPORT',
        'Student',
        'batch',
        `Imported ${created.length} student(s) (${errors.length} row error(s))`,
      );
      store.commit();
      res.status(201).json({createdCount: created.length, errors, created});
    },
  );

  router.post(
    '/teachers/import',
    requireAuth,
    requireRole('ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const {rows} = req.body ?? {};
      if (!Array.isArray(rows) || rows.length === 0) {
        sendValidationError(res, req.path, {rows: 'Provide at least one teacher row to import'});
        return;
      }

      const db = store.getState();
      const created: unknown[] = [];
      const errors: Array<{row: number; message: string}> = [];
      const today = new Date().toISOString().slice(0, 10);

      rows.forEach((raw, idx) => {
        const rowNum = idx + 1;
        const fullName = String(raw?.fullName || '').trim();
        const email = String(raw?.email || '').trim().toLowerCase();
        const rawUsername = String(raw?.username || '').trim().toLowerCase();
        const username = rawUsername || (email ? email.split('@')[0] : '');
        const subject = String(raw?.subject || 'General Studies').trim();

        if (!fullName || !email || !email.includes('@') || username.length < 3) {
          errors.push({row: rowNum, message: 'Missing valid fullName, email, or username'});
          return;
        }
        if (db.teachers.some((t) => !t.deletedAt && t.email.toLowerCase() === email)) {
          errors.push({row: rowNum, message: `Duplicate email: ${email}`});
          return;
        }
        if (db.teachers.some((t) => !t.deletedAt && t.username.toLowerCase() === username)) {
          errors.push({row: rowNum, message: `Duplicate username: ${username}`});
          return;
        }

        let linkedUserId: number | undefined;
        if (raw?.password && String(raw.password).length >= 6) {
          if (!db.users.some((u) => u.email.toLowerCase() === email || u.username === username)) {
            linkedUserId = store.nextId();
            db.users.push({
              id: linkedUserId,
              username,
              fullName,
              email,
              role: 'TEACHER',
              passwordHash: hashPassword(String(raw.password)),
              active: true,
              createdAt: new Date().toISOString(),
            });
          }
        }

        const tid = store.nextId();
        const teacher = {
          id: tid,
          userId: linkedUserId,
          teacherCode: raw?.teacherCode ? String(raw.teacherCode).trim() : `T-${100 + tid}`,
          username,
          fullName,
          email,
          subject,
          department: String(raw?.department || 'Academic').trim(),
          qualifications: String(raw?.qualifications || 'B.Ed.').trim(),
          specialization: String(raw?.specialization || subject).trim(),
          phone: String(raw?.phone || '').trim(),
          hireDate: String(raw?.hireDate || today),
          status:
            String(raw?.status || '').toUpperCase() === 'ON_LEAVE'
              ? ('ON_LEAVE' as const)
              : ('ACTIVE' as const),
          avatarIndex: 1,
          deletedAt: null,
          createdAt: new Date().toISOString(),
        };
        db.teachers.push(teacher);
        created.push(teacher);
      });

      recordAudit(
        req.currentUser,
        'TEACHERS_BULK_IMPORT',
        'Teacher',
        'batch',
        `Imported ${created.length} teacher(s) (${errors.length} row error(s))`,
      );
      store.commit();
      res.status(201).json({createdCount: created.length, errors, created});
    },
  );

  // ========================
  // HOMEROOM TEACHER WORKSPACE
  // ========================
  router.get(
    '/teacher/homeroom/classes',
    requireAuth,
    requireRole('TEACHER', 'ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      if (req.currentUser!.role === 'ADMIN') {
        res.json(
          db.classrooms.map((c) => ({
            ...c,
            studentCount: db.studentClasses.filter(
              (sc) => sc.classroomId === c.id && sc.status === 'ENROLLED',
            ).length,
          })),
        );
        return;
      }
      const teacher = findTeacherForCurrentUser(req.currentUser!);
      if (!teacher) {
        res.json([]);
        return;
      }
      const homerooms = db.classrooms
        .filter((c) => c.homeroomTeacherId === teacher.id)
        .map((c) => ({
          ...c,
          studentCount: db.studentClasses.filter(
            (sc) => sc.classroomId === c.id && sc.status === 'ENROLLED',
          ).length,
        }));
      res.json(homerooms);
    },
  );

  router.get(
    '/teacher/homeroom/composite',
    requireAuth,
    requireRole('TEACHER', 'ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      const classroomId = Number(req.query.classroomId);
      const term = typeof req.query.term === 'string' && req.query.term.trim()
        ? req.query.term.trim()
        : 'Semester 1';

      const classroom = db.classrooms.find((c) => c.id === classroomId);
      if (!classroom) {
        sendNotFound(res, req.path, 'Classroom not found');
        return;
      }

      if (req.currentUser!.role === 'TEACHER') {
        const teacher = findTeacherForCurrentUser(req.currentUser!);
        if (!teacher || classroom.homeroomTeacherId !== teacher.id) {
          res.status(403).json({
            status: 403,
            error: 'Forbidden',
            message: 'You are not the assigned homeroom teacher for this class.',
          });
          return;
        }
      }

      const classSubjects = db.classroomSubjects
        .filter((cs) => cs.classroomId === classroomId)
        .map((cs) => {
          const s = db.subjects.find((sub) => sub.id === cs.subjectId);
          return {
            subjectId: cs.subjectId,
            subjectCode: s?.code ?? '',
            subjectName: s?.name ?? `Subject #${cs.subjectId}`,
            weight: s?.weight ?? 1,
            maxScore: s?.maxScore ?? 100,
          };
        });

      const enrolledIds = db.studentClasses
        .filter((sc) => sc.classroomId === classroomId && sc.status === 'ENROLLED')
        .map((sc) => sc.studentId);

      const students = enrolledIds
        .map((sid) => db.students.find((s) => s.id === sid && !s.deletedAt))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));

      const rawRows = students.map((st) => {
        const stGrades = db.grades.filter(
          (g) =>
            g.studentId === st.id &&
            g.classroomId === classroomId &&
            (term === 'ALL' || g.term.toLowerCase() === term.toLowerCase()),
        );

        const subjectScores: Record<number, {average: number | null; letter: string}> = {};
        for (const sub of classSubjects) {
          const entries = stGrades.filter((g) => g.subjectId === sub.subjectId);
          if (entries.length === 0) {
            subjectScores[sub.subjectId] = {average: null, letter: '-'};
          } else {
            const pctAvg =
              entries.reduce(
                (acc, g) => acc + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : g.score),
                0,
              ) / entries.length;
            const rounded = Math.round(pctAvg * 10) / 10;
            subjectScores[sub.subjectId] = {
              average: rounded,
              letter: computeLetterGrade(rounded, 100),
            };
          }
        }

        const summary = computeWeightedSummary(stGrades);
        const att = db.attendance.filter(
          (a) => a.studentId === st.id && a.classroomId === classroomId,
        );
        const presentCount = att.filter((a) => a.status === 'PRESENT').length;
        const lateCount = att.filter((a) => a.status === 'LATE').length;
        const absentCount = att.filter((a) => a.status === 'ABSENT').length;
        const excusedCount = att.filter((a) => a.status === 'EXCUSED').length;

        const remarkRec = db.homeroomRemarks.find(
          (r) =>
            r.classroomId === classroomId &&
            r.studentId === st.id &&
            r.term.toLowerCase() === term.toLowerCase(),
        );

        return {
          studentId: st.id,
          studentCode: st.studentCode,
          studentName: st.fullName,
          gender: st.gender,
          subjectScores,
          totalScore: summary.totalScore,
          weightedAverage: summary.weightedAverage,
          letterGrade: summary.letterGrade,
          rank: null as number | null,
          attendance: {
            present: presentCount,
            late: lateCount,
            absent: absentCount,
            excused: excusedCount,
            total: att.length,
          },
          conduct: remarkRec?.conduct ?? 'GOOD',
          homeroomRemark: remarkRec?.remark ?? '',
        };
      });

      // Compute standard competition rank (1, 1, 3...) by weightedAverage descending
      const rankedSorted = [...rawRows]
        .filter((r) => r.weightedAverage !== null)
        .sort((a, b) => (b.weightedAverage ?? -1) - (a.weightedAverage ?? -1));
      let lastAvg: number | null = null;
      let lastRank = 0;
      rankedSorted.forEach((row, idx) => {
        if (row.weightedAverage !== lastAvg) {
          lastRank = idx + 1;
          lastAvg = row.weightedAverage;
        }
        row.rank = lastRank;
      });

      rawRows.sort(
        (a, b) =>
          (a.rank ?? 999) - (b.rank ?? 999) || a.studentName.localeCompare(b.studentName),
      );

      res.json({
        classroom: {
          id: classroom.id,
          name: classroom.name,
          grade: classroom.grade,
          educationLevel: classroom.educationLevel,
          stream: classroom.stream,
          academicYear: classroom.academicYear,
        },
        term,
        subjects: classSubjects,
        rows: rawRows,
      });
    },
  );

  router.put(
    '/teacher/homeroom/remarks',
    requireAuth,
    requireRole('TEACHER', 'ADMIN'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      const {classroomId, studentId, term, conduct, remark} = req.body ?? {};
      const cid = Number(classroomId);
      const sid = Number(studentId);
      const cleanTerm = typeof term === 'string' && term.trim() ? term.trim() : 'Semester 1';
      const classroom = db.classrooms.find((c) => c.id === cid);
      if (!classroom) {
        sendNotFound(res, req.path, 'Classroom not found');
        return;
      }

      if (req.currentUser!.role === 'TEACHER') {
        const teacher = findTeacherForCurrentUser(req.currentUser!);
        if (!teacher || classroom.homeroomTeacherId !== teacher.id) {
          res.status(403).json({
            status: 403,
            error: 'Forbidden',
            message: 'Only the assigned homeroom teacher can edit homeroom remarks.',
          });
          return;
        }
      }

      const validConducts = ['EXCELLENT', 'GOOD', 'SATISFACTORY', 'NEEDS_IMPROVEMENT'] as const;
      const cleanConduct = validConducts.includes(conduct) ? conduct : 'GOOD';
      const today = new Date().toISOString().slice(0, 10);

      let existing = db.homeroomRemarks.find(
        (r) =>
          r.classroomId === cid &&
          r.studentId === sid &&
          r.term.toLowerCase() === cleanTerm.toLowerCase(),
      );
      if (existing) {
        existing.conduct = cleanConduct;
        existing.remark = String(remark || '').trim();
        existing.updatedById = req.currentUser!.id;
        existing.updatedByName = req.currentUser!.fullName;
        existing.updatedAt = today;
      } else {
        existing = {
          id: store.nextId(),
          classroomId: cid,
          studentId: sid,
          term: cleanTerm,
          academicYear: classroom.academicYear,
          conduct: cleanConduct,
          remark: String(remark || '').trim(),
          updatedById: req.currentUser!.id,
          updatedByName: req.currentUser!.fullName,
          updatedAt: today,
        } satisfies HomeroomRemarkRecord;
        db.homeroomRemarks.push(existing);
      }

      recordAudit(
        req.currentUser,
        'HOMEROOM_REMARK_SAVED',
        'HomeroomRemark',
        existing.id,
        `Updated homeroom remark for student #${sid} in ${classroom.name} (${cleanTerm})`,
      );
      store.commit();
      res.json(existing);
    },
  );

  // ========================
  // CLASS LEARNING MATERIALS & RESOURCES
  // ========================
  router.get('/materials', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    const role = req.currentUser!.role;
    const classroomIdParam = req.query.classroomId ? Number(req.query.classroomId) : null;

    let items = db.studyMaterials;
    if (role === 'STUDENT') {
      const student = findStudentForCurrentUser(req.currentUser!);
      const enrolledIds = student
        ? new Set(
            db.studentClasses
              .filter((sc) => sc.studentId === student.id && sc.status === 'ENROLLED')
              .map((sc) => sc.classroomId),
          )
        : new Set<number>();
      items = items.filter((m) => enrolledIds.has(m.classroomId));
    } else if (role === 'TEACHER') {
      const teacher = findTeacherForCurrentUser(req.currentUser!);
      const teachingRoomIds = teacher
        ? new Set(
            db.classroomSubjects
              .filter((cs) => cs.teacherId === teacher.id)
              .map((cs) => cs.classroomId),
          )
        : new Set<number>();
      if (teacher) {
        db.classrooms
          .filter((c) => c.homeroomTeacherId === teacher.id)
          .forEach((c) => teachingRoomIds.add(c.id));
      }
      items = items.filter((m) => teachingRoomIds.has(m.classroomId));
    }

    if (classroomIdParam) {
      items = items.filter((m) => m.classroomId === classroomIdParam);
    }

    const enriched = items
      .map((m) => {
        const cls = db.classrooms.find((c) => c.id === m.classroomId);
        const subj = m.subjectId ? db.subjects.find((s) => s.id === m.subjectId) : undefined;
        return {
          ...m,
          classroomName: cls?.name ?? `Classroom #${m.classroomId}`,
          subjectName: subj?.name ?? 'General Class Resource',
          subjectCode: subj?.code ?? '',
        };
      })
      .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));

    res.json(enriched);
  });

  router.post(
    '/materials',
    requireAuth,
    requireRole('ADMIN', 'TEACHER'),
    (req: AuthenticatedRequest, res) => {
      const {classroomId, subjectId, title, description, resourceType, resourceUrl} =
        req.body ?? {};
      const db = store.getState();
      const cid = Number(classroomId);
      const classroom = db.classrooms.find((c) => c.id === cid);
      const details: Record<string, string> = {};
      if (!classroom) details.classroomId = 'Valid classroom is required';
      if (!title || typeof title !== 'string' || !title.trim()) {
        details.title = 'Resource title is required';
      }
      if (!resourceUrl || typeof resourceUrl !== 'string' || !resourceUrl.trim()) {
        details.resourceUrl = 'Resource URL or document link is required';
      }
      if (Object.keys(details).length > 0) {
        sendValidationError(res, req.path, details);
        return;
      }

      const teacher =
        req.currentUser!.role === 'TEACHER'
          ? findTeacherForCurrentUser(req.currentUser!)
          : undefined;

      if (req.currentUser!.role === 'TEACHER') {
        const assigned =
          teacher &&
          (db.classroomSubjects.some(
            (cs) => cs.classroomId === cid && cs.teacherId === teacher.id,
          ) ||
            classroom!.homeroomTeacherId === teacher.id);
        if (!assigned) {
          res.status(403).json({
            status: 403,
            error: 'Forbidden',
            message: 'You can only share study materials with classes you teach.',
          });
          return;
        }
      }

      const material = {
        id: store.nextId(),
        classroomId: cid,
        subjectId: subjectId ? Number(subjectId) : undefined,
        teacherId: teacher?.id ?? 0,
        teacherName: teacher?.fullName ?? req.currentUser!.fullName,
        title: title.trim(),
        description: String(description || '').trim(),
        resourceType: (['PDF', 'LINK', 'DOCUMENT'].includes(resourceType)
          ? resourceType
          : 'LINK') as 'PDF' | 'LINK' | 'DOCUMENT',
        resourceUrl: resourceUrl.trim(),
        publishedDate: new Date().toISOString().slice(0, 10),
      };
      db.studyMaterials.unshift(material);
      recordAudit(
        req.currentUser,
        'STUDY_MATERIAL_ADDED',
        'StudyMaterial',
        material.id,
        `Published "${material.title}" to ${classroom!.name}`,
      );
      store.commit();
      res.status(201).json(material);
    },
  );

  router.delete(
    '/materials/:id',
    requireAuth,
    requireRole('ADMIN', 'TEACHER'),
    (req: AuthenticatedRequest, res) => {
      const id = Number(req.params.id);
      const db = store.getState();
      const idx = db.studyMaterials.findIndex((m) => m.id === id);
      if (idx === -1) {
        sendNotFound(res, req.path, 'Study material not found');
        return;
      }
      const item = db.studyMaterials[idx];
      if (req.currentUser!.role === 'TEACHER') {
        const teacher = findTeacherForCurrentUser(req.currentUser!);
        if (!teacher || item.teacherId !== teacher.id) {
          res.status(403).json({
            status: 403,
            error: 'Forbidden',
            message: 'You can only delete materials you published.',
          });
          return;
        }
      }
      db.studyMaterials.splice(idx, 1);
      store.commit();
      res.json({message: 'Study material removed'});
    },
  );

  // ========================
  // STUDENT OFFICIAL REPORT CARD
  // ========================
  router.get(
    '/student/me/report-card',
    requireAuth,
    requireRole('STUDENT'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      const student = findStudentForCurrentUser(req.currentUser!);
      if (!student) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'Student profile not found.',
        });
        return;
      }

      const termFilter =
        typeof req.query.term === 'string' && req.query.term.trim()
          ? req.query.term.trim()
          : 'ALL';
      const monthFilter =
        typeof req.query.month === 'string' && req.query.month.trim()
          ? req.query.month.trim()
          : '';

      const enrollments = db.studentClasses.filter(
        (sc) => sc.studentId === student.id && (sc.status === 'ENROLLED' || sc.status === 'COMPLETED'),
      );
      const primaryEnroll = enrollments.find((e) => e.status === 'ENROLLED') || enrollments[0];
      const classroom = primaryEnroll
        ? db.classrooms.find((c) => c.id === primaryEnroll.classroomId)
        : undefined;
      const homeroomTeacher = classroom?.homeroomTeacherId
        ? db.teachers.find((t) => t.id === classroom.homeroomTeacherId)
        : undefined;

      const filterGradesForStudent = (sid: number, cid: number) =>
        db.grades.filter((g) => {
          if (g.studentId !== sid || g.classroomId !== cid) return false;
          if (termFilter !== 'ALL' && g.term.toLowerCase() !== termFilter.toLowerCase()) {
            return false;
          }
          if (monthFilter && !g.gradedDate.startsWith(monthFilter)) {
            return false;
          }
          return true;
        });

      const myGrades = classroom ? filterGradesForStudent(student.id, classroom.id) : [];

      // Group my grades by subject
      const bySubject = new Map<
        number,
        {
          subjectId: number;
          subjectCode: string;
          subjectName: string;
          weight: number;
          maxScore: number;
          passingThreshold: number;
          scores: number[];
          remarks: string[];
          competencyRating?: string;
          conductRating?: string;
        }
      >();

      for (const g of myGrades) {
        const subj = db.subjects.find((s) => s.id === g.subjectId);
        if (!bySubject.has(g.subjectId)) {
          bySubject.set(g.subjectId, {
            subjectId: g.subjectId,
            subjectCode: subj?.code ?? '',
            subjectName: subj?.name ?? `Subject #${g.subjectId}`,
            weight: subj?.weight ?? 1,
            maxScore: subj?.maxScore ?? 100,
            passingThreshold: subj?.passingThreshold ?? 50,
            scores: [],
            remarks: [],
            competencyRating: g.competencyRating,
            conductRating: g.conductRating,
          });
        }
        const entry = bySubject.get(g.subjectId)!;
        const pct = g.maxScore > 0 ? (g.score / g.maxScore) * 100 : g.score;
        entry.scores.push(pct);
        if (g.remarks) entry.remarks.push(g.remarks);
        if (g.competencyRating) entry.competencyRating = g.competencyRating;
        if (g.conductRating) entry.conductRating = g.conductRating;
      }

      const subjectRows = Array.from(bySubject.values()).map((item) => {
        const avg =
          item.scores.length > 0
            ? Math.round((item.scores.reduce((a, b) => a + b, 0) / item.scores.length) * 10) / 10
            : 0;
        const letterGrade = computeLetterGrade(avg, 100);
        return {
          subjectId: item.subjectId,
          subjectCode: item.subjectCode,
          subjectName: item.subjectName,
          weight: item.weight,
          average: avg,
          weightedPoints: Math.round(avg * item.weight * 10) / 10,
          letterGrade,
          passed: avg >= item.passingThreshold,
          competencyRating: item.competencyRating || null,
          conductRating: item.conductRating || null,
          teacherRemark: item.remarks[0] || '',
        };
      });

      const summary = computeWeightedSummary(myGrades);

      // Compute class rank among classmates in the same classroom
      let classRank: number | null = null;
      let classSize = 0;
      if (classroom) {
        const classmateIds = db.studentClasses
          .filter((sc) => sc.classroomId === classroom.id && sc.status === 'ENROLLED')
          .map((sc) => sc.studentId);
        classSize = classmateIds.length;
        const averages = classmateIds
          .map((cidStudentId) => {
            const gs = filterGradesForStudent(cidStudentId, classroom.id);
            const sum = computeWeightedSummary(gs);
            return {studentId: cidStudentId, avg: sum.weightedAverage};
          })
          .filter((x): x is {studentId: number; avg: number} => x.avg !== null)
          .sort((a, b) => b.avg - a.avg);

        const myAvg = summary.weightedAverage;
        if (myAvg !== null) {
          const idx = averages.findIndex((x) => x.avg === myAvg);
          if (idx !== -1) classRank = idx + 1;
        }
      }

      // Attendance summary for the same classroom
      const attRows = db.attendance.filter(
        (a) =>
          a.studentId === student.id &&
          (!classroom || a.classroomId === classroom.id) &&
          (!monthFilter || a.date.startsWith(monthFilter)),
      );
      const present = attRows.filter((a) => a.status === 'PRESENT').length;
      const late = attRows.filter((a) => a.status === 'LATE').length;
      const absent = attRows.filter((a) => a.status === 'ABSENT').length;
      const excused = attRows.filter((a) => a.status === 'EXCUSED').length;
      const attTotal = attRows.length;
      const attendanceRate =
        attTotal > 0 ? Math.round(((present + late) / attTotal) * 1000) / 10 : 100;

      const remarkRec = classroom
        ? db.homeroomRemarks.find(
            (r) =>
              r.classroomId === classroom.id &&
              r.studentId === student.id &&
              (termFilter === 'ALL' || r.term.toLowerCase() === termFilter.toLowerCase()),
          )
        : undefined;

      res.json({
        generatedAt: new Date().toISOString(),
        term: termFilter,
        month: monthFilter || null,
        student: {
          id: student.id,
          studentCode: student.studentCode,
          fullName: student.fullName,
          gender: student.gender,
          dateOfBirth: student.dateOfBirth,
          gradeLevel: student.gradeLevel,
          status: student.status,
        },
        classroom: classroom
          ? {
              id: classroom.id,
              name: classroom.name,
              grade: classroom.grade,
              educationLevel: classroom.educationLevel,
              stream: classroom.stream,
              academicYear: classroom.academicYear,
              homeroomTeacherName: homeroomTeacher?.fullName ?? 'Unassigned',
            }
          : null,
        subjects: subjectRows,
        summary: {
          totalScore: summary.totalScore,
          weightedAverage: summary.weightedAverage,
          letterGrade: summary.letterGrade,
          classRank,
          classSize,
        },
        attendance: {
          total: attTotal,
          present,
          late,
          absent,
          excused,
          attendanceRate,
        },
        homeroomFeedback: remarkRec
          ? {
              conduct: remarkRec.conduct,
              remark: remarkRec.remark,
              updatedByName: remarkRec.updatedByName,
              updatedAt: remarkRec.updatedAt,
            }
          : null,
      });
    },
  );

  // ========================
  // ADMIN AUDIT LOGS
  // ========================
  router.get('/admin/audit-logs', requireAuth, requireRole('ADMIN'), (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const action = typeof req.query.action === 'string' ? req.query.action.trim().toUpperCase() : '';
    let logs = store.getState().auditLogs;
    if (action) logs = logs.filter((l) => l.action === action);
    if (search) {
      logs = logs.filter(
        (l) =>
          l.actorName.toLowerCase().includes(search) ||
          l.action.toLowerCase().includes(search) ||
          l.details.toLowerCase().includes(search) ||
          l.entityType.toLowerCase().includes(search),
      );
    }
    res.json(paginateAndSort(logs as unknown as Record<string, unknown>[], req));
  });
}

// Re-export helpers so routes.ts can stay DRY
export {inferEducationLevel, inferStreamFromName};
export type {AcademicStream};
