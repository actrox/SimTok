import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { assetPath } from "@/lib/paths";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";
import "./globals.css";
import "./sheets.css";

export const metadata: Metadata = {
  title: "SimTok · 一屏一个小实验",
  description:
    "刷一张可交互概念卡：动手、猜一下、看解释。卡片就是文件，可导出导入；无账号、无服务器，AI 可选 BYOK。",
  applicationName: "SimTok",
  manifest: assetPath("/manifest.webmanifest"),
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SimTok",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: assetPath("/icons/icon.svg"), type: "image/svg+xml", sizes: "any" },
      { url: assetPath("/icons/icon-192.png"), sizes: "192x192", type: "image/png" },
      { url: assetPath("/icons/icon-512.png"), sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: assetPath("/icons/apple-icon.png"), sizes: "180x180", type: "image/png" },
    ],
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#05060a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
