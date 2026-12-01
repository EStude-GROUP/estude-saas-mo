import { useEffect, useState } from "react";
import { Modal, Pressable, View, type AlertButton } from "react-native";
import { subscribeDialogs, type AppDialog } from "@/lib/alert";
import { AppText as Text } from "./Typography";
import { AppButton } from "./AppButton";

function buttonVariant(button: AlertButton) {
  if (button.style === "cancel") return "secondary" as const;
  if (button.style === "destructive") return "danger" as const;
  return "primary" as const;
}

/**
 * App-styled replacement for native alerts. Dialogs queue like native ones.
 * Back button / backdrop tap act as the cancel button when there is one, or
 * close a single-button notice; other dialogs need an explicit choice.
 */
export function AlertDialogHost() {
  const [queue, setQueue] = useState<AppDialog[]>([]);
  useEffect(
    () => subscribeDialogs((next) => setQueue((current) => [...current, next])),
    [],
  );

  const dialog = queue[0];
  if (!dialog) return null;
  const [title, message, suppliedButtons, options] = dialog;
  const buttons: AlertButton[] = suppliedButtons?.length
    ? suppliedButtons
    : [{ text: "Đóng" }];
  const cancelButton = buttons.find((button) => button.style === "cancel");
  const dismissible =
    Boolean(cancelButton) || buttons.length === 1 || Boolean(options?.cancelable);

  function close(button?: AlertButton) {
    setQueue((current) => current.slice(1));
    button?.onPress?.();
  }
  function dismiss() {
    if (!dismissible) return;
    if (cancelButton) close(cancelButton);
    else if (buttons.length === 1) close(buttons[0]);
    else {
      close();
      options?.onDismiss?.();
    }
  }

  // Cancel goes first so the primary action sits on the right, as on Android/iOS.
  const ordered = [
    ...buttons.filter((button) => button.style === "cancel"),
    ...buttons.filter((button) => button.style !== "cancel"),
  ];
  const inline = ordered.length === 2;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={dismiss}
    >
      <View className="flex-1 items-center justify-center px-6">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng hộp thoại"
          accessible={dismissible}
          className="absolute inset-0 bg-black/40"
          onPress={dismiss}
        />
        <View
          accessibilityRole="alert"
          accessibilityViewIsModal
          className="w-full max-w-md rounded-3xl bg-white p-6 shadow-lg"
        >
          <Text variant="heading" className="text-ink">
            {title}
          </Text>
          {message ? (
            <Text variant="body" className="mt-2 text-muted">
              {message}
            </Text>
          ) : null}
          <View className={`mt-6 gap-3 ${inline ? "flex-row" : ""}`}>
            {ordered.map((button, index) => (
              <AppButton
                key={`${button.text ?? "Đóng"}-${index}`}
                label={button.text ?? "Đóng"}
                variant={buttonVariant(button)}
                fullWidth={!inline}
                className={`${inline ? "flex-1 px-3" : ""} ${button.style === "cancel" ? "border border-line" : ""}`}
                onPress={() => close(button)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
