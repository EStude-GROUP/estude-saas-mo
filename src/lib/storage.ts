import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
const ACCESS_TOKEN_KEY = "estude.access-token";
const PORTAL_KEY = "estude.auth-portal";
const read = (key: string) =>
  Platform.OS === "web"
    ? Promise.resolve(sessionStorage.getItem(key))
    : SecureStore.getItemAsync(key);
const write = (key: string, value: string) =>
  Platform.OS === "web"
    ? Promise.resolve(sessionStorage.setItem(key, value))
    : SecureStore.setItemAsync(key, value);
const remove = (key: string) =>
  Platform.OS === "web"
    ? Promise.resolve(sessionStorage.removeItem(key))
    : SecureStore.deleteItemAsync(key);
export const secureStorage = {
  getAccessToken: () => read(ACCESS_TOKEN_KEY),
  setAccessToken: (token: string) => write(ACCESS_TOKEN_KEY, token),
  clearAccessToken: () => remove(ACCESS_TOKEN_KEY),
  getPortal: () => read(PORTAL_KEY),
  setPortal: (portal: string) => write(PORTAL_KEY, portal),
  clearPortal: () => remove(PORTAL_KEY),
};
