import type { Metadata } from "next";
import { SectionPlaceholder } from "@/features/home/components/section-placeholder";

export const metadata: Metadata = {
  title: "Syllabus",
};

export default function SyllabusPage() {
  return <SectionPlaceholder sectionId="syllabus" />;
}
