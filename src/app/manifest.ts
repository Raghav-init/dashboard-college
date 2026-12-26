import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "College Dashboard",
    short_name: "Dashboard",
    description:
      "Personal college dashboard for timetable, syllabus, emails, to-do, exams, and GitHub activity.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F8FA",
    theme_color: "#25548F",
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
