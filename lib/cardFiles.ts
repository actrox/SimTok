import { Capacitor } from "@capacitor/core";
import { saveBlob } from "./download";
import {
  exportFileName,
  prepareExport,
  serializeCardPackage,
} from "./importExport";
import type { CardPackage } from "./types/card";

/**
 * Download a .simtok.json (web) or open the system share sheet (Capacitor).
 * The payload is only the CardPackage; keys and local state are never fields.
 */
export async function downloadCardPackage(pkg: CardPackage): Promise<"downloaded" | "shared" | "cancelled"> {
  const safe = prepareExport(pkg);
  const text = serializeCardPackage(safe);
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  return saveBlob(blob, exportFileName(safe), {
    title: safe.title,
    text: "SimTok 卡片包",
  });
}

export function makeCardFile(pkg: CardPackage): File {
  const safe = prepareExport(pkg);
  return new File([serializeCardPackage(safe)], exportFileName(safe), {
    type: "application/json",
  });
}

export function canShareCardPackage(): boolean {
  if (typeof window === "undefined") return false;
  if (Capacitor.isNativePlatform()) return true;
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
  if (typeof navigator.canShare !== "function" || typeof File !== "function") return false;
  try {
    const probe = new File(["{}"], "simtok-probe.simtok.json", { type: "application/json" });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareCardPackage(pkg: CardPackage): Promise<"shared" | "cancelled"> {
  if (Capacitor.isNativePlatform()) {
    const result = await downloadCardPackage(pkg);
    return result === "cancelled" ? "cancelled" : "shared";
  }
  const file = makeCardFile(pkg);
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    !navigator.canShare({ files: [file] })
  ) {
    throw new Error("这个浏览器不支持文件系统分享；请改用“下载 .simtok.json”。");
  }
  await navigator.share({ files: [file], title: pkg.title, text: "SimTok 卡片包" });
  return "shared";
}
