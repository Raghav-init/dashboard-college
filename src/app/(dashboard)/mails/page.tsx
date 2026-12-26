import type { Metadata } from "next";
import { SectionPlaceholder } from "@/features/home/components/section-placeholder";

export const metadata: Metadata = {
  title: "Mails",
};

export default function MailsPage() {
  return <SectionPlaceholder sectionId="mails" />;
}
