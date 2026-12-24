import { Suspense, type CSSProperties, type ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import {
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { MotionConfig } from "framer-motion";
import { DesktopCursorAura } from "@/components/design-system/DesktopCursorAura";
import { MotionProvider } from "@/components/design-system/MotionProvider";
import {
  getPublishedDesignSettings,
  resolveGlobalDesignPresentation,
} from "@/lib/owner/design-settings";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
 });

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "A Story Called Us",
  description: "A private, romantic interactive keepsake.",
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#fff9f5",
  width: "device-width",
  initialScale: 1,
};

async function GlobalDesignScope({ children }: { children: ReactNode }) {
  const { settings } = await getPublishedDesignSettings();
  const presentation = resolveGlobalDesignPresentation(settings);
  const content = presentation.reducedMotion ? (
    <MotionConfig reducedMotion="always">{children}</MotionConfig>
  ) : (
    children
  );

  return (
    <div
      className="contents"
      style={presentation.styleVars as CSSProperties}
      {...presentation.dataAttributes}
    >
      {content}
    </div>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-cream-50 text-ink-900 selection:bg-blush-300/35">
        <MotionProvider>
          <DesktopCursorAura />
          <Suspense fallback={<>{children}</>}>
            <GlobalDesignScope>{children}</GlobalDesignScope>
          </Suspense>
        </MotionProvider>
      </body>
    </html>
  );
}
