import { useRef, useState } from "react";
import { Modal, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { AppCard } from "@/components/ui/AppCard";
import { AppButton } from "@/components/ui/AppButton";
import { useAsyncAction } from "@/hooks/useAsyncAction";
import type { StudentNavigate } from "@/navigation/student-routes";
import { useStudentNotifications } from "../context/StudentNotifications";
import { nextReviewReminder } from "../notification-view";

export function StudyReviewReminder({
  blocked,
  onNavigate,
}: {
  blocked: boolean;
  onNavigate: StudentNavigate;
}) {
  const notifications = useStudentNotifications();
  const dismissed = useRef(new Set<string>());
  const [, update] = useState(0);
  const action = useAsyncAction();
  const item = blocked
    ? null
    : nextReviewReminder(notifications.data, dismissed.current);
  function dismiss() {
    if (item && !action.busy) {
      dismissed.current.add(item.id);
      action.setError(null);
      update((value) => value + 1);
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
                void action.run(() =>
                  notifications.open(item, onNavigate, { screen: "review" }),
                );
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
