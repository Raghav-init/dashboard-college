import type { Metadata } from "next";
import { SectionPlaceholder } from "@/features/home/components/section-placeholder";

export const metadata: Metadata = {
  title: "Exams",
};

export default function ExamsPage() {
  return <SectionPlaceholder sectionId="exams" />;
}
