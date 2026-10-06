import { Alert as NativeAlert, Platform } from "react-native";
export type AppDialog = Parameters<typeof NativeAlert.alert>;
let listener: ((dialog: AppDialog) => void) | null = null;
export function subscribeDialogs(next: (dialog: AppDialog) => void) { listener = next; return () => { if (listener === next) listener = null; }; }
/** Native dialogs on phones; an app modal keeps confirmations usable in Expo web. */
export const Alert = {
  alert: (...args: AppDialog) => {
    if (Platform.OS !== "web") NativeAlert.alert(...args);
    else listener?.(args);
  },
};
