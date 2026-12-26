import type { Metadata } from "next";
import { SectionPlaceholder } from "@/features/home/components/section-placeholder";

export const metadata: Metadata = {
  title: "To-do",
};

export default function TodoPage() {
  return <SectionPlaceholder sectionId="todo" />;
}
