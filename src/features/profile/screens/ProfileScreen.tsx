import { Pressable, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { AppText as Text } from "@/components/ui/Typography";

import { AppHeader } from "@/components/layout/AppHeader";
import { Screen } from "@/components/layout/Screen";
import { AppButton } from "@/components/ui/AppButton";
import { AppCard } from "@/components/ui/AppCard";
import { Avatar } from "@/components/ui/Avatar";
import { DashedDivider } from "@/components/ui/DashedDivider";
import { ScreenState } from "@/components/ui/ScreenState";
import { authApi } from "@/features/auth/api/auth-api";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAsyncData } from "@/hooks/useAsyncData";
import { colors } from "@/theme/colors";

export function ProfileScreen({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { user, accessToken, logout } = useAuth();
  const sessions = useAsyncData(() => accessToken ? authApi.sessions(accessToken) : Promise.resolve([]), [accessToken]);
  if (!user) return null;
  return <Screen scrollable className="pb-32 pt-4"><AppHeader eyebrow="Hồ sơ và bảo mật" title="Cá nhân" onMenu={onOpenMenu} /><View className="mt-6 items-center"><Avatar name={user.fullName} imageUrl={user.avatarUrl} size="lg" /><Text className="mt-3 text-xl font-extrabold text-ink">{user.fullName}</Text><Text className="mt-1 text-sm text-muted">@{user.accountName} · {roleLabel(user.role)}</Text></View><AppCard className="mt-6 px-4 py-1"><ProfileRow icon="mail" label="Email" value={user.email || "Chưa cập nhật"} /><DashedDivider /><ProfileRow icon="phone" label="Số điện thoại" value={user.phoneNumber || "Chưa cập nhật"} /><DashedDivider /><ProfileRow icon="map-pin" label="Khu vực" value={user.provinceCity || "Chưa cập nhật"} /></AppCard><View className="mt-7"><Text className="text-lg font-extrabold text-ink">Thiết bị đăng nhập</Text><Text className="mt-1 text-sm text-muted">Bạn có thể kiểm soát các phiên đang hoạt động.</Text>{sessions.isLoading ? <ScreenState loading /> : sessions.error ? <ScreenState title="Không thể tải phiên đăng nhập" message={sessions.error} onRetry={() => void sessions.reload()} /> : <AppCard className="mt-3 px-4 py-1">{sessions.data?.slice(0, 3).map((session, index) => <View key={session.id}>{index ? <DashedDivider /> : null}<View className="flex-row items-center gap-3 py-3"><View className="size-10 items-center justify-center rounded-2xl bg-slate-50"><Feather name={session.userAgent?.toLowerCase().includes("mobile") ? "smartphone" : "monitor"} size={18} color={colors.muted} /></View><View className="flex-1"><Text className="text-base font-bold text-ink">{session.current ? "Thiết bị này" : "Phiên đăng nhập"}</Text><Text className="mt-0.5 text-sm text-muted" numberOfLines={1}>{session.ipAddress || "Không rõ địa chỉ"}</Text></View>{session.current ? <View className="size-2 rounded-full bg-emerald-400" /> : null}</View></View>)}</AppCard>}</View><AppButton label="Đăng xuất" variant="secondary" className="mt-6" onPress={() => void logout()} /></Screen>;
}

function ProfileRow({ icon, label, value }: { icon: keyof typeof Feather.glyphMap; label: string; value: string }) { return <Pressable className="min-h-16 flex-row items-center gap-3 py-3"><Feather name={icon} size={19} color={colors.muted} /><View className="flex-1"><Text className="text-sm text-subtle">{label}</Text><Text className="mt-0.5 text-base font-semibold text-ink">{value}</Text></View><Feather name="chevron-right" size={18} color={colors.subtle} /></Pressable>; }
function roleLabel(role: string) { return ({ STUDENT: "Học sinh", TEACHER: "Giáo viên", ADMIN: "Quản trị viên", PARENT: "Phụ huynh" } as Record<string, string>)[role] ?? role; }
