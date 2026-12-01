import { Alert as NativeAlert } from "react-native";

export type AppDialog = Parameters<typeof NativeAlert.alert>;

let listener: ((dialog: AppDialog) => void) | null = null;

export function subscribeDialogs(next: (dialog: AppDialog) => void) {
  listener = next;
  return () => {
    if (listener === next) listener = null;
  };
}

/**
 * Same call shape as React Native's Alert.alert, rendered by AlertDialogHost so
 * dialogs match the app on every platform. Falls back to the native dialog
 * only if no host is mounted.
 */
export const Alert = {
  alert: (...args: AppDialog) => {
    if (listener) listener(args);
    else NativeAlert.alert(...args);
  },
};
