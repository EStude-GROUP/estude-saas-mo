const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
// Exercise the real TypeScript modules with only native runtime dependencies replaced.
function sandbox(settings = {}) {
  const cache = new Map(); const storage = new Map();
  const context = { fetch: async () => { throw new Error('Set fetch per test'); }, FormData, Response, URL, URLSearchParams, AbortController, setTimeout, clearTimeout, __DEV__: false,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, val) => storage.set(key, val), removeItem: key => storage.delete(key) } };
  context.globalThis = context;
  function load(name) {
    if (name === '@/config/env') return { env: settings.env ?? { apiUrl: 'https://api.test/api/v1', schoolDirectoryUrl: 'https://directory.test/api/v1' } };
    if (name === 'react-native') return { Platform: { OS: 'web' } };
    if (name === 'expo-file-system') return {};
    if (name === 'expo-print' || name === 'expo-sharing') return {};
    const file = path.resolve(__dirname, '..', name.replace(/^@\//, 'src/')) + '.ts';
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    vm.runInNewContext(`(function(require,module,exports){${source}\n})`, context, { filename: file })(load, mod, mod.exports);
    return mod.exports;
  }
  return { context, load, storage };
}
const response = (data, status = 200) => new Response(JSON.stringify({ success: status < 400, data, message: status < 400 ? 'OK' : 'Error' }), { status });

test('notification routes retain course/document context and reject external or unsupported paths', () => {
  const { studentRouteFromUrl: route } = sandbox().load('@/navigation/student-routes');
  assert.equal(route('https://evil.test/student/exams/1'), null);
  assert.equal(route('/teacher/exams/1'), null);
  assert.equal(route('/student/exams/1/delete'), null);
  assert.equal(route('/student/courses/%2fadmin/2'), null);
  assert.equal(route('/student/unknown'), null);
  assert.equal(route('/student/calendar').screen, 'calendar');
  assert.equal(route('/student/calendar/unknown'), null);
  assert.equal(route('/student/courses/c/s?materialId=m').materialId, 'm');
  assert.equal(route('/student/attempts/a/study?tab=practice').screen, 'analysis');
  assert.equal(route('/student/learning-plans/p/practice').planId, 'p');
  assert.equal(route('/student/study-coach/materials/m/flashcards').materialId, 'm');
  assert.equal(route('/student/review/quiz?documentId=m').materialId, 'm');
  assert.equal(route('/student/study-coach/practice-results/p').practiceAttemptId, 'p');
});
test('grades distinguish incomplete assessments from legitimate zero; multi-choice toggles independently', () => {
  const { formatGrade, outcomeLabel, choosePracticeOption } = sandbox().load('@/features/student/student-view');
  assert.equal(formatGrade(null), '—'); assert.equal(formatGrade(0), '0.0'); assert.equal(formatGrade('PASS'), 'Đạt');
  assert.equal(outcomeLabel({ complete: false, average: 0 }), 'Chưa đủ đánh giá');
  assert.equal(outcomeLabel({ complete: true, average: 0 }), '0.0');
  assert.deepEqual(Array.from(choosePracticeOption(['a'], 'b', true)), ['a', 'b']);
  assert.deepEqual(Array.from(choosePracticeOption(['a', 'b'], 'a', true)), ['b']);
  assert.deepEqual(Array.from(choosePracticeOption(['a'], 'b', false)), ['b']);
});
test('hard practice uses the persisted start time and locks after expiry without resetting on reopen', () => {
  const { practiceRemainingSeconds: remaining } = sandbox().load('@/features/student/student-view');
  const start = '2026-10-03T01:00:00Z';
  assert.equal(remaining(start, 1, Date.parse(start) + 120_000), 180);
  assert.equal(remaining(start, 1, Date.parse(start) + 301_000), 0);
  assert.equal(remaining(start, 5, Date.parse(start) + 120_000), 480);
  assert.equal(remaining('invalid', 1), 0);
});
test('concurrent authenticated requests refresh once and replay with the fresh token', async () => {
  const { context, load } = sandbox(); const api = load('@/lib/api-client'); let refreshes = 0; let expires = 0; const seen = [];
  api.configureApiSession('old', async () => { refreshes++; await new Promise(resolve => setTimeout(resolve, 10)); return 'fresh'; }, () => expires++);
  context.fetch = async (_url, options) => { seen.push(options.headers.Authorization); return options.headers.Authorization === 'Bearer old' ? response(null, 401) : response('done'); };
  assert.deepEqual(await Promise.all(['/grades', '/courses', '/plans'].map(p => api.apiRequest(p, { accessToken: 'old' }))), ['done', 'done', 'done']);
  assert.equal(refreshes, 1); assert.equal(expires, 0); assert.equal(seen.filter(t => t === 'Bearer fresh').length, 3);
});
test('an unavailable refresh endpoint preserves the session; an invalid refresh expires it', async () => {
  const { context, load } = sandbox(); const api = load('@/lib/api-client'); let expires = 0;
  context.fetch = async () => response(null, 401);
  api.configureApiSession('old', async () => { throw new api.ApiError('offline', 0); }, () => expires++);
  await assert.rejects(api.apiRequest('/grades', { accessToken: 'old' }), e => e.status === 0); assert.equal(expires, 0);
  api.configureApiSession('old', async () => { throw new api.ApiError('expired', 401); }, () => expires++);
  await assert.rejects(api.apiRequest('/grades', { accessToken: 'old' }), e => e.status === 401); assert.equal(expires, 1);
});
test('logout while refreshing cannot restore or replay the obsolete session', async () => {
  const { context, load } = sandbox(); const api = load('@/lib/api-client'); let finishRefresh; let calls = 0; let expiredNewSession = false;
  api.configureApiSession('old', () => new Promise(resolve => { finishRefresh = resolve; }), () => {});
  context.fetch = async () => { calls++; return response(null, 401); };
  const request = api.apiRequest('/grades', { accessToken: 'old' });
  await new Promise(resolve => setTimeout(resolve, 0));
  api.configureApiSession(null, null, null); api.configureApiSession('different-user', async () => 'different-user-new', () => { expiredNewSession = true; });
  finishRefresh('fresh-but-obsolete');
  await assert.rejects(request, e => e.status === 401); assert.equal(calls, 1); assert.equal(expiredNewSession, false);
});
test('multipart avatar requests preserve the browser/native content boundary', async () => {
  const { context, load } = sandbox(); const api = load('@/lib/api-client'); const body = new FormData(); body.append('file', new Blob(['png']), 'avatar.png');
  context.fetch = async (_url, options) => { assert.equal(options.body, body); assert.equal(options.headers['Content-Type'], undefined); assert.equal(options.credentials, 'include'); return response({ id: 'student' }); };
  await api.apiRequest('/auth/profile/avatar', { method: 'POST', accessToken: 't', body });
});
test('analysis is generated only when missing; authorization failures never create analyses', async () => {
  const { context, load } = sandbox(); const { loadStudentAnalysis } = load('@/features/student/api/student-api'); const calls = [];
  context.fetch = async (url, options) => { calls.push([url, options.method ?? 'GET']); return options.method === 'POST' ? response({ id: 'analysis' }) : response(null, 404); };
  assert.equal((await loadStudentAnalysis('t', 'attempt')).id, 'analysis'); assert.equal(calls.length, 2); assert.equal(calls[1][1], 'POST');
  calls.length = 0; context.fetch = async () => { calls.push('GET'); return response(null, 403); };
  await assert.rejects(loadStudentAnalysis('t', 'attempt'), e => e.status === 403); assert.equal(calls.length, 1);
});
test('student API contracts use exact endpoints, verbs and payloads for grades, practice, plans and quiz', async () => {
  const { context, load } = sandbox(); const calls = [];
  context.fetch = async (url, options) => { calls.push({ path: new URL(url).pathname + new URL(url).search, method: options.method ?? 'GET', body: options.body ? JSON.parse(options.body) : null }); return response({}); };
  const { studentApi: student } = load('@/features/student/api/student-api');
  const { studyCoachApi: coach } = load('@/features/study-coach/api/study-coach-api');
  await student.grades('t'); await student.startPractice('t', 'set', 'attempt', 'HARD'); await student.hint('t', 'set', 'attempt', 'question');
  await student.difficulty('t', 'plan', 'task', 'Cần ví dụ'); await coach.submitQuizAnswer('t', 'attempt', 'q', [], 'evt', 'Đáp án'); await coach.quizHistory('t', 'doc'); await coach.getFlashcardQueue('t', 'doc', 'ALL');
  assert.equal(calls[0].path, '/api/v1/gradebooks/students/me'); assert.deepEqual(calls[1].body, { attemptId: 'attempt', mode: 'HARD' });
  assert.equal(calls[2].method, 'POST'); assert.equal(calls[2].path, '/api/v1/study-practice-sets/set/questions/question/hint');
  assert.deepEqual(calls[3].body, { note: 'Cần ví dụ' }); assert.equal(calls[4].body.textAnswer, 'Đáp án'); assert.equal('selectedOptionIndexes' in calls[4].body, false);
  assert.equal(calls[5].path, '/api/v1/study-coach/quizzes/history?documentId=doc'); assert.equal(calls[6].path, '/api/v1/study-coach/flashcards/due?mode=ALL&documentId=doc');
});
test('exam drafts are isolated by user/attempt, restored after reopening, and reject malformed answers', async () => {
  const { load, storage } = sandbox(); const drafts = load('@/lib/exam-draft'); const answer = { questionId: 'q', selectedOptionIds: ['a'], essayText: '', flagged: true };
  drafts.writeExamDraft('student-1', 'attempt', [answer]); assert.equal((await drafts.readExamDraft('student-1', 'attempt'))[0].flagged, true);
  assert.equal((await drafts.readExamDraft('student-2', 'attempt')).length, 0); assert.equal((await drafts.readExamDraft('student-1', 'other')).length, 0);
  storage.set('estude.exam.' + encodeURIComponent('https://api.test/api/v1') + '.student-1.attempt', JSON.stringify([{ ...answer, selectedOptionIds: [9] }])); assert.equal((await drafts.readExamDraft('student-1', 'attempt')).length, 0);
  drafts.writeExamDraft('student-1', 'attempt', [answer]); drafts.clearExamDraft('student-1', 'attempt'); assert.equal((await drafts.readExamDraft('student-1', 'attempt')).length, 0);
});
test('chat retries use valid stable ids, message history merges deterministically, and attachment limits match server', () => {
  const { chatMessageId, mergeChatMessages, validateChatFile } = sandbox().load('@/lib/chat-view'); assert.match(chatMessageId(), /^[a-f0-9]{24}$/);
  const m1 = { id: '1', createdAt: '2026-10-03T09:00:00Z' }; const m2 = { id: '2', createdAt: '2026-10-03T09:00:00Z' };
  assert.deepEqual(Array.from(mergeChatMessages([m2], [m1, m2]), m => m.id), ['1', '2']);
  assert.equal(validateChatFile({ name: 'x.pdf', size: 10 * 1024 * 1024, mimeType: 'application/pdf' }), null);
  assert.ok(validateChatFile({ name: 'x.pdf', size: 10 * 1024 * 1024 + 1 })); assert.ok(validateChatFile({ name: 'x.sh', size: 1, mimeType: 'application/x-sh' }));
});
test('PDF export escapes user and AI content; password validation matches the server rules', () => {
  const { quizPrintHtml } = sandbox().load('@/lib/quiz-export');
  const html = quizPrintHtml({ title: '<script>bad</script>', questions: [{ order: 1, type: 'FILL_BLANK', content: '<img src=x onerror=bad>', options: [] }] });
  assert.equal(html.includes('<script>'), false); assert.equal(html.includes('<img src=x'), false); assert.ok(html.includes('&lt;script&gt;'));
  const { passwordError } = sandbox().load('@/lib/account-validation'); assert.equal(passwordError('Strong@123', 'Strong@123'), null); assert.ok(passwordError('password', 'password')); assert.ok(passwordError('Strong@ 123', 'Strong@ 123')); assert.ok(passwordError('Strong@123', 'Other@123'));
});

test("mobile login always uses the student portal and only accepts student accounts", async () => {
  const { context, load } = sandbox();
  const auth = load("@/features/auth/api/auth-api").authApi;
  let role = "STUDENT";
  context.fetch = async (url, options) => {
    assert.equal(new URL(url).pathname, "/api/v1/auth/student/mobile/login");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), { accountName: "student.test", password: "Strong@123" });
    return response({ accessToken: "test-token", user: { role } });
  };
  const payload = { accountName: "student.test", password: "Strong@123" };
  assert.equal((await auth.login(payload)).user.role, "STUDENT");
  for (role of ["TEACHER", "ADMIN", "PARENT"]) {
    await assert.rejects(auth.login(payload), error => error.status === 403);
  }
});
test("mobile session restoration rejects non-student accounts returned by auth/me", async () => {
  const { context, load } = sandbox();
  const auth = load("@/features/auth/api/auth-api").authApi;
  let role = "STUDENT";
  context.fetch = async (url, options) => {
    assert.equal(new URL(url).pathname, "/api/v1/auth/me");
    assert.equal(options.headers.Authorization, "Bearer test-token");
    return response({ role });
  };
  assert.equal((await auth.getCurrentUser("test-token")).role, "STUDENT");
  for (role of ["TEACHER", "ADMIN", "PARENT"]) {
    await assert.rejects(auth.getCurrentUser("test-token"), error => error.status === 403);
  }
});

test('merged LMS contracts keep calendar, lesson access and attendance concurrency', async () => {
  const { context, load } = sandbox();
  const calls = [];
  context.fetch = async (url, options) => {
    const address = new URL(url);
    calls.push({ path: address.pathname, params: address.searchParams,
      method: options.method ?? 'GET', body: options.body ? JSON.parse(options.body) : null });
    return response({});
  };
  const { learningApi } = load('@/features/learning/api/learning-api');
  const { calendarApi } = load('@/features/learning/api/calendar-api');
  await calendarApi.range('t', '2026-10-01', '2026-10-31');
  await learningApi.getStudentCourseProgress('t', 'class/1', 'subject/1');
  await learningApi.getResourceAccess('t', 'resource/1');
  await learningApi.completeEmptyLesson('t', 'lesson/1');
  const version = { expectedUpdatedAt: '2026-10-06T09:00:00.000Z', expectedReopenedCount: 1 };
  const records = [{ studentId: 'student', status: 'LATE', note: 'Đi muộn' }];
  await learningApi.saveAttendanceMarks('t', 'session/1', records, version, 'Điều chỉnh');
  await learningApi.finalizeAttendanceSession('t', 'session/1', version);
  await learningApi.reopenAttendanceSession('t', 'session/1', 'Cập nhật', version);
  assert.equal(calls[0].path, '/api/v1/student/calendar');
  assert.equal(calls[0].params.get('from'), '2026-10-01');
  assert.equal(calls[0].params.get('to'), '2026-10-31');
  assert.equal(calls[1].path, '/api/v1/student/courses/class%2F1/subject%2F1/progress');
  assert.equal(calls[2].path, '/api/v1/student/lesson-resources/resource%2F1/access');
  assert.equal(calls[3].path, '/api/v1/student/lessons/lesson%2F1/complete');
  assert.equal(calls[3].method, 'POST');
  assert.equal(calls[4].path, '/api/v1/attendance/sessions/session%2F1/records');
  assert.equal(calls[4].method, 'PUT');
  assert.deepEqual(calls[4].body, { records, reason: 'Điều chỉnh', ...version });
  assert.equal(calls[5].method, 'POST');
  assert.equal(calls[5].path, '/api/v1/attendance/sessions/session%2F1/finalize');
  assert.deepEqual(calls[5].body, version);
  assert.equal(calls[6].path, '/api/v1/attendance/sessions/session%2F1/reopen');
  assert.deepEqual(calls[6].body, { reason: 'Cập nhật', ...version });
});

test('merged learning API preserves local chat pagination and file attachments', async () => {
  const { context, load } = sandbox();
  const calls = [];
  context.fetch = async (url, options) => {
    calls.push({ url: new URL(url), method: options.method ?? 'GET', body: options.body });
    return response({});
  };
  const { learningApi } = load('@/features/learning/api/learning-api');
  await learningApi.getChatMessages('t', 'class/1', { before: '2026-10-06T09:00:00Z', beforeId: 'message' });
  const payload = { fileName: 'notes.pdf', contentType: 'application/pdf', size: 100 };
  await learningApi.chatUploadUrl('t', 'class/1', payload);
  await learningApi.chatAttachmentUrl('t', 'attachment/1', true);
  assert.equal(calls[0].url.pathname, '/api/v1/classes/class%2F1/chat/messages');
  assert.equal(calls[0].url.searchParams.get('limit'), '40');
  assert.equal(calls[0].url.searchParams.get('beforeId'), 'message');
  assert.equal(calls[0].url.searchParams.get('before'), '2026-10-06T09:00:00Z');
  assert.equal(calls[1].url.pathname, '/api/v1/classes/class%2F1/chat/attachments/upload-url');
  assert.equal(calls[1].method, 'POST');
  assert.deepEqual(JSON.parse(calls[1].body), payload);
  assert.equal(calls[2].url.pathname, '/api/v1/classes/chat/attachments/attachment%2F1/url');
  assert.equal(calls[2].url.searchParams.get('preview'), 'true');
});

test("email OTP recovery stays public; first-login verification is authenticated and binds the submitted email", async () => {
  const { context, load } = sandbox();
  const calls = [];
  context.fetch = async (url, options) => {
    calls.push({
      path: new URL(url).pathname,
      method: options.method,
      authorization: options.headers.Authorization,
      body: JSON.parse(options.body),
    });
    return response({
      challengeId: "507f1f77bcf86cd799439011",
      expiresIn: 600,
      retryAfter: 60,
    });
  };
  const auth = load("@/features/auth/api/auth-api").authApi;
  const payload = {
    challengeId: "507f1f77bcf86cd799439011",
    code: "123456",
    newPassword: "New@12345",
    confirmNewPassword: "New@12345",
  };
  await auth.requestPasswordReset("student.one");
  await auth.resetPassword(payload);
  await auth.requestFirstLoginOtp("student-token", "new@example.test");
  await auth.completeFirstLogin("student-token", {
    ...payload,
    email: "new@example.test",
  });
  assert.deepEqual(
    calls.map((call) => call.path),
    [
      "/api/v1/auth/student/password-reset/request",
      "/api/v1/auth/student/password-reset/confirm",
      "/api/v1/auth/student/first-login/request-otp",
      "/api/v1/auth/student/first-login/complete",
    ],
  );
  assert.equal(
    calls.every((call) => call.method === "POST"),
    true,
  );
  assert.equal(calls[0].authorization, undefined);
  assert.equal(calls[1].authorization, undefined);
  assert.equal(calls[2].authorization, "Bearer student-token");
  assert.equal(calls[3].authorization, "Bearer student-token");
  assert.deepEqual(calls[0].body, { accountName: "student.one" });
  assert.deepEqual(calls[1].body, payload);
  assert.deepEqual(calls[2].body, { email: "new@example.test" });
  assert.deepEqual(calls[3].body, { ...payload, email: "new@example.test" });
  context.fetch = async () => response(null, 400);
  await assert.rejects(
    auth.resetPassword(payload),
    (error) => error.status === 400,
  );
});

test("student links preserve assignment lesson/history and material-plan practice; unsupported suffixes stay blocked", () => {
  const { studentRouteFromUrl: route } = sandbox().load(
    "@/navigation/student-routes",
  );
  assert.equal(route("/student").screen, "home");
  assert.equal(route("/student/assignments?lessonId=l%201").lessonId, "l 1");
  assert.equal(route("/student/assignments/a?history=1").history, true);
  assert.equal(
    route("/student/learning-plans/p/practice").screen,
    "plan-practice",
  );
  assert.equal(route("/student/settings/sessions").screen, "profile");
  for (const value of [
    "/student/assignments/a/delete",
    "/student/study-coach/materials/d/quiz/more",
    "/student/study-coach/materials/d/unknown",
    "/student/review/quiz/more",
    "/student/courses/c/%2F",
    "/student/study-coach/practice/a/more",
  ])
    assert.equal(route(value), null);
});
test("review selects the best published attempt per exam, excludes perfect/ungraded and searches Vietnamese without accents", () => {
  const { studentReviewAttempts: review } = sandbox().load(
    "@/features/student/student-view",
  );
  const item = (id, examId, percentage, extra = {}) => ({
    id,
    examId,
    percentage,
    status: "SUBMITTED",
    title: "Kiểm tra",
    subjectId: "math",
    subjectName: "Mathematics",
    className: "10A1",
    termName: "Học kỳ 1",
    submittedAt: "2026-10-06T00:00:00Z",
    ...extra,
  });
  const data = [
    item("old", "exam", 20),
    item("best", "exam", 80),
    item("perfect", "p", 100),
    item("ungraded", "u", null),
    item("low", "l", 25),
    item("active", "a", 10, { status: "IN_PROGRESS" }),
    item("other", "o", 40, {
      subjectId: "literature",
      subjectName: "Literature",
    }),
  ];
  assert.deepEqual(
    Array.from(review(data), (i) => i.id),
    ["low", "other", "best"],
  );
  assert.deepEqual(
    Array.from(review(data, "toan hoc", "math"), (i) => i.id),
    ["low", "best"],
  );
  assert.deepEqual(
    Array.from(review(data, "hoc ky 1", "all", "support"), (i) => i.id),
    ["low", "other"],
  );
});
test("server continuation and history flags override an available exam or in-progress attempt", () => {
  const { canStartStudentExam: start, canResumeAttempt: resume } =
    sandbox().load("@/features/learning/exam-view");
  assert.equal(
    start({ status: "PUBLISHED", studentStatus: "AVAILABLE", canStart: false }),
    false,
  );
  assert.equal(start({ status: "ARCHIVED", canStart: true }), false);
  assert.equal(
    start({ status: "PUBLISHED", canStart: true, historyOnly: true }),
    false,
  );
  assert.equal(
    start({ status: "PUBLISHED", studentStatus: "AVAILABLE" }),
    true,
  );
  assert.equal(resume({ status: "IN_PROGRESS", canResume: false }), false);
  assert.equal(resume({ status: "IN_PROGRESS", reviewRequired: true }), false);
  assert.equal(resume({ status: "SUBMITTED", canResume: true }), false);
  assert.equal(
    resume({ status: "IN_PROGRESS", historyOnly: true, canResume: true }),
    true,
  );
});
test("exam drafts cannot replace newer server answers or bring removed questions back", () => {
  const { restoreExamAnswers: restore } = sandbox().load(
    "@/features/learning/exam-view",
  );
  const server = [{ questionId: "q", clientSequence: 5, essayText: "server" }];
  assert.equal(
    restore(
      server,
      [{ questionId: "q", clientSequence: 4, essayText: "old" }],
      new Set(["q"]),
    ).q.essayText,
    "server",
  );
  assert.equal(
    restore(
      server,
      [{ questionId: "q", clientSequence: 5, essayText: "tie" }],
      new Set(["q"]),
    ).q.essayText,
    "server",
  );
  assert.equal(
    restore(
      server,
      [{ questionId: "q", clientSequence: 6, essayText: "new" }],
      new Set(["q"]),
    ).q.essayText,
    "new",
  );
  assert.deepEqual(
    Object.keys(restore(server, [{ questionId: "removed" }], new Set(["q"]))),
    ["q"],
  );
});
test("autosave skips obsolete queued values, preserves monotonic sequences and serializes writes", async () => {
  const { ExamAnswerSync } = sandbox().load(
    "@/features/learning/exam-answer-sync",
  );
  const saved = [];
  let release;
  let inflight = 0;
  let maxInflight = 0;
  const sync = new ExamAnswerSync(
    async (answer) => {
      inflight++;
      maxInflight = Math.max(maxInflight, inflight);
      saved.push(answer);
      if (saved.length === 1)
        await new Promise((resolve) => {
          release = resolve;
        });
      inflight--;
    },
    () => {},
    (error) => {
      throw error;
    },
  );
  sync.seed([{ questionId: "q", clientSequence: 7 }]);
  assert.equal(
    sync.enqueue({ questionId: "q", essayText: "first" }).clientSequence,
    8,
  );
  const first = sync.flush();
  await new Promise((resolve) => setTimeout(resolve, 0));
  sync.enqueue({ questionId: "q", essayText: "obsolete" });
  const second = sync.flush();
  sync.enqueue({ questionId: "q", essayText: "latest" });
  const third = sync.flush();
  release();
  await Promise.all([first, second, third]);
  assert.deepEqual(
    saved.map((answer) => [answer.essayText, answer.clientSequence]),
    [
      ["first", 8],
      ["latest", 10],
    ],
  );
  assert.equal(maxInflight, 1);
});
test("failed autosave remains retryable; sealing or leaving an attempt blocks queued writes", async () => {
  const { ExamAnswerSync } = sandbox().load(
    "@/features/learning/exam-answer-sync",
  );
  let calls = 0;
  let failures = 0;
  const busy = [];
  const sync = new ExamAnswerSync(
    async () => {
      if (++calls === 1) throw new Error("offline");
    },
    (value) => busy.push(value),
    () => failures++,
  );
  sync.enqueue({ questionId: "q" });
  await sync.flush();
  assert.equal(busy.at(-1), true);
  await sync.flush();
  assert.equal(busy.at(-1), false);
  assert.equal(failures, 1);
  sync.enqueue({ questionId: "q" });
  const waiting = sync.flush();
  sync.seal();
  await waiting;
  assert.equal(calls, 2);
  const left = new ExamAnswerSync(
    async () => calls++,
    () => {},
    () => {},
  );
  left.enqueue({ questionId: "q" });
  const queued = left.flush();
  left.dispose();
  await queued;
  assert.equal(calls, 2);
});
test("pending essay results and repaired questions retain unpublished/null scores and correct denominators", () => {
  const { examResultSummary: result, normalizeExamQuestion: normalize } =
    sandbox().load("@/features/learning/exam-view");
  const exam = {
    totalPoints: 10,
    questions: [
      { question: { type: "ESSAY" } },
      { question: { type: "SINGLE_CHOICE" } },
      { faultPolicy: "FULL_CREDIT", question: null },
      { faultPolicy: "EXCLUDE", question: { type: "SINGLE_CHOICE" } },
    ],
  };
  assert.equal(
    result({ exam, score: 4, gradingStatus: "PARTIAL" }).score,
    null,
  );
  assert.equal(
    result({ exam, score: 0, gradingStatus: "FINALIZED", maxScore: 8 }).score,
    0,
  );
  assert.equal(
    result({ exam, gradingStatus: "FINALIZED" }).autoScoredQuestions,
    1,
  );
  assert.equal(
    normalize({
      questionId: "snapshot",
      question: null,
      type: "ESSAY",
      content: "Saved question",
    }).question.content,
    "Saved question",
  );
});
test("assignment upload limits reject zero/negative size and aggregate overflow before creating uploads", () => {
  const { assignmentFileError: check, assignmentMimeType: mime } =
    sandbox().load("@/features/learning/assignment-view");
  const MB = 1024 * 1024;
  assert.equal(check([], [{ size: 1 }, { size: 10 * MB }]), null);
  for (const size of [0, -1, undefined, 10 * MB + 1, 1.5])
    assert.ok(check([], [{ size }]));
  assert.ok(check(Array(5).fill({ size: 1 }), [{ size: 1 }]));
  assert.ok(check([{ size: 10 * MB }, { size: 10 * MB }], [{ size: 6 * MB }]));
  assert.equal(
    mime({ name: "HOMEWORK.DOCX" }),
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  );
});
test("assignment submissions enforce server windows, exemption and allowed content types", () => {
  const { assignmentSubmissionError: check } = sandbox().load(
    "@/features/learning/assignment-view",
  );
  const data = {
    canSubmit: true,
    window: "OPEN",
    assignment: { submissionType: "TEXT_AND_FILE" },
    recipient: {},
  };
  const file = { status: "READY" };
  assert.equal(check(data, "essay", []), null);
  assert.equal(check(data, "", [file]), null);
  assert.ok(check(data, "   ", []));
  assert.ok(check(data, "a".repeat(50001), []));
  for (const extra of [
    { canSubmit: false },
    { historyOnly: true },
    { window: "NOT_OPEN" },
    { window: "CLOSED" },
    { recipient: { excusedAt: "2026-10-06" } },
  ])
    assert.ok(check({ ...data, ...extra }, "essay", []));
  assert.ok(
    check({ ...data, assignment: { submissionType: "FILE" } }, "text", [file]),
  );
  assert.ok(
    check({ ...data, assignment: { submissionType: "TEXT" } }, "text", [file]),
  );
  assert.ok(check(data, "", [{ status: "PENDING" }]));
});
test("assignment retry keys are payload-specific and isolated per student; submission text is not persisted", async () => {
  const { load, storage } = sandbox();
  const { submissionKey: key, clearSubmissionKey: clear } = load(
    "@/features/learning/assignment-view",
  );
  const first = await key("student-one", "assignment", "private essay", [
    "b",
    "a",
  ]);
  assert.equal(
    await key("student-one", "assignment", " private essay ", ["a", "b"]),
    first,
  );
  assert.notEqual(
    await key("student-two", "assignment", "private essay", ["a", "b"]),
    first,
  );
  assert.notEqual(
    await key("student-one", "assignment", "changed essay", ["a", "b"]),
    first,
  );
  assert.equal(
    [...storage.values()].some(
      (value) =>
        value.includes("private essay") || value.includes("changed essay"),
    ),
    false,
  );
  clear("student-one", "assignment");
  assert.equal(
    [...storage.keys()].filter((k) => k.includes("student-one")).length,
    0,
  );
});
test("assignment history fallback occurs only on missing active detail; authorization errors propagate", async () => {
  const { load, context } = sandbox();
  const { loadAssignmentDetail: detail } = load(
    "@/features/learning/api/assignment-api",
  );
  const paths = [];
  context.fetch = async (url) => {
    paths.push(new URL(url).pathname);
    return url.endsWith("/history")
      ? response({ historyOnly: true })
      : response(null, 404);
  };
  assert.equal((await detail("token", "assignment/id")).historyOnly, true);
  assert.deepEqual(paths, [
    "/api/v1/student/assignments/assignment%2Fid",
    "/api/v1/student/assignments/assignment%2Fid/history",
  ]);
  for (const status of [401, 403, 500]) {
    paths.length = 0;
    context.fetch = async (url) => {
      paths.push(url);
      return response(null, status);
    };
    await assert.rejects(
      detail("token", "a"),
      (error) => error.status === status,
    );
    assert.equal(paths.length, 1);
  }
});
test("private assignment file and submission APIs use exact authenticated paths and retry payload", async () => {
  const { context, load } = sandbox();
  const calls = [];
  context.fetch = async (url, options) => {
    calls.push({
      path: new URL(url).pathname,
      method: options.method ?? "GET",
      token: options.headers.Authorization,
      body: options.body && JSON.parse(options.body),
    });
    return response({});
  };
  const { assignmentApi: api } = load("@/features/learning/api/assignment-api");
  await api.createFileUpload("t", "a", {
    fileName: "a.pdf",
    contentType: "application/pdf",
    fileSize: 5,
  });
  await api.confirmFile("t", "f");
  await api.fileAccess("t", "f");
  await api.submit("t", "a", {
    textContent: "",
    fileIds: ["f"],
    idempotencyKey: "retry-key-123456789",
  });
  assert.deepEqual(
    calls.map((call) => [call.path, call.method]),
    [
      ["/api/v1/student/assignments/a/files/upload-url", "POST"],
      ["/api/v1/student/assignment-files/f/confirm", "POST"],
      ["/api/v1/assignment-files/f/access", "GET"],
      ["/api/v1/student/assignments/a/submissions", "POST"],
    ],
  );
  assert.equal(
    calls.every((call) => call.token === "Bearer t"),
    true,
  );
  assert.equal(calls[3].body.idempotencyKey, "retry-key-123456789");
});
test("reminders respect unread/session dismissal and notification actions stay inside student routes", () => {
  const { nextReviewReminder: next, notificationRoute: route } = sandbox().load(
    "@/features/engagement/notification-view",
  );
  const items = [
    { id: "read", title: "Nhắc ôn tập: old", readAt: "2026-10-06" },
    { id: "dismissed", title: "Nhắc ôn tập: later" },
    {
      id: "new",
      title: "Nhắc ôn tập: exam",
      actionUrl: "/student/assignments/a",
    },
  ];
  assert.equal(next(items, new Set(["dismissed"])).id, "new");
  assert.equal(next(items, new Set(["dismissed", "new"])), null);
  assert.equal(route(items[2]).assignmentId, "a");
  assert.equal(
    route({ actionUrl: "https://evil.test", examId: "e" }).examId,
    "e",
  );
  assert.equal(route({ actionUrl: "/teacher/exams/e" }), null);
});

test('school discovery searches the public directory without session credentials', async () => {
  const { context, load } = sandbox();
  const schools = load('@/features/auth/api/school-api').schoolApi;
  context.fetch = async (url, options) => {
    assert.equal(new URL(url).host, 'directory.test');
    assert.equal(new URL(url).pathname, '/api/v1/public/schools');
    assert.equal(new URL(url).searchParams.get('q'), 'Lê Quý Đôn');
    assert.equal(new URL(url).searchParams.get('offset'), '20');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.headers.Authorization, undefined);
    return response({ items: [{ id: 'school-a', slug: 'lequydon', name: 'Lê Quý Đôn', portalUrl: 'https://student-lequydon.estude.io.vn' }], hasMore: false, nextOffset: null });
  };
  const result = await schools.search(' Lê Quý Đôn ', 20);
  assert.equal(result.items[0].id, 'school-a');
});

test('a school must resolve to the same tenant and student portal before use', async () => {
  const { context, load } = sandbox();
  const { schoolApi, readSavedSchool } = load('@/features/auth/api/school-api');
  const school = { id: 'school-a', slug: 'alpha', name: 'Alpha', portalUrl: 'https://student-alpha.estude.io.vn' };
  let tenant = { id: 'school-a', slug: 'alpha', name: 'Trường Alpha', portal: 'student' };
  context.fetch = async (url, options) => {
    assert.equal(url, 'https://student-alpha.estude.io.vn/api/v1/tenant');
    assert.equal(options.credentials, 'omit');
    return response(tenant);
  };
  assert.equal((await schoolApi.verify(school)).name, 'Trường Alpha');
  for (const change of [{ id: 'school-b' }, { slug: 'beta' }, { portal: 'teacher' }]) {
    const original = tenant; tenant = { ...tenant, ...change };
    await assert.rejects(schoolApi.verify(school), error => error.status === 409);
    tenant = original;
  }
  for (const portalUrl of ['http://student-alpha.estude.io.vn', 'https://admin-alpha.estude.io.vn', 'https://student.alpha.estude.io.vn', 'https://user:pass@student-alpha.estude.io.vn', 'https://student-alpha.estude.io.vn/path', 'javascript:alert(1)']) {
    assert.equal(readSavedSchool(JSON.stringify({ ...school, portalUrl })), null);
  }
  assert.equal(readSavedSchool('not json'), null);
});

test('tenant requests are blocked before selection and stale responses cannot cross school changes', async () => {
  const env = { apiUrl: '' };
  const { context, load } = sandbox({ env });
  const api = load('@/lib/api-client'); let calls = 0; let finish;
  context.fetch = async () => { calls++; return new Promise(resolve => { finish = resolve; }); };
  await assert.rejects(api.apiRequest('/auth/student/mobile/login'), error => error.status === 400);
  assert.equal(calls, 0);
  env.apiUrl = 'https://student-a.estude.io.vn/api/v1';
  api.configureApiSession('school-a-token', null, null);
  const pending = api.apiRequest('/auth/me', { accessToken: 'school-a-token' });
  api.configureApiSession(null, null, null);
  env.apiUrl = 'https://student-b.estude.io.vn/api/v1';
  finish(response({ id: 'school-a-user' }));
  await assert.rejects(pending, error => error.status === 401);
  await assert.rejects(api.apiRequest('/auth/me', { accessToken: 'school-a-token' }), error => error.status === 401);
  assert.equal(calls, 1);
});

test('mobile refresh sends rotating credentials to the selected school without browser cookies', async () => {
  const { context, load } = sandbox();
  context.fetch = async (url, options) => {
    assert.equal(new URL(url).pathname, '/api/v1/auth/student/mobile/refresh-token');
    assert.equal(options.credentials, 'omit');
    assert.deepEqual(JSON.parse(options.body), { refreshToken: 'refresh-a' });
    return response({ accessToken: 'fresh', refreshToken: 'refresh-b' });
  };
  const session = await load('@/features/auth/api/auth-api').authApi.refresh('student', 'refresh-a');
  assert.equal(session.refreshToken, 'refresh-b');
});

test('saved learning state and exam drafts stay isolated even when schools use the same user ids', async () => {
  const env = { apiUrl: 'https://student-a.estude.io.vn/api/v1' };
  const { load } = sandbox({ env });
  const drafts = load('@/lib/exam-draft');
  const learning = load('@/lib/learning-storage');
  const answers = [{ questionId: 'q', selectedOptionIds: ['a'], essayText: '', flagged: false }];
  drafts.writeExamDraft('student', 'attempt', answers);
  learning.saveLearningState('student.plan', { reviewed: true });
  env.apiUrl = 'https://student-b.estude.io.vn/api/v1';
  assert.equal((await drafts.readExamDraft('student', 'attempt')).length, 0);
  assert.equal(await learning.readLearningState('student.plan'), null);
  env.apiUrl = 'https://student-a.estude.io.vn/api/v1';
  assert.equal((await drafts.readExamDraft('student', 'attempt')).length, 1);
  assert.equal((await learning.readLearningState('student.plan')).reviewed, true);
});

test('school verification keeps authoritative branding and scopes uploaded logos to the selected portal', async () => {
  const { context, load } = sandbox();
  const school = { id: 'school-a', slug: 'alpha', name: 'Alpha', portalUrl: 'https://student-alpha.estude.io.vn' };
  let branding = { displayName: 'Trường Alpha', primaryColor: '#36cec4', revision: 4, logoUrl: '/api/v1/tenant/logo?revision=4' };
  context.fetch = async () => response({ ...school, portal: 'student', branding });
  const schoolApi = load('@/features/auth/api/school-api').schoolApi;
  const verified = await schoolApi.verify(school);
  assert.equal(verified.branding.displayName, 'Trường Alpha');
  assert.equal(verified.branding.primaryColor, '#36cec4');
  assert.equal(verified.branding.logoUrl, school.portalUrl + '/api/v1/tenant/logo?revision=4');
  assert.equal(verified.branding.coverUrl, null);
  branding = { ...branding, logoUrl: 'https://untrusted.test/logo.png', coverUrl: '/api/v1/tenant/cover?v=4' };
  const withCover = await schoolApi.verify(school);
  assert.equal(withCover.branding.logoUrl, null);
  assert.equal(withCover.branding.coverUrl, school.portalUrl + '/api/v1/tenant/cover?v=4');
  branding = { ...branding, coverUrl: 'https://untrusted.test/cover.jpg' };
  assert.equal((await schoolApi.verify(school)).branding.coverUrl, null);
});

test('school palettes use configured colors, readable button text and safe defaults', () => {
  const { schoolPalette, schoolDisplayName } = sandbox().load('@/theme/school-branding');
  const school = { name: 'Registry name', branding: { displayName: 'School UI name', primaryColor: '#36cec4' } };
  const theme = schoolPalette(school);
  assert.equal(theme.primary, '#36cec4');
  assert.equal(theme.variables['--color-brand-600'], '54 206 196');
  assert.equal(theme.onPrimary, '#ffffff');
  assert.equal(schoolDisplayName(school), 'School UI name');
  assert.equal(schoolPalette({ branding: { primaryColor: '#000000' } }).onPrimary, '#ffffff');
  assert.equal(schoolPalette({ branding: { primaryColor: 'red; background: url(evil)' } }).primary, '#2269ef');
  assert.equal(schoolDisplayName(null), 'EStude');
});
