import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Video → Frames · screenshot every frame of a video",
  description:
    "Upload a video and get every frame as a screenshot you can download or copy. Runs entirely in your browser — the video never leaves your device. Tuned for feeding frames to Claude Code and other vision LLMs.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
