import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import { env } from "@/config/env";
const name = (key: string) => key.replace(/[^a-zA-Z0-9_.-]/g, "_");
const scoped = (key: string) => `${encodeURIComponent(env.apiUrl)}.${key}`;
export async function readLearningState<T>(key: string): Promise<T | null> {
  key = scoped(key);
  try {
    if (Platform.OS === "web")
      return JSON.parse(
        localStorage.getItem(`estude.learning.${key}`) ?? "null",
      ) as T | null;
    const file = new File(
      Paths.document,
      "learning-state",
      `${name(key)}.json`,
    );
    return file.exists ? (JSON.parse(await file.text()) as T) : null;
  } catch {
    return null;
  }
}
export function saveLearningState(key: string, value: unknown) {
  key = scoped(key);
  try {
    if (Platform.OS === "web") {
      if (value == null) localStorage.removeItem(`estude.learning.${key}`);
      else
        localStorage.setItem(`estude.learning.${key}`, JSON.stringify(value));
      return;
    }
    const directory = new Directory(Paths.document, "learning-state");
    directory.create({ idempotent: true, intermediates: true });
    const file = new File(directory, `${name(key)}.json`);
    if (value == null) {
      if (file.exists) file.delete();
    } else file.writeSync(JSON.stringify(value));
  } catch {
    /* The server retains accepted progress when local persistence is unavailable. */
  }
}
