import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertsPanel } from "@/features/alerts/components/alerts-panel";
import {
  DASHBOARD_SECTIONS,
  TODAY_PLACEHOLDERS,
} from "@/features/home/sections";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const formattedDate = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <div className="space-y-8">
      <section className="space-y-1">
        <p className="text-sm text-ink-muted">{formattedDate}</p>
        <h1 className="text-balance text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Your desk
        </h1>
        <p className="text-sm text-ink-muted">
          Add your personal API keys, Gmail sync token, and weather location in{" "}
          <Link
            href="/settings"
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            Settings
          </Link>
          .
        </p>
      </section>

      <AlertsPanel />

      <section aria-labelledby="today-heading" className="space-y-3">
        <h2 id="today-heading" className="text-sm font-semibold text-ink">
          Today at a glance
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {TODAY_PLACEHOLDERS.map((item) => (
            <Card key={item.id} className="bg-surface">
              <CardHeader className="p-4">
                <p className="text-xs font-medium text-ink-muted">
                  {item.label}
                </p>
                <p className="pt-1 text-base font-semibold text-ink">
                  {item.value}
                </p>
                <p className="text-xs leading-relaxed text-ink-muted">
                  {item.note}
                </p>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="sections-heading" className="space-y-3">
        <h2 id="sections-heading" className="text-sm font-semibold text-ink">
          Sections
        </h2>
        <nav aria-label="Dashboard sections">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DASHBOARD_SECTIONS.map((section) => {
              const Icon = section.icon;
              return (
                <li key={section.id}>
                  <Link
                    href={section.href}
                    className="group block h-full rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <Card className="h-full transition-colors group-hover:border-accent/40 group-hover:bg-surface">
                      <CardHeader className="space-y-2.5 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <Badge variant="neutral">{section.stageLabel}</Badge>
                        </div>
                        <CardTitle className="text-base group-hover:text-accent">
                          {section.title}
                        </CardTitle>
                        <CardDescription className="text-xs leading-relaxed">
                          {section.description}
                        </CardDescription>
                      </CardHeader>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </section>
    </div>
  );
}
