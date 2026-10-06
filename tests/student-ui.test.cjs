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
    "@expo/vector-icons": { Feather: host("Feather") },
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
  });
  const context = {
    Error,
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URL,
    TextEncoder,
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
