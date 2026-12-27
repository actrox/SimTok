// Generate SimTok Android launcher icons, adaptive foregrounds and splash screens.
// Run after `npx cap sync android` (or after copying the Android project).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const res = join(root, "android", "app", "src", "main", "res");
const iconSvg = readFileSync(join(root, "public", "icons", "icon.svg"), "utf8");
const firstGt = iconSvg.indexOf(">");
const inner = iconSvg.slice(firstGt + 1, iconSvg.lastIndexOf("</svg>"));
const FONT_REGULAR = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc";
const FONT_BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc";
const fontFiles = [FONT_REGULAR, FONT_BOLD].filter(existsSync);
const fontOption = fontFiles.length
  ? { loadSystemFonts: true, defaultFontFamily: "Noto Sans CJK SC", fontFiles }
  : { loadSystemFonts: true };

function render(svg, width, outPath) {
  mkdirSync(dirname(outPath), { recursive: true });
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: fontOption,
  });
  writeFileSync(outPath, resvg.render().asPng());
}

const roundSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' +
  '<defs><clipPath id="round"><circle cx="256" cy="256" r="256"/></clipPath></defs>' +
  '<g clip-path="url(#round)"><rect width="512" height="512" fill="#05060a"/>' +
  inner +
  "</g></svg>";

const foregroundSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">' +
  '<g transform="translate(21.25 21.25) scale(0.128)">' +
  inner +
  "</g></svg>";

function splashSvg(width, height) {
  const min = Math.min(width, height);
  const logo = Math.round(min * 0.25);
  const scale = logo / 512;
  const x = Math.round((width - logo) / 2);
  const y = Math.round(height * 0.4 - logo * 0.5);
  const titleSize = Math.round(min * 0.09);
  const subSize = Math.round(min * 0.022);
  const titleY = Math.min(height - min * 0.16, y + logo + titleSize * 1.45);
  const subY = titleY + subSize * 1.8;
  const grid = Math.max(28, Math.round(min * 0.08));
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + " " + height + '">' +
    '<defs>' +
    '<radialGradient id="g1" cx="15%" cy="0%" r="95%"><stop offset="0" stop-color="#ff8a5b" stop-opacity="0.28"/><stop offset="0.6" stop-color="#0a1018" stop-opacity="0.05"/><stop offset="1" stop-color="#05060a" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="g2" cx="100%" cy="100%" r="85%"><stop offset="0" stop-color="#7c6cff" stop-opacity="0.2"/><stop offset="1" stop-color="#05060a" stop-opacity="0"/></radialGradient>' +
    '<pattern id="grid" width="' + grid + '" height="' + grid + '" patternUnits="userSpaceOnUse"><path d="M 0 0 H 1000" stroke="#ffffff" stroke-opacity="0.035" stroke-width="1"/><path d="M 0 0 V 1000" stroke="#ffffff" stroke-opacity="0.035" stroke-width="1"/></pattern>' +
    '</defs>' +
    '<rect width="' + width + '" height="' + height + '" fill="#05060a"/>' +
    '<rect width="' + width + '" height="' + height + '" fill="url(#g1)"/>' +
    '<rect width="' + width + '" height="' + height + '" fill="url(#g2)"/>' +
    '<rect width="' + width + '" height="' + height + '" fill="url(#grid)"/>' +
    '<g transform="translate(' + x + " " + y + ") scale(" + scale + ')">' + inner + "</g>" +
    '<text x="' + width / 2 + '" y="' + titleY + '" text-anchor="middle" font-family="Noto Sans CJK SC, sans-serif" font-size="' + titleSize + '" font-weight="700" fill="#ffffff">SimTok</text>' +
    '<text x="' + width / 2 + '" y="' + subY + '" text-anchor="middle" font-family="Noto Sans CJK SC, sans-serif" font-size="' + subSize + '" font-weight="600" letter-spacing="' + subSize * 0.1 + '" fill="#ffbf5b">LOCAL · NO SERVER</text>' +
    "</svg>"
  );
}

const launcherSizes = {
  mdpi: { launcher: 48, foreground: 108 },
  hdpi: { launcher: 72, foreground: 162 },
  xhdpi: { launcher: 96, foreground: 216 },
  xxhdpi: { launcher: 144, foreground: 324 },
  xxxhdpi: { launcher: 192, foreground: 432 },
};

for (const [density, sizes] of Object.entries(launcherSizes)) {
  render(iconSvg, sizes.launcher, join(res, "mipmap-" + density, "ic_launcher.png"));
  render(roundSvg, sizes.launcher, join(res, "mipmap-" + density, "ic_launcher_round.png"));
  render(foregroundSvg, sizes.foreground, join(res, "mipmap-" + density, "ic_launcher_foreground.png"));
}

mkdirSync(join(res, "mipmap-anydpi-v26"), { recursive: true });
const adaptive = '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n';
writeFileSync(join(res, "mipmap-anydpi-v26", "ic_launcher.xml"), adaptive);
writeFileSync(join(res, "mipmap-anydpi-v26", "ic_launcher_round.xml"), adaptive);

const splashes = [
  ["drawable/splash.png", 480, 320],
  ["drawable-land-mdpi/splash.png", 480, 320],
  ["drawable-land-hdpi/splash.png", 800, 480],
  ["drawable-land-xhdpi/splash.png", 1280, 720],
  ["drawable-land-xxhdpi/splash.png", 1600, 960],
  ["drawable-land-xxxhdpi/splash.png", 1920, 1280],
  ["drawable-port-mdpi/splash.png", 320, 480],
  ["drawable-port-hdpi/splash.png", 480, 800],
  ["drawable-port-xhdpi/splash.png", 720, 1280],
  ["drawable-port-xxhdpi/splash.png", 960, 1600],
  ["drawable-port-xxxhdpi/splash.png", 1280, 1920],
];

for (const [file, width, height] of splashes) {
  render(splashSvg(width, height), width, join(res, file));
}

writeFileSync(
  join(res, "values", "ic_launcher_background.xml"),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#05060A</color>\n</resources>\n',
);

console.log("Generated SimTok Android icons, foregrounds and splash screens.");
