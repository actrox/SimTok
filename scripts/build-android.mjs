#!/usr/bin/env node
/**
 * Build the signed release APK.
 *
 * On the arm64 development container the Gradle wrapper download can contend
 * with other projects and the default x86_64 AAPT2 binary cannot start, so we
 * use the already-installed Gradle plus the arm64 aapt2 helper when available.
 * Normal developer machines / CI fall back to the project wrapper.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ANDROID_DIR = join(ROOT, "android");
const debug = process.argv.includes("--debug");
const args = [debug ? "assembleDebug" : "assembleRelease"];

if (process.env.GRADLE_ARGS) {
  args.push(...process.env.GRADLE_ARGS.split(/\s+/).filter(Boolean));
}

const aapt2Override =
  process.env.AAPT2 ||
  (process.arch === "arm64" && existsSync("/opt/android-arm-tools/aapt2")
    ? "/opt/android-arm-tools/aapt2"
    : "");
if (aapt2Override) {
  args.push(`-Pandroid.aapt2FromMavenOverride=${aapt2Override}`);
}

const systemGradle = "/opt/gradle/gradle-9.8.2/bin/gradle";
const useSystemGradle =
  process.env.GRADLE_BIN ||
  (process.arch === "arm64" && existsSync(systemGradle) ? systemGradle : "");
const command =
  useSystemGradle ||
  (process.platform === "win32" ? "gradlew.bat" : "./gradlew");

console.log(`Running: ${command} ${args.join(" ")}`);
const result = spawnSync(command, args, {
  cwd: ANDROID_DIR,
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exit(result.status ?? 1);
