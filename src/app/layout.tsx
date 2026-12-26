import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "College Dashboard",
    template: "%s | College Dashboard",
  },
  description:
    "Private college dashboard for timetable, syllabus, emails, to-do, exams, and GitHub activity.",
  appleWebApp: {
    capable: true,
    title: "College Dashboard",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#25548F",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakartaSans.variable}>
      <body className="min-h-screen bg-canvas text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
