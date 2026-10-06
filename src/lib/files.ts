import { Linking, Platform } from "react-native";
import { File, Paths, UploadType } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as WebBrowser from "expo-web-browser";
import type { DocumentPickerAsset } from "expo-document-picker";

export async function openDocument(url: string) {
  if (!/^https?:\/\//i.test(url))
    throw new Error("Địa chỉ tài liệu không hợp lệ.");
  if (Platform.OS === "web") return Linking.openURL(url);
  await WebBrowser.openBrowserAsync(url);
}
export async function downloadDocument(
  url: string,
  name: string,
  mimeType?: string,
) {
  if (!/^https?:\/\//i.test(url))
    throw new Error("Địa chỉ tải xuống không hợp lệ.");
  if (Platform.OS === "web" || !(await Sharing.isAvailableAsync()))
    return Linking.openURL(url);
  const safeName =
    name.replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 150) || "tai-lieu";
  const destination = new File(Paths.cache, `${Date.now()}-${safeName}`);
  const file = await File.downloadFileAsync(url, destination);
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType,
      dialogTitle: "Lưu hoặc mở tài liệu",
    });
  } finally {
    if (file.exists) file.delete();
  }
}
export async function uploadDocument(url: string, file: DocumentPickerAsset) {
  if (Platform.OS === "web") {
    const blob = file.file ?? (await (await fetch(file.uri)).blob());
    const response = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": file.mimeType ?? "application/octet-stream" },
      body: blob,
    });
    if (!response.ok) throw new Error("Không thể tải tệp lên.");
    return;
  }
  const result = await new File(file.uri).upload(url, {
    httpMethod: "PUT",
    uploadType: UploadType.BINARY_CONTENT,
    headers: { "Content-Type": file.mimeType ?? "application/octet-stream" },
  });
  if (result.status < 200 || result.status >= 300)
    throw new Error("Không thể tải tệp lên.");
}
export async function documentFormData(file: DocumentPickerAsset) {
  const data = new FormData();
  if (Platform.OS === "web")
    data.append(
      "file",
      file.file ?? (await (await fetch(file.uri)).blob()),
      file.name,
    );
  else
    data.append("file", {
      uri: file.uri,
      name: file.name,
      type: file.mimeType ?? "image/jpeg",
    } as unknown as Blob);
  return data;
}
