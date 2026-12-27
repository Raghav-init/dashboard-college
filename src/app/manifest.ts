import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "College Dashboard",
    short_name: "Dashboard",
    description:
      "Open-source college dashboard for timetable, syllabus, emails, deadlines, to-do, exams, and GitHub activity.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f7fa",
    theme_color: "#22508a",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
