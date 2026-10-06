const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
// Exercise the real TypeScript modules with only native runtime dependencies replaced.
function sandbox() {
  const cache = new Map(); const storage = new Map();
  const context = { fetch: async () => { throw new Error('Set fetch per test'); }, FormData, Response, URL, URLSearchParams, AbortController, setTimeout, clearTimeout, __DEV__: false,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, val) => storage.set(key, val), removeItem: key => storage.delete(key) } };
  context.globalThis = context;
  function load(name) {
    if (name === '@/config/env') return { env: { apiUrl: 'https://api.test/api/v1' } };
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
  storage.set('estude.exam.student-1.attempt', JSON.stringify([{ ...answer, selectedOptionIds: [9] }])); assert.equal((await drafts.readExamDraft('student-1', 'attempt')).length, 0);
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
    assert.equal(new URL(url).pathname, "/api/v1/auth/student/login");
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
