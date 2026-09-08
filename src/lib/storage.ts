import * as SecureStore from "expo-secure-store";

const ACCESS_TOKEN_KEY = "estude.access-token";
const PORTAL_KEY = "estude.auth-portal";

export const secureStorage = {
  getAccessToken: () => SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
  setAccessToken: (token: string) => SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token),
  clearAccessToken: () => SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
  getPortal: () => SecureStore.getItemAsync(PORTAL_KEY),
  setPortal: (portal: string) => SecureStore.setItemAsync(PORTAL_KEY, portal),
  clearPortal: () => SecureStore.deleteItemAsync(PORTAL_KEY),
};
