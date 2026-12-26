import type { Metadata } from "next";
import { SectionPlaceholder } from "@/features/home/components/section-placeholder";

export const metadata: Metadata = {
  title: "GitHub",
};

export default function GitHubPage() {
  return <SectionPlaceholder sectionId="github" />;
}
