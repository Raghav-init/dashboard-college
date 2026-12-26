import type { Metadata } from "next";
import { SectionPlaceholder } from "@/features/home/components/section-placeholder";

export const metadata: Metadata = {
  title: "Timetable",
};

export default function TimetablePage() {
  return <SectionPlaceholder sectionId="timetable" />;
}
