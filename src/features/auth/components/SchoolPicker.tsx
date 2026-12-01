import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { Icon } from "@/components/ui/Icon";
import { useSchoolTheme } from "@/components/brand/SchoolTheme";
import { AppButton } from "@/components/ui/AppButton";
import { AppTextField } from "@/components/ui/AppTextField";
import { ScreenState } from "@/components/ui/ScreenState";
import { AppText as Text } from "@/components/ui/Typography";
import { schoolApi } from "@/features/auth/api/school-api";
import { colors } from "@/theme/colors";
import type { School, SchoolDirectory } from "@/types/school";

function schoolInitials(name: string) {
  const words = name
    .replace(/^(trường|truong)\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);
  const letters =
    words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return (
    letters
      .map((word) => word[0])
      .join("")
      .toUpperCase() || "?"
  );
}

/** School logo when the portal serves one; initials otherwise. */
function SchoolAvatar({ school }: { school: School }) {
  const { name } = school;
  const logoUrl = school.branding?.logoUrl || school.logoUrl;
  const [failedLogo, setFailedLogo] = useState<string | null>(null);

  if (logoUrl && logoUrl !== failedLogo)
    return (
      <View className="size-10 items-center justify-center overflow-hidden rounded-xl border border-line bg-white">
        <Image
          accessibilityLabel={`Logo ${name}`}
          source={{ uri: logoUrl }}
          style={{ width: 36, height: 36 }}
          resizeMode="contain"
          onError={() => setFailedLogo(logoUrl)}
        />
      </View>
    );

  return (
    <View className="size-10 items-center justify-center rounded-xl bg-brand-100">
      <Text variant="label" className="font-bold text-brand-700">
        {schoolInitials(name)}
      </Text>
    </View>
  );
}

interface SchoolPickerProps {
  value: School | null;
  /** True while the chosen school is being verified. */
  busy?: boolean;
  disabled?: boolean;
  onSelect: (school: School) => void;
}

/** Searchable school dropdown backed by the public school directory. */
export function SchoolPicker({
  value,
  busy = false,
  disabled = false,
  onSelect,
}: SchoolPickerProps) {
  const theme = useSchoolTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SchoolDirectory | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const locked = disabled || busy;

  useEffect(() => {
    const current = ++generation.current;
    const controller = new AbortController();
    setLoading(true);
    setLoadingMore(false);
    setResults(null);
    setError(null);
    const timer = setTimeout(
      () => {
        void schoolApi
          .search(query, 0, controller.signal)
          .then((data) => {
            if (current === generation.current) setResults(data);
          })
          .catch((cause) => {
            if (!controller.signal.aborted && current === generation.current)
              setError(
                cause instanceof Error
                  ? cause.message
                  : "Không thể tải danh sách trường.",
              );
          })
          .finally(() => {
            if (current === generation.current && !controller.signal.aborted)
              setLoading(false);
          });
      },
      query ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
      generation.current += 1;
    };
  }, [query, attempt]);

  async function loadMore() {
    if (!results?.hasMore || results.nextOffset == null || loadingMore) return;
    const current = generation.current;
    setLoadingMore(true);
    setError(null);
    try {
      const data = await schoolApi.search(query, results.nextOffset);
      if (current === generation.current)
        setResults((previous) => ({
          ...data,
          items: [
            ...(previous?.items ?? []),
            ...data.items.filter(
              (item) => !previous?.items.some((old) => old.id === item.id),
            ),
          ],
        }));
    } catch (cause) {
      if (current === generation.current)
        setError(
          cause instanceof Error ? cause.message : "Không thể tải thêm trường.",
        );
    } finally {
      if (current === generation.current) setLoadingMore(false);
    }
  }

  return (
    <View>
      <Text variant="label" className="mb-2 text-ink">Trường học</Text>
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel="Trường học"
        accessibilityValue={{ text: value?.name ?? "Chọn trường học" }}
        accessibilityState={{ expanded: open, disabled: locked, busy }}
        disabled={locked}
        onPress={() => setOpen((current) => !current)}
        className={`min-h-14 flex-row items-center gap-3 rounded-2xl border-2 px-3 py-3 ${open ? "border-brand-600 bg-white" : "border-transparent bg-slate-50"}`}
      >
        {value ? (
          <SchoolAvatar key={value.id} school={value} />
        ) : (
          <View className="size-10 items-center justify-center rounded-xl bg-white">
            <Icon name="home" size={18} color={colors.muted} />
          </View>
        )}
        <View className="flex-1">
          <Text
            numberOfLines={1}
            variant="lead"
            className={value ? "font-semibold text-ink" : "text-subtle"}
          >
            {value?.name ?? "Chọn trường học"}
          </Text>
          {value ? (
            <Text variant="caption" className="mt-0.5 text-muted">
              {busy ? "Đang kết nối đến trường..." : `Mã trường: ${value.slug}`}
            </Text>
          ) : null}
        </View>
        {busy ? (
          <ActivityIndicator size="small" color={theme.primary} />
        ) : (
          <Icon
            name={open ? "chevron-up" : "chevron-down"}
            size={20}
            color={colors.muted}
          />
        )}
      </Pressable>

      {open ? (
        <View className="mt-2 overflow-hidden rounded-2xl border border-line bg-white">
          <View className="p-3">
            <AppTextField
              label="Tìm trường"
              accessibilityLabel="Tìm trường"
              placeholder="Nhập tên hoặc mã trường"
              icon="search"
              value={query}
              onChangeText={setQuery}
              maxLength={100}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onKeyPress={(event) => {
                if (event.nativeEvent.key === "Escape") setOpen(false);
              }}
            />
          </View>
          <ScrollView
            style={{ maxHeight: 240 }}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {loading ? <ScreenState loading /> : null}
            {!loading && !results?.items.length && !error ? (
              <ScreenState
                title={
                  query.trim()
                    ? "Không tìm thấy trường"
                    : "Chưa có trường trong danh sách"
                }
                message={
                  query.trim()
                    ? "Thử tìm bằng tên khác hoặc mã trường."
                    : "Vui lòng thử lại sau hoặc liên hệ nhà trường."
                }
                icon="search"
              />
            ) : null}
            {!loading
              ? results?.items.map((school) => {
                  const chosen = value?.id === school.id;
                  return (
                    <Pressable
                      key={school.id}
                      role="option"
                      accessibilityState={{ selected: chosen }}
                      accessibilityLabel={school.name}
                      onPress={() => {
                        setOpen(false);
                        if (!chosen) onSelect(school);
                      }}
                      className={`min-h-14 flex-row items-center gap-3 border-t border-line px-3 py-2.5 ${chosen ? "bg-brand-50" : "bg-white active:bg-slate-50"}`}
                    >
                      <SchoolAvatar school={school} />
                      <View className="flex-1">
                        <Text
                          variant="body"
                          className={`${chosen ? "font-semibold text-brand-700" : "font-medium text-ink"}`}
                        >
                          {school.name}
                        </Text>
                        <Text variant="caption" className="mt-0.5 text-muted">
                          {school.slug}
                        </Text>
                      </View>
                      {chosen ? (
                        <Icon name="check" size={18} color={theme.primary} />
                      ) : null}
                    </Pressable>
                  );
                })
              : null}
            {error ? (
              <ScreenState
                title="Chưa tải được danh sách trường"
                message={error}
                icon="wifi-off"
                onRetry={() =>
                  results?.items.length
                    ? void loadMore()
                    : setAttempt((current) => current + 1)
                }
              />
            ) : null}
            {!loading && results?.hasMore && !error ? (
              <AppButton
                label="Xem thêm trường"
                variant="ghost"
                loading={loadingMore}
                onPress={() => void loadMore()}
              />
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
