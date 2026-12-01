import { useState } from "react";
import { Image, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";
import { Icon } from "@/components/ui/Icon";
import { useSchoolTheme } from "./SchoolTheme";
import { schoolDisplayName } from "@/theme/school-branding";

export function BrandLogo({ inverse = false }: { inverse?: boolean }) {
  const { school, primary } = useSchoolTheme();
  const [failedLogo, setFailedLogo] = useState<string | null>(null);
  const name = schoolDisplayName(school);
  const logoUrl = school?.branding?.logoUrl;

  if (school)
    return (
      <View
        className="max-w-full shrink flex-row items-center gap-3"
        accessibilityLabel={name}
      >
        {logoUrl && logoUrl !== failedLogo ? (
          <View className="size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white">
            <Image
              accessibilityLabel={`Logo ${name}`}
              source={{ uri: logoUrl }}
              style={{ width: 44, height: 44 }}
              resizeMode="contain"
              onError={() => setFailedLogo(logoUrl)}
            />
          </View>
        ) : null}
        <Text
          variant="heading" className={`shrink font-extrabold ${inverse ? "text-white" : "text-ink"}`}
        >
          {name}
        </Text>
      </View>
    );

  return (
    <View className="flex-row items-center gap-3" accessibilityLabel="EStude">
      <View
        className={`size-10 items-center justify-center rounded-2xl ${inverse ? "bg-white" : "bg-brand-50"}`}
      >
        <Icon name="book-open" size={20} color={primary} />
      </View>
      <Text
        variant="heading" className={`font-extrabold tracking-tight ${inverse ? "text-white" : "text-ink"}`}
      >
        E
        <Text className={inverse ? "text-brand-100" : "text-brand-600"}>
          Stude
        </Text>
      </Text>
    </View>
  );
}
