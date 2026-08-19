import Constants from "expo-constants";

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL ?? Constants.expoConfig?.extra?.apiUrl;

export const env = {
  apiUrl: (configuredApiUrl ?? "http://localhost:5000/api/v1").replace(/\/$/, ""),
};
