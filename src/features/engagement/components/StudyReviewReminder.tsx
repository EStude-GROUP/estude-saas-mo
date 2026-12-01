import { useState } from "react";
import { Modal, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import type { StudentNavigate } from "@/navigation/student-routes";
import { useStudentNotifications } from "../context/StudentNotifications";
import {
  nextReviewReminder,
  otherReviewReminderCount,
} from "../notification-view";

export function StudyReviewReminder({
  blocked,
  onNavigate,
}: {
  blocked: boolean;
  onNavigate: StudentNavigate;
}) {
  const notifications = useStudentNotifications();
  // One reminder per sign-in: the parent keys this component by user id, so
  // closing or acting on it hides every other subject until the next login.
  const [done, setDone] = useState(false);
  const action = useAsyncAction();
  const item =
    blocked || done ? null : nextReviewReminder(notifications.data, new Set());
  const others = item
    ? otherReviewReminderCount(notifications.data, item)
    : 0;
  function dismiss() {
    if (item && !action.busy) {
      action.setError(null);
      setDone(true);
    }
  }
  return (
    <Modal
      transparent
      animationType="fade"
      visible={Boolean(item)}
      onRequestClose={dismiss}
    >
      <View className="flex-1 justify-center bg-black/30 px-6">
        <AppCard className="gap-4 p-6">
          <Text variant="heading" className="font-extrabold text-ink">{item?.title}</Text>
          <Text variant="label" className="font-normal text-muted">{item?.message}</Text>
          {others > 0 ? (
            <Text variant="label" className="font-semibold text-ink">
              {`Bạn còn ${others} môn khác cần ôn tập.`}
            </Text>
          ) : null}
          {action.error ? (
            <Text accessibilityRole="alert" variant="label" className="font-normal text-red-700">
              {action.error}
            </Text>
          ) : null}
          <AppButton
            label="Ôn ngay"
            loading={action.busy}
            onPress={() => {
              if (item)
                void action.run(async () => {
                  await notifications.open(item, onNavigate, {
                    screen: "review",
                  });
                  setDone(true);
                });
            }}
          />
          <AppButton
            label="Để sau"
            variant="secondary"
            disabled={action.busy}
            onPress={dismiss}
          />
        </AppCard>
      </View>
    </Modal>
  );
}
