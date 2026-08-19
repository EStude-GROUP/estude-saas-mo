import * as SecureStore from "expo-secure-store";

const ACCESS_TOKEN_KEY = "estude.access-token";

export const secureStorage = {
  getAccessToken: () => SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
  setAccessToken: (token: string) => SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token),
  clearAccessToken: () => SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
};
