import {Router} from 'express';
import {
  type AuthenticatedRequest,
  clearSessionCookie,
  extractTokenAndUser,
  hashPassword,
  requireAuth,
  requireRole,
  setSessionCookie,
  signJwt,
  verifyPassword,
} from './auth.ts';
import {paginateAndSort, sendNotFound, sendValidationError} from './pagination.ts';
import {computeLetterGrade, inferEducationLevel, inferStreamFromName, sanitizeUser, store} from './store.ts';
import {checkPeriodLock, recordAudit} from './audit.ts';
import {registerK12Routes} from './k12Routes.ts';
import type {
  AcademicStream,
  AttendanceStatus,
  EducationLevel,
  Gender,
  Role,
  StudentStatus,
} from './types.ts';

const VALID_ROLES: Role[] = ['ADMIN', 'TEACHER', 'STUDENT'];
const VALID_ATTENDANCE: AttendanceStatus[] = ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'];
const VALID_STUDENT_STATUSES: StudentStatus[] = [
  'ACTIVE',
  'INACTIVE',
  'SUSPENDED',
  'TRANSFERRED',
  'DROPPED',
  'GRADUATED',
];

function findStudentForUser(user: {id: number; username: string; email: string}) {
  const db = store.getState();
  return db.students.find(
    (s) =>
      !s.deletedAt &&
      (s.userId === user.id ||
        s.username.toLowerCase() === user.username.toLowerCase() ||
        s.email.toLowerCase() === user.email.toLowerCase()),
  );
}

function findTeacherForUser(user: {id: number; username: string; email: string}) {
  const db = store.getState();
  return db.teachers.find(
    (t) =>
      !t.deletedAt &&
      (t.userId === user.id ||
        t.username.toLowerCase() === user.username.toLowerCase() ||
        t.email.toLowerCase() === user.email.toLowerCase()),
  );
}

function findParentForUser(user: {id: number; username: string; email: string}) {
  const db = store.getState();
  return db.parents.find(
    (p) =>
      p.userId === user.id ||
      p.username.toLowerCase() === user.username.toLowerCase() ||
      p.email.toLowerCase() === user.email.toLowerCase(),
  );
}

export function createApiRouter(): Router {
  const router = Router();

  // ========================
  // AUTHENTICATION
  // ========================
  router.get('/auth/bootstrap-status', (_req, res) => {
    const db = store.getState();
    const hasAdmin = db.users.some((u) => u.role === 'ADMIN' && u.active);
    res.json({needsAdminSetup: !hasAdmin});
  });

  router.post('/auth/setup-admin', (req, res) => {
    const db = store.getState();
    const hasAdmin = db.users.some((u) => u.role === 'ADMIN' && u.active);
    if (hasAdmin) {
      res.status(403).json({
        status: 403,
        error: 'Forbidden',
        message: 'Initial administrator setup has already been completed.',
        path: req.path,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const {username, email, password, fullName} = req.body ?? {};
    const details: Record<string, string> = {};
    if (!fullName || typeof fullName !== 'string' || !fullName.trim()) {
      details.fullName = 'Full name is required';
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      details.email = 'Valid email address is required';
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      details.password = 'Password must be at least 6 characters';
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername =
      typeof username === 'string' && username.trim()
        ? username.trim().toLowerCase()
        : cleanEmail.split('@')[0];

    const newUser = {
      id: store.nextId(),
      username: cleanUsername,
      fullName: fullName.trim(),
      email: cleanEmail,
      role: 'ADMIN' as Role,
      passwordHash: hashPassword(password),
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    store.commit();

    const token = signJwt(newUser);
    setSessionCookie(res, token);
    res.status(201).json({token, user: sanitizeUser(newUser)});
  });

  router.post('/auth/login', (req, res) => {
    const rawIdentifier = req.body?.username ?? req.body?.email;
    const password = req.body?.password;
    if (!rawIdentifier || !password || typeof rawIdentifier !== 'string' || typeof password !== 'string') {
      res.status(401).json({message: 'Invalid email or username'});
      return;
    }

    const identifier = rawIdentifier.trim().toLowerCase();
    const db = store.getState();
    const user = db.users.find(
      (u) =>
        u.active &&
        (u.email.toLowerCase() === identifier || u.username.toLowerCase() === identifier),
    );

    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({message: 'Invalid email or username'});
      return;
    }

    const token = signJwt(user);
    setSessionCookie(res, token);
    res.json({token, user: sanitizeUser(user)});
  });

  router.post('/auth/register', (req, res) => {
    const {username, email, password, fullName} = req.body ?? {};
    const details: Record<string, string> = {};
    if (!username || typeof username !== 'string' || username.trim().length < 3) {
      details.username = 'Username must be at least 3 characters';
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      details.email = 'Must be a valid email address';
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      details.password = 'Password must be at least 6 characters';
    }
    if (!fullName || typeof fullName !== 'string' || !fullName.trim()) {
      details.fullName = 'Full name must not be blank';
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const db = store.getState();
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();

    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      sendValidationError(res, req.path, {email: 'Email is already registered'});
      return;
    }
    if (db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      sendValidationError(res, req.path, {username: 'Username is already taken'});
      return;
    }

    const newUser = {
      id: store.nextId(),
      username: cleanUsername,
      fullName: fullName.trim(),
      email: cleanEmail,
      role: 'STUDENT' as Role,
      passwordHash: hashPassword(password),
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);

    const existingStudent = db.students.find(
      (s) =>
        !s.deletedAt &&
        (s.email.toLowerCase() === cleanEmail || s.username.toLowerCase() === cleanUsername),
    );
    if (existingStudent) {
      existingStudent.userId = newUser.id;
    } else {
      const studentId = store.nextId();
      db.students.push({
        id: studentId,
        userId: newUser.id,
        studentCode: `S${120 + studentId}`,
        username: cleanUsername,
        fullName: fullName.trim(),
        email: cleanEmail,
        gender: 'MALE',
        gradeLevel: '10',
        guardianName: '',
        guardianPhone: '',
        dateOfBirth: '2010-01-01',
        admissionDate: new Date().toISOString().slice(0, 10),
        status: 'ACTIVE',
        avatarIndex: studentId % 2 === 0 ? 3 : 2,
        deletedAt: null,
        createdAt: new Date().toISOString(),
      });
    }

    store.commit();
    const token = signJwt(newUser);
    setSessionCookie(res, token);
    res.status(201).json({token, user: sanitizeUser(newUser)});
  });

  router.post('/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({message: 'Logged out successfully'});
  });

  router.get('/auth/validate-token', (req, res) => {
    const {user} = extractTokenAndUser(req);
    if (!user) {
      res.status(401).json({valid: false});
      return;
    }
    res.json({valid: true, user});
  });

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json(req.currentUser);
  });

  router.get('/auth/session', (req, res) => {
    const {token, user} = extractTokenAndUser(req);
    if (!user || !token) {
      res.json({authenticated: false, token: null, user: null});
      return;
    }
    res.json({authenticated: true, token, user});
  });

  // ========================
  // USERS
  // ========================
  router.get('/users/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json(req.currentUser);
  });

  router.put('/users/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    const user = db.users.find((u) => u.id === req.currentUser!.id);
    if (!user) {
      sendNotFound(res, req.path, 'User not found');
      return;
    }
    const {fullName, email} = req.body ?? {};
    const details: Record<string, string> = {};
    if (fullName !== undefined && (!fullName || typeof fullName !== 'string' || !fullName.trim())) {
      details.fullName = 'Full name must not be blank';
    }
    if (email !== undefined && (!email || typeof email !== 'string' || !email.includes('@'))) {
      details.email = 'Valid email is required';
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    if (fullName) user.fullName = fullName.trim();
    if (email) {
      const cleanEmail = email.trim().toLowerCase();
      if (db.users.some((u) => u.id !== user.id && u.email.toLowerCase() === cleanEmail)) {
        sendValidationError(res, req.path, {email: 'Email is already in use'});
        return;
      }
      user.email = cleanEmail;
    }
    if (user.role === 'TEACHER') {
      const teacher = findTeacherForUser(user);
      if (teacher) {
        teacher.fullName = user.fullName;
        teacher.email = user.email;
      }
    }
    if (user.role === 'STUDENT') {
      const student = findStudentForUser(user);
      if (student) {
        student.fullName = user.fullName;
        student.email = user.email;
      }
    }
    store.commit();
    res.json(sanitizeUser(user));
  });

  router.put('/users/me/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    const user = db.users.find((u) => u.id === req.currentUser!.id);
    if (!user) {
      sendNotFound(res, req.path, 'User not found');
      return;
    }
    const {currentPassword, newPassword} = req.body ?? {};
    const details: Record<string, string> = {};
    if (!currentPassword || !verifyPassword(String(currentPassword), user.passwordHash)) {
      details.currentPassword = 'Current password is incorrect';
    }
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      details.newPassword = 'New password must be at least 6 characters';
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    store.commit();
    res.json({message: 'Password updated successfully'});
  });

  router.delete('/users/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    const idx = db.users.findIndex((u) => u.id === req.currentUser!.id);
    if (idx !== -1) {
      db.users.splice(idx, 1);
      store.commit();
    }
    clearSessionCookie(res);
    res.json({message: 'Account deleted'});
  });

  router.get('/users', requireAuth, requireRole('ADMIN'), (req, res) => {
    const db = store.getState();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const roleFilter = typeof req.query.role === 'string' ? req.query.role.trim().toUpperCase() : '';

    const filtered = db.users
      .filter((u) => {
        if (roleFilter && u.role !== roleFilter) return false;
        if (search) {
          return (
            u.fullName.toLowerCase().includes(search) ||
            u.email.toLowerCase().includes(search) ||
            u.username.toLowerCase().includes(search)
          );
        }
        return true;
      })
      .map(sanitizeUser);

    res.json(paginateAndSort(filtered as unknown as Record<string, unknown>[], req));
  });

  router.post('/users', requireAuth, requireRole('ADMIN'), (req, res) => {
    const {username, fullName, email, password, role} = req.body ?? {};
    const details: Record<string, string> = {};
    if (!username || typeof username !== 'string' || username.trim().length < 3) {
      details.username = 'Username must be at least 3 characters';
    }
    if (!fullName || typeof fullName !== 'string' || !fullName.trim()) {
      details.fullName = 'Full name is required';
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      details.email = 'Valid email is required';
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      details.password = 'Password must be at least 6 characters';
    }
    if (!role || !VALID_ROLES.includes(role)) {
      details.role = 'Role must be ADMIN, TEACHER, or STUDENT';
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const db = store.getState();
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      sendValidationError(res, req.path, {email: 'Email already exists'});
      return;
    }
    if (db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
      sendValidationError(res, req.path, {username: 'Username already exists'});
      return;
    }

    const newUser = {
      id: store.nextId(),
      username: cleanUsername,
      fullName: fullName.trim(),
      email: cleanEmail,
      role: role as Role,
      passwordHash: hashPassword(password),
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);

    // Link or create role profile record
    if (role === 'STUDENT') {
      const existing = db.students.find((s) => !s.deletedAt && s.email.toLowerCase() === cleanEmail);
      if (existing) existing.userId = newUser.id;
      else {
        const sid = store.nextId();
        db.students.push({
          id: sid,
          userId: newUser.id,
          studentCode: `S${120 + sid}`,
          username: cleanUsername,
          fullName: fullName.trim(),
          email: cleanEmail,
          gender: 'MALE',
          gradeLevel: '10',
          guardianName: '',
          guardianPhone: '',
          dateOfBirth: '2010-01-01',
          admissionDate: new Date().toISOString().slice(0, 10),
          status: 'ACTIVE',
          avatarIndex: sid % 2 === 0 ? 3 : 2,
          deletedAt: null,
          createdAt: new Date().toISOString(),
        });
      }
    } else if (role === 'TEACHER') {
      const existing = db.teachers.find((t) => !t.deletedAt && t.email.toLowerCase() === cleanEmail);
      if (existing) existing.userId = newUser.id;
      else {
        const tid = store.nextId();
        db.teachers.push({
          id: tid,
          userId: newUser.id,
          teacherCode: `T-${100 + tid}`,
          username: cleanUsername,
          fullName: fullName.trim(),
          email: cleanEmail,
          subject: 'General Studies',
          department: 'Academic',
          qualifications: 'B.Ed.',
          specialization: 'General Studies',
          phone: '',
          hireDate: new Date().toISOString().slice(0, 10),
          status: 'ACTIVE',
          avatarIndex: 1,
          deletedAt: null,
          createdAt: new Date().toISOString(),
        });
      }
    }

    store.commit();
    res.status(201).json(sanitizeUser(newUser));
  });

  router.get('/users/username/:username', requireAuth, requireRole('ADMIN'), (req, res) => {
    const user = store
      .getState()
      .users.find((u) => u.username.toLowerCase() === req.params.username.toLowerCase());
    if (!user) {
      sendNotFound(res, req.path, 'User not found');
      return;
    }
    res.json(sanitizeUser(user));
  });

  router.get('/users/email/:email', requireAuth, requireRole('ADMIN'), (req, res) => {
    const user = store
      .getState()
      .users.find((u) => u.email.toLowerCase() === req.params.email.toLowerCase());
    if (!user) {
      sendNotFound(res, req.path, 'User not found');
      return;
    }
    res.json(sanitizeUser(user));
  });

  router.get('/users/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    if (req.currentUser!.role !== 'ADMIN' && req.currentUser!.id !== id) {
      res.status(403).json({status: 403, error: 'Forbidden', message: 'Access denied'});
      return;
    }
    const user = store.getState().users.find((u) => u.id === id);
    if (!user) {
      sendNotFound(res, req.path, 'User not found');
      return;
    }
    res.json(sanitizeUser(user));
  });

  router.put('/users/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const user = db.users.find((u) => u.id === id);
    if (!user) {
      sendNotFound(res, req.path, 'User not found');
      return;
    }
    const {fullName, email, role, active} = req.body ?? {};
    const prevActive = user.active;
    if (fullName !== undefined) user.fullName = String(fullName).trim();
    if (email !== undefined) user.email = String(email).trim().toLowerCase();
    if (role !== undefined && VALID_ROLES.includes(role)) user.role = role;
    if (typeof active === 'boolean') user.active = active;
    if (typeof active === 'boolean' && active !== prevActive) {
      recordAudit(
        req.currentUser,
        'USER_STATUS_CHANGED',
        'User',
        user.id,
        `${user.username} (${user.role}) marked ${active ? 'ACTIVE' : 'DEACTIVATED'}`,
      );
    }
    store.commit();
    res.json(sanitizeUser(user));
  });

  router.put('/users/:id/change-password', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const newPassword =
      typeof req.query.newPassword === 'string'
        ? req.query.newPassword
        : req.body?.newPassword;
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      sendValidationError(res, req.path, {newPassword: 'Password must be at least 6 characters'});
      return;
    }
    const user = store.getState().users.find((u) => u.id === id);
    if (!user) {
      sendNotFound(res, req.path, 'User not found');
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    store.commit();
    res.json({message: 'Password updated'});
  });

  router.delete('/users/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    if (id === req.currentUser!.id) {
      sendValidationError(res, req.path, {id: 'Cannot delete currently signed-in administrator'});
      return;
    }
    const db = store.getState();
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'User not found');
      return;
    }
    db.users.splice(idx, 1);
    store.commit();
    res.json({message: 'User deleted'});
  });

  // ========================
  // STUDENTS
  // ========================
  router.get('/students/count', requireAuth, (_req, res) => {
    res.json({count: store.getState().students.filter((s) => !s.deletedAt).length});
  });

  router.get('/students/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const student = findStudentForUser(req.currentUser!);
    if (!student) {
      sendNotFound(res, req.path, 'Student profile not found');
      return;
    }
    res.json(student);
  });

  router.get('/students/username/:username', requireAuth, (req, res) => {
    const student = store
      .getState()
      .students.find(
        (s) => !s.deletedAt && s.username.toLowerCase() === req.params.username.toLowerCase(),
      );
    if (!student) {
      sendNotFound(res, req.path, 'Student not found');
      return;
    }
    res.json(student);
  });

  router.get('/students', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    const role = req.currentUser!.role;
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const classroomId = req.query.classroomId ? Number(req.query.classroomId) : null;
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const levelFilter = typeof req.query.level === 'string' ? req.query.level.trim().toUpperCase() : '';
    const includeArchived = req.query.includeDeleted === 'true';

    let list = includeArchived ? db.students : db.students.filter((s) => !s.deletedAt);
    if (role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      list = own ? [own] : [];
    }

    if (classroomId) {
      const enrolledIds = new Set(
        db.studentClasses
          .filter((sc) => sc.classroomId === classroomId && sc.status === 'ENROLLED')
          .map((sc) => sc.studentId),
      );
      list = list.filter((s) => enrolledIds.has(s.id));
    }

    if (statusFilter) {
      list = list.filter((s) => s.status === statusFilter);
    }

    if (levelFilter) {
      list = list.filter((s) => inferEducationLevel(s.gradeLevel) === levelFilter);
    }

    if (search) {
      list = list.filter(
        (s) =>
          s.fullName.toLowerCase().includes(search) ||
          s.email.toLowerCase().includes(search) ||
          s.studentCode.toLowerCase().includes(search) ||
          s.username.toLowerCase().includes(search),
      );
    }

    const enriched = list.map((s) => {
      const enrollment = db.studentClasses.find((sc) => sc.studentId === s.id && sc.status === 'ENROLLED');
      const classroom = enrollment
        ? db.classrooms.find((c) => c.id === enrollment.classroomId)
        : undefined;
      return {
        ...s,
        educationLevel: classroom?.educationLevel || inferEducationLevel(s.gradeLevel),
        classroomId: classroom?.id ?? null,
        classroomName: classroom?.name ?? 'Unassigned',
      };
    });

    res.json(paginateAndSort(enriched as unknown as Record<string, unknown>[], req));
  });

  router.post('/students', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const {
      username,
      fullName,
      email,
      gender,
      gradeLevel,
      guardianName,
      guardianPhone,
      dateOfBirth,
      admissionDate,
      status,
      createLogin,
      password,
    } = req.body ?? {};
    const details: Record<string, string> = {};
    if (!fullName || typeof fullName !== 'string' || !fullName.trim()) {
      details.fullName = 'Full name is required';
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      details.email = 'Valid email is required';
    }
    if (!username || typeof username !== 'string' || username.trim().length < 3) {
      details.username = 'Username must be at least 3 characters';
    }
    if (createLogin && (!password || typeof password !== 'string' || password.length < 6)) {
      details.password = 'Password must be at least 6 characters';
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const db = store.getState();
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();
    if (db.students.some((s) => !s.deletedAt && s.email.toLowerCase() === cleanEmail)) {
      sendValidationError(res, req.path, {email: 'Student email already exists'});
      return;
    }
    if (createLogin) {
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        sendValidationError(res, req.path, {email: 'A user login with this email already exists'});
        return;
      }
      if (db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
        sendValidationError(res, req.path, {username: 'A user login with this username already exists'});
        return;
      }
    }

    let linkedUserId: number | undefined;
    if (createLogin) {
      const userId = store.nextId();
      db.users.push({
        id: userId,
        username: cleanUsername,
        fullName: fullName.trim(),
        email: cleanEmail,
        role: 'STUDENT',
        passwordHash: hashPassword(String(password)),
        active: true,
        createdAt: new Date().toISOString(),
      });
      linkedUserId = userId;
    }

    const cleanGender: Gender =
      String(gender || '').toUpperCase() === 'FEMALE' ? 'FEMALE' : 'MALE';
    const cleanStatus: StudentStatus = VALID_STUDENT_STATUSES.includes(
      String(status || '').toUpperCase() as StudentStatus,
    )
      ? (String(status).toUpperCase() as StudentStatus)
      : 'ACTIVE';

    const id = store.nextId();
    const student = {
      id,
      userId: linkedUserId,
      studentCode: `S${120 + id}`,
      username: cleanUsername,
      fullName: fullName.trim(),
      email: cleanEmail,
      gender: cleanGender,
      gradeLevel: String(gradeLevel || '10'),
      guardianName: String(guardianName || ''),
      guardianPhone: String(guardianPhone || ''),
      dateOfBirth: String(dateOfBirth || '2010-01-01'),
      admissionDate: String(admissionDate || new Date().toISOString().slice(0, 10)),
      status: cleanStatus,
      avatarIndex: cleanGender === 'FEMALE' ? 3 : 2,
      deletedAt: null,
      createdAt: new Date().toISOString(),
    };
    db.students.push(student);
    recordAudit(
      req.currentUser,
      'STUDENT_CREATED',
      'Student',
      student.id,
      `Created student ${student.studentCode} (${student.fullName}) in Grade ${student.gradeLevel}`,
    );
    store.commit();
    res.status(201).json(student);
  });

  router.get('/students/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const student = store.getState().students.find((s) => s.id === id && !s.deletedAt);
    if (!student) {
      sendNotFound(res, req.path, 'Student not found');
      return;
    }
    res.json(student);
  });

  router.put('/students/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const student = db.students.find((s) => s.id === id && !s.deletedAt);
    if (!student) {
      sendNotFound(res, req.path, 'Student not found');
      return;
    }
    const {
      fullName,
      email,
      gender,
      gradeLevel,
      guardianName,
      guardianPhone,
      dateOfBirth,
      admissionDate,
      status,
      createLogin,
      password,
    } = req.body ?? {};
    if (createLogin && !student.userId) {
      if (!password || typeof password !== 'string' || password.length < 6) {
        sendValidationError(res, req.path, {password: 'Password must be at least 6 characters'});
        return;
      }
      const loginEmail = (email ? String(email) : student.email).trim().toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === loginEmail)) {
        sendValidationError(res, req.path, {email: 'A user login with this email already exists'});
        return;
      }
      if (db.users.some((u) => u.username.toLowerCase() === student.username.toLowerCase())) {
        sendValidationError(res, req.path, {
          username: 'A user login with this username already exists',
        });
        return;
      }
      const userId = store.nextId();
      db.users.push({
        id: userId,
        username: student.username,
        fullName: (fullName ? String(fullName) : student.fullName).trim(),
        email: loginEmail,
        role: 'STUDENT',
        passwordHash: hashPassword(String(password)),
        active: true,
        createdAt: new Date().toISOString(),
      });
      student.userId = userId;
    }
    const prevStatus = student.status;
    if (fullName) student.fullName = String(fullName).trim();
    if (email) student.email = String(email).trim().toLowerCase();
    if (gender === 'MALE' || gender === 'FEMALE') {
      student.gender = gender;
      student.avatarIndex = gender === 'FEMALE' ? 3 : 2;
    }
    if (gradeLevel) student.gradeLevel = String(gradeLevel);
    if (guardianName !== undefined) student.guardianName = String(guardianName);
    if (guardianPhone !== undefined) student.guardianPhone = String(guardianPhone);
    if (dateOfBirth) student.dateOfBirth = String(dateOfBirth);
    if (admissionDate) student.admissionDate = String(admissionDate);
    if (status && VALID_STUDENT_STATUSES.includes(String(status).toUpperCase() as StudentStatus)) {
      student.status = String(status).toUpperCase() as StudentStatus;
    }
    if (student.status !== prevStatus) {
      recordAudit(
        req.currentUser,
        'STUDENT_STATUS_CHANGED',
        'Student',
        student.id,
        `${student.studentCode} (${student.fullName}) status changed from ${prevStatus} to ${student.status}`,
      );
    }
    store.commit();
    res.json(student);
  });

  router.put('/students/:id/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const student = store.getState().students.find((s) => s.id === id && !s.deletedAt);
    if (!student) {
      sendNotFound(res, req.path, 'Student not found');
      return;
    }
    if (req.currentUser!.role !== 'ADMIN') {
      const own = findStudentForUser(req.currentUser!);
      if (!own || own.id !== id) {
        res.status(403).json({status: 403, error: 'Forbidden', message: 'Access denied'});
        return;
      }
    }
    const fullName =
      typeof req.query.fullName === 'string' ? req.query.fullName : req.body?.fullName;
    const email = typeof req.query.email === 'string' ? req.query.email : req.body?.email;
    if (fullName) student.fullName = String(fullName).trim();
    if (email) student.email = String(email).trim().toLowerCase();
    store.commit();
    res.json(student);
  });

  router.delete('/students/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const student = db.students.find((s) => s.id === id && !s.deletedAt);
    if (!student) {
      sendNotFound(res, req.path, 'Student not found');
      return;
    }
    // Soft delete preserves historical grades, enrollments, and attendance logs
    student.deletedAt = new Date().toISOString();
    student.status = 'INACTIVE';
    if (student.userId) {
      const linkedUser = db.users.find((u) => u.id === student.userId);
      if (linkedUser) linkedUser.active = false;
    }
    db.studentClasses.forEach((sc) => {
      if (sc.studentId === id && sc.status === 'ENROLLED') {
        sc.status = 'WITHDRAWN';
      }
    });
    recordAudit(
      req.currentUser,
      'STUDENT_SOFT_DELETED',
      'Student',
      student.id,
      `Archived student ${student.studentCode} (${student.fullName}) while preserving historical academic records`,
    );
    store.commit();
    res.json({message: 'Student archived (historical records preserved)'});
  });

  // ========================
  // STUDENT ENROLLMENT / CLASSES
  // ========================
  function enrichEnrollment(sc: {
    id: number;
    studentId: number;
    classroomId: number;
    enrolledDate: string;
    status: string;
  }) {
    const db = store.getState();
    const student = db.students.find((s) => s.id === sc.studentId);
    const classroom = db.classrooms.find((c) => c.id === sc.classroomId);
    return {
      ...sc,
      studentName: student?.fullName ?? 'Unknown Student',
      studentCode: student?.studentCode ?? '',
      classroomName: classroom?.name ?? 'Unknown Classroom',
      grade: classroom?.grade ?? '',
      academicYear: classroom?.academicYear ?? '',
    };
  }

  const listEnrollmentsHandler = (req: import('express').Request, res: import('express').Response) => {
    const db = store.getState();
    const classroomId = req.query.classroomId ? Number(req.query.classroomId) : null;
    const statusFilter =
      typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    let rows = db.studentClasses.map(enrichEnrollment);
    if (classroomId) {
      rows = rows.filter((r) => r.classroomId === classroomId);
    }
    if (statusFilter) {
      rows = rows.filter((r) => r.status === statusFilter);
    }
    if (search) {
      rows = rows.filter(
        (r) =>
          r.studentName.toLowerCase().includes(search) ||
          r.studentCode.toLowerCase().includes(search) ||
          r.classroomName.toLowerCase().includes(search),
      );
    }
    res.json(paginateAndSort(rows as unknown as Record<string, unknown>[], req));
  };

  const createEnrollmentHandler = (req: import('express').Request, res: import('express').Response) => {
    const {studentId, classroomId, enrolledDate} = req.body ?? {};
    const sid = Number(studentId);
    const cid = Number(classroomId);
    const db = store.getState();

    const details: Record<string, string> = {};
    if (!db.students.some((s) => s.id === sid && !s.deletedAt)) {
      details.studentId = 'Valid student is required';
    }
    const classroom = db.classrooms.find((c) => c.id === cid);
    if (!classroom) details.classroomId = 'Valid classroom is required';
    if (
      db.studentClasses.some(
        (sc) => sc.studentId === sid && sc.classroomId === cid && sc.status === 'ENROLLED',
      )
    ) {
      details.classroomId = 'Student is already enrolled in this classroom';
    } else if (classroom) {
      const sameYearConflict = db.studentClasses.find((sc) => {
        if (sc.studentId !== sid || sc.status !== 'ENROLLED') return false;
        const otherRoom = db.classrooms.find((c) => c.id === sc.classroomId);
        return otherRoom?.academicYear === classroom.academicYear;
      });
      if (sameYearConflict) {
        const otherRoom = db.classrooms.find((c) => c.id === sameYearConflict.classroomId);
        details.classroomId = `Student already has an active enrollment in ${otherRoom?.name || 'another class'} for ${classroom.academicYear}`;
      } else {
        const enrolledInRoom = db.studentClasses.filter(
          (sc) => sc.classroomId === cid && sc.status === 'ENROLLED',
        ).length;
        if (enrolledInRoom >= classroom.capacity) {
          details.classroomId = `Classroom ${classroom.name} is at full capacity (${classroom.capacity})`;
        }
      }
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const record = {
      id: store.nextId(),
      studentId: sid,
      classroomId: cid,
      enrolledDate: String(enrolledDate || new Date().toISOString().slice(0, 10)),
      status: 'ENROLLED' as const,
    };
    db.studentClasses.push(record);
    store.commit();
    res.status(201).json(enrichEnrollment(record));
  };

  const deleteEnrollmentHandler = (req: import('express').Request, res: import('express').Response) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.studentClasses.findIndex((sc) => sc.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Enrollment not found');
      return;
    }
    db.studentClasses.splice(idx, 1);
    store.commit();
    res.json({message: 'Enrollment removed'});
  };

  router.get('/student-classes/count', requireAuth, (_req, res) => {
    res.json({count: store.getState().studentClasses.length});
  });

  router.get('/student-classes/check', requireAuth, (req, res) => {
    const studentId = Number(req.query.studentId);
    const classroomId = Number(req.query.classroomId);
    const exists = store
      .getState()
      .studentClasses.some(
        (sc) => sc.studentId === studentId && sc.classroomId === classroomId && sc.status === 'ENROLLED',
      );
    res.json({enrolled: exists});
  });

  router.get('/student-classes/student/:studentId', requireAuth, (req, res) => {
    const studentId = Number(req.params.studentId);
    const rows = store
      .getState()
      .studentClasses.filter((sc) => sc.studentId === studentId)
      .map(enrichEnrollment);
    res.json(rows);
  });

  router.get('/student-classes/classroom/:classroomId', requireAuth, (req, res) => {
    const classroomId = Number(req.params.classroomId);
    const rows = store
      .getState()
      .studentClasses.filter((sc) => sc.classroomId === classroomId)
      .map(enrichEnrollment);
    res.json(rows);
  });

  router.get('/student-classes', requireAuth, listEnrollmentsHandler);

  router.get('/student-classes/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const sc = store.getState().studentClasses.find((item) => item.id === id);
    if (!sc) {
      sendNotFound(res, req.path, 'Enrollment not found');
      return;
    }
    res.json(enrichEnrollment(sc));
  });

  const createBatchEnrollmentHandler = (
    req: import('express').Request,
    res: import('express').Response,
  ) => {
    const {studentIds, classroomId, enrolledDate} = req.body ?? {};
    const cid = Number(classroomId);
    const db = store.getState();
    const classroom = db.classrooms.find((c) => c.id === cid);
    if (!classroom) {
      sendValidationError(res, req.path, {classroomId: 'Valid classroom is required'});
      return;
    }
    const ids = Array.isArray(studentIds)
      ? Array.from(new Set(studentIds.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0)))
      : [];
    if (ids.length === 0) {
      sendValidationError(res, req.path, {studentIds: 'Select at least one student to enroll'});
      return;
    }

    const alreadyEnrolledNames: string[] = [];
    const sameYearNames: string[] = [];
    const validIds: number[] = [];
    for (const sid of ids) {
      const student = db.students.find((s) => s.id === sid && !s.deletedAt);
      if (!student) {
        sendValidationError(res, req.path, {studentIds: 'One or more selected students do not exist'});
        return;
      }
      const exists = db.studentClasses.some(
        (sc) => sc.studentId === sid && sc.classroomId === cid && sc.status === 'ENROLLED',
      );
      if (exists) {
        alreadyEnrolledNames.push(student.fullName);
      } else {
        const sameYearExists = db.studentClasses.some((sc) => {
          if (sc.studentId !== sid || sc.status !== 'ENROLLED') return false;
          const otherRoom = db.classrooms.find((c) => c.id === sc.classroomId);
          return otherRoom?.academicYear === classroom.academicYear;
        });
        if (sameYearExists) {
          sameYearNames.push(student.fullName);
        } else {
          validIds.push(sid);
        }
      }
    }

    if (alreadyEnrolledNames.length > 0) {
      sendValidationError(res, req.path, {
        studentIds: `${alreadyEnrolledNames.join(', ')} already enrolled in ${classroom.name}`,
      });
      return;
    }
    if (sameYearNames.length > 0) {
      sendValidationError(res, req.path, {
        studentIds: `${sameYearNames.join(', ')} already enrolled in another class for ${classroom.academicYear}. Use Move instead.`,
      });
      return;
    }

    const currentInRoom = db.studentClasses.filter(
      (sc) => sc.classroomId === cid && sc.status === 'ENROLLED',
    ).length;
    if (currentInRoom + validIds.length > classroom.capacity) {
      const remaining = Math.max(0, classroom.capacity - currentInRoom);
      sendValidationError(res, req.path, {
        classroomId: `${classroom.name} only has ${remaining} seat(s) left`,
      });
      return;
    }

    const dateStr = String(enrolledDate || new Date().toISOString().slice(0, 10));
    const created = validIds.map((sid) => {
      const record = {
        id: store.nextId(),
        studentId: sid,
        classroomId: cid,
        enrolledDate: dateStr,
        status: 'ENROLLED' as const,
      };
      db.studentClasses.push(record);
      return enrichEnrollment(record);
    });
    store.commit();
    res.status(201).json(created);
  };

  const moveEnrollmentHandler = (
    req: import('express').Request,
    res: import('express').Response,
  ) => {
    const id = Number(req.params.id);
    const targetClassroomId = Number(req.body?.classroomId);
    const db = store.getState();
    const record = db.studentClasses.find((sc) => sc.id === id);
    if (!record) {
      sendNotFound(res, req.path, 'Enrollment not found');
      return;
    }
    const targetClassroom = db.classrooms.find((c) => c.id === targetClassroomId);
    if (!targetClassroom) {
      sendValidationError(res, req.path, {classroomId: 'Select a valid target classroom'});
      return;
    }
    if (record.classroomId === targetClassroomId) {
      sendValidationError(res, req.path, {
        classroomId: 'Student is already enrolled in this classroom',
      });
      return;
    }
    if (
      db.studentClasses.some(
        (sc) =>
          sc.id !== id &&
          sc.studentId === record.studentId &&
          sc.classroomId === targetClassroomId &&
          sc.status === 'ENROLLED',
      )
    ) {
      sendValidationError(res, req.path, {
        classroomId: `Student is already enrolled in ${targetClassroom.name}`,
      });
      return;
    }
    const targetCount = db.studentClasses.filter(
      (sc) => sc.classroomId === targetClassroomId && sc.status === 'ENROLLED',
    ).length;
    if (targetCount >= targetClassroom.capacity) {
      sendValidationError(res, req.path, {
        classroomId: `Classroom ${targetClassroom.name} is at full capacity (${targetClassroom.capacity})`,
      });
      return;
    }

    record.classroomId = targetClassroomId;
    store.commit();
    res.json(enrichEnrollment(record));
  };

  router.post('/student-classes', requireAuth, requireRole('ADMIN'), createEnrollmentHandler);
  router.post('/student-classes/batch', requireAuth, requireRole('ADMIN'), createBatchEnrollmentHandler);
  router.put('/student-classes/:id/move', requireAuth, requireRole('ADMIN'), moveEnrollmentHandler);
  router.delete('/student-classes/:id', requireAuth, requireRole('ADMIN'), deleteEnrollmentHandler);

  // Feature-named /enrollments routes
  router.get('/enrollments/count', requireAuth, (_req, res) => {
    res.json({count: store.getState().studentClasses.length});
  });
  router.get('/enrollments/student/:studentId', requireAuth, (req, res) => {
    const studentId = Number(req.params.studentId);
    const rows = store
      .getState()
      .studentClasses.filter((sc) => sc.studentId === studentId)
      .map(enrichEnrollment);
    res.json(rows);
  });
  router.get('/enrollments/classroom/:classroomId', requireAuth, (req, res) => {
    const classroomId = Number(req.params.classroomId);
    const rows = store
      .getState()
      .studentClasses.filter((sc) => sc.classroomId === classroomId)
      .map(enrichEnrollment);
    res.json(rows);
  });
  router.get('/enrollments', requireAuth, listEnrollmentsHandler);
  router.post('/enrollments', requireAuth, requireRole('ADMIN'), createEnrollmentHandler);
  router.post('/enrollments/batch', requireAuth, requireRole('ADMIN'), createBatchEnrollmentHandler);
  router.put('/enrollments/:id/move', requireAuth, requireRole('ADMIN'), moveEnrollmentHandler);
  router.delete('/enrollments/:id', requireAuth, requireRole('ADMIN'), deleteEnrollmentHandler);

  // ========================
  // TEACHERS
  // ========================
  router.get('/teachers/count', requireAuth, (_req, res) => {
    res.json({count: store.getState().teachers.filter((t) => !t.deletedAt).length});
  });

  router.get('/teachers/username/:username', requireAuth, (req, res) => {
    const teacher = store
      .getState()
      .teachers.find(
        (t) => !t.deletedAt && t.username.toLowerCase() === req.params.username.toLowerCase(),
      );
    if (!teacher) {
      sendNotFound(res, req.path, 'Teacher not found');
      return;
    }
    res.json(teacher);
  });

  router.get('/teachers/subject/:subject', requireAuth, (req, res) => {
    const subj = req.params.subject.toLowerCase();
    const rows = store
      .getState()
      .teachers.filter((t) => !t.deletedAt && t.subject.toLowerCase().includes(subj));
    res.json(rows);
  });

  router.get('/teachers', requireAuth, (req, res) => {
    const db = store.getState();
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const subjectFilter =
      typeof req.query.subject === 'string' ? req.query.subject.trim().toLowerCase() : '';

    let list = db.teachers.filter((t) => !t.deletedAt);
    if (subjectFilter) {
      list = list.filter((t) => t.subject.toLowerCase().includes(subjectFilter));
    }
    if (search) {
      list = list.filter(
        (t) =>
          t.fullName.toLowerCase().includes(search) ||
          t.email.toLowerCase().includes(search) ||
          t.subject.toLowerCase().includes(search) ||
          t.teacherCode.toLowerCase().includes(search) ||
          (t.specialization || '').toLowerCase().includes(search),
      );
    }

    res.json(paginateAndSort(list as unknown as Record<string, unknown>[], req));
  });

  router.post('/teachers', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const {
      username,
      fullName,
      email,
      subject,
      department,
      qualifications,
      specialization,
      phone,
      hireDate,
      status,
      createLogin,
      password,
    } = req.body ?? {};
    const details: Record<string, string> = {};
    if (!username || typeof username !== 'string' || username.trim().length < 3) {
      details.username = 'Username must be at least 3 characters';
    }
    if (!fullName || typeof fullName !== 'string' || !fullName.trim()) {
      details.fullName = 'Full name is required';
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      details.email = 'Valid email is required';
    }
    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      details.subject = 'Primary subject is required';
    }
    if (createLogin && (!password || typeof password !== 'string' || password.length < 6)) {
      details.password = 'Password must be at least 6 characters';
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const db = store.getState();
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();
    if (db.teachers.some((t) => !t.deletedAt && t.email.toLowerCase() === cleanEmail)) {
      sendValidationError(res, req.path, {email: 'Teacher email already exists'});
      return;
    }
    if (createLogin) {
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        sendValidationError(res, req.path, {email: 'A user login with this email already exists'});
        return;
      }
      if (db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
        sendValidationError(res, req.path, {username: 'A user login with this username already exists'});
        return;
      }
    }

    let linkedUserId: number | undefined;
    if (createLogin) {
      const userId = store.nextId();
      db.users.push({
        id: userId,
        username: cleanUsername,
        fullName: fullName.trim(),
        email: cleanEmail,
        role: 'TEACHER',
        passwordHash: hashPassword(String(password)),
        active: true,
        createdAt: new Date().toISOString(),
      });
      linkedUserId = userId;
    }

    const id = store.nextId();
    const teacher = {
      id,
      userId: linkedUserId,
      teacherCode: `T-${100 + id}`,
      username: cleanUsername,
      fullName: fullName.trim(),
      email: cleanEmail,
      subject: subject.trim(),
      department: String(department || 'Academic'),
      qualifications: String(qualifications || 'B.Ed.'),
      specialization: String(specialization || subject.trim()),
      phone: String(phone || ''),
      hireDate: String(hireDate || new Date().toISOString().slice(0, 10)),
      status: status === 'ON_LEAVE' ? ('ON_LEAVE' as const) : ('ACTIVE' as const),
      avatarIndex: 1,
      deletedAt: null,
      createdAt: new Date().toISOString(),
    };
    db.teachers.push(teacher);
    recordAudit(
      req.currentUser,
      'TEACHER_CREATED',
      'Teacher',
      teacher.id,
      `Created faculty record ${teacher.teacherCode} (${teacher.fullName})`,
    );
    store.commit();
    res.status(201).json(teacher);
  });

  router.get('/teachers/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const teacher = store.getState().teachers.find((t) => t.id === id && !t.deletedAt);
    if (!teacher) {
      sendNotFound(res, req.path, 'Teacher not found');
      return;
    }
    res.json(teacher);
  });

  router.put('/teachers/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const teacher = db.teachers.find((t) => t.id === id && !t.deletedAt);
    if (!teacher) {
      sendNotFound(res, req.path, 'Teacher not found');
      return;
    }
    const {
      fullName,
      email,
      subject,
      department,
      qualifications,
      specialization,
      phone,
      hireDate,
      status,
      createLogin,
      password,
    } = req.body ?? {};
    if (createLogin && !teacher.userId) {
      if (!password || typeof password !== 'string' || password.length < 6) {
        sendValidationError(res, req.path, {password: 'Password must be at least 6 characters'});
        return;
      }
      const loginEmail = (email ? String(email) : teacher.email).trim().toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === loginEmail)) {
        sendValidationError(res, req.path, {email: 'A user login with this email already exists'});
        return;
      }
      if (db.users.some((u) => u.username.toLowerCase() === teacher.username.toLowerCase())) {
        sendValidationError(res, req.path, {
          username: 'A user login with this username already exists',
        });
        return;
      }
      const userId = store.nextId();
      db.users.push({
        id: userId,
        username: teacher.username,
        fullName: (fullName ? String(fullName) : teacher.fullName).trim(),
        email: loginEmail,
        role: 'TEACHER',
        passwordHash: hashPassword(String(password)),
        active: true,
        createdAt: new Date().toISOString(),
      });
      teacher.userId = userId;
    }
    const prevStatus = teacher.status;
    if (fullName) teacher.fullName = String(fullName).trim();
    if (email) teacher.email = String(email).trim().toLowerCase();
    if (subject) teacher.subject = String(subject).trim();
    if (department) teacher.department = String(department).trim();
    if (qualifications !== undefined) teacher.qualifications = String(qualifications).trim();
    if (specialization !== undefined) teacher.specialization = String(specialization).trim();
    if (phone !== undefined) teacher.phone = String(phone);
    if (hireDate) teacher.hireDate = String(hireDate);
    if (status === 'ACTIVE' || status === 'ON_LEAVE') teacher.status = status;
    if (teacher.status !== prevStatus) {
      recordAudit(
        req.currentUser,
        'TEACHER_STATUS_CHANGED',
        'Teacher',
        teacher.id,
        `${teacher.teacherCode} (${teacher.fullName}) marked ${teacher.status}`,
      );
    }
    store.commit();
    res.json(teacher);
  });

  router.put('/teachers/:id/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const teacher = store.getState().teachers.find((t) => t.id === id && !t.deletedAt);
    if (!teacher) {
      sendNotFound(res, req.path, 'Teacher not found');
      return;
    }
    if (req.currentUser!.role !== 'ADMIN') {
      const own = findTeacherForUser(req.currentUser!);
      if (!own || own.id !== id) {
        res.status(403).json({status: 403, error: 'Forbidden', message: 'Access denied'});
        return;
      }
    }
    const fullName =
      typeof req.query.fullName === 'string' ? req.query.fullName : req.body?.fullName;
    const email = typeof req.query.email === 'string' ? req.query.email : req.body?.email;
    const subject = typeof req.query.subject === 'string' ? req.query.subject : req.body?.subject;
    if (fullName) teacher.fullName = String(fullName).trim();
    if (email) teacher.email = String(email).trim().toLowerCase();
    if (subject) teacher.subject = String(subject).trim();
    store.commit();
    res.json(teacher);
  });

  router.delete('/teachers/:id', requireAuth, requireRole('ADMIN'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const teacher = db.teachers.find((t) => t.id === id && !t.deletedAt);
    if (!teacher) {
      sendNotFound(res, req.path, 'Teacher not found');
      return;
    }
    teacher.deletedAt = new Date().toISOString();
    teacher.status = 'ON_LEAVE';
    if (teacher.userId) {
      const linkedUser = db.users.find((u) => u.id === teacher.userId);
      if (linkedUser) linkedUser.active = false;
    }
    recordAudit(
      req.currentUser,
      'TEACHER_SOFT_DELETED',
      'Teacher',
      teacher.id,
      `Archived faculty member ${teacher.teacherCode} (${teacher.fullName})`,
    );
    store.commit();
    res.json({message: 'Teacher archived'});
  });

  // ========================
  // SUBJECTS
  // ========================
  router.get('/subjects/count', requireAuth, (_req, res) => {
    res.json({count: store.getState().subjects.length});
  });

  router.get('/subjects/search', requireAuth, (req, res) => {
    const name = typeof req.query.name === 'string' ? req.query.name.trim().toLowerCase() : '';
    const rows = store
      .getState()
      .subjects.filter((s) => s.name.toLowerCase().includes(name) || s.code.toLowerCase().includes(name));
    res.json(rows);
  });

  router.get('/subjects/name/:name', requireAuth, (req, res) => {
    const subj = store
      .getState()
      .subjects.find((s) => s.name.toLowerCase() === req.params.name.toLowerCase());
    if (!subj) {
      sendNotFound(res, req.path, 'Subject not found');
      return;
    }
    res.json(subj);
  });

  router.get('/subjects', requireAuth, (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const level = typeof req.query.level === 'string' ? req.query.level.trim().toUpperCase() : '';
    let list = store.getState().subjects;
    if (level) {
      list = list.filter((s) => s.educationLevel === level || s.educationLevel === 'ALL');
    }
    if (search) {
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(search) ||
          s.code.toLowerCase().includes(search) ||
          s.department.toLowerCase().includes(search),
      );
    }
    res.json(paginateAndSort(list as unknown as Record<string, unknown>[], req));
  });

  router.post('/subjects', requireAuth, requireRole('ADMIN'), (req, res) => {
    const {
      code,
      name,
      department,
      educationLevel,
      gradeRange,
      credits,
      maxScore,
      passingThreshold,
      weight,
      description,
    } = req.body ?? {};
    const details: Record<string, string> = {};
    if (!code || typeof code !== 'string' || !code.trim()) details.code = 'Subject code is required';
    if (!name || typeof name !== 'string' || !name.trim()) details.name = 'Subject name is required';
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }
    const db = store.getState();
    const validLevels = ['ALL', 'PRIMARY', 'LOWER_SECONDARY', 'UPPER_SECONDARY'];
    const cleanLevel = validLevels.includes(String(educationLevel || '').toUpperCase())
      ? (String(educationLevel).toUpperCase() as EducationLevel | 'ALL')
      : 'ALL';
    const subject = {
      id: store.nextId(),
      code: code.trim().toUpperCase(),
      name: name.trim(),
      department: String(department || 'General'),
      educationLevel: cleanLevel,
      gradeRange: String(gradeRange || '1-12'),
      credits: Number(credits) > 0 ? Number(credits) : 3,
      maxScore: Number(maxScore) > 0 ? Number(maxScore) : 100,
      passingThreshold: Number(passingThreshold) >= 0 ? Number(passingThreshold) : 50,
      weight: Number(weight) > 0 ? Number(weight) : 1.0,
      description: String(description || ''),
      createdAt: new Date().toISOString(),
    };
    db.subjects.push(subject);
    store.commit();
    res.status(201).json(subject);
  });

  router.get('/subjects/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const subj = store.getState().subjects.find((s) => s.id === id);
    if (!subj) {
      sendNotFound(res, req.path, 'Subject not found');
      return;
    }
    res.json(subj);
  });

  router.put('/subjects/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const subj = store.getState().subjects.find((s) => s.id === id);
    if (!subj) {
      sendNotFound(res, req.path, 'Subject not found');
      return;
    }
    const {
      code,
      name,
      department,
      educationLevel,
      gradeRange,
      credits,
      maxScore,
      passingThreshold,
      weight,
      description,
    } = req.body ?? {};
    if (code) subj.code = String(code).trim().toUpperCase();
    if (name) subj.name = String(name).trim();
    if (department) subj.department = String(department).trim();
    if (educationLevel) subj.educationLevel = String(educationLevel).toUpperCase() as EducationLevel | 'ALL';
    if (gradeRange) subj.gradeRange = String(gradeRange).trim();
    if (credits !== undefined) subj.credits = Number(credits) || subj.credits;
    if (maxScore !== undefined && Number(maxScore) > 0) subj.maxScore = Number(maxScore);
    if (passingThreshold !== undefined && Number(passingThreshold) >= 0) {
      subj.passingThreshold = Number(passingThreshold);
    }
    if (weight !== undefined && Number(weight) > 0) subj.weight = Number(weight);
    if (description !== undefined) subj.description = String(description);
    store.commit();
    res.json(subj);
  });

  router.delete('/subjects/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.subjects.findIndex((s) => s.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Subject not found');
      return;
    }
    const assignedRooms = db.classroomSubjects.filter((cs) => cs.subjectId === id).length;
    const gradeEntries = db.grades.filter((g) => g.subjectId === id).length;
    if (assignedRooms > 0 || gradeEntries > 0) {
      res.status(409).json({
        status: 409,
        error: 'Conflict',
        message: `Cannot delete "${db.subjects[idx].name}" because it is currently assigned to ${assignedRooms} classroom(s) and ${gradeEntries} grade record(s). Remove those assignments first.`,
        path: req.path,
        timestamp: new Date().toISOString(),
      });
      return;
    }
    db.subjects.splice(idx, 1);
    store.commit();
    res.json({message: 'Subject deleted'});
  });

  // ========================
  // CLASSROOMS
  // ========================
  function enrichClassroom(c: {
    id: number;
    name: string;
    grade: string;
    academicYear: string;
    roomNumber: string;
    capacity: number;
    homeroomTeacherId?: number;
    createdAt: string;
  }) {
    const db = store.getState();
    const studentCount = db.studentClasses.filter(
      (sc) => sc.classroomId === c.id && sc.status === 'ENROLLED',
    ).length;
    const teacher = c.homeroomTeacherId
      ? db.teachers.find((t) => t.id === c.homeroomTeacherId)
      : undefined;
    return {
      ...c,
      studentCount,
      homeroomTeacherName: teacher?.fullName ?? 'Unassigned',
    };
  }

  router.get('/classrooms/count', requireAuth, (_req, res) => {
    res.json({count: store.getState().classrooms.length});
  });

  router.get('/classrooms/grade/:grade/year/:year', requireAuth, (req, res) => {
    const rows = store
      .getState()
      .classrooms.filter((c) => c.grade === req.params.grade && c.academicYear === req.params.year)
      .map(enrichClassroom);
    res.json(rows);
  });

  router.get('/classrooms/grade/:grade', requireAuth, (req, res) => {
    const rows = store
      .getState()
      .classrooms.filter((c) => c.grade === req.params.grade)
      .map(enrichClassroom);
    res.json(rows);
  });

  router.get('/classrooms/year/:year', requireAuth, (req, res) => {
    const rows = store
      .getState()
      .classrooms.filter((c) => c.academicYear === req.params.year)
      .map(enrichClassroom);
    res.json(rows);
  });

  router.get('/classrooms', requireAuth, (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const grade = typeof req.query.grade === 'string' ? req.query.grade.trim() : '';
    const year = typeof req.query.year === 'string' ? req.query.year.trim() : '';

    let list = store.getState().classrooms;
    if (grade) list = list.filter((c) => c.grade === grade);
    if (year) list = list.filter((c) => c.academicYear === year);
    if (search) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.roomNumber.toLowerCase().includes(search) ||
          c.grade.toLowerCase().includes(search),
      );
    }
    const enriched = list.map(enrichClassroom);
    res.json(paginateAndSort(enriched as unknown as Record<string, unknown>[], req));
  });

  router.post('/classrooms', requireAuth, requireRole('ADMIN'), (req, res) => {
    const {
      name,
      grade,
      educationLevel,
      stream,
      attendanceMode,
      academicYear,
      roomNumber,
      capacity,
      homeroomTeacherId,
    } = req.body ?? {};
    const details: Record<string, string> = {};
    if (!name || typeof name !== 'string' || !name.trim()) details.name = 'Classroom name is required';
    if (!grade || typeof grade !== 'string' || !grade.trim()) details.grade = 'Grade is required';
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }
    const db = store.getState();
    const cleanGrade = grade.trim();
    const cleanLevel: EducationLevel =
      educationLevel === 'PRIMARY' ||
      educationLevel === 'LOWER_SECONDARY' ||
      educationLevel === 'UPPER_SECONDARY'
        ? educationLevel
        : inferEducationLevel(cleanGrade);
    const cleanStream: AcademicStream =
      stream === 'SCIENCE' || stream === 'SOCIAL_SCIENCE' || stream === 'GENERAL'
        ? stream
        : inferStreamFromName(name.trim());

    const classroom = {
      id: store.nextId(),
      name: name.trim(),
      grade: cleanGrade,
      educationLevel: cleanLevel,
      stream: cleanStream,
      attendanceMode: (attendanceMode === 'PER_PERIOD' || attendanceMode === 'DAILY'
        ? attendanceMode
        : cleanLevel === 'UPPER_SECONDARY'
          ? 'PER_PERIOD'
          : 'DAILY') as 'DAILY' | 'PER_PERIOD',
      academicYear: String(academicYear || '2026-2027'),
      roomNumber: String(roomNumber || 'Room 101'),
      capacity: Number(capacity) > 0 ? Number(capacity) : 30,
      homeroomTeacherId: homeroomTeacherId ? Number(homeroomTeacherId) : undefined,
      createdAt: new Date().toISOString(),
    };
    db.classrooms.push(classroom);
    store.commit();
    res.status(201).json(enrichClassroom(classroom));
  });

  router.get('/classrooms/:id/student-count', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const count = store
      .getState()
      .studentClasses.filter((sc) => sc.classroomId === id && sc.status === 'ENROLLED').length;
    res.json({count});
  });

  router.get('/classrooms/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const classroom = store.getState().classrooms.find((c) => c.id === id);
    if (!classroom) {
      sendNotFound(res, req.path, 'Classroom not found');
      return;
    }
    res.json(enrichClassroom(classroom));
  });

  router.put('/classrooms/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const classroom = store.getState().classrooms.find((c) => c.id === id);
    if (!classroom) {
      sendNotFound(res, req.path, 'Classroom not found');
      return;
    }
    const {
      name,
      grade,
      educationLevel,
      stream,
      attendanceMode,
      academicYear,
      roomNumber,
      capacity,
      homeroomTeacherId,
    } = req.body ?? {};
    if (name) classroom.name = String(name).trim();
    if (grade) {
      classroom.grade = String(grade).trim();
      if (!educationLevel) classroom.educationLevel = inferEducationLevel(classroom.grade);
    }
    if (
      educationLevel === 'PRIMARY' ||
      educationLevel === 'LOWER_SECONDARY' ||
      educationLevel === 'UPPER_SECONDARY'
    ) {
      classroom.educationLevel = educationLevel;
    }
    if (stream === 'GENERAL' || stream === 'SCIENCE' || stream === 'SOCIAL_SCIENCE') {
      classroom.stream = stream;
    }
    if (attendanceMode === 'DAILY' || attendanceMode === 'PER_PERIOD') {
      classroom.attendanceMode = attendanceMode;
    }
    if (academicYear) classroom.academicYear = String(academicYear).trim();
    if (roomNumber) classroom.roomNumber = String(roomNumber).trim();
    if (capacity !== undefined) classroom.capacity = Number(capacity) || classroom.capacity;
    if (homeroomTeacherId !== undefined) {
      classroom.homeroomTeacherId = homeroomTeacherId ? Number(homeroomTeacherId) : undefined;
    }
    store.commit();
    res.json(enrichClassroom(classroom));
  });

  router.delete('/classrooms/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.classrooms.findIndex((c) => c.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Classroom not found');
      return;
    }
    db.classrooms.splice(idx, 1);
    db.studentClasses = db.studentClasses.filter((sc) => sc.classroomId !== id);
    db.classroomSubjects = db.classroomSubjects.filter((cs) => cs.classroomId !== id);
    store.commit();
    res.json({message: 'Classroom deleted'});
  });

  // ========================
  // CLASSROOM SUBJECTS
  // ========================
  function enrichClassroomSubject(cs: {
    id: number;
    classroomId: number;
    subjectId: number;
    teacherId?: number;
    schedule: string;
  }) {
    const db = store.getState();
    const classroom = db.classrooms.find((c) => c.id === cs.classroomId);
    const subject = db.subjects.find((s) => s.id === cs.subjectId);
    const teacher = cs.teacherId ? db.teachers.find((t) => t.id === cs.teacherId) : undefined;
    return {
      ...cs,
      classroomName: classroom?.name ?? 'Unknown Classroom',
      subjectName: subject?.name ?? 'Unknown Subject',
      subjectCode: subject?.code ?? '',
      teacherName: teacher?.fullName ?? 'Unassigned',
    };
  }

  router.get('/classroom-subjects/count', requireAuth, (_req, res) => {
    res.json({count: store.getState().classroomSubjects.length});
  });

  router.get('/classroom-subjects/classroom/:classroomId', requireAuth, (req, res) => {
    const classroomId = Number(req.params.classroomId);
    const rows = store
      .getState()
      .classroomSubjects.filter((cs) => cs.classroomId === classroomId)
      .map(enrichClassroomSubject);
    res.json(rows);
  });

  router.get('/classroom-subjects/teacher/:teacherId', requireAuth, (req, res) => {
    const teacherId = Number(req.params.teacherId);
    const rows = store
      .getState()
      .classroomSubjects.filter((cs) => cs.teacherId === teacherId)
      .map(enrichClassroomSubject);
    res.json(rows);
  });

  router.get('/classroom-subjects/subject/:subjectId', requireAuth, (req, res) => {
    const subjectId = Number(req.params.subjectId);
    const rows = store
      .getState()
      .classroomSubjects.filter((cs) => cs.subjectId === subjectId)
      .map(enrichClassroomSubject);
    res.json(rows);
  });

  router.get('/classroom-subjects', requireAuth, (req, res) => {
    const rows = store.getState().classroomSubjects.map(enrichClassroomSubject);
    res.json(paginateAndSort(rows as unknown as Record<string, unknown>[], req));
  });

  router.get('/classroom-subjects/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const cs = store.getState().classroomSubjects.find((item) => item.id === id);
    if (!cs) {
      sendNotFound(res, req.path, 'Classroom subject assignment not found');
      return;
    }
    res.json(enrichClassroomSubject(cs));
  });

  router.post('/classroom-subjects', requireAuth, requireRole('ADMIN'), (req, res) => {
    const {classroomId, subjectId, teacherId, schedule} = req.body ?? {};
    const cid = Number(classroomId);
    const sid = Number(subjectId);
    const tid = teacherId ? Number(teacherId) : undefined;
    const db = store.getState();

    const details: Record<string, string> = {};
    if (!db.classrooms.some((c) => c.id === cid)) details.classroomId = 'Valid classroom is required';
    if (!db.subjects.some((s) => s.id === sid)) details.subjectId = 'Valid subject is required';
    if (db.classroomSubjects.some((cs) => cs.classroomId === cid && cs.subjectId === sid)) {
      details.subjectId = 'This subject is already assigned to the classroom';
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const record = {
      id: store.nextId(),
      classroomId: cid,
      subjectId: sid,
      teacherId: tid,
      schedule: String(schedule || 'Mon/Wed/Fri 09:00 AM'),
    };
    db.classroomSubjects.push(record);
    store.commit();
    res.status(201).json(enrichClassroomSubject(record));
  });

  router.put(
    '/classroom-subjects/:classroomSubjectId/teacher/:teacherId',
    requireAuth,
    requireRole('ADMIN'),
    (req, res) => {
      const id = Number(req.params.classroomSubjectId);
      const teacherId = Number(req.params.teacherId);
      const db = store.getState();
      const cs = db.classroomSubjects.find((item) => item.id === id);
      if (!cs) {
        sendNotFound(res, req.path, 'Assignment not found');
        return;
      }
      if (!db.teachers.some((t) => t.id === teacherId)) {
        sendNotFound(res, req.path, 'Teacher not found');
        return;
      }
      cs.teacherId = teacherId;
      store.commit();
      res.json(enrichClassroomSubject(cs));
    },
  );

  router.delete(
    '/classroom-subjects/:classroomSubjectId/teacher',
    requireAuth,
    requireRole('ADMIN'),
    (req, res) => {
      const id = Number(req.params.classroomSubjectId);
      const cs = store.getState().classroomSubjects.find((item) => item.id === id);
      if (!cs) {
        sendNotFound(res, req.path, 'Assignment not found');
        return;
      }
      cs.teacherId = undefined;
      store.commit();
      res.json(enrichClassroomSubject(cs));
    },
  );

  router.delete('/classroom-subjects/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.classroomSubjects.findIndex((item) => item.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Assignment not found');
      return;
    }
    db.classroomSubjects.splice(idx, 1);
    store.commit();
    res.json({message: 'Classroom subject assignment removed'});
  });

  // ========================
  // GRADES
  // ========================
  function enrichGrade(g: {
    id: number;
    studentId: number;
    classroomId: number;
    subjectId: number;
    teacherId?: number;
    term: string;
    assessmentName: string;
    score: number;
    maxScore: number;
    letterGrade: string;
    remarks: string;
    gradedDate: string;
  }) {
    const db = store.getState();
    const student = db.students.find((s) => s.id === g.studentId);
    const classroom = db.classrooms.find((c) => c.id === g.classroomId);
    const subject = db.subjects.find((s) => s.id === g.subjectId);
    return {
      ...g,
      studentName: student?.fullName ?? 'Unknown Student',
      studentCode: student?.studentCode ?? '',
      classroomName: classroom?.name ?? 'Unknown Classroom',
      subjectName: subject?.name ?? 'Unknown Subject',
      subjectCode: subject?.code ?? '',
    };
  }

  router.get('/grades/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const student = findStudentForUser(req.currentUser!);
    if (!student) {
      res.json([]);
      return;
    }
    const rows = store
      .getState()
      .grades.filter((g) => g.studentId === student.id)
      .map(enrichGrade);
    res.json(rows);
  });

  router.get('/grades/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    let grades = db.grades;
    if (req.currentUser!.role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      grades = own ? grades.filter((g) => g.studentId === own.id) : [];
    }
    const total = grades.length;
    const avg =
      total > 0
        ? Math.round(
            (grades.reduce((acc, g) => acc + (g.score / g.maxScore) * 100, 0) / total) * 10,
          ) / 10
        : 0;
    const passing = grades.filter((g) => (g.score / g.maxScore) * 100 >= 60).length;
    res.json({total, averagePercentage: avg, passingCount: passing});
  });

  router.get('/grades/student/:studentId/average', requireAuth, (req: AuthenticatedRequest, res) => {
    const studentId = Number(req.params.studentId);
    if (req.currentUser!.role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      if (!own || own.id !== studentId) {
        res.status(403).json({status: 403, error: 'Forbidden', message: 'You can only view your own grades.'});
        return;
      }
    }
    const rows = store.getState().grades.filter((g) => g.studentId === studentId);
    const average =
      rows.length > 0
        ? Math.round(
            (rows.reduce((acc, g) => acc + (g.score / g.maxScore) * 100, 0) / rows.length) * 10,
          ) / 10
        : 0;
    res.json({studentId, average, count: rows.length});
  });

  router.get('/grades/subject/:subjectId/average', requireAuth, requireRole('ADMIN', 'TEACHER'), (req, res) => {
    const subjectId = Number(req.params.subjectId);
    const rows = store.getState().grades.filter((g) => g.subjectId === subjectId);
    const average =
      rows.length > 0
        ? Math.round(
            (rows.reduce((acc, g) => acc + (g.score / g.maxScore) * 100, 0) / rows.length) * 10,
          ) / 10
        : 0;
    res.json({subjectId, average, count: rows.length});
  });

  router.get('/grades/student/:studentId/subject/:subjectId', requireAuth, (req: AuthenticatedRequest, res) => {
    const studentId = Number(req.params.studentId);
    if (req.currentUser!.role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      if (!own || own.id !== studentId) {
        res.status(403).json({status: 403, error: 'Forbidden', message: 'You can only view your own grades.'});
        return;
      }
    }
    const subjectId = Number(req.params.subjectId);
    const rows = store
      .getState()
      .grades.filter((g) => g.studentId === studentId && g.subjectId === subjectId)
      .map(enrichGrade);
    res.json(rows);
  });

  router.get('/grades/student/:studentId/classroom/:classroomId', requireAuth, (req: AuthenticatedRequest, res) => {
    const studentId = Number(req.params.studentId);
    if (req.currentUser!.role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      if (!own || own.id !== studentId) {
        res.status(403).json({status: 403, error: 'Forbidden', message: 'You can only view your own grades.'});
        return;
      }
    }
    const classroomId = Number(req.params.classroomId);
    const rows = store
      .getState()
      .grades.filter((g) => g.studentId === studentId && g.classroomId === classroomId)
      .map(enrichGrade);
    res.json(rows);
  });

  router.get('/grades/student/:studentId', requireAuth, (req: AuthenticatedRequest, res) => {
    const studentId = Number(req.params.studentId);
    if (req.currentUser!.role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      if (!own || own.id !== studentId) {
        res.status(403).json({status: 403, error: 'Forbidden', message: 'You can only view your own grades.'});
        return;
      }
    }
    const rows = store
      .getState()
      .grades.filter((g) => g.studentId === studentId)
      .map(enrichGrade);
    res.json(rows);
  });

  router.get('/grades/subject/:subjectId', requireAuth, requireRole('ADMIN', 'TEACHER'), (req, res) => {
    const subjectId = Number(req.params.subjectId);
    const rows = store
      .getState()
      .grades.filter((g) => g.subjectId === subjectId)
      .map(enrichGrade);
    res.json(rows);
  });

  router.get('/grades/classroom/:classroomId', requireAuth, requireRole('ADMIN', 'TEACHER'), (req, res) => {
    const classroomId = Number(req.params.classroomId);
    const rows = store
      .getState()
      .grades.filter((g) => g.classroomId === classroomId)
      .map(enrichGrade);
    res.json(rows);
  });

  router.get('/grades', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    const role = req.currentUser!.role;
    let list = db.grades;

    if (role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      list = own ? list.filter((g) => g.studentId === own.id) : [];
    }

    if (req.query.classroomId) {
      const cid = Number(req.query.classroomId);
      list = list.filter((g) => g.classroomId === cid);
    }
    if (req.query.subjectId) {
      const sid = Number(req.query.subjectId);
      list = list.filter((g) => g.subjectId === sid);
    }
    if (req.query.studentId) {
      const stid = Number(req.query.studentId);
      list = list.filter((g) => g.studentId === stid);
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    let enriched = list.map(enrichGrade);
    if (search) {
      enriched = enriched.filter(
        (g) =>
          g.studentName.toLowerCase().includes(search) ||
          g.subjectName.toLowerCase().includes(search) ||
          g.assessmentName.toLowerCase().includes(search),
      );
    }

    res.json(paginateAndSort(enriched as unknown as Record<string, unknown>[], req));
  });

  router.post('/grades', requireAuth, requireRole('ADMIN', 'TEACHER'), (req: AuthenticatedRequest, res) => {
    const {
      studentId,
      classroomId,
      subjectId,
      periodId,
      term,
      assessmentName,
      score,
      maxScore,
      competencyRating,
      conductRating,
      remarks,
      gradedDate,
    } = req.body ?? {};
    const db = store.getState();
    const sid = Number(studentId);
    const cid = Number(classroomId);
    const subId = Number(subjectId);
    const numScore = Number(score);
    const subjectObj = db.subjects.find((s) => s.id === subId);
    const numMax =
      Number(maxScore) > 0 ? Number(maxScore) : subjectObj?.maxScore || 100;

    let teacherIdForGrade: number | undefined;
    if (req.currentUser!.role === 'TEACHER') {
      const teacher = findTeacherForUser(req.currentUser!);
      if (
        !teacher ||
        !db.classroomSubjects.some(
          (cs) => cs.classroomId === cid && cs.subjectId === subId && cs.teacherId === teacher.id,
        )
      ) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You can only grade subjects assigned to you in this classroom.',
        });
        return;
      }
      teacherIdForGrade = teacher.id;
    }

    const cleanDate = String(gradedDate || new Date().toISOString().slice(0, 10));
    const cleanTerm = String(term || 'Semester 1');
    const lock = checkPeriodLock(req, 'grades', {
      date: cleanDate,
      term: cleanTerm,
      periodId: periodId ? Number(periodId) : undefined,
    });
    if (lock.locked) {
      res.status(423).json({
        status: 423,
        error: 'Locked',
        message: lock.message,
      });
      return;
    }

    const details: Record<string, string> = {};
    if (!db.students.some((s) => s.id === sid && !s.deletedAt)) {
      details.studentId = 'Valid student is required';
    }
    if (!db.classrooms.some((c) => c.id === cid)) details.classroomId = 'Valid classroom is required';
    if (!subjectObj) details.subjectId = 'Valid subject is required';
    if (!assessmentName || typeof assessmentName !== 'string' || !assessmentName.trim()) {
      details.assessmentName = 'Assessment name is required';
    }
    if (!Number.isFinite(numScore) || numScore < 0 || numScore > numMax) {
      details.score = `Score must be between 0 and ${numMax}`;
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const grade = {
      id: store.nextId(),
      studentId: sid,
      classroomId: cid,
      subjectId: subId,
      teacherId: teacherIdForGrade,
      periodId: periodId ? Number(periodId) : lock.period?.id,
      term: cleanTerm,
      assessmentName: assessmentName.trim(),
      score: numScore,
      maxScore: numMax,
      letterGrade: computeLetterGrade(numScore, numMax),
      competencyRating: competencyRating ? String(competencyRating) : undefined,
      conductRating: conductRating ? String(conductRating) : undefined,
      remarks: String(remarks || ''),
      gradedDate: cleanDate,
    };
    db.grades.unshift(grade);
    recordAudit(
      req.currentUser,
      'GRADE_CREATED',
      'Grade',
      grade.id,
      `Recorded score ${grade.score}/${grade.maxScore} for student #${sid} (${subjectObj!.name})`,
    );
    store.commit();
    res.status(201).json(enrichGrade(grade));
  });

  router.get('/grades/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const grade = store.getState().grades.find((g) => g.id === id);
    if (!grade) {
      sendNotFound(res, req.path, 'Grade record not found');
      return;
    }
    res.json(enrichGrade(grade));
  });

  router.put('/grades/:id', requireAuth, requireRole('ADMIN', 'TEACHER'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const grade = db.grades.find((g) => g.id === id);
    if (!grade) {
      sendNotFound(res, req.path, 'Grade record not found');
      return;
    }
    if (req.currentUser!.role === 'TEACHER') {
      const teacher = findTeacherForUser(req.currentUser!);
      if (
        !teacher ||
        !db.classroomSubjects.some(
          (cs) =>
            cs.classroomId === grade.classroomId &&
            cs.subjectId === grade.subjectId &&
            cs.teacherId === teacher.id,
        )
      ) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You can only update grades for classes and subjects you teach.',
        });
        return;
      }
    }

    const lock = checkPeriodLock(req, 'grades', {
      date: grade.gradedDate,
      term: grade.term,
      periodId: grade.periodId,
    });
    if (lock.locked) {
      res.status(423).json({status: 423, error: 'Locked', message: lock.message});
      return;
    }

    const {term, assessmentName, score, maxScore, competencyRating, conductRating, remarks, gradedDate} =
      req.body ?? {};
    const prevScore = grade.score;
    const nextMax = maxScore !== undefined && Number(maxScore) > 0 ? Number(maxScore) : grade.maxScore;
    if (score !== undefined) {
      const numScore = Number(score);
      if (!Number.isFinite(numScore) || numScore < 0 || numScore > nextMax) {
        sendValidationError(res, req.path, {score: `Score must be between 0 and ${nextMax}`});
        return;
      }
      grade.score = numScore;
    }
    if (term) grade.term = String(term);
    if (assessmentName) grade.assessmentName = String(assessmentName).trim();
    grade.maxScore = nextMax;
    grade.letterGrade = computeLetterGrade(grade.score, grade.maxScore);
    if (competencyRating !== undefined) grade.competencyRating = String(competencyRating);
    if (conductRating !== undefined) grade.conductRating = String(conductRating);
    if (remarks !== undefined) grade.remarks = String(remarks);
    if (gradedDate) grade.gradedDate = String(gradedDate);

    recordAudit(
      req.currentUser,
      'GRADE_EDITED',
      'Grade',
      grade.id,
      `Updated score for student #${grade.studentId} from ${prevScore} to ${grade.score}/${grade.maxScore}`,
    );
    store.commit();
    res.json(enrichGrade(grade));
  });

  router.delete('/grades/:id', requireAuth, requireRole('ADMIN', 'TEACHER'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.grades.findIndex((g) => g.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Grade record not found');
      return;
    }
    const grade = db.grades[idx];
    if (req.currentUser!.role === 'TEACHER') {
      const teacher = findTeacherForUser(req.currentUser!);
      if (
        !teacher ||
        !db.classroomSubjects.some(
          (cs) =>
            cs.classroomId === grade.classroomId &&
            cs.subjectId === grade.subjectId &&
            cs.teacherId === teacher.id,
        )
      ) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You can only delete grades for classes and subjects you teach.',
        });
        return;
      }
    }
    const lock = checkPeriodLock(req, 'grades', {
      date: grade.gradedDate,
      term: grade.term,
      periodId: grade.periodId,
    });
    if (lock.locked) {
      res.status(423).json({status: 423, error: 'Locked', message: lock.message});
      return;
    }

    db.grades.splice(idx, 1);
    recordAudit(
      req.currentUser,
      'GRADE_DELETED',
      'Grade',
      id,
      `Deleted grade #${id} for student #${grade.studentId}`,
    );
    store.commit();
    res.json({message: 'Grade deleted'});
  });

  // ========================
  // ATTENDANCE
  // ========================
  function enrichAttendance(a: {
    id: number;
    studentId: number;
    classroomId: number;
    date: string;
    checkInTime: string;
    checkOutTime: string;
    status: AttendanceStatus;
    notes: string;
  }) {
    const db = store.getState();
    const student = db.students.find((s) => s.id === a.studentId);
    const classroom = db.classrooms.find((c) => c.id === a.classroomId);
    return {
      ...a,
      studentName: student?.fullName ?? 'Unknown Student',
      studentCode: student?.studentCode ?? '',
      avatarIndex: student?.avatarIndex ?? 2,
      classroomName: classroom?.name ?? 'Unknown Classroom',
    };
  }

  router.get('/attendance/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const student = findStudentForUser(req.currentUser!);
    if (!student) {
      res.json([]);
      return;
    }
    const rows = store
      .getState()
      .attendance.filter((a) => a.studentId === student.id)
      .map(enrichAttendance);
    res.json(rows);
  });

  router.get('/attendance/percentage', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    let list = db.attendance;
    if (req.currentUser!.role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      list = own ? list.filter((a) => a.studentId === own.id) : [];
    } else {
      if (req.query.studentId) {
        list = list.filter((a) => a.studentId === Number(req.query.studentId));
      }
      if (req.query.classroomId) {
        list = list.filter((a) => a.classroomId === Number(req.query.classroomId));
      }
    }
    const total = list.length;
    const attended = list.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
    const percentage = total > 0 ? Math.round((attended / total) * 1000) / 10 : 100;
    res.json({total, attended, percentage});
  });

  router.get('/attendance/range', requireAuth, (req: AuthenticatedRequest, res) => {
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : '';
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : '';
    let list = store.getState().attendance;
    if (req.currentUser!.role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      list = own ? list.filter((a) => a.studentId === own.id) : [];
    } else {
      if (req.query.classroomId) list = list.filter((a) => a.classroomId === Number(req.query.classroomId));
      if (req.query.studentId) list = list.filter((a) => a.studentId === Number(req.query.studentId));
    }
    if (startDate) list = list.filter((a) => a.date >= startDate);
    if (endDate) list = list.filter((a) => a.date <= endDate);
    res.json(list.map(enrichAttendance));
  });

  router.get('/attendance/student/:studentId/date/:date', requireAuth, (req: AuthenticatedRequest, res) => {
    const studentId = Number(req.params.studentId);
    if (req.currentUser!.role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      if (!own || own.id !== studentId) {
        res.status(403).json({status: 403, error: 'Forbidden', message: 'You can only view your own attendance.'});
        return;
      }
    }
    const rows = store
      .getState()
      .attendance.filter((a) => a.studentId === studentId && a.date === req.params.date)
      .map(enrichAttendance);
    res.json(rows);
  });

  router.get('/attendance/classroom/:classroomId/date/:date', requireAuth, requireRole('ADMIN', 'TEACHER'), (req, res) => {
    const classroomId = Number(req.params.classroomId);
    const rows = store
      .getState()
      .attendance.filter((a) => a.classroomId === classroomId && a.date === req.params.date)
      .map(enrichAttendance);
    res.json(rows);
  });

  router.get('/attendance/student/:studentId', requireAuth, (req: AuthenticatedRequest, res) => {
    const studentId = Number(req.params.studentId);
    if (req.currentUser!.role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      if (!own || own.id !== studentId) {
        res.status(403).json({status: 403, error: 'Forbidden', message: 'You can only view your own attendance.'});
        return;
      }
    }
    const rows = store
      .getState()
      .attendance.filter((a) => a.studentId === studentId)
      .map(enrichAttendance);
    res.json(rows);
  });

  router.get('/attendance/classroom/:classroomId', requireAuth, requireRole('ADMIN', 'TEACHER'), (req, res) => {
    const classroomId = Number(req.params.classroomId);
    const rows = store
      .getState()
      .attendance.filter((a) => a.classroomId === classroomId)
      .map(enrichAttendance);
    res.json(rows);
  });

  router.get('/attendance', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    const role = req.currentUser!.role;
    let list = db.attendance;

    if (role === 'STUDENT') {
      const own = findStudentForUser(req.currentUser!);
      list = own ? list.filter((a) => a.studentId === own.id) : [];
    }

    if (req.query.classroomId) {
      const cid = Number(req.query.classroomId);
      list = list.filter((a) => a.classroomId === cid);
    }
    if (req.query.date && typeof req.query.date === 'string') {
      list = list.filter((a) => a.date === req.query.date);
    }
    if (req.query.status && typeof req.query.status === 'string') {
      const st = req.query.status.toUpperCase();
      list = list.filter((a) => a.status === st);
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    let enriched = list.map(enrichAttendance);
    if (search) {
      enriched = enriched.filter(
        (a) =>
          a.studentName.toLowerCase().includes(search) ||
          a.studentCode.toLowerCase().includes(search) ||
          a.classroomName.toLowerCase().includes(search),
      );
    }

    res.json(paginateAndSort(enriched as unknown as Record<string, unknown>[], req));
  });

  router.post('/attendance', requireAuth, requireRole('ADMIN', 'TEACHER'), (req: AuthenticatedRequest, res) => {
    const {
      studentId,
      classroomId,
      subjectId,
      periodNumber,
      date,
      checkInTime,
      checkOutTime,
      status,
      notes,
    } = req.body ?? {};
    const db = store.getState();
    const sid = Number(studentId);
    const cid = Number(classroomId);
    const st = typeof status === 'string' ? (status.toUpperCase() as AttendanceStatus) : 'PRESENT';

    if (req.currentUser!.role === 'TEACHER') {
      const teacher = findTeacherForUser(req.currentUser!);
      const cls = db.classrooms.find((c) => c.id === cid);
      const teaches =
        teacher &&
        (db.classroomSubjects.some((cs) => cs.classroomId === cid && cs.teacherId === teacher.id) ||
          cls?.homeroomTeacherId === teacher.id);
      if (!teaches) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You can only record attendance for classrooms you teach.',
        });
        return;
      }
    }

    const details: Record<string, string> = {};
    if (!db.students.some((s) => s.id === sid && !s.deletedAt)) {
      details.studentId = 'Valid student is required';
    }
    if (!db.classrooms.some((c) => c.id === cid)) details.classroomId = 'Valid classroom is required';
    if (!date || typeof date !== 'string') details.date = 'Date (YYYY-MM-DD) is required';
    if (!VALID_ATTENDANCE.includes(st)) details.status = 'Invalid attendance status';
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const cleanDate = date.trim();
    const lock = checkPeriodLock(req, 'attendance', {date: cleanDate});
    if (lock.locked) {
      res.status(423).json({status: 423, error: 'Locked', message: lock.message});
      return;
    }

    const pNum = periodNumber ? Number(periodNumber) : undefined;
    const subId = subjectId ? Number(subjectId) : undefined;
    const existing = db.attendance.find(
      (a) =>
        a.studentId === sid &&
        a.classroomId === cid &&
        a.date === cleanDate &&
        (a.periodNumber ?? undefined) === pNum,
    );
    if (existing) {
      const prevStatus = existing.status;
      existing.status = st;
      existing.notes = String(notes || '');
      existing.checkInTime = st === 'ABSENT' || st === 'EXCUSED' ? '-' : String(checkInTime || '08:15 AM');
      existing.checkOutTime = st === 'ABSENT' || st === 'EXCUSED' ? '-' : String(checkOutTime || '03:15 PM');
      existing.recordedById = req.currentUser!.id;
      if (prevStatus !== st) {
        recordAudit(
          req.currentUser,
          'ATTENDANCE_OVERRIDDEN',
          'Attendance',
          existing.id,
          `Changed attendance for student #${sid} on ${cleanDate} from ${prevStatus} to ${st}`,
        );
      }
      store.commit();
      res.json(enrichAttendance(existing));
      return;
    }

    const record = {
      id: store.nextId(),
      studentId: sid,
      classroomId: cid,
      subjectId: subId,
      periodNumber: pNum,
      date: cleanDate,
      checkInTime: st === 'ABSENT' || st === 'EXCUSED' ? '-' : String(checkInTime || '08:15 AM'),
      checkOutTime: st === 'ABSENT' || st === 'EXCUSED' ? '-' : String(checkOutTime || '03:15 PM'),
      status: st,
      notes: String(notes || ''),
      recordedById: req.currentUser!.id,
    };
    db.attendance.unshift(record);
    store.commit();
    res.status(201).json(enrichAttendance(record));
  });

  router.get('/attendance/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const record = store.getState().attendance.find((a) => a.id === id);
    if (!record) {
      sendNotFound(res, req.path, 'Attendance record not found');
      return;
    }
    res.json(enrichAttendance(record));
  });

  router.put('/attendance/:id', requireAuth, requireRole('ADMIN', 'TEACHER'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const record = db.attendance.find((a) => a.id === id);
    if (!record) {
      sendNotFound(res, req.path, 'Attendance record not found');
      return;
    }
    if (req.currentUser!.role === 'TEACHER') {
      const teacher = findTeacherForUser(req.currentUser!);
      if (
        !teacher ||
        !db.classroomSubjects.some(
          (cs) => cs.classroomId === record.classroomId && cs.teacherId === teacher.id,
        )
      ) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You can only update attendance for classrooms you teach.',
        });
        return;
      }
    }
    const lock = checkPeriodLock(req, 'attendance', {date: record.date});
    if (lock.locked) {
      res.status(423).json({status: 423, error: 'Locked', message: lock.message});
      return;
    }
    const prevStatus = record.status;
    const {date, checkInTime, checkOutTime, status, notes} = req.body ?? {};
    if (date) record.date = String(date);
    if (status && VALID_ATTENDANCE.includes(String(status).toUpperCase() as AttendanceStatus)) {
      record.status = String(status).toUpperCase() as AttendanceStatus;
    }
    if (checkInTime !== undefined) record.checkInTime = String(checkInTime);
    if (checkOutTime !== undefined) record.checkOutTime = String(checkOutTime);
    if (notes !== undefined) record.notes = String(notes);
    recordAudit(
      req.currentUser,
      'ATTENDANCE_OVERRIDDEN',
      'Attendance',
      record.id,
      `Updated attendance for student #${record.studentId} (${record.date}): ${prevStatus} -> ${record.status}`,
    );
    store.commit();
    res.json(enrichAttendance(record));
  });

  router.delete('/attendance/:id', requireAuth, requireRole('ADMIN', 'TEACHER'), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.attendance.findIndex((a) => a.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Attendance record not found');
      return;
    }
    const record = db.attendance[idx];
    if (req.currentUser!.role === 'TEACHER') {
      const teacher = findTeacherForUser(req.currentUser!);
      if (
        !teacher ||
        !db.classroomSubjects.some(
          (cs) => cs.classroomId === record.classroomId && cs.teacherId === teacher.id,
        )
      ) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You can only delete attendance for classrooms you teach.',
        });
        return;
      }
    }
    const lock = checkPeriodLock(req, 'attendance', {date: record.date});
    if (lock.locked) {
      res.status(423).json({status: 423, error: 'Locked', message: lock.message});
      return;
    }
    db.attendance.splice(idx, 1);
    store.commit();
    res.json({message: 'Attendance record deleted'});
  });

  // ========================
  // ANNOUNCEMENTS
  // ========================
  router.get('/announcements/count', requireAuth, (_req, res) => {
    res.json({count: store.getState().announcements.length});
  });

  router.get('/announcements/recent', requireAuth, (_req, res) => {
    const list = [...store.getState().announcements]
      .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate))
      .slice(0, 5);
    res.json(list);
  });

  router.get('/announcements/search', requireAuth, (req, res) => {
    const keyword = typeof req.query.keyword === 'string' ? req.query.keyword.trim().toLowerCase() : '';
    const rows = store
      .getState()
      .announcements.filter(
        (a) =>
          a.title.toLowerCase().includes(keyword) || a.content.toLowerCase().includes(keyword),
      );
    res.json(rows);
  });

  router.get('/announcements/author/:authorId', requireAuth, (req, res) => {
    const authorId = Number(req.params.authorId);
    res.json(store.getState().announcements.filter((a) => a.authorId === authorId));
  });

  router.get('/announcements/date-range', requireAuth, (req, res) => {
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : '';
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : '';
    let list = store.getState().announcements;
    if (startDate) list = list.filter((a) => a.publishedDate >= startDate);
    if (endDate) list = list.filter((a) => a.publishedDate <= endDate);
    res.json(list);
  });

  router.get('/announcements', requireAuth, (req, res) => {
    const keyword = typeof req.query.keyword === 'string' ? req.query.keyword.trim().toLowerCase() : '';
    let list = store.getState().announcements;
    if (keyword) {
      list = list.filter(
        (a) =>
          a.title.toLowerCase().includes(keyword) ||
          a.content.toLowerCase().includes(keyword) ||
          a.category.toLowerCase().includes(keyword),
      );
    }
    res.json(paginateAndSort(list as unknown as Record<string, unknown>[], req));
  });

  const createAnnouncementHandler = (req: AuthenticatedRequest, res: import('express').Response) => {
    const {title, content, category, audience, pinned} = req.body ?? {};
    const details: Record<string, string> = {};
    if (!title || typeof title !== 'string' || !title.trim()) details.title = 'Title is required';
    if (!content || typeof content !== 'string' || !content.trim()) {
      details.content = 'Content is required';
    }
    if (Object.keys(details).length > 0) {
      sendValidationError(res, req.path, details);
      return;
    }

    const db = store.getState();
    const record = {
      id: store.nextId(),
      title: title.trim(),
      content: content.trim(),
      category: (category || 'GENERAL') as 'ACADEMIC' | 'EVENT' | 'URGENT' | 'GENERAL',
      audience: (audience || 'ALL') as 'ALL' | 'TEACHERS' | 'STUDENTS',
      authorId: req.currentUser!.id,
      authorName: req.currentUser!.fullName,
      publishedDate: new Date().toISOString().slice(0, 10),
      pinned: Boolean(pinned),
    };
    db.announcements.unshift(record);
    store.commit();
    res.status(201).json(record);
  };

  router.post('/announcements', requireAuth, requireRole('ADMIN', 'TEACHER'), createAnnouncementHandler);
  router.post(
    '/announcements/create',
    requireAuth,
    requireRole('ADMIN', 'TEACHER'),
    createAnnouncementHandler,
  );

  router.get('/announcements/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const ann = store.getState().announcements.find((a) => a.id === id);
    if (!ann) {
      sendNotFound(res, req.path, 'Announcement not found');
      return;
    }
    res.json(ann);
  });

  router.put('/announcements/:id', requireAuth, requireRole('ADMIN', 'TEACHER'), (req, res) => {
    const id = Number(req.params.id);
    const ann = store.getState().announcements.find((a) => a.id === id);
    if (!ann) {
      sendNotFound(res, req.path, 'Announcement not found');
      return;
    }
    const {title, content, category, audience, pinned} = req.body ?? {};
    if (title) ann.title = String(title).trim();
    if (content) ann.content = String(content).trim();
    if (category) ann.category = category;
    if (audience) ann.audience = audience;
    if (typeof pinned === 'boolean') ann.pinned = pinned;
    store.commit();
    res.json(ann);
  });

  router.delete('/announcements/:id', requireAuth, requireRole('ADMIN', 'TEACHER'), (req, res) => {
    const id = Number(req.params.id);
    const db = store.getState();
    const idx = db.announcements.findIndex((a) => a.id === id);
    if (idx === -1) {
      sendNotFound(res, req.path, 'Announcement not found');
      return;
    }
    db.announcements.splice(idx, 1);
    store.commit();
    res.json({message: 'Announcement deleted'});
  });

  // ========================
  // TEACHER SCOPED PORTAL API
  // ========================
  function getTeacherAssignedClassSubjects(teacherId: number) {
    const db = store.getState();
    return db.classroomSubjects.filter((cs) => cs.teacherId === teacherId);
  }

  router.get('/teacher/classes', requireAuth, requireRole('TEACHER'), (req: AuthenticatedRequest, res) => {
    const db = store.getState();
    const teacher = findTeacherForUser(req.currentUser!);
    if (!teacher) {
      res.status(403).json({
        status: 403,
        error: 'Forbidden',
        message: 'Teacher profile is not linked to this account.',
      });
      return;
    }

    const assigned = getTeacherAssignedClassSubjects(teacher.id);
    const byClassroom = new Map<
      number,
      {
        classroomId: number;
        classroomName: string;
        grade: string;
        academicYear: string;
        roomNumber: string;
        capacity: number;
        studentCount: number;
        subjects: Array<{
          classroomSubjectId: number;
          subjectId: number;
          subjectCode: string;
          subjectName: string;
          schedule: string;
        }>;
      }
    >();

    for (const cs of assigned) {
      const classroom = db.classrooms.find((c) => c.id === cs.classroomId);
      const subject = db.subjects.find((s) => s.id === cs.subjectId);
      if (!classroom || !subject) continue;

      if (!byClassroom.has(classroom.id)) {
        const studentCount = db.studentClasses.filter(
          (sc) => sc.classroomId === classroom.id && sc.status === 'ENROLLED',
        ).length;
        byClassroom.set(classroom.id, {
          classroomId: classroom.id,
          classroomName: classroom.name,
          grade: classroom.grade,
          academicYear: classroom.academicYear,
          roomNumber: classroom.roomNumber,
          capacity: classroom.capacity,
          studentCount,
          subjects: [],
        });
      }

      byClassroom.get(classroom.id)!.subjects.push({
        classroomSubjectId: cs.id,
        subjectId: subject.id,
        subjectCode: subject.code,
        subjectName: subject.name,
        schedule: cs.schedule,
      });
    }

    const result = Array.from(byClassroom.values()).sort((a, b) =>
      a.classroomName.localeCompare(b.classroomName),
    );
    res.json(result);
  });

  router.get(
    '/teacher/classes/:id/students',
    requireAuth,
    requireRole('TEACHER'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      const classroomId = Number(req.params.id);
      const teacher = findTeacherForUser(req.currentUser!);
      if (!teacher) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'Teacher profile is not linked to this account.',
        });
        return;
      }

      const teachesRoom = db.classroomSubjects.some(
        (cs) => cs.classroomId === classroomId && cs.teacherId === teacher.id,
      );
      if (!teachesRoom) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You are not assigned to teach in this classroom.',
        });
        return;
      }

      const enrolled = db.studentClasses.filter(
        (sc) => sc.classroomId === classroomId && sc.status === 'ENROLLED',
      );
      const students = enrolled
        .map((sc) => {
          const st = db.students.find((s) => s.id === sc.studentId);
          if (!st) return null;
          return {
            id: st.id,
            studentCode: st.studentCode,
            fullName: st.fullName,
            email: st.email,
            gradeLevel: st.gradeLevel,
            guardianName: st.guardianName,
            guardianPhone: st.guardianPhone,
            avatarIndex: st.avatarIndex,
            enrolledDate: sc.enrolledDate,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .sort((a, b) => a.fullName.localeCompare(b.fullName));

      res.json(students);
    },
  );

  router.get(
    '/teacher/attendance',
    requireAuth,
    requireRole('TEACHER'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      const teacher = findTeacherForUser(req.currentUser!);
      if (!teacher) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'Teacher profile is not linked to this account.',
        });
        return;
      }

      const allowedClassroomIds = new Set(
        getTeacherAssignedClassSubjects(teacher.id).map((cs) => cs.classroomId),
      );
      const classroomIdParam = req.query.classroomId ? Number(req.query.classroomId) : null;
      const dateParam = typeof req.query.date === 'string' ? req.query.date.trim() : '';

      if (classroomIdParam !== null && !allowedClassroomIds.has(classroomIdParam)) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You can only view attendance for classes you teach.',
        });
        return;
      }

      let rows = db.attendance.filter((a) => allowedClassroomIds.has(a.classroomId));
      if (classroomIdParam !== null) {
        rows = rows.filter((a) => a.classroomId === classroomIdParam);
      }
      if (dateParam) {
        rows = rows.filter((a) => a.date === dateParam);
      }

      const enriched = rows
        .map(enrichAttendance)
        .sort((a, b) => b.date.localeCompare(a.date) || a.studentName.localeCompare(b.studentName));
      res.json(enriched);
    },
  );

  router.put(
    '/teacher/attendance',
    requireAuth,
    requireRole('TEACHER'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      const teacher = findTeacherForUser(req.currentUser!);
      if (!teacher) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'Teacher profile is not linked to this account.',
        });
        return;
      }

      const {classroomId, date, periodNumber, subjectId, records} = req.body ?? {};
      const cid = Number(classroomId);
      const cleanDate = typeof date === 'string' ? date.trim() : '';

      const classroom = db.classrooms.find((c) => c.id === cid);
      if (!classroom) {
        sendValidationError(res, req.path, {classroomId: 'Valid classroom is required'});
        return;
      }

      const teachesRoom =
        db.classroomSubjects.some((cs) => cs.classroomId === cid && cs.teacherId === teacher.id) ||
        classroom.homeroomTeacherId === teacher.id;
      if (!teachesRoom) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You are not assigned to take attendance for this classroom.',
        });
        return;
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
        sendValidationError(res, req.path, {date: 'Valid date (YYYY-MM-DD) is required'});
        return;
      }

      const lock = checkPeriodLock(req, 'attendance', {date: cleanDate});
      if (lock.locked) {
        res.status(423).json({status: 423, error: 'Locked', message: lock.message});
        return;
      }

      if (!Array.isArray(records) || records.length === 0) {
        sendValidationError(res, req.path, {records: 'At least one student attendance entry is required'});
        return;
      }

      const enrolledStudentIds = new Set(
        db.studentClasses
          .filter((sc) => sc.classroomId === cid && sc.status === 'ENROLLED')
          .map((sc) => sc.studentId),
      );

      for (const item of records) {
        const sid = Number(item?.studentId);
        const st = typeof item?.status === 'string' ? item.status.toUpperCase() : '';
        if (!enrolledStudentIds.has(sid)) {
          sendValidationError(res, req.path, {
            records: `Student #${sid} is not enrolled in this classroom`,
          });
          return;
        }
        if (!VALID_ATTENDANCE.includes(st as AttendanceStatus)) {
          sendValidationError(res, req.path, {
            records: 'Status must be PRESENT, ABSENT, LATE, or EXCUSED',
          });
          return;
        }
      }

      let updatedCount = 0;
      let createdCount = 0;
      const savedRecords = [];
      const pNum = periodNumber ? Number(periodNumber) : undefined;
      const subId = subjectId ? Number(subjectId) : undefined;

      for (const item of records) {
        const sid = Number(item.studentId);
        const st = String(item.status).toUpperCase() as AttendanceStatus;
        const notes = typeof item.notes === 'string' ? item.notes.trim() : '';

        const existing = db.attendance.find(
          (a) =>
            a.studentId === sid &&
            a.classroomId === cid &&
            a.date === cleanDate &&
            (a.periodNumber ?? undefined) === pNum,
        );
        if (existing) {
          existing.status = st;
          existing.notes = notes;
          existing.checkInTime =
            st === 'ABSENT' || st === 'EXCUSED'
              ? '-'
              : existing.checkInTime === '-'
                ? '08:15 AM'
                : existing.checkInTime;
          existing.checkOutTime =
            st === 'ABSENT' || st === 'EXCUSED'
              ? '-'
              : existing.checkOutTime === '-'
                ? '03:15 PM'
                : existing.checkOutTime;
          existing.recordedById = req.currentUser!.id;
          updatedCount += 1;
          savedRecords.push(enrichAttendance(existing));
        } else {
          const rec = {
            id: store.nextId(),
            studentId: sid,
            classroomId: cid,
            subjectId: subId,
            periodNumber: pNum,
            date: cleanDate,
            checkInTime:
              st === 'ABSENT' || st === 'EXCUSED' ? '-' : st === 'LATE' ? '08:35 AM' : '08:15 AM',
            checkOutTime: st === 'ABSENT' || st === 'EXCUSED' ? '-' : '03:15 PM',
            status: st,
            notes,
            recordedById: req.currentUser!.id,
          };
          db.attendance.unshift(rec);
          createdCount += 1;
          savedRecords.push(enrichAttendance(rec));
        }
      }

      recordAudit(
        req.currentUser,
        'ATTENDANCE_SAVED',
        'Attendance',
        cid,
        `Saved roll call for ${classroom.name} on ${cleanDate}${pNum ? ` (P${pNum})` : ''} — ${createdCount} created, ${updatedCount} updated`,
      );
      store.commit();
      res.json({updatedCount, createdCount, records: savedRecords});
    },
  );

  router.get(
    '/teacher/grades',
    requireAuth,
    requireRole('TEACHER'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      const teacher = findTeacherForUser(req.currentUser!);
      if (!teacher) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'Teacher profile is not linked to this account.',
        });
        return;
      }

      const assigned = getTeacherAssignedClassSubjects(teacher.id);
      const allowedPairSet = new Set(assigned.map((cs) => `${cs.classroomId}:${cs.subjectId}`));
      const allowedClassSet = new Set(assigned.map((cs) => cs.classroomId));

      const classroomIdParam = req.query.classroomId ? Number(req.query.classroomId) : null;
      const subjectIdParam = req.query.subjectId ? Number(req.query.subjectId) : null;
      const assessmentParam =
        typeof req.query.assessmentName === 'string' ? req.query.assessmentName.trim() : '';

      if (classroomIdParam !== null && subjectIdParam !== null) {
        if (!allowedPairSet.has(`${classroomIdParam}:${subjectIdParam}`)) {
          res.status(403).json({
            status: 403,
            error: 'Forbidden',
            message: 'You can only view grades for subjects you teach in this classroom.',
          });
          return;
        }
      } else if (classroomIdParam !== null && !allowedClassSet.has(classroomIdParam)) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You are not assigned to this classroom.',
        });
        return;
      }

      let rows = db.grades.filter((g) => allowedPairSet.has(`${g.classroomId}:${g.subjectId}`));
      if (classroomIdParam !== null) {
        rows = rows.filter((g) => g.classroomId === classroomIdParam);
      }
      if (subjectIdParam !== null) {
        rows = rows.filter((g) => g.subjectId === subjectIdParam);
      }
      if (assessmentParam) {
        const lower = assessmentParam.toLowerCase();
        rows = rows.filter((g) => g.assessmentName.toLowerCase() === lower);
      }

      res.json(rows.map(enrichGrade));
    },
  );

  router.put(
    '/teacher/grades',
    requireAuth,
    requireRole('TEACHER'),
    (req: AuthenticatedRequest, res) => {
      const db = store.getState();
      const teacher = findTeacherForUser(req.currentUser!);
      if (!teacher) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'Teacher profile is not linked to this account.',
        });
        return;
      }

      const {classroomId, subjectId, assessmentName, term, periodId, gradedDate, records} =
        req.body ?? {};
      const cid = Number(classroomId);
      const sid = Number(subjectId);
      const cleanAssessment = typeof assessmentName === 'string' ? assessmentName.trim() : '';

      const teachesPair = db.classroomSubjects.some(
        (cs) => cs.classroomId === cid && cs.subjectId === sid && cs.teacherId === teacher.id,
      );
      if (!teachesPair) {
        res.status(403).json({
          status: 403,
          error: 'Forbidden',
          message: 'You can only enter grades for classes and subjects assigned to you.',
        });
        return;
      }

      const subjectObj = db.subjects.find((s) => s.id === sid);
      const subjectMax = subjectObj?.maxScore && subjectObj.maxScore > 0 ? subjectObj.maxScore : 100;

      const cleanTerm = typeof term === 'string' && term.trim() ? term.trim() : 'Semester 1';
      const cleanDate =
        typeof gradedDate === 'string' && gradedDate.trim()
          ? gradedDate.trim()
          : new Date().toISOString().slice(0, 10);

      const lock = checkPeriodLock(req, 'grades', {
        date: cleanDate,
        term: cleanTerm,
        periodId: periodId ? Number(periodId) : undefined,
      });
      if (lock.locked) {
        res.status(423).json({status: 423, error: 'Locked', message: lock.message});
        return;
      }

      const details: Record<string, string> = {};
      if (!cleanAssessment) details.assessmentName = 'Exam type / assessment name is required';
      if (!Array.isArray(records) || records.length === 0) {
        details.records = 'Enter at least one student score to save';
      }
      if (Object.keys(details).length > 0) {
        sendValidationError(res, req.path, details);
        return;
      }

      const enrolledStudentIds = new Set(
        db.studentClasses
          .filter((sc) => sc.classroomId === cid && sc.status === 'ENROLLED')
          .map((sc) => sc.studentId),
      );

      for (const item of records) {
        const stId = Number(item?.studentId);
        const numScore = Number(item?.score);
        if (!enrolledStudentIds.has(stId)) {
          sendValidationError(res, req.path, {
            records: `Student #${stId} is not enrolled in this classroom`,
          });
          return;
        }
        if (!Number.isFinite(numScore) || numScore < 0 || numScore > subjectMax) {
          sendValidationError(res, req.path, {
            score: `Every score must be between 0 and ${subjectMax}`,
          });
          return;
        }
      }

      let updatedCount = 0;
      let createdCount = 0;
      const savedRecords = [];

      for (const item of records) {
        const stId = Number(item.studentId);
        const numScore = Math.round(Number(item.score) * 10) / 10;
        const remarks = typeof item.remarks === 'string' ? item.remarks.trim() : '';
        const competencyRating =
          typeof item.competencyRating === 'string' ? item.competencyRating.trim() : undefined;
        const conductRating =
          typeof item.conductRating === 'string' ? item.conductRating.trim() : undefined;

        const existing = db.grades.find(
          (g) =>
            g.studentId === stId &&
            g.classroomId === cid &&
            g.subjectId === sid &&
            g.assessmentName.toLowerCase() === cleanAssessment.toLowerCase() &&
            g.term.toLowerCase() === cleanTerm.toLowerCase(),
        );

        if (existing) {
          existing.score = numScore;
          existing.maxScore = subjectMax;
          existing.letterGrade = computeLetterGrade(numScore, subjectMax);
          existing.teacherId = teacher.id;
          existing.term = cleanTerm;
          existing.periodId = periodId ? Number(periodId) : lock.period?.id;
          existing.gradedDate = cleanDate;
          if (competencyRating !== undefined) existing.competencyRating = competencyRating;
          if (conductRating !== undefined) existing.conductRating = conductRating;
          if (item.remarks !== undefined) existing.remarks = remarks;
          updatedCount += 1;
          savedRecords.push(enrichGrade(existing));
        } else {
          const rec = {
            id: store.nextId(),
            studentId: stId,
            classroomId: cid,
            subjectId: sid,
            teacherId: teacher.id,
            periodId: periodId ? Number(periodId) : lock.period?.id,
            term: cleanTerm,
            assessmentName: cleanAssessment,
            score: numScore,
            maxScore: subjectMax,
            letterGrade: computeLetterGrade(numScore, subjectMax),
            competencyRating,
            conductRating,
            remarks,
            gradedDate: cleanDate,
          };
          db.grades.unshift(rec);
          createdCount += 1;
          savedRecords.push(enrichGrade(rec));
        }
      }

      recordAudit(
        req.currentUser,
        'GRADE_SAVED',
        'Grade',
        `${cid}:${sid}`,
        `Saved ${cleanAssessment} (${cleanTerm}) for ${subjectObj?.name || 'Subject'} — ${createdCount} created, ${updatedCount} updated`,
      );
      store.commit();
      res.json({updatedCount, createdCount, records: savedRecords});
    },
  );

  // ========================
  // STUDENT PORTAL (JWT-SCOPED, READ-ONLY, ENROLLMENT-BACKED)
  // ========================
  function resolveStudentContext(req: AuthenticatedRequest, res: import('express').Response) {
    const db = store.getState();
    const student = findStudentForUser(req.currentUser!);
    if (!student) {
      res.status(403).json({
        status: 403,
        error: 'Forbidden',
        message: 'Student profile is not linked to this account.',
      });
      return null;
    }
    const enrollments = db.studentClasses.filter(
      (sc) => sc.studentId === student.id && (sc.status === 'ENROLLED' || sc.status === 'COMPLETED'),
    );
    const enrolledClassroomIds = new Set(enrollments.map((sc) => sc.classroomId));
    return {db, student, enrollments, enrolledClassroomIds};
  }

  router.get(
    '/student/me',
    requireAuth,
    requireRole('STUDENT'),
    (req: AuthenticatedRequest, res) => {
      const ctx = resolveStudentContext(req, res);
      if (!ctx) return;
      const {db, student, enrollments} = ctx;

      const enrolledClassrooms = enrollments
        .map((sc) => {
          const cls = db.classrooms.find((c) => c.id === sc.classroomId);
          const homeroom = cls?.homeroomTeacherId
            ? db.teachers.find((t) => t.id === cls.homeroomTeacherId)
            : undefined;
          return {
            enrollmentId: sc.id,
            classroomId: sc.classroomId,
            classroomName: cls?.name ?? `Classroom #${sc.classroomId}`,
            grade: cls?.grade ?? '',
            educationLevel: cls?.educationLevel ?? inferEducationLevel(student.gradeLevel),
            stream: cls?.stream ?? 'GENERAL',
            academicYear: cls?.academicYear ?? '',
            homeroomTeacherName: homeroom?.fullName ?? 'Unassigned',
            enrolledDate: sc.enrolledDate,
            status: sc.status,
          };
        })
        .sort((a, b) => b.academicYear.localeCompare(a.academicYear));

      const primaryEnrollment =
        enrolledClassrooms.find((e) => e.status === 'ENROLLED') || enrolledClassrooms[0];

      res.json({
        ...student,
        classroomId: primaryEnrollment?.classroomId ?? null,
        classroomName: primaryEnrollment?.classroomName ?? 'Not enrolled',
        homeroomTeacherName: primaryEnrollment?.homeroomTeacherName ?? 'Unassigned',
        educationLevel:
          primaryEnrollment?.educationLevel ?? inferEducationLevel(student.gradeLevel),
        stream: primaryEnrollment?.stream ?? 'GENERAL',
        enrolledClassrooms,
      });
    },
  );

  router.get(
    '/student/me/attendance',
    requireAuth,
    requireRole('STUDENT'),
    (req: AuthenticatedRequest, res) => {
      const ctx = resolveStudentContext(req, res);
      if (!ctx) return;
      const {db, student, enrolledClassroomIds} = ctx;

      const month = typeof req.query.month === 'string' ? req.query.month.trim() : '';
      const period = typeof req.query.period === 'string' ? req.query.period.trim().toUpperCase() : '';
      if (month && !/^\d{4}-\d{2}$/.test(month)) {
        sendValidationError(res, req.path, {month: 'Month must use YYYY-MM format'});
        return;
      }

      const periodObj =
        period === 'SEMESTER_1'
          ? db.gradingPeriods.find((p) => p.type === 'SEMESTER_1')
          : period === 'SEMESTER_2'
            ? db.gradingPeriods.find((p) => p.type === 'SEMESTER_2')
            : undefined;

      const rows = db.attendance
        .filter((a) => {
          if (a.studentId !== student.id) return false;
          if (!enrolledClassroomIds.has(a.classroomId)) return false;
          if (month && !a.date.startsWith(month)) return false;
          if (periodObj && (a.date < periodObj.startDate || a.date > periodObj.endDate)) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.date.localeCompare(a.date))
        .map(enrichAttendance);

      res.json(rows);
    },
  );

  router.get(
    '/student/me/attendance/summary',
    requireAuth,
    requireRole('STUDENT'),
    (req: AuthenticatedRequest, res) => {
      const ctx = resolveStudentContext(req, res);
      if (!ctx) return;
      const {db, student, enrolledClassroomIds} = ctx;

      const month = typeof req.query.month === 'string' ? req.query.month.trim() : '';
      const period = typeof req.query.period === 'string' ? req.query.period.trim().toUpperCase() : '';
      if (month && !/^\d{4}-\d{2}$/.test(month)) {
        sendValidationError(res, req.path, {month: 'Month must use YYYY-MM format'});
        return;
      }

      const periodObj =
        period === 'SEMESTER_1'
          ? db.gradingPeriods.find((p) => p.type === 'SEMESTER_1')
          : period === 'SEMESTER_2'
            ? db.gradingPeriods.find((p) => p.type === 'SEMESTER_2')
            : undefined;

      const rows = db.attendance.filter((a) => {
        if (a.studentId !== student.id) return false;
        if (!enrolledClassroomIds.has(a.classroomId)) return false;
        if (month && !a.date.startsWith(month)) return false;
        if (periodObj && (a.date < periodObj.startDate || a.date > periodObj.endDate)) {
          return false;
        }
        return true;
      });

      const present = rows.filter((r) => r.status === 'PRESENT').length;
      const late = rows.filter((r) => r.status === 'LATE').length;
      const absent = rows.filter((r) => r.status === 'ABSENT').length;
      const excused = rows.filter((r) => r.status === 'EXCUSED').length;
      const total = rows.length;
      const attended = present + late;
      const attendanceRate = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;

      res.json({
        month: month || null,
        period: period || null,
        total,
        present,
        late,
        absent,
        excused,
        attended,
        attendanceRate,
      });
    },
  );

  router.get(
    '/student/me/grades',
    requireAuth,
    requireRole('STUDENT'),
    (req: AuthenticatedRequest, res) => {
      const ctx = resolveStudentContext(req, res);
      if (!ctx) return;
      const {db, student, enrolledClassroomIds} = ctx;

      const rows = db.grades
        .filter((g) => g.studentId === student.id && enrolledClassroomIds.has(g.classroomId))
        .sort((a, b) => b.gradedDate.localeCompare(a.gradedDate))
        .map(enrichGrade);

      res.json(rows);
    },
  );

  // ========================
  // ADMIN DASHBOARD STATS
  // ========================
  const dashboardStatsHandler = (_req: import('express').Request, res: import('express').Response) => {
    const db = store.getState();
    const today = new Date().toISOString().slice(0, 10);
    const nonDeletedStudents = db.students.filter((s) => !s.deletedAt);
    const nonDeletedTeachers = db.teachers.filter((t) => !t.deletedAt);
    const activeStudentList = nonDeletedStudents.filter((s) => s.status === 'ACTIVE');
    const activeStudents = activeStudentList.length;
    const activeTeachers = nonDeletedTeachers.filter((t) => t.status === 'ACTIVE').length;
    const activeEnrollments = db.studentClasses.filter((sc) => sc.status === 'ENROLLED').length;
    const totalCapacity = db.classrooms.reduce((sum, c) => sum + (c.capacity || 0), 0);

    const studentsByLevel = {
      PRIMARY: 0,
      LOWER_SECONDARY: 0,
      UPPER_SECONDARY: 0,
    };
    const studentsByGender = {
      MALE: 0,
      FEMALE: 0,
    };
    for (const s of activeStudentList) {
      const lvl = inferEducationLevel(s.gradeLevel);
      studentsByLevel[lvl] += 1;
      if (s.gender === 'FEMALE') studentsByGender.FEMALE += 1;
      else studentsByGender.MALE += 1;
    }

    const present = db.attendance.filter((a) => a.status === 'PRESENT').length;
    const late = db.attendance.filter((a) => a.status === 'LATE').length;
    const absent = db.attendance.filter((a) => a.status === 'ABSENT').length;
    const excused = db.attendance.filter((a) => a.status === 'EXCUSED').length;
    const totalAtt = db.attendance.length;
    const attendanceRate = totalAtt > 0 ? Math.round(((present + late) / totalAtt) * 1000) / 10 : 100;

    const todayAtt = db.attendance.filter((a) => a.date === today);
    const todayAttRate =
      todayAtt.length > 0
        ? Math.round(
            (todayAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length /
              todayAtt.length) *
              1000,
          ) / 10
        : attendanceRate;

    const classroomOccupancy = db.classrooms.map((c) => {
      const enrolled = db.studentClasses.filter(
        (sc) => sc.classroomId === c.id && sc.status === 'ENROLLED',
      ).length;
      const teacher = c.homeroomTeacherId
        ? db.teachers.find((t) => t.id === c.homeroomTeacherId)
        : undefined;
      return {
        id: c.id,
        name: c.name,
        grade: c.grade,
        educationLevel: c.educationLevel,
        stream: c.stream,
        roomNumber: c.roomNumber,
        homeroomTeacherName: teacher?.fullName ?? 'Unassigned',
        enrolled,
        capacity: c.capacity,
      };
    });

    // Pending operational alerts: classrooms with enrolled students missing today's attendance,
    // and class-subject pairs with unsubmitted grades.
    const pendingAlerts: Array<{
      type: 'MISSING_ATTENDANCE' | 'UNSUBMITTED_GRADES';
      classroomId: number;
      classroomName: string;
      subjectName?: string;
      message: string;
    }> = [];

    for (const c of db.classrooms) {
      const enrolledCount = db.studentClasses.filter(
        (sc) => sc.classroomId === c.id && sc.status === 'ENROLLED',
      ).length;
      if (enrolledCount === 0) continue;
      const hasTodayAtt = db.attendance.some((a) => a.classroomId === c.id && a.date === today);
      if (!hasTodayAtt) {
        pendingAlerts.push({
          type: 'MISSING_ATTENDANCE',
          classroomId: c.id,
          classroomName: c.name,
          message: `Daily attendance for ${c.name} has not been submitted today (${today}).`,
        });
      }
    }

    for (const cs of db.classroomSubjects) {
      const c = db.classrooms.find((r) => r.id === cs.classroomId);
      const s = db.subjects.find((sub) => sub.id === cs.subjectId);
      const enrolledCount = db.studentClasses.filter(
        (sc) => sc.classroomId === cs.classroomId && sc.status === 'ENROLLED',
      ).length;
      if (!c || !s || enrolledCount === 0) continue;
      const hasGrades = db.grades.some(
        (g) => g.classroomId === cs.classroomId && g.subjectId === cs.subjectId,
      );
      if (!hasGrades) {
        pendingAlerts.push({
          type: 'UNSUBMITTED_GRADES',
          classroomId: c.id,
          classroomName: c.name,
          subjectName: s.name,
          message: `${c.name} · ${s.name} has no submitted grades yet for the current term.`,
        });
      }
    }

    res.json({
      totalStudents: nonDeletedStudents.length,
      activeStudents,
      totalTeachers: nonDeletedTeachers.length,
      activeTeachers,
      totalSubjects: db.subjects.length,
      totalClassrooms: db.classrooms.length,
      totalEnrollments: db.studentClasses.length,
      activeEnrollments,
      totalCapacity,
      totalUsers: db.users.length,
      studentsByLevel,
      studentsByGender,
      todayAttendanceRate: todayAttRate,
      pendingAlerts,
      attendanceSummary: {
        present,
        late,
        absent,
        excused,
        total: totalAtt,
        rate: attendanceRate,
      },
      classroomOccupancy,
    });
  };

  router.get('/dashboard/stats', requireAuth, requireRole('ADMIN'), dashboardStatsHandler);
  router.get('/admin/dashboard/stats', requireAuth, requireRole('ADMIN'), dashboardStatsHandler);

  registerK12Routes(router);

  return router;
}
