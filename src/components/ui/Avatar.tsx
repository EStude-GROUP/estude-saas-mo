import { Image, View } from "react-native";
import { AppText as Text } from "@/components/ui/Typography";

interface AvatarProps {
  name: string;
  imageUrl?: string | null;
  size?: "sm" | "md" | "lg";
}

const sizes = {
  sm: "size-9 text-sm",
  md: "size-11 text-base",
  lg: "size-16 text-xl",
};

export function Avatar({ name, imageUrl, size = "md" }: AvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || "E";
  const sizeClass = sizes[size];

  if (imageUrl) {
    return <Image source={{ uri: imageUrl }} className={`${sizeClass.split(" ")[0]} rounded-2xl`} />;
  }

  return (
    <View className={`${sizeClass} items-center justify-center rounded-2xl bg-brand-100`}>
      <Text className={`font-extrabold text-brand-700 ${sizeClass.split(" ")[1]}`}>{initial}</Text>
    </View>
  );
}
