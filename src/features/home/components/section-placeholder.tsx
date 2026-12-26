import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DASHBOARD_SECTIONS } from "@/features/home/sections";

interface SectionPlaceholderProps {
  sectionId: string;
}

export function SectionPlaceholder({ sectionId }: SectionPlaceholderProps) {
  const section = DASHBOARD_SECTIONS.find((item) => item.id === sectionId);
  if (!section) {
    return null;
  }

  const Icon = section.icon;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-accent hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to home</span>
        </Link>
      </div>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <CardTitle className="text-xl">{section.title}</CardTitle>
            </div>
            <Badge variant="accent">Planned for {section.stageLabel}</Badge>
          </div>
          <CardDescription>{section.description}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-3">
          <p className="text-sm font-medium text-ink">
            What will be built here
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-muted">
            {section.plannedItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
