import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

export type SaveResult = "shared" | "downloaded" | "cancelled";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("读取文件失败。"));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("读取文件失败。"));
        return;
      }
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export interface SaveBlobOptions {
  title?: string;
  text?: string;
}

/**
 * Save a file. On the web this triggers a browser download; in the Capacitor
 * Android app it writes to the app cache and opens the system share sheet,
 * because blob downloads are unreliable inside Android WebView.
 */
export async function saveBlob(
  blob: Blob,
  filename: string,
  options: SaveBlobOptions = {},
): Promise<SaveResult> {
  if (Capacitor.isNativePlatform()) {
    const base64 = await blobToBase64(blob);
    const file = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });
    try {
      await Share.share({
        title: options.title ?? filename,
        text: options.text,
        files: [file.uri],
        dialogTitle: "保存或分享",
      });
      return "shared";
    } catch (error) {
      if (error instanceof Error && /cancel/i.test(error.message)) {
        return "cancelled";
      }
      throw error;
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}
