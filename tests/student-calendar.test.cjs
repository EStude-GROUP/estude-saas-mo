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
    "@/components/ui/Icon": { Icon: host("Icon") },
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
