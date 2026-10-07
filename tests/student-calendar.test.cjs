const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const { create, act } = require("react-test-renderer");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function runtime(range = async () => ({ events: [], timeZone: "Asia/Ho_Chi_Minh" }), gestureMocks = {}) {
  const cache = new Map();
  const host = (name) => (props) => React.createElement(name, props, props.children);
  const native = Object.fromEntries(["View", "Text", "Pressable", "ScrollView", "ActivityIndicator", "Modal", "KeyboardAvoidingView"].map((name) => [name, host(name)]));
  native.StyleSheet = { create: (styles) => styles };
  native.Platform = { OS: gestureMocks.platform ?? "web" };
  native.Keyboard = { dismiss() {} };
  native.PanResponder = { create: (config) => {
    gestureMocks.panConfigs?.push(config);
    return { panHandlers: {} };
  } };
  if (gestureMocks.scrollCalls) {
    native.ScrollView = React.forwardRef((props, ref) => {
      React.useImperativeHandle(ref, () => ({ scrollTo: (options) => gestureMocks.scrollCalls.push(options) }), []);
      return React.createElement("ScrollView", props, props.children);
    });
  }
  const mocks = {
    react: React,
    "react/jsx-runtime": require("react/jsx-runtime"),
    "react-native": native,
    "@expo/vector-icons": { Feather: host("Feather") },
    "@/components/ui/Typography": { AppText: host("Text"), AppTextInput: host("TextInput") },
    "@/features/learning/api/calendar-api": { calendarApi: { range } },
  };
  function load(name) {
    if (mocks[name]) return mocks[name];
    if (cache.has(name)) return cache.get(name).exports;
    const base = path.resolve(__dirname, "../src", name.slice(2));
    const file = [".ts", ".tsx"].map((ext) => base + ext).find(fs.existsSync);
    const mod = { exports: {} };
    cache.set(name, mod);
    const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    vm.runInNewContext(`(function(require,module,exports){${source}\n})`, { process: { env: {} }, console, Intl, Date, Error }, { filename: file })(load, mod, mod.exports);
    return mod.exports;
  }
  return load;
}

test("calendar month aligns Monday-first weeks, blank edge cells and leap years", () => {
  const { calendarMonth, calendarDay, shiftCalendarMonth } = runtime()("@/features/learning/calendar-view");
  const october = calendarMonth("2026-10");
  assert.equal(october.from, "2026-10-01");
  assert.equal(october.to, "2026-10-31");
  assert.equal(october.weeks.length, 5);
  assert.deepEqual(Array.from(october.weeks[0]), [null, null, null, "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"]);
  assert.equal(october.weeks.at(-1).at(-1), null);
  assert.equal(calendarMonth("2024-02").to, "2024-02-29");
  assert.equal(calendarMonth("2026-03").weeks.length, 6);
  assert.equal(shiftCalendarMonth("2026-12", 1), "2027-01");
  assert.equal(shiftCalendarMonth("2027-01", -1), "2026-12");
  assert.equal(calendarDay(new Date("2026-10-06T18:00:00Z"), "Asia/Ho_Chi_Minh"), "2026-10-07");
});

test("exam windows include continuation days but exclude an end exactly at midnight", () => {
  const { calendarEventTime } = runtime()("@/features/learning/calendar-view");
  const exam = { startAt: "2026-10-06T18:30:00Z", endAt: "2026-10-08T17:00:00Z" };
  assert.equal(calendarEventTime(exam, "2026-10-06", "Asia/Ho_Chi_Minh"), null);
  assert.equal(calendarEventTime(exam, "2026-10-07", "Asia/Ho_Chi_Minh"), "01:30");
  assert.equal(calendarEventTime(exam, "2026-10-08", "Asia/Ho_Chi_Minh"), "00:00");
  assert.equal(calendarEventTime(exam, "2026-10-09", "Asia/Ho_Chi_Minh"), null);
  assert.equal(calendarEventTime({ ...exam, endAt: null }, "2026-10-08", "Asia/Ho_Chi_Minh"), null);
});

test("calendar weeks run Monday through Sunday across months, years and leap days", () => {
  const { calendarWeek, shiftCalendarWeek } = runtime()("@/features/learning/calendar-view");
  const october = calendarWeek("2026-10-07");
  assert.equal(october.from, "2026-10-05");
  assert.equal(october.to, "2026-10-11");
  assert.deepEqual(Array.from(october.days), ["2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09", "2026-10-10", "2026-10-11"]);
  assert.equal(calendarWeek("2026-10-11").from, october.from);
  assert.equal(calendarWeek("2026-01-01").from, "2025-12-29");
  assert.equal(calendarWeek("2026-01-01").to, "2026-01-04");
  assert.equal(calendarWeek("2024-02-29").from, "2024-02-26");
  assert.equal(calendarWeek("2024-02-29").to, "2024-03-03");
  assert.equal(shiftCalendarWeek("2026-12-30", 1), "2027-01-06");
  assert.equal(shiftCalendarWeek("2024-03-04", -1), "2024-02-26");
});

test("weekly calendar loads seven days, keeps simultaneous events, navigates weeks and opens the selected event", async () => {
  const requests = [];
  const opened = [];
  let calendarOpened = false;
  const load = runtime(async (token, from, to) => {
    requests.push({ token, from, to });
    return {
      timeZone: "Asia/Ho_Chi_Minh",
      events: ["one", "two"].map((sourceId) => ({ type: "ASSIGNMENT_DEADLINE", sourceId, title: `Task ${sourceId}`, startAt: `${from}T02:30:00Z`, endAt: null, status: "OPEN", subject: { name: "Toán" }, schoolClass: { code: "12A" } })),
    };
  });
  const Component = load("@/features/learning/components/WeeklyCalendar").WeeklyCalendar;
  let tree;
  await act(async () => { tree = create(React.createElement(Component, { accessToken: "token", onOpenCalendar: () => { calendarOpened = true; }, onOpenEvent: (event) => opened.push(event.sourceId) })); });
  const initial = requests[0];
  assert.equal(initial.token, "token");
  assert.equal(new Date(`${initial.from}T12:00:00Z`).getUTCDay(), 1);
  assert.equal(new Date(`${initial.to}T12:00:00Z`).getUTCDay(), 0);
  assert.equal((Date.parse(initial.to) - Date.parse(initial.from)) / 86400000, 6);
  const dayButtons = () => tree.root.findAllByType("Pressable").filter((node) => /^\d{4}-\d{2}-\d{2},/.test(node.props.accessibilityLabel ?? ""));
  assert.equal(dayButtons().length, 7);
  const press = async (predicate) => {
    const button = tree.root.findAllByType("Pressable").find(predicate);
    assert.ok(button);
    await act(async () => button.props.onPress());
  };
  assert.ok(JSON.stringify(tree.toJSON()).includes("Task one"));
  assert.ok(JSON.stringify(tree.toJSON()).includes("Task two"));
  await press((node) => node.props.accessibilityLabel?.startsWith("Task two"));
  assert.deepEqual(opened, ["two"]);
  const beforeDay = requests.length;
  await press((node) => node.props.accessibilityLabel?.startsWith(initial.to));
  assert.equal(requests.length, beforeDay);
  assert.equal(dayButtons().at(-1).props.accessibilityState.selected, true);
  await press((node) => node.props.accessibilityLabel === "Tuần sau");
  assert.equal(requests.at(-1).from, load("@/features/learning/calendar-view").shiftCalendarWeek(initial.from, 1));
  assert.equal(dayButtons().length, 7);
  await press((node) => node.props.accessibilityLabel === "Tuần trước");
  assert.equal(requests.at(-1).from, initial.from);
  await press((node) => node.props.accessibilityLabel === "Mở lịch học tập");
  assert.equal(calendarOpened, true);
  const beforePicker = requests.length;
  await press((node) => node.props.accessibilityLabel === "Chọn tháng và năm");
  await act(async () => tree.root.findByType("TextInput").props.onChangeText("2032"));
  await press((node) => node.props.accessibilityLabel === "Tháng 2");
  assert.equal(requests.length, beforePicker);
  await press((node) => node.props.accessibilityLabel === "Xem lịch");
  assert.equal(requests.at(-1).from, "2032-01-26");
  assert.equal(requests.at(-1).to, "2032-02-01");
  assert.equal(dayButtons().length, 7);
  assert.equal(tree.root.findAllByType("Modal").length, 0);
  await press((node) => node.props.accessibilityLabel === "Về tuần hiện tại");
  assert.equal(requests.at(-1).from, initial.from);
  await act(async () => tree.unmount());
});

test("Android calendar rightward drags advance, leftward drags return, with bounded momentum and native taps/vertical gestures", async () => {
  const panConfigs = [];
  const scrollCalls = [];
  const Component = runtime(undefined, { platform: "android", panConfigs, scrollCalls })("@/features/learning/components/CalendarScrollArea").CalendarScrollArea;
  let tree;
  await act(async () => { tree = create(React.createElement(Component, { width: 742 })); });
  tree.root.findByType("View").props.onLayout({ nativeEvent: { layout: { width: 342 } } });
  const pan = panConfigs[0];
  assert.equal(pan.onStartShouldSetPanResponder(), false);
  assert.equal(pan.onMoveShouldSetPanResponderCapture(null, { dx: 4, dy: 1 }), false);
  assert.equal(pan.onMoveShouldSetPanResponderCapture(null, { dx: 10, dy: 30 }), false);
  assert.equal(pan.onMoveShouldSetPanResponderCapture(null, { dx: -30, dy: 2 }), true);
  await act(async () => pan.onPanResponderGrant());
  assert.equal(tree.root.findAllByType("ScrollView")[1].props.scrollEnabled, false);
  pan.onPanResponderMove(null, { dx: 160 });
  assert.equal(scrollCalls.at(-1).x, 160);
  pan.onPanResponderMove(null, { dx: 1000 });
  assert.equal(scrollCalls.at(-1).x, 400);
  await act(async () => pan.onPanResponderRelease(null, { dx: 160, vx: 0 }));
  assert.equal(tree.root.findAllByType("ScrollView")[1].props.scrollEnabled, true);
  await act(async () => pan.onPanResponderGrant());
  pan.onPanResponderMove(null, { dx: -100 });
  assert.equal(scrollCalls.at(-1).x, 60);
  pan.onPanResponderMove(null, { dx: -1000 });
  assert.equal(scrollCalls.at(-1).x, 0);
  await act(async () => pan.onPanResponderTerminate());
  assert.equal(tree.root.findAllByType("ScrollView")[1].props.scrollEnabled, true);
  await act(async () => pan.onPanResponderGrant());
  await act(async () => pan.onPanResponderRelease(null, { dx: 80, vx: 0.5 }));
  assert.equal(scrollCalls.at(-1).x, 150);
  await act(async () => pan.onPanResponderGrant());
  await act(async () => pan.onPanResponderRelease(null, { dx: -50, vx: -0.5 }));
  assert.equal(scrollCalls.at(-1).x, 30);
  await act(async () => tree.unmount());
});
