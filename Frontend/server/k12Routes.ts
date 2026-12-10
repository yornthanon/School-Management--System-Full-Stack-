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
    const actorRole = typeof req.query.actorRole === 'string' ? req.query.actorRole.trim().toUpperCase() : '';
    let logs = store.getState().auditLogs;
    if (action) logs = logs.filter((l) => l.action === action);
    if (actorRole) logs = logs.filter((l) => l.actorRole === actorRole);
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

  // ========================
  // PARENTS DIRECTORY
  // ========================
  const enrichParent = (p: (typeof store)['getState'] extends () => infer S ? S extends {parents: (infer P)[]} ? P : never : never) => {
    const db = store.getState();
    const linked = db.students.filter((s) => !s.deletedAt && (p.studentIds || []).includes(s.id));
    return {
      ...p,
      studentNames: linked.map((s) => `${s.fullName} (G${s.gradeLevel})`),
      students: linked,
    };
  };

  router.get('/parents', requireAuth, requireRole('ADMIN'), (req, res) => {
    const db = store.getState();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const relationship = typeof req.query.relationship === 'string' ? req.query.relationship.trim().toLowerCase() : '';

    let list = db.parents.map(enrichParent);
    if (relationship) {
      list = list.filter((p) => p.relationship.toLowerCase() === relationship);
    }
    if (search) {
      list = list.filter(
        (p) =>
          p.fullName.toLowerCase().includes(search) ||
          p.username.toLowerCase().includes(search) ||
          p.email.toLowerCase().includes(search) ||
          p.phone.toLowerCase().includes(search) ||
          p.studentNames.some((n) => n.toLowerCase().includes(search)),
      );
    }
    res.json(paginateAndSort(list as unknown as Record<string, unknown>[], req));
  });

  router.post('/parents', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const {fullName, username, email, phone, relationship, studentIds} = req.body ?? {};
    const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim() : '';
    const details: Record<string, string> = {};
    if (!cleanName) details.fullName = 'Full name is required';
    if (!cleanEmail) details.email = 'Email is required';
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const db = store.getState();
    const generatedUsername =
      (typeof username === 'string' && username.trim()) ||
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '') ||
      `parent.${Date.now()}`;

    const created = {
      id: store.nextId(),
      username: generatedUsername,
      fullName: cleanName,
      email: cleanEmail,
      phone: typeof phone === 'string' ? phone.trim() : '',
      relationship: typeof relationship === 'string' && relationship.trim() ? relationship.trim() : 'Parent',
      studentIds: Array.isArray(studentIds) ? studentIds.map(Number).filter(Number.isFinite) : [],
      createdAt: new Date().toISOString(),
    };
    db.parents.unshift(created);
    recordAudit(req.currentUser, 'PARENT_CREATED', 'Parent', created.id, `Added parent ${created.fullName}`);
    store.commit();
    res.status(201).json(enrichParent(created));
  });

  router.put('/parents/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const record = db.parents.find((p) => p.id === id);
    if (!record) {
      sendNotFound(res, req.path, 'Parent record not found');
      return;
    }
    const {fullName, username, email, phone, relationship, studentIds} = req.body ?? {};
    if (typeof fullName === 'string' && fullName.trim()) record.fullName = fullName.trim();
    if (typeof username === 'string' && username.trim()) record.username = username.trim();
    if (typeof email === 'string' && email.trim()) record.email = email.trim();
    if (typeof phone === 'string') record.phone = phone.trim();
    if (typeof relationship === 'string' && relationship.trim()) record.relationship = relationship.trim();
    if (Array.isArray(studentIds)) record.studentIds = studentIds.map(Number).filter(Number.isFinite);
    recordAudit(req.currentUser, 'PARENT_UPDATED', 'Parent', record.id, `Updated parent ${record.fullName}`);
    store.commit();
    res.json(enrichParent(record));
  });

  router.delete('/parents/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.parents.findIndex((p) => p.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Parent record not found');
      return;
    }
    const removed = db.parents[idx];
    db.parents.splice(idx, 1);
    recordAudit(req.currentUser, 'PARENT_DELETED', 'Parent', id, `Removed parent ${removed.fullName}`);
    store.commit();
    res.json({message: 'Parent removed'});
  });

  // ========================
  // ADMISSION APPLICATIONS
  // ========================
  router.get('/applications', requireAuth, requireRole('ADMIN'), (req, res) => {
    const db = store.getState();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const targetGrade = typeof req.query.targetGrade === 'string' ? req.query.targetGrade.trim() : '';

    let list = [...db.applications];
    if (status) list = list.filter((a) => a.status === status);
    if (targetGrade) list = list.filter((a) => a.targetGrade === targetGrade);
    if (search) {
      list = list.filter(
        (a) =>
          a.applicationCode.toLowerCase().includes(search) ||
          a.applicantName.toLowerCase().includes(search) ||
          a.email.toLowerCase().includes(search) ||
          a.previousSchool.toLowerCase().includes(search) ||
          a.guardianName.toLowerCase().includes(search),
      );
    }
    res.json(paginateAndSort(list as unknown as Record<string, unknown>[], req));
  });

  router.post('/applications', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const {
      applicantName,
      email,
      phone,
      gender,
      dateOfBirth,
      targetGrade,
      previousSchool,
      guardianName,
      guardianPhone,
      notes,
    } = req.body ?? {};
    const cleanName = typeof applicantName === 'string' ? applicantName.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim() : '';
    const details: Record<string, string> = {};
    if (!cleanName) details.applicantName = 'Applicant name is required';
    if (!cleanEmail) details.email = 'Email is required';
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const db = store.getState();
    const nextNum = db.applications.length + 1;
    const created = {
      id: store.nextId(),
      applicationCode: `APP-2026-${String(nextNum).padStart(3, '0')}`,
      applicantName: cleanName,
      email: cleanEmail,
      phone: typeof phone === 'string' ? phone.trim() : '',
      gender: (gender === 'MALE' ? 'MALE' : 'FEMALE') as Gender,
      dateOfBirth: typeof dateOfBirth === 'string' && dateOfBirth ? dateOfBirth : '2013-01-01',
      targetGrade: typeof targetGrade === 'string' && targetGrade ? targetGrade : '7',
      previousSchool: typeof previousSchool === 'string' ? previousSchool.trim() : '',
      guardianName: typeof guardianName === 'string' ? guardianName.trim() : '',
      guardianPhone: typeof guardianPhone === 'string' ? guardianPhone.trim() : '',
      submittedDate: new Date().toISOString().slice(0, 10),
      status: 'PENDING' as const,
      notes: typeof notes === 'string' ? notes.trim() : '',
    };
    db.applications.unshift(created);
    recordAudit(req.currentUser, 'APPLICATION_CREATED', 'Application', created.id, `Created application ${created.applicationCode} for ${created.applicantName}`);
    store.commit();
    res.status(201).json(created);
  });

  router.put('/applications/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const app = db.applications.find((a) => a.id === id);
    if (!app) {
      sendNotFound(res, req.path, 'Application not found');
      return;
    }
    const {status, notes, enrollOnApprove} = req.body ?? {};
    const validStatuses = ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED'];
    if (typeof status === 'string' && validStatuses.includes(status.toUpperCase())) {
      app.status = status.toUpperCase() as typeof app.status;
    }
    if (typeof notes === 'string') app.notes = notes;

    if (app.status === 'APPROVED' && enrollOnApprove) {
      const exists = db.students.some(
        (s) => !s.deletedAt && s.email.toLowerCase() === app.email.toLowerCase(),
      );
      if (!exists) {
        const studentNum = db.students.length + 125;
        const username = app.applicantName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || `student.${studentNum}`;
        const newStudent = {
          id: store.nextId(),
          studentCode: `S${studentNum}`,
          username,
          fullName: app.applicantName,
          email: app.email,
          gender: app.gender,
          gradeLevel: app.targetGrade,
          guardianName: app.guardianName || 'Guardian',
          guardianPhone: app.guardianPhone || app.phone || '',
          dateOfBirth: app.dateOfBirth,
          previousSchool: app.previousSchool,
          admissionDate: new Date().toISOString().slice(0, 10),
          status: 'ACTIVE' as StudentStatus,
          avatarIndex: app.gender === 'FEMALE' ? 3 : 2,
          deletedAt: null,
          createdAt: new Date().toISOString(),
        };
        db.students.unshift(newStudent);
        recordAudit(
          req.currentUser,
          'APPLICATION_ENROLLED',
          'Student',
          newStudent.id,
          `Approved ${app.applicationCode} and created student ${newStudent.fullName} (${newStudent.studentCode})`,
        );
      }
    }

    recordAudit(req.currentUser, 'APPLICATION_UPDATED', 'Application', app.id, `Updated ${app.applicationCode} -> ${app.status}`);
    store.commit();
    res.json(app);
  });

  router.delete('/applications/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.applications.findIndex((a) => a.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Application not found');
      return;
    }
    const removed = db.applications[idx];
    db.applications.splice(idx, 1);
    recordAudit(req.currentUser, 'APPLICATION_DELETED', 'Application', id, `Removed application ${removed.applicationCode}`);
    store.commit();
    res.json({message: 'Application removed'});
  });

  // ========================
  // EXAMINATIONS SCHEDULE
  // ========================
  const enrichExam = (exam: (typeof store)['getState'] extends () => infer S ? S extends {exams: (infer E)[]} ? E : never : never) => {
    const db = store.getState();
    const subj = db.subjects.find((s) => s.id === exam.subjectId);
    return {
      ...exam,
      subjectName: subj?.name ?? `Subject #${exam.subjectId}`,
      subjectCode: subj?.code ?? '',
    };
  };

  router.get('/exams', requireAuth, (req, res) => {
    const db = store.getState();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const gradeLevel = typeof req.query.gradeLevel === 'string' ? req.query.gradeLevel.trim() : '';
    const examType = typeof req.query.examType === 'string' ? req.query.examType.trim().toUpperCase() : '';
    const termId = req.query.termId ? Number(req.query.termId) : undefined;

    let list = db.exams.map(enrichExam);
    if (gradeLevel) list = list.filter((e) => e.gradeLevel === gradeLevel);
    if (examType) list = list.filter((e) => e.examType === examType);
    if (termId) list = list.filter((e) => e.termId === termId);
    if (search) {
      list = list.filter(
        (e) =>
          e.examName.toLowerCase().includes(search) ||
          e.subjectName.toLowerCase().includes(search) ||
          e.subjectCode.toLowerCase().includes(search) ||
          e.roomNumber.toLowerCase().includes(search) ||
          `grade ${e.gradeLevel}`.includes(search),
      );
    }
    res.json(paginateAndSort(list as unknown as Record<string, unknown>[], req));
  });

  router.post('/exams', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const {
      termId,
      termName,
      gradeLevel,
      subjectId,
      examName,
      examType,
      examDate,
      startTime,
      durationMinutes,
      roomNumber,
      maxScore,
      isActive,
    } = req.body ?? {};
    const db = store.getState();
    const cleanName = typeof examName === 'string' ? examName.trim() : '';
    const subId = Number(subjectId);
    const details: Record<string, string> = {};
    if (!cleanName) details.examName = 'Exam name is required';
    if (!db.subjects.some((s) => s.id === subId)) details.subjectId = 'Valid subject is required';
    if (!gradeLevel) details.gradeLevel = 'Grade level is required';
    if (!examDate) details.examDate = 'Exam date is required';
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const tId = Number(termId) || 1;
    const period = db.gradingPeriods.find((p) => p.id === tId);
    const created = {
      id: store.nextId(),
      termId: tId,
      termName: typeof termName === 'string' && termName ? termName : period?.name || 'Semester 1',
      gradeLevel: String(gradeLevel),
      subjectId: subId,
      examName: cleanName,
      examType: (examType || 'MIDTERM') as typeof db.exams[number]['examType'],
      examDate: String(examDate),
      startTime: typeof startTime === 'string' && startTime ? startTime : '08:00',
      durationMinutes: Number(durationMinutes) || 90,
      roomNumber: typeof roomNumber === 'string' && roomNumber ? roomNumber : 'Room 101',
      maxScore: Number(maxScore) || 100,
      isActive: isActive !== false,
      createdAt: new Date().toISOString(),
    };
    db.exams.unshift(created);
    recordAudit(req.currentUser, 'EXAM_CREATED', 'Exam', created.id, `Scheduled exam ${created.examName} (Grade ${created.gradeLevel})`);
    store.commit();
    res.status(201).json(enrichExam(created));
  });

  router.put('/exams/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const exam = db.exams.find((e) => e.id === id);
    if (!exam) {
      sendNotFound(res, req.path, 'Exam not found');
      return;
    }
    const {
      termId,
      termName,
      gradeLevel,
      subjectId,
      examName,
      examType,
      examDate,
      startTime,
      durationMinutes,
      roomNumber,
      maxScore,
      isActive,
    } = req.body ?? {};
    if (termId !== undefined) exam.termId = Number(termId);
    if (typeof termName === 'string' && termName) exam.termName = termName;
    if (gradeLevel !== undefined) exam.gradeLevel = String(gradeLevel);
    if (subjectId !== undefined) exam.subjectId = Number(subjectId);
    if (typeof examName === 'string' && examName.trim()) exam.examName = examName.trim();
    if (examType) exam.examType = examType;
    if (examDate) exam.examDate = String(examDate);
    if (startTime) exam.startTime = String(startTime);
    if (durationMinutes !== undefined) exam.durationMinutes = Number(durationMinutes);
    if (roomNumber !== undefined) exam.roomNumber = String(roomNumber);
    if (maxScore !== undefined) exam.maxScore = Number(maxScore);
    if (isActive !== undefined) exam.isActive = Boolean(isActive);
    recordAudit(req.currentUser, 'EXAM_UPDATED', 'Exam', exam.id, `Updated exam ${exam.examName}`);
    store.commit();
    res.json(enrichExam(exam));
  });

  router.delete('/exams/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.exams.findIndex((e) => e.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Exam not found');
      return;
    }
    const removed = db.exams[idx];
    db.exams.splice(idx, 1);
    recordAudit(req.currentUser, 'EXAM_DELETED', 'Exam', id, `Removed exam ${removed.examName}`);
    store.commit();
    res.json({message: 'Exam deleted'});
  });

  // ========================
  // DESIGNATION (TOP 1–5 HONOR ROLL & RANKINGS)
  // ========================
  router.get('/designation/top-students', requireAuth, (req, res) => {
    const db = store.getState();
    const termFilter = typeof req.query.term === 'string' ? req.query.term.trim() : 'ALL';
    const gradeFilter = typeof req.query.grade === 'string' ? req.query.grade.trim() : '';
    const levelFilter = typeof req.query.level === 'string' ? req.query.level.trim().toUpperCase() : '';
    const activeStudents = db.students.filter((s) => !s.deletedAt && s.status === 'ACTIVE');

    const rankedAll = activeStudents
      .map((student) => {
        const enrollment = db.studentClasses.find(
          (sc) => sc.studentId === student.id && sc.status === 'ENROLLED',
        );
        const classroom = enrollment
          ? db.classrooms.find((c) => c.id === enrollment.classroomId)
          : undefined;
        const studentGrades = db.grades.filter(
          (g) =>
            g.studentId === student.id &&
            (termFilter === 'ALL' || !termFilter || g.term.toLowerCase() === termFilter.toLowerCase()),
        );
        const summary = computeWeightedSummary(studentGrades);
        const attRows = db.attendance.filter((a) => a.studentId === student.id);
        const attOk = attRows.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
        const attendanceRate =
          attRows.length > 0 ? Math.round((attOk / attRows.length) * 1000) / 10 : 96;

        // Provide deterministic academic score fallback for students without explicit grade records yet
        const fallbackAvg = Math.round((78 + ((student.id * 7) % 19)) * 10) / 10;
        const averageScore = summary.weightedAverage ?? fallbackAvg;
        const letterGrade =
          summary.weightedAverage !== null
            ? summary.letterGrade
            : computeLetterGrade(averageScore, 100);

        return {
          rank: 0,
          studentId: student.id,
          studentCode: student.studentCode,
          fullName: student.fullName,
          gradeLevel: student.gradeLevel,
          educationLevel: inferEducationLevel(student.gradeLevel),
          classroomName: classroom?.name ?? `Grade ${student.gradeLevel}`,
          averageScore,
          letterGrade,
          attendanceRate,
          subjectCount: studentGrades.length || 3,
        };
      })
      .sort((a, b) => b.averageScore - a.averageScore || b.attendanceRate - a.attendanceRate)
      .map((item, idx) => ({...item, rank: idx + 1}));

    const top5For = (items: typeof rankedAll) =>
      items
        .slice(0, 5)
        .map((item, idx) => ({...item, rank: idx + 1}));

    const byGrade: Record<string, typeof rankedAll> = {};
    for (let g = 1; g <= 12; g++) {
      const key = String(g);
      byGrade[key] = top5For(rankedAll.filter((s) => s.gradeLevel === key));
    }

    let honorRoll = rankedAll;
    if (levelFilter) {
      honorRoll = honorRoll.filter((s) => s.educationLevel === levelFilter);
    }
    if (gradeFilter) {
      honorRoll = honorRoll.filter((s) => s.gradeLevel === gradeFilter);
    }
    honorRoll = honorRoll.map((item, idx) => ({...item, rank: idx + 1}));

    const topAttendance5 = [...rankedAll]
      .sort((a, b) => b.attendanceRate - a.attendanceRate || b.averageScore - a.averageScore)
      .slice(0, 5)
      .map((item, idx) => ({...item, rank: idx + 1}));

    res.json({
      term: termFilter || 'ALL',
      academicYear: getActiveAcademicYearName(),
      availableGrades: Array.from(new Set(rankedAll.map((s) => s.gradeLevel))).sort(
        (a, b) => Number(a) - Number(b),
      ),
      overallTop5: top5For(rankedAll),
      byLevel: {
        PRIMARY: top5For(rankedAll.filter((s) => s.educationLevel === 'PRIMARY')),
        LOWER_SECONDARY: top5For(rankedAll.filter((s) => s.educationLevel === 'LOWER_SECONDARY')),
        UPPER_SECONDARY: top5For(rankedAll.filter((s) => s.educationLevel === 'UPPER_SECONDARY')),
      },
      byGrade,
      topAttendance5,
      honorRoll,
    });
  });

  // ========================
  // ACCOUNTS & FEE LEDGER
  // ========================
  router.get('/accounts', requireAuth, requireRole('ADMIN'), (req, res) => {
    const db = store.getState();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim().toUpperCase() : '';

    let list = db.accounts.map((acc) => {
      const stu = db.students.find((s) => s.id === acc.studentId);
      return {
        ...acc,
        studentName: stu?.fullName ?? `Student #${acc.studentId}`,
        studentCode: stu?.studentCode ?? '',
      };
    });
    if (status) list = list.filter((a) => a.status === status);
    if (category) list = list.filter((a) => a.category === category);
    if (search) {
      list = list.filter(
        (a) =>
          a.invoiceCode.toLowerCase().includes(search) ||
          a.title.toLowerCase().includes(search) ||
          a.studentName.toLowerCase().includes(search),
      );
    }

    const totalBilled = db.accounts.reduce((sum, a) => sum + a.amount, 0);
    const totalCollected = db.accounts.reduce((sum, a) => sum + a.paidAmount, 0);
    const summary = {
      totalBilled,
      totalCollected,
      totalPending: Math.max(0, totalBilled - totalCollected),
      overdueCount: db.accounts.filter((a) => a.status === 'OVERDUE').length,
    };

    const paged = paginateAndSort(list as unknown as Record<string, unknown>[], req);
    res.json({...paged, summary});
  });
}

// Re-export helpers so routes.ts can stay DRY
export {inferEducationLevel, inferStreamFromName};
export type {AcademicStream};

