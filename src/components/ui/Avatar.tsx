import { Image, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";

interface AvatarProps {
  name: string;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
}

const sizes = {
  sm: "size-9 text-sm",
  md: "size-11 text-base",
  lg: "size-16 text-xl",
  xl: "size-24 text-4xl",
};

export function Avatar({ name, imageUrl, size = "md" }: AvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || "E";
  const sizeClass = sizes[size];

  if (imageUrl) {
    return <Image source={{ uri: imageUrl }} className={`${sizeClass.split(" ")[0]} ${size === "xl" ? "rounded-full" : "rounded-2xl"}`} />;
  }

  return (
    <View className={`${sizeClass.split(" ")[0]} items-center justify-center ${size === "xl" ? "rounded-full" : "rounded-2xl"} bg-brand-100`}>
      <Text className={`font-extrabold text-brand-700 ${sizeClass.split(" ")[1]}`}>{initial}</Text>
    </View>
  );
}
