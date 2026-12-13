const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const { create, act } = require("react-test-renderer");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Render production screens/hooks with native surfaces and network calls replaced.
// All account/assessment fixtures below exist only in this test process.
function runtime(overrides = {}) {
  const cache = new Map();
  const storage = new Map();
  const alerts = [];
  const host = (name) => (props) =>
    React.createElement(name, props, props.children);
  const mocks = {
    react: React,
    nativewind: { vars: values => values },
    "react/jsx-runtime": require("react/jsx-runtime"),
    "react-native": Object.fromEntries(
      [
        "View",
        "Pressable",
        "ScrollView",
        "Image",
        "Modal",
        "KeyboardAvoidingView",
        "ActivityIndicator",
      ].map((name) => [name, host(name)]),
    ),
    "@/components/ui/Icon": { Icon: host("Icon") },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    },
    "expo-file-system": {},
    "expo-document-picker": {
      getDocumentAsync: async () => ({ canceled: true }),
    },
    "@/components/ui/Typography": {
      AppText: host("Text"),
      AppTextInput: host("TextInput"),
    },
    "@/components/ui/AppButton": { AppButton: host("AppButton") },
    "@/components/ui/AppCard": { AppCard: host("AppCard") },
    "@/components/ui/AppTextField": { AppTextField: host("AppTextField") },
    "@/components/ui/ScreenState": { ScreenState: host("ScreenState") },
    "@/components/ui/DashedDivider": { DashedDivider: host("DashedDivider") },
    "@/components/layout/AppHeader": { AppHeader: host("AppHeader") },
    "@/components/layout/Screen": { Screen: host("Screen") },
    "@/features/auth/context/AuthContext": {
      useAuth: () => ({
        accessToken: "test-token",
        school: { id: "school-test", name: "Trường kiểm thử" },
        user: { id: "test-student", role: "STUDENT" },
      }),
    },
    "@/features/student/components/StudentAccess": {
      useStudentAccess: () => ({
        permissions: ["learning.read", "learning.submit", "study.read"],
        can: () => true,
      }),
    },
    "@/features/student/components/StudentUI": {
      StudentPage: host("StudentPage"),
      BrandHero: host("BrandHero"),
      Chips: host("Chips"),
      ErrorNotice: host("ErrorNotice"),
      LabelValue: host("LabelValue"),
      dateLabel: (value) => value ?? "—",
      DataState: ({ state, children }) =>
        state.isLoading
          ? React.createElement("Loading")
          : state.error
            ? React.createElement("LoadError", { message: state.error })
            : children,
    },
    "@/lib/files": {
      openDocument: async () => {},
      uploadDocument: async () => {},
    },
    "@/lib/alert": {
      Alert: {
        alert: (title, message, buttons) =>
          alerts.push({ title, message, buttons }),
      },
    },
    "@/config/env": { env: { apiUrl: "https://test.invalid" } },
    ...overrides,
  };
  Object.assign(mocks["react-native"], {
    Platform: { OS: "web" },
    AppState: {
      currentState: "active",
      addEventListener: () => ({ remove() {} }),
    },
    BackHandler: { addEventListener: () => ({ remove() {} }) },
    useWindowDimensions: () => ({ width: 390, height: 844 }),
    Animated: (() => {
      class Value {
        constructor(value) { this.value = value; }
        setValue(value) { this.value = value; }
        stopAnimation() {}
        interpolate() { return this; }
      }
      const animation = () => ({ start(callback) { callback?.({ finished: true }); } });
      return {
        Value,
        View: host("Animated.View"),
        ScrollView: host("Animated.ScrollView"),
        spring: animation,
        timing: animation,
        event: () => () => {},
      };
    })(),
  });
  const context = {
    process: { env: {} },
    Error,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URL,
    TextEncoder,
    AbortController,
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  };
  context.globalThis = context;
  function load(name, parent = path.resolve(__dirname, "../src")) {
    if (mocks[name]) return mocks[name];
    const base = name.startsWith("@/")
      ? path.resolve(__dirname, "../src", name.slice(2))
      : path.resolve(parent, name);
    const alias = "@/" + path.relative(path.resolve(__dirname, "../src"), base).replace(/\\/g, "/");
    if (mocks[alias]) return mocks[alias];
    const file = [".ts", ".tsx"].map((ext) => base + ext).find(fs.existsSync);
    if (!file) throw new Error(`Missing test module ${name}`);
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
    vm.runInNewContext(
      `(function(require,module,exports){${source}\n})`,
      context,
      { filename: file },
    )((name) => load(name, path.dirname(file)), module, module.exports);
    return module.exports;
  }
  return { load, alerts, storage };
}
async function mount(Component, props) {
  let tree;
  await act(async () => {
    tree = create(React.createElement(Component, props), {
      unstable_strictMode: true,
    });
  });
  return tree;
}
async function click(tree, label) {
  const button = tree.root
    .findAllByType("AppButton")
    .find((node) => node.props.label === label);
  assert.ok(button, `Missing button: ${label}`);
  assert.ok(!button.props.disabled, `${label} is disabled`);
  await act(async () => {
    await button.props.onPress();
  });
}
async function confirm(alerts) {
  const confirm = alerts.at(-1).buttons.find((button) => button.onPress);
  await act(async () => {
    await confirm.onPress();
  });
}
async function unmount(tree) {
  await act(async () => tree.unmount());
}
const assignment = (extra) => ({
  assignment: {
    id: "a",
    title: "Bài tập",
    maxScore: 10,
    submissionType: "TEXT",
    allowResubmit: true,
    maxAttempts: 3,
    description: "",
    instructions: "",
  },
  recipient: {},
  canSubmit: true,
  window: "OPEN",
  state: "NOT_SUBMITTED",
  attempts: [],
  ...extra,
});
const question = (id) => ({
  questionId: id,
  order: 1,
  points: 10,
  question: {
    id,
    content: "Câu hỏi",
    type: "SINGLE_CHOICE",
    options: [{ id: "option", label: "A", text: "Đáp án" }],
  },
});
const attempt = (extra) => ({
  id: "attempt",
  status: "IN_PROGRESS",
  startedAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 600000).toISOString(),
  answers: [],
  score: null,
  exam: {
    id: "exam",
    title: "Bài thi",
    totalPoints: 10,
    settings: { durationMinutes: 10 },
    questions: [question("q")],
  },
  ...extra,
});

test("assignment screen retries a failed submission with the same key and clears content only after success", async () => {
  let calls = 0;
  const requests = [];
  let current = assignment();
  const app = runtime({
    "@/features/learning/api/assignment-api": {
      loadAssignmentDetail: async () => current,
      assignmentApi: {
        submit: async (_token, _id, payload) => {
          requests.push(payload);
          if (++calls === 1) throw new Error("offline");
          current = assignment({
            attempts: [
              {
                id: "saved",
                attemptNumber: 1,
                status: "WAITING_FOR_GRADING",
                files: [],
                score: null,
                textContent: "Bài làm",
                isLate: false,
              },
            ],
          });
          return { attemptNumber: 1, isLate: false };
        },
      },
    },
  });
  const tree = await mount(
    app.load("@/features/learning/screens/AssignmentsScreen")
      .AssignmentDetailScreen,
    { assignmentId: "a", onBack() {} },
  );
  await act(async () =>
    tree.root.findByType("AppTextField").props.onChangeText("Bài làm"),
  );
  await click(tree, "Xác nhận nộp bài");
  await confirm(app.alerts);
  assert.equal(tree.root.findByType("AppTextField").props.value, "Bài làm");
  assert.equal(tree.root.findByType("ErrorNotice").props.message, "offline");
  await click(tree, "Xác nhận nộp bài");
  await confirm(app.alerts);
  assert.equal(requests[0].idempotencyKey, requests[1].idempotencyKey);
  assert.equal(tree.root.findByType("AppTextField").props.value, "");
  assert.ok(JSON.stringify(tree.toJSON()).includes("Đã nộp lần 1"));
  await unmount(tree);
});
test("history-only and excused assignment screens keep results while hiding upload/submission forms", async () => {
  for (const extra of [
    { historyOnly: true },
    {
      canSubmit: false,
      recipient: { excusedAt: "2026-10-06", excuseReason: "Được miễn" },
    },
  ]) {
    const app = runtime({
      "@/features/learning/api/assignment-api": {
        loadAssignmentDetail: async () =>
          assignment({
            ...extra,
            attempts: [
              {
                id: "saved",
                status: "RETURNED",
                attemptNumber: 1,
                score: 0,
                maxScore: 10,
                files: [],
                feedback: "Nhận xét",
                isLate: false,
              },
            ],
          }),
        assignmentApi: {},
      },
    });
    const tree = await mount(
      app.load("@/features/learning/screens/AssignmentsScreen")
        .AssignmentDetailScreen,
      { assignmentId: "a", onBack() {} },
    );
    assert.equal(tree.root.findAllByType("AppTextField").length, 0);
    assert.equal(
      tree.root
        .findAllByType("AppButton")
        .some((button) => button.props.label === "Xác nhận nộp bài"),
      false,
    );
    assert.ok(JSON.stringify(tree.toJSON()).includes("Điểm đã trả: "));
    assert.ok(JSON.stringify(tree.toJSON()).includes("Nhận xét"));
    await unmount(tree);
  }
});
test("review-required attempt is view-only and does not autosave or auto-submit even after expiration", async () => {
  let saves = 0;
  let submits = 0;
  const app = runtime({
    "@/features/learning/api/learning-api": {
      learningApi: {
        getExams: async () => [],
        getExamAttempt: async () =>
          attempt({
            canResume: false,
            reviewRequired: true,
            expiresAt: "2020-01-01T00:00:00Z",
          }),
        saveExamAnswer: async () => saves++,
        submitExam: async () => submits++,
      },
    },
  });
  const tree = await mount(
    app.load("@/features/learning/screens/ExamsScreen").ExamsScreen,
    { initialAttemptId: "attempt" },
  );
  const choices = tree.root
    .findAllByType("Pressable")
    .filter((node) => node.props.accessibilityRole === "checkbox");
  assert.equal(choices[0].props.disabled, true);
  const submit = tree.root
    .findAllByType("AppButton")
    .find((node) => node.props.label === "Thử nộp lại");
  assert.equal(submit.props.disabled, true);
  assert.equal(saves, 0);
  assert.equal(submits, 0);
  assert.ok(JSON.stringify(tree.toJSON()).includes("chờ rà soát"));
  await unmount(tree);
});
test("exam detail honors explicit canStart=false even when studentStatus says AVAILABLE", async () => {
  let starts = 0;
  const exam = {
    ...attempt().exam,
    status: "PUBLISHED",
    studentStatus: "AVAILABLE",
    canStart: false,
    settings: { durationMinutes: 10, attemptsAllowed: 1 },
  };
  const app = runtime({
    "@/features/learning/api/learning-api": {
      learningApi: {
        getExams: async () => [exam],
        getExam: async () => exam,
        startExam: async () => starts++,
      },
    },
  });
  const tree = await mount(
    app.load("@/features/learning/screens/ExamsScreen").ExamsScreen,
    { initialExamId: "exam" },
  );
  assert.equal(
    tree.root
      .findAllByType("AppButton")
      .some((node) => node.props.label === "Bắt đầu làm bài"),
    false,
  );
  assert.equal(starts, 0);
  await unmount(tree);
});
test("submitted essay attempt displays pending grading and follows answer release data from server", async () => {
  const essay = {
    ...question("essay"),
    question: { content: "Tự luận", type: "ESSAY", options: [] },
  };
  const app = runtime({
    "@/features/learning/api/learning-api": {
      learningApi: {
        getExams: async () => [],
        getExamAttempt: async () =>
          attempt({
            status: "SUBMITTED",
            score: 3,
            gradingStatus: "PARTIAL",
            exam: {
              ...attempt().exam,
              questions: [
                essay,
                {
                  ...question("q"),
                  question: {
                    ...question("q").question,
                    correctOptionIds: ["option"],
                  },
                },
              ],
            },
          }),
      },
    },
  });
  const tree = await mount(
    app.load("@/features/learning/screens/ExamsScreen").ExamsScreen,
    { initialAttemptId: "attempt" },
  );
  const output = JSON.stringify(tree.toJSON());
  assert.ok(output.includes("Đang chờ chấm tự luận"));
  assert.ok(output.includes("✓ Đáp án"));
  assert.ok(!output.includes("3/10"));
  await unmount(tree);
});

test("quiz retains unconfirmed multi-select and fill-blank drafts when switching questions", async () => {
  const questions = [
    {
      questionId: "q1",
      type: "MULTIPLE_CHOICE",
      content: "Chọn nhiều",
      options: [
        { id: "a", label: "A", text: "A" },
        { id: "b", label: "B", text: "B" },
      ],
    },
    {
      questionId: "q2",
      type: "FILL_BLANK",
      content: "Điền đáp án",
      options: [],
    },
  ];
  const quiz = {
    id: "quiz",
    title: "Quiz",
    document: { name: "Tài liệu" },
    availableQuestionCount: 2,
    activeAttemptId: "active",
  };
  const app = runtime({
    "@/lib/quiz-export": { exportQuizPdf: async () => {} },
    "@/features/study-coach/api/study-coach-api": {
      studyCoachApi: {
        getQuizzes: async () => ({ items: [quiz] }),
        quizHistory: async () => ({ items: [] }),
        getQuizAttempt: async () => ({
          status: "IN_PROGRESS",
          attemptId: "active",
          questions,
          answers: [],
          currentQuestionIndex: 0,
          totalQuestions: 2,
          unansweredCount: 2,
          answeredCount: 0,
        }),
      },
    },
  });
  const tree = await mount(
    app.load("@/features/study-coach/screens/StudyCoachQuizScreen")
      .StudyCoachQuizScreen,
    {},
  );
  await act(async () =>
    tree.root
      .findAllByType("Pressable")
      .find((node) => node.props.accessibilityRole === "button")
      .props.onPress(),
  );
  const start = tree.root
    .findAllByType("AppButton")
    .find((node) => String(node.props.label).includes("Tiếp tục"));
  assert.ok(start);
  await act(async () => start.props.onPress());
  await act(async () =>
    tree.root
      .findAllByType("Pressable")
      .find((node) => node.props.accessibilityRole === "checkbox")
      .props.onPress(),
  );
  await click(tree, "Câu tiếp");
  await act(async () =>
    tree.root
      .findByType("AppTextField")
      .props.onChangeText("Câu trả lời đang soạn"),
  );
  await click(tree, "Câu trước");
  assert.equal(
    tree.root
      .findAllByType("Pressable")
      .find((node) => node.props.accessibilityRole === "checkbox").props
      .accessibilityState.checked,
    true,
  );
  await click(tree, "Câu tiếp");
  assert.equal(
    tree.root.findByType("AppTextField").props.value,
    "Câu trả lời đang soạn",
  );
  await unmount(tree);
});
test("material-plan practice refreshes completion after submit and exposes the authoritative target result", async () => {
  let completed = false;
  let planReads = 0;
  const plan = () => ({
    id: "p",
    title: "Ôn theo tài liệu",
    status: completed ? "COMPLETED" : "IN_PROGRESS",
    targetAccuracyPercent: 70,
    objective: { granularity: "MATERIAL" },
    tasks: [
      { kind: "MATERIAL", status: "ACTIVE", progress: { status: "COMPLETED" } },
    ],
    materialStudy: {
      baselineExamAccuracy: 20,
      latestScore: completed ? 100 : null,
      bestScore: completed ? 100 : null,
      passed: completed,
      practiceScoreChange: null,
      sections: [],
      materialId: "doc",
    },
  });
  const practice = () => ({
    id: "set",
    attemptId: "source",
    attemptNumber: 1,
    totalQuestions: 1,
    mode: "EASY",
    status: completed ? "SUBMITTED" : "READY",
    startedAt: new Date().toISOString(),
    score: completed ? 100 : null,
    questions: [
      {
        id: "q",
        content: "Question",
        options: [{ id: "a", label: "A", text: "Answer" }],
      },
    ],
    attemptHistory: [],
  });
  const app = runtime({
    "./StudyAnalysisScreen": { FeedbackForm: () => null },
    "@/features/student/api/student-api": {
      studentApi: {
        plan: async () => {
          planReads++;
          return plan();
        },
        practice: async () => practice(),
        submitPractice: async () => {
          completed = true;
          return practice();
        },
      },
    },
  });
  const tree = await mount(
    app.load("@/features/student/screens/PracticeScreen").PracticeScreen,
    {
      practiceSetId: "set",
      attemptId: "source",
      planId: "p",
      onBack() {},
      onNavigate() {},
    },
  );
  await click(tree, "Nộp bài · 0/1 câu");
  await confirm(app.alerts);
  assert.ok(planReads >= 2);
  assert.ok(
    JSON.stringify(tree.toJSON()).includes("Đã đạt ngưỡng hoàn thành."),
  );
  assert.equal(
    tree.root
      .findAllByType("AppButton")
      .find((node) => node.props.label === "Tạo lượt luyện lại").props.disabled,
    true,
  );
  await unmount(tree);
});

test("active exam autosave works through strict effect cleanup and submits the latest sequenced essay", async () => {
  const saved = [];
  let submitted = false;
  let submittedAnswers;
  const initial = attempt({
    answers: [
      {
        questionId: "q",
        selectedOptionIds: [],
        essayText: "Server",
        flagged: false,
        clientSequence: 2,
      },
    ],
    exam: {
      ...attempt().exam,
      questions: [
        {
          ...question("q"),
          question: { content: "Tự luận", type: "ESSAY", options: [] },
        },
      ],
    },
  });
  const app = runtime({
    "@/features/learning/api/learning-api": {
      learningApi: {
        getExams: async () => [],
        getExamAttempt: async () => ({
          ...initial,
          status: submitted ? "SUBMITTED" : "IN_PROGRESS",
          answers: submittedAnswers ?? initial.answers,
        }),
        saveExamAnswer: async (_token, _attempt, answer) => {
          saved.push(answer);
        },
        submitExam: async (_token, _attempt, answers) => {
          submitted = true;
          submittedAnswers = answers;
          return { ...initial, status: "SUBMITTED", answers };
        },
      },
    },
  });
  const tree = await mount(
    app.load("@/features/learning/screens/ExamsScreen").ExamsScreen,
    { initialAttemptId: "attempt" },
  );
  await act(async () =>
    tree.root.findByType("TextInput").props.onChangeText("Latest essay"),
  );
  await act(async () => tree.root.findByType("TextInput").props.onBlur());
  assert.equal(saved[0].essayText, "Latest essay");
  assert.equal(saved[0].clientSequence, 3);
  await click(tree, "Nộp bài");
  await confirm(app.alerts);
  assert.equal(submittedAnswers[0].essayText, "Latest essay");
  assert.equal(submittedAnswers[0].clientSequence, 3);
  assert.equal(tree.root.findAllByType("TextInput").length, 0);
  await unmount(tree);
});

test("shared notifications wait for account setup and ignore navigation completing after a student switches accounts", async () => {
  let session = { id: "one", role: "STUDENT", requiresFirstLoginSetup: true };
  let fetches = 0;
  let release;
  let feed;
  const app = runtime({
    "@/features/auth/context/AuthContext": {
      useAuth: () => ({ user: session, accessToken: "t" }),
    },
    "@/features/learning/api/learning-api": {
      learningApi: {
        getNotifications: async () => {
          fetches++;
          return [
            {
              id: "n",
              title: "Nhắc ôn tập: bài thi",
              actionUrl: "/student/exams/e",
              readAt: null,
            },
          ];
        },
        markNotificationRead: async () =>
          new Promise((resolve) => {
            release = resolve;
          }),
      },
    },
  });
  const { StudentNotificationsProvider, useStudentNotifications } = app.load(
    "@/features/engagement/context/StudentNotifications",
  );
  function Probe() {
    feed = useStudentNotifications();
    return null;
  }
  const Component = () =>
    React.createElement(
      StudentNotificationsProvider,
      null,
      React.createElement(Probe),
    );
  const tree = await mount(Component, {});
  assert.equal(fetches, 0);
  assert.equal(feed.unreadCount, 0);
  session = { ...session, requiresFirstLoginSetup: false };
  await act(async () => tree.update(React.createElement(Component)));
  assert.equal(feed.unreadCount, 1);
  const navigated = [];
  let pending;
  await act(async () => {
    pending = feed.open(feed.data[0], (route) => navigated.push(route));
  });
  session = { id: "two", role: "STUDENT", requiresFirstLoginSetup: true };
  await act(async () => tree.update(React.createElement(Component)));
  await act(async () => {
    release();
    await pending;
  });
  assert.equal(navigated.length, 0);
  assert.equal(feed.unreadCount, 0);
  await unmount(tree);
});

test("activity feed merges both kinds by newest event and applies status, subject and local date filters", () => {
  const { studentActivityItems } = runtime().load("@/features/engagement/student-activity-view");
  const notifications = [
    { id: "same", createdAt: "2026-10-06T18:00:00Z", readAt: null, subjectId: "history" },
    { id: "read", createdAt: "2026-10-06T10:00:00Z", readAt: "2026-10-06T11:00:00Z", subjectId: "math" },
  ];
  const attendance = [
    { id: "same", sessionDate: "2026-10-07", markedAt: "2026-10-07T02:00:00Z", status: "ABSENT", subject: { id: "history" } },
    { id: "old", sessionDate: "2026-10-05", markedAt: null, status: "PRESENT", subject: { id: "math" } },
  ];
  const items = (extra = {}) => studentActivityItems(notifications, attendance, { status: "all", subject: "all", date: "", ...extra });
  const ids = (extra) => Array.from(items(extra), (entry) => `${entry.type}:${entry.item.id}`);
  assert.deepEqual(ids(), ["attendance:same", "notification:same", "notification:read", "attendance:old"]);
  assert.deepEqual(ids({ status: "unread" }), ["notification:same"]);
  assert.deepEqual(ids({ status: "read" }), ["notification:read"]);
  assert.deepEqual(ids({ status: "ABSENT" }), ["attendance:same"]);
  assert.deepEqual(ids({ subject: "history", date: "2026-10-07" }), ["attendance:same", "notification:same"]);
  assert.deepEqual(ids({ date: "2026-10-06" }), ["notification:read"]);
});

test("student activity shows a single feed, opens notifications and resets combined filters", async () => {
  const opened = [];
  const navigated = [];
  let refreshes = 0;
  const app = runtime({
    "@/features/learning/api/learning-api": { learningApi: {
      getMyAttendance: async () => {
        refreshes++;
        return [{ id: "same", sessionDate: "2026-10-07", markedAt: "2026-10-07T02:00:00Z", status: "PRESENT", subject: { id: "history", name: "History attendance" } }];
      },
    } },
    "@/features/engagement/context/StudentNotifications": { useStudentNotifications: () => ({
      data: [{ id: "same", title: "New notification", createdAt: "2026-10-06T18:00:00Z", readAt: null, senderName: "EStude", message: "Study reminder" }],
      unreadCount: 1, isLoading: false, error: null,
      reload: async () => { refreshes++; },
      open: async (item, navigate) => { opened.push(item.id); navigate({ screen: "exam", examId: "exam" }); },
    }) },
  });
  const tree = await mount(app.load("@/features/engagement/screens/ActivityScreen").ActivityScreen, { onNavigate: (route) => navigated.push(route) });
  const cards = () => tree.root.findAllByType("AppCard");
  const text = (node) => node.findAllByType("Text").map((entry) => entry.props.children).flat().join(" ");
  assert.equal(cards().length, 2);
  assert.ok(text(cards()[0]).includes("History attendance"));
  assert.equal(tree.root.findAllByType("Chips").length, 0);
  const pressable = tree.root.findAllByType("Pressable").find((node) => node.props.onPress && text(node).includes("New notification"));
  await act(async () => pressable.props.onPress());
  assert.deepEqual(opened, ["same"]);
  assert.deepEqual(navigated, [{ screen: "exam", examId: "exam" }]);
  await act(async () => tree.root.findAllByType("Pressable").find((node) => node.props.accessibilityLabel === "Bộ lọc hoạt động").props.onPress());
  const status = () => tree.root.findAllByType("Chips").find((node) => node.props.label === "Trạng thái hoạt động");
  await act(async () => status().props.onChange("PRESENT"));
  assert.equal(cards().length, 1);
  assert.ok(text(cards()[0]).includes("History attendance"));
  await act(async () => status().props.onChange("unread"));
  assert.equal(cards().length, 1);
  assert.ok(text(cards()[0]).includes("New notification"));
  await act(async () => tree.root.findAllByType("Pressable").find((node) => node.props.accessibilityLabel === "Xóa bộ lọc").props.onPress());
  assert.equal(cards().length, 2);
  const beforeRefresh = refreshes;
  await act(async () => tree.root.findByType("StudentPage").props.onRefresh());
  assert.equal(refreshes - beforeRefresh, 2);
  await unmount(tree);
});

test("attendance failure leaves notifications visible and retry restores the merged feed", async () => {
  let fail = true;
  const app = runtime({
    "@/features/learning/api/learning-api": { learningApi: {
      getMyAttendance: async () => {
        if (fail) throw new Error("Attendance offline");
        return [{ id: "a", sessionDate: "2026-10-07", markedAt: null, status: "PRESENT" }];
      },
    } },
    "@/features/engagement/context/StudentNotifications": { useStudentNotifications: () => ({
      data: [{ id: "n", title: "Available notification", createdAt: "2026-10-06T18:00:00Z", readAt: null }],
      unreadCount: 1, isLoading: false, error: null, reload: async () => {}, open: async () => {},
    }) },
  });
  const tree = await mount(app.load("@/features/engagement/screens/ActivityScreen").ActivityScreen, {});
  assert.equal(tree.root.findAllByType("AppCard").length, 1);
  const error = tree.root.findByType("ScreenState");
  assert.equal(error.props.message, "Attendance offline");
  fail = false;
  await act(async () => error.props.onRetry());
  assert.equal(tree.root.findAllByType("AppCard").length, 2);
  assert.equal(tree.root.findAllByType("ScreenState").length, 0);
  await unmount(tree);
});

test("profile opens session management without fetching or displaying the session list", async () => {
  let fetched = 0;
  let opened = 0;
  const app = runtime({
    "@/features/auth/context/AuthContext": { useAuth: () => ({
      user: { id: "student", fullName: "Nguyễn An", accountName: "student" },
      accessToken: "token", portal: "student", logout: async () => {}, updateUser: () => {},
    }) },
    "@/features/auth/api/auth-api": { authApi: {
      sessions: async () => { fetched++; return []; },
    } },
  });
  const tree = await mount(app.load("@/features/profile/screens/ProfileScreen").ProfileScreen, {
    onOpenMenu() {}, onChangePassword() {}, onEditProfile() {}, onOpenSessions() { opened++; },
  });
  assert.equal(fetched, 0);
  const buttons = tree.root.findAllByType("AppButton").map((node) => node.props.label);
  assert.ok(!buttons.includes("Kết thúc phiên"));
  assert.ok(!buttons.includes("Đăng xuất tất cả thiết bị"));
  const sessionsRow = tree.root
    .findAllByType("Pressable")
    .find((node) => node.props.accessibilityLabel === "Thiết bị đăng nhập");
  assert.ok(sessionsRow, "Missing row: Thiết bị đăng nhập");
  await act(async () => sessionsRow.props.onPress());
  assert.equal(opened, 1);
  assert.equal(fetched, 0);
  await unmount(tree);
});

test("session page confirms revocation, refreshes other devices and clears the current session only after success", async () => {
  let records = [
    { id: "current", current: true, userAgent: "Android", createdAt: "2026-10-07T08:00:00Z", expiresAt: "2026-10-14T08:00:00Z" },
    { id: "other", current: false, userAgent: "Chrome", createdAt: "2026-10-06T08:00:00Z", expiresAt: "2026-10-13T08:00:00Z" },
  ];
  const revoked = [];
  let fetches = 0;
  let cleared = 0;
  let all = 0;
  let back = 0;
  let fail = false;
  const app = runtime({
    "@/features/auth/context/AuthContext": { useAuth: () => ({
      accessToken: "token", portal: "student",
      clearSession: async () => { cleared++; }, logoutAll: async () => { all++; },
    }) },
    "@/features/auth/api/auth-api": { authApi: {
      sessions: async (token) => { assert.equal(token, "token"); fetches++; return records; },
      revokeSession: async (portal, token, id) => {
        if (fail) throw new Error("Unable to revoke");
        revoked.push({ portal, token, id });
        records = records.filter((record) => record.id !== id);
      },
    } },
  });
  const tree = await mount(app.load("@/features/profile/screens/LoginSessionsScreen").LoginSessionsScreen, { onBack() { back++; } });
  assert.equal(tree.root.findAllByType("AppCard").length, 2);
  const beforeRefresh = fetches;
  await act(async () => tree.root.findByType("StudentPage").props.onRefresh());
  assert.equal(fetches, beforeRefresh + 1);
  const endOther = tree.root.findAllByType("AppButton").filter((node) => node.props.label === "Kết thúc phiên")[1];
  await act(async () => endOther.props.onPress());
  assert.equal(revoked.length, 0);
  assert.ok(app.alerts.at(-1).buttons.some((button) => button.style === "cancel"));
  await confirm(app.alerts);
  assert.deepEqual(revoked, [{ portal: "student", token: "token", id: "other" }]);
  assert.equal(cleared, 0);
  assert.equal(tree.root.findAllByType("AppCard").length, 1);
  fail = true;
  await click(tree, "Kết thúc phiên");
  await confirm(app.alerts);
  assert.equal(cleared, 0);
  assert.equal(tree.root.findByType("ErrorNotice").props.message, "Unable to revoke");
  fail = false;
  await click(tree, "Kết thúc phiên");
  await confirm(app.alerts);
  assert.equal(cleared, 1);
  assert.equal(revoked.at(-1).id, "current");
  await click(tree, "Đăng xuất tất cả thiết bị");
  assert.equal(all, 0);
  await confirm(app.alerts);
  assert.equal(all, 1);
  await act(async () => tree.root.findByType("StudentPage").props.onBack());
  assert.equal(back, 1);
  await unmount(tree);
});

test("home shows the student's full name and account code, with avatar opening profile", async () => {
  let profileOpened = 0;
  const app = runtime({
    "@/features/auth/context/AuthContext": { useAuth: () => ({
      user: { id: "s", role: "STUDENT", fullName: "Nguyễn Anh Tùng", accountName: "9238429" }, accessToken: "t",
    }) },
    "@/features/learning/components/WeekAgenda": { WeekAgenda: () => null },
    "@/features/learning/api/learning-api": { learningApi: {
      getStudentOverview: async () => ({ examResults: [] }), getExams: async () => [],
    } },
    "@/features/engagement/context/StudentNotifications": { useStudentNotifications: () => ({ data: [], isLoading: false, refresh: async () => {} }) },
  });
  const tree = await mount(app.load("@/features/home/screens/HomeScreen").HomeScreen, {
    onOpenMenu() {}, onOpenNotifications() {}, onOpenExams() {}, onOpenCalendar() {},
    onOpenProfile() { profileOpened++; }, onStudentNavigate() {},
  });
  const header = tree.root.findByType("AppHeader");
  assert.equal(header.props.title, "Nguyễn Anh Tùng");
  assert.equal(header.props.subtitle, "Mã HS: 9238429");
  await act(async () => header.props.onAvatarPress());
  assert.equal(profileOpened, 1);
  await unmount(tree);
});

test("class exams exclude other classes and subjects, retain search/status filters and open the selected exam", async () => {
  const routes = [];
  const exam = (id, title, status, classId = "class", subjectId = "subject") => ({
    id, title, studentStatus: status, classId, subjectId, subjectName: "History", className: "12A",
    totalPoints: 10, settings: { durationMinutes: 45, startsAt: "2026-10-07T02:00:00Z" },
  });
  const app = runtime({
    "@/features/learning/screens/CourseContentScreen": { CourseContentScreen: () => null },
    "@/features/learning/api/learning-api": { learningApi: {
      getStudentCourse: async (token, classId, subjectId) => {
        assert.equal(classId, "class"); assert.equal(subjectId, "subject");
        return { subject: { name: "History" }, schoolClass: { name: "12A" }, teacher: { fullName: "Teacher" }, enrollment: {}, topics: [], studentCount: 10 };
      },
      getExams: async () => [exam("one", "Kiểm tra Lịch sử", "AVAILABLE"), exam("two", "Bài đã nộp", "SUBMITTED"), exam("foreign-class", "Other class", "AVAILABLE", "other"), exam("foreign-subject", "Other subject", "AVAILABLE", "class", "other")],
    } },
  });
  const tree = await mount(app.load("@/features/student/screens/CourseDetailScreen").CourseDetailScreen, { classId: "class", subjectId: "subject", onBack() {}, onChat() {}, onNavigate: (route) => routes.push(route) });
  await click(tree, "Bài thi của lớp");
  const text = () => JSON.stringify(tree.toJSON());
  assert.ok(text().includes("Kiểm tra Lịch sử"));
  assert.ok(text().includes("Bài đã nộp"));
  assert.ok(!text().includes("Other class"));
  assert.ok(!text().includes("Other subject"));
  const status = tree.root.findAllByType("Chips").find((node) => node.props.label === "Trạng thái bài thi");
  await act(async () => status.props.onChange("SUBMITTED"));
  assert.ok(!text().includes("Kiểm tra Lịch sử"));
  assert.ok(text().includes("Bài đã nộp"));
  await act(async () => status.props.onChange("all"));
  await act(async () => tree.root.findByType("AppTextField").props.onChangeText("lich su"));
  assert.ok(text().includes("Kiểm tra Lịch sử"));
  assert.ok(!text().includes("Bài đã nộp"));
  const button = tree.root.findAllByType("Pressable").find((node) => node.props.accessibilityRole === "button" && node.findAllByType("Text").some((label) => label.props.children === "Kiểm tra Lịch sử"));
  await act(async () => button.props.onPress());
  assert.deepEqual(routes.map((route) => ({ ...route })), [{ screen: "exam", examId: "one" }]);
  await unmount(tree);
});

test("bottom navigation opens coach/plans and profile is a separate page with nested and Android back navigation", async () => {
  const host = (name) => (props) => React.createElement(name, props, props.children);
  const mocks = {};
  const navigatorSource = fs.readFileSync(path.resolve(__dirname, "../src/navigation/AppNavigator.tsx"), "utf8");
  for (const match of navigatorSource.matchAll(/import \{ (\w+) \} from "(@\/[^"\n]+\/screens\/[^"\n]+)";/g)) {
    mocks[match[2]] = { [match[1]]: host(match[1]) };
  }
  mocks["@/features/student/components/StudentAccess"] = { StudentAccess: host("StudentAccess") };
  mocks["@/features/engagement/components/StudyReviewReminder"] = { StudyReviewReminder: () => null };
  mocks["@/navigation/StudentWorkspace"] = { StudentWorkspace: host("StudentWorkspace") };
  const app = runtime(mocks);
  let hardwareBack;
  const native = app.load("react-native");
  native.BackHandler.addEventListener = (event, handler) => { hardwareBack = handler; return { remove() {} }; };
  const tree = await mount(app.load("@/navigation/AppNavigator").AppNavigator, {});
  const tabs = () => tree.root.findAllByType("Pressable").filter((node) => node.props.accessibilityRole === "tab");
  assert.deepEqual(tabs().map((node) => node.props.accessibilityLabel), ["Trang chủ", "Lớp học", "Study Coach", "Lộ trình", "Hoạt động"]);
  const select = async (label) => act(async () => tabs().find((node) => node.props.accessibilityLabel === label).props.onPress());
  await act(async () => tree.root.findByType("HomeScreen").props.onOpenCalendar());
  assert.equal(tree.root.findAllByType("CalendarScreen").length, 1);
  assert.equal(tabs().length, 0, "menu screens hide the tabs and offer Quay lại");
  await act(async () => tree.root.findByType("CalendarScreen").props.onBack());
  assert.equal(tree.root.findAllByType("HomeScreen").length, 1, "back returns to the tab it was opened from");
  assert.equal(tabs().length, 5);
  await select("Study Coach");
  assert.equal(tree.root.findAllByType("StudyCoachHomeScreen").length, 1);
  await act(async () => tree.root.findByType("StudyCoachHomeScreen").props.onFlashcards());
  assert.equal(tabs().length, 0, "flashcards hide the bottom tabs");
  await act(async () => tree.root.findByType("FlashcardsScreen").props.onBack());
  assert.equal(tabs().length, 5);
  assert.equal(tabs().find((node) => node.props.accessibilityState?.selected)?.props.accessibilityLabel, "Study Coach");
  await select("Lộ trình");
  const plans = tree.root.findByType("LearningPlansScreen");
  assert.equal(plans.props.onBack, undefined);
  await act(async () => plans.props.onNavigate({ screen: "plan", planId: "plan" }));
  assert.equal(tree.root.findByType("StudentWorkspace").props.route.screen, "plan");
  assert.equal(tabs().length, 0, "nested screens hide the bottom tabs");
  await act(async () => tree.root.findByType("StudentWorkspace").props.onBack());
  assert.equal(tabs().length, 5);
  await select("Lớp học");
  await act(async () => tree.root.findByType("CoursesScreen").props.onOpenCourse("class", "subject"));
  await act(async () => tree.root.findByType("StudentWorkspace").props.onNavigate({ screen: "exam", examId: "exam" }));
  assert.equal(tree.root.findByType("StudentWorkspace").props.route.screen, "exam");
  await act(async () => tree.root.findByType("StudentWorkspace").props.onBack());
  assert.equal(tree.root.findByType("StudentWorkspace").props.route.screen, "course");
  await act(async () => tree.root.findByType("StudentWorkspace").props.onBack());
  await select("Trang chủ");
  await act(async () => tree.root.findByType("HomeScreen").props.onOpenProfile());
  assert.equal(tabs().length, 0);
  assert.equal(tree.root.findByType("StudentAccess").props.screen, "profile");
  await act(async () => tree.root.findByType("ProfileScreen").props.onOpenSessions());
  await act(async () => tree.root.findByType("LoginSessionsScreen").props.onBack());
  assert.equal(tree.root.findAllByType("ProfileScreen").length, 1);
  await act(async () => tree.root.findByType("ProfileScreen").props.onChangePassword());
  await act(async () => assert.equal(hardwareBack(), true));
  assert.equal(tree.root.findAllByType("ProfileScreen").length, 1);
  await act(async () => assert.equal(hardwareBack(), true));
  assert.equal(tree.root.findAllByType("HomeScreen").length, 1);
  assert.equal(tabs().length, 5);
  await unmount(tree);
});

test('sign-in screen picks the school inline, then reveals the account fields', async () => {
  const school = { id: 'alpha', slug: 'alpha', name: 'Trường Alpha', portalUrl: 'https://student-alpha.estude.io.vn' };
  const other = { id: 'beta', slug: 'beta', name: 'Trường Beta', portalUrl: 'https://student-beta.estude.io.vn' };
  const state = { school: null };
  const calls = [];
  let fail = true;
  let rerender = () => {};
  const auth = {
    login: async () => {}, isSubmitting: false,
    get school() { return state.school; },
    selectSchool: async value => { calls.push(['select', value.id]); if (fail) throw new Error('Trường đang bảo trì'); state.school = value; rerender(); },
    changeSchool: async () => { calls.push(['change']); state.school = null; rerender(); },
  };
  const app = runtime({
    '@/components/brand/BrandLogo': { BrandLogo: props => React.createElement('BrandLogo', props) },
    '@/features/auth/context/AuthContext': { useAuth: () => auth },
    '@/features/auth/api/school-api': { schoolApi: { verify: async value => value, search: async () => ({ items: [school, other], hasMore: false, nextOffset: null }) } },
  });
  const { LoginScreen } = app.load('@/features/auth/screens/LoginScreen');
  const tree = await mount(LoginScreen, {});
  rerender = () => tree.update(React.createElement(LoginScreen, {}));
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)); });
  const fields = () => tree.root.findAllByType('AppTextField').filter(node => ['Tài khoản', 'Mật khẩu'].includes(node.props.label));
  const combobox = () => tree.root.findAllByType('Pressable').find(node => node.props.accessibilityRole === 'combobox');
  const choose = async name => {
    await act(async () => combobox().props.onPress());
    const row = tree.root.findAllByType('Pressable').find(node => node.props.role === 'option' && node.props.accessibilityLabel === name);
    await act(async () => { row.props.onPress(); await new Promise(resolve => setTimeout(resolve, 0)); });
  };
  assert.equal(fields().length, 0);
  await choose(school.name);
  assert.deepEqual(calls, [['select', 'alpha']]);
  assert.ok(JSON.stringify(tree.toJSON()).includes('Trường đang bảo trì'));
  assert.equal(fields().length, 0);
  fail = false;
  await choose(school.name);
  assert.equal(state.school.id, 'alpha');
  assert.equal(fields().length, 2);
  assert.equal(combobox().props.accessibilityValue.text, school.name);
  calls.length = 0;
  await choose(other.name);
  assert.deepEqual(calls, [['change'], ['select', 'beta']]);
  assert.equal(state.school.id, 'beta');
  await unmount(tree);
});

test('auth restoration never reuses legacy credentials without a school and changing schools clears all credentials', async () => {
  const saved = new Map([['access', 'old-legacy-token'], ['portal', 'student']]);
  let auth; let selectedOrigin = null; let verifyCalls = 0; let loginCalls = 0;
  const secureStorage = {
    getSchool: async () => saved.get('school') ?? null,
    setSchool: async value => saved.set('school', value), clearSchool: async () => saved.delete('school'),
    getAccessToken: async () => saved.get('access') ?? null,
    setAccessToken: async value => saved.set('access', value), clearAccessToken: async () => saved.delete('access'),
    getPortal: async () => saved.get('portal') ?? null,
    setPortal: async value => saved.set('portal', value), clearPortal: async () => saved.delete('portal'),
    getRefreshToken: async () => saved.get('refresh') ?? null,
    setRefreshToken: async value => saved.set('refresh', value), clearRefreshToken: async () => saved.delete('refresh'),
  };
  const app = runtime({
    '@/features/auth/context/AuthContext': undefined,
    '@/config/env': { configureTenantApiUrl: value => { selectedOrigin = value; } },
    '@/lib/storage': { secureStorage },
    '@/lib/api-client': { ApiError: class extends Error { constructor(message, status) { super(message); this.status = status; } }, configureApiSession: () => {} },
    '@/features/auth/api/school-api': { readSavedSchool: raw => raw ? JSON.parse(raw) : null, schoolApi: { verify: async school => { verifyCalls++; return school; } } },
    '@/features/auth/api/auth-api': { authApi: { login: async () => { loginCalls++; return { accessToken: 'a-token', refreshToken: 'a-refresh', user: { id: 'student', role: 'STUDENT' } }; } } },
  });
  const { AuthProvider, useAuth } = app.load('@/features/auth/context/AuthContext');
  function Capture() { auth = useAuth(); return null; }
  const tree = await mount(AuthProvider, { children: React.createElement(Capture) });
  assert.equal(auth.isRestoring, false);
  assert.equal(auth.school, null);
  assert.equal(saved.has('access'), false);
  await assert.rejects(auth.login({ accountName: 'student', password: 'password' }), /chọn trường/);
  assert.equal(loginCalls, 0);
  const alpha = { id: 'alpha', slug: 'alpha', name: 'Alpha', portalUrl: 'https://student-alpha.estude.io.vn' };
  await act(async () => auth.selectSchool(alpha));
  assert.equal(auth.school.id, 'alpha');
  assert.equal(selectedOrigin, alpha.portalUrl + '/api/v1');
  await act(async () => auth.login({ accountName: 'student', password: 'password' }));
  assert.equal(auth.user.id, 'student');
  assert.equal(saved.get('refresh'), 'a-refresh');
  assert.equal(verifyCalls, 2);
  await act(async () => auth.changeSchool());
  assert.equal(auth.user, null); assert.equal(auth.school, null); assert.equal(selectedOrigin, null);
  assert.equal(saved.size, 0);
  await unmount(tree);
});

test('school header renders the uploaded school image and never substitutes initials for a missing logo', async () => {
  const app = runtime();
  const { SchoolTheme } = app.load('@/components/brand/SchoolTheme');
  const { BrandLogo } = app.load('@/components/brand/BrandLogo');
  const school = { id: 'alpha', name: 'Trường Alpha', branding: { displayName: 'Trường Alpha', primaryColor: '#36cec4', logoUrl: 'https://student-alpha.estude.io.vn/api/v1/tenant/logo?v=3' } };
  const element = value => React.createElement(SchoolTheme, { school: value }, React.createElement(BrandLogo));
  let tree;
  await act(async () => { tree = create(element(school)); });
  assert.equal(tree.root.findByType('Image').props.source.uri, school.branding.logoUrl);
  assert.equal(tree.root.findByType('Image').props.accessibilityLabel, 'Logo Trường Alpha');
  await act(async () => tree.root.findByType('Image').props.onError());
  assert.equal(tree.root.findAllByType('Image').length, 0);
  assert.equal(tree.root.findAllByType('Text').some(node => node.props.children === 'TA'), false);
  await act(async () => tree.update(element({ id: 'beta', name: 'Trường Beta', branding: { displayName: 'Trường Beta', primaryColor: '#2563eb', logoUrl: 'https://student-beta.estude.io.vn/api/v1/tenant/logo?v=8' } })));
  assert.equal(tree.root.findByType('Image').props.source.uri, 'https://student-beta.estude.io.vn/api/v1/tenant/logo?v=8');
  await act(async () => tree.update(element({ id: 'gamma', name: 'Trường Gamma', branding: { displayName: 'Trường Gamma', primaryColor: '#2563eb', logoUrl: null } })));
  assert.equal(tree.root.findAllByType('Image').length, 0);
  assert.ok(JSON.stringify(tree.toJSON()).includes('Trường Gamma'));
  await unmount(tree);
});

test("review reminder shows once per sign-in even with several subjects", async () => {
  const opened = [];
  let items = ["history", "history", "math", "physics", "physics"].map((subject, index) => ({
    id: `${subject}-${index}`, title: `Nhắc ôn tập: ${subject}`, message: "Ôn lại", readAt: null,
  }));
  const app = runtime({
    "@/features/engagement/context/StudentNotifications": { useStudentNotifications: () => ({
      data: items, unreadCount: items.length, isLoading: false, error: null, reload: async () => {},
      open: async (item) => { opened.push(item.id); items = items.map((entry) => entry.id === item.id ? { ...entry, readAt: "now" } : entry); },
    }) },
  });
  const { StudyReviewReminder } = app.load("@/features/engagement/components/StudyReviewReminder");
  const text = (tree) => tree.root.findAllByType("Text").map((node) => node.props.children).flat().join(" ");
  const button = (tree, label) => tree.root.findAllByType("AppButton").find((node) => node.props.label === label);

  const later = await mount(StudyReviewReminder, { blocked: false, onNavigate() {} });
  assert.equal(later.root.findByType("Modal").props.visible, true);
  assert.match(text(later), /Nhắc ôn tập: history/);
  assert.match(text(later), /Bạn còn 2 môn khác cần ôn tập\./);
  await act(async () => button(later, "Để sau").props.onPress());
  assert.equal(later.root.findByType("Modal").props.visible, false, "no second popup after Để sau");
  await act(async () => later.unmount());

  const now = await mount(StudyReviewReminder, { blocked: false, onNavigate() {} });
  await act(async () => { button(now, "Ôn ngay").props.onPress(); await new Promise(setImmediate); });
  assert.deepEqual(opened, ["history-0"]);
  await act(async () => now.update(React.createElement(StudyReviewReminder, { blocked: false, onNavigate() {} })));
  assert.equal(now.root.findByType("Modal").props.visible, false, "no second popup after Ôn ngay");
  await act(async () => now.unmount());

  items = [items[0], items[1]];
  const single = await mount(StudyReviewReminder, { blocked: false, onNavigate() {} });
  assert.doesNotMatch(text(single), /môn khác/, "repeat reminders for one subject are not other subjects");
  await act(async () => single.unmount());
});

test("grade view follows the web gradebook rules", () => {
  const view = runtime().load("@/features/student/grades-view");
  assert.equal(view.gradeText(null), "—");
  assert.equal(view.gradeText(0), "0.0", "a zero is a result, not a blank");
  assert.equal(view.gradeText("PASS"), "Đạt");
  assert.equal(view.outcomeText({ average: 7.25, assessment: null, complete: true }), "7.3");
  assert.equal(view.outcomeText({ average: 9, assessment: null, complete: false }), "Chưa đủ");
  assert.equal([8, 6.5, 5, 4.9, null].map(view.markTone).join(), "good,fair,pass,fail,none");
  assert.equal(view.slotLabel("TX2"), "Thường xuyên 2");
  assert.equal(view.slotLabel("CK"), "Cuối kỳ");
  assert.equal(view.slotLabel(null), "Chưa tính vào TX/GK/CK");
  const item = { publicationStatus: "PUBLISHED", evaluationStatus: "GRADED", score: 8, maxScore: 10, assessment: null };
  assert.equal(view.activityGradeText(item), "8/10");
  assert.equal(view.activityGradeText({ ...item, evaluationStatus: "MISSING" }), "Chưa nộp");
  assert.equal(view.activityGradeText({ ...item, evaluationStatus: "EXCUSED" }), "Được miễn");
  const internal = { excused: false, publishedAt: "2026-11-01", publicationStatus: "PUBLISHED", evaluationStatus: "GRADED", score: 4, maxScore: 5, normalizedScore: 8, assessment: null };
  assert.equal(view.internalScore(internal), 8);
  assert.equal(view.internalScore({ ...internal, publishedAt: null }), null);
  assert.equal(view.internalResultText({ ...internal, publishedAt: null }), "Chưa công bố điểm");
  const report = {
    years: [{ id: "old", status: "COMPLETED" }, { id: "now", status: "ACTIVE" }],
    classes: [{ id: "c-old", academicYearId: "old" }, { id: "c-now", academicYearId: "now" }],
    terms: [{ id: "t1", academicYearId: "now", status: "COMPLETED" }, { id: "t2", academicYearId: "now", status: "ACTIVE" }],
  };
  assert.equal(JSON.stringify(view.defaultGradeSelection(report)), JSON.stringify({ yearId: "now", classId: "c-now", termId: "t2" }));
  assert.equal(view.defaultGradeSelection({ ...report, terms: [] }).termId, "all");
});

test("coach quiz edits and clears saved answers, then flushes drafts before grading", async (t) => {
  const questions = [
    { questionId: "q1", order: 1, type: "SINGLE_CHOICE", content: "Chọn một", options: [{ id: "a", label: "A", text: "Alpha" }, { id: "b", label: "B", text: "Beta" }] },
    { questionId: "q2", order: 2, type: "MULTIPLE_CHOICE", content: "Chọn nhiều", options: [{ id: "a", label: "A", text: "One" }, { id: "b", label: "B", text: "Two" }] },
  ];
  const calls = [];
  const quiz = { id: "quiz", title: "Quiz", document: { name: "Tài liệu" }, availableQuestionCount: 2, activeAttemptId: "active" };
  const app = runtime({
    "@/lib/quiz-export": { exportQuizPdf: async () => {} },
    "@/features/study-coach/api/study-coach-api": { studyCoachApi: {
      getQuizzes: async () => ({ items: [quiz] }), quizHistory: async () => ({ items: [] }),
      getQuizAttempt: async () => ({ status: "IN_PROGRESS", attemptId: "active", questions, answers: [{ questionId: "q1", selectedOptionIndexes: [0], textAnswer: null }], currentQuestionIndex: 0, totalQuestions: 2, answeredCount: 1, unansweredCount: 1 }),
      submitQuizAnswer: async (_token, _attempt, questionId, selected, event) => { calls.push({ questionId, selected: Array.from(selected), event }); return { questionId, selectedOptionIndexes: selected, textAnswer: null, progress: { answeredCount: selected.length ? 1 : 0, totalQuestions: 2 } }; },
      submitQuiz: async () => { calls.push({ submit: true }); return { status: "SUBMITTED", attemptId: "active", title: "Quiz", totalQuestions: 2, correctCount: 1, percentage: 50, durationSeconds: 2, questions: [{ ...questions[0], selectedOptionIndexes: [1], textAnswer: null, correctAnswers: ["Alpha"], correctOptionIndexes: [0], isCorrect: false, explanation: "Alpha đúng vì phù hợp với tài liệu; Beta sai vì trái với định nghĩa." }] }; },
    } },
  });
  const tree = await mount(app.load("@/features/study-coach/screens/StudyCoachQuizScreen").StudyCoachQuizScreen, {});
  t.after(() => unmount(tree));
  await act(async () => tree.root.findAllByType("Pressable").find((node) => node.props.accessibilityRole === "button").props.onPress());
  await click(tree, "Tiếp tục bài đang làm");
  const choices = () => tree.root.findAllByType("Pressable").filter((node) => ["radio", "checkbox"].includes(node.props.accessibilityRole));
  assert.equal(choices()[0].props.accessibilityState.checked, true);
  assert.equal(choices()[1].props.disabled, false);
  await act(async () => choices()[1].props.onPress());
  assert.deepEqual(calls[0].selected, [1]);
  await click(tree, "Câu trước");
  assert.equal(choices()[1].props.accessibilityState.checked, true);
  await click(tree, "Xóa lựa chọn");
  assert.deepEqual(calls[1].selected, []);
  assert.equal(choices()[1].props.accessibilityState.checked, false);
  await click(tree, "Câu tiếp");
  await act(async () => choices()[0].props.onPress());
  await click(tree, "Nộp quiz");
  await act(async () => app.alerts.at(-1).buttons.find((button) => button.text === "Nộp bài").onPress());
  assert.equal(calls.at(-2).questionId, "q2");
  assert.equal(calls.at(-1).submit, true);
  assert.match(JSON.stringify(tree.toJSON()), /Đáp án đúng/);
  assert.match(JSON.stringify(tree.toJSON()), /Beta sai/);
});

test("coach flashcards repeat hard cards and complete one session without repeating easy cards", async (t) => {
  const cards = ["one", "two"].map((id) => ({ id, front: `Front ${id}`, back: `Back ${id}`, concept: { title: "Concept" }, document: { name: "Doc" }, queueKind: "NEW", sourceReferences: [] }));
  const reviews = [], completions = [];
  const app = runtime({ "@/features/study-coach/api/study-coach-api": { studyCoachApi: {
    getFlashcardQueue: async () => ({ cards }),
    reviewFlashcard: async (_token, id, rating) => { reviews.push({ id, rating }); },
    completeFlashcardSession: async (_token, input) => { completions.push(input); },
  } } });
  const tree = await mount(app.load("@/features/study-coach/screens/FlashcardsScreen").FlashcardsScreen, { documentId: "doc" });
  t.after(() => unmount(tree));
  async function rate(value) {
    await click(tree, "Hiện đáp án");
    await act(async () => tree.root.findAllByType("Pressable").find((node) => node.props.accessibilityLabel?.startsWith(`${value}:`)).props.onPress());
  }
  await rate(1); await rate(4); await rate(1); await rate(1);
  assert.deepEqual(reviews.map((item) => item.id), ["one", "two", "one", "one"]);
  assert.equal(completions.length, 1);
  assert.equal(completions[0].reviewedCardCount, 2);
  assert.match(JSON.stringify(tree.toJSON()), /Hoàn thành phiên học/);
});
