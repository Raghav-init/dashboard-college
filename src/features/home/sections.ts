import {
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  GitBranch,
  Mail,
  type LucideIcon,
} from "lucide-react";

export interface DashboardSection {
  id: string;
  title: string;
  href: string;
  description: string;
  stageLabel: string;
  icon: LucideIcon;
  plannedItems: string[];
}

export const DASHBOARD_SECTIONS: DashboardSection[] = [
  {
    id: "timetable",
    title: "Timetable",
    href: "/timetable",
    description: "Daily classes, current lecture highlight, labs, holidays, and Saturday overrides.",
    stageLabel: "Stage 2",
    icon: CalendarDays,
    plannedItems: [
      "Upload timetable document with editable preview before saving",
      "Show time, subject, course code, room, and teacher from your saved schedule",
      "Mark holidays or set a Saturday to follow any weekday",
    ],
  },
  {
    id: "syllabus",
    title: "Syllabus",
    href: "/syllabus",
    description: "Course chapters and subtopics tracked as a checklist with progress bars.",
    stageLabel: "Stage 3",
    icon: BookOpenCheck,
    plannedItems: [
      "Upload syllabus per course using a fixed schema",
      "Keep existing ticks on matching subtopics when re-uploading",
      "Preview any removed items before confirming changes",
    ],
  },
  {
    id: "mails",
    title: "Mails",
    href: "/mails",
    description: "College emails sorted into tabs with event dates, deadlines, and original links.",
    stageLabel: "Stage 4",
    icon: Mail,
    plannedItems: [
      "Install your own Google Apps Script and connect with your personal sync token from Settings",
      "Automatic sorting using your own Gemini key with your Groq key as backup",
      "Needs review flag and manual move between tabs",
    ],
  },
  {
    id: "todo",
    title: "To-do",
    href: "/todo",
    description: "Personal tasks alongside deadlines extracted from your college emails.",
    stageLabel: "Stage 5",
    icon: CheckSquare,
    plannedItems: [
      "Add, edit, and complete your own tasks",
      "See mail deadlines in the same list",
      "Surface upcoming due items on the home page",
    ],
  },
  {
    id: "exams",
    title: "Exams",
    href: "/exams",
    description: "Countdown timers paired with each course's syllabus progress.",
    stageLabel: "Stage 5",
    icon: CalendarClock,
    plannedItems: [
      "Add exam dates linked to your courses",
      "Track days left alongside syllabus completion",
      "Highlight nearest exams on the home page",
    ],
  },
  {
    id: "github",
    title: "GitHub",
    href: "/github",
    description: "Read-only view of repositories, recent commits, open issues, and pull requests.",
    stageLabel: "Stage 6",
    icon: GitBranch,
    plannedItems: [
      "Connect your own read-only GitHub token in Settings",
      "View repos, commits, issues, and PRs in one place",
      "Alert when your GitHub token expires",
    ],
  },
];

export interface TodayPlaceholder {
  id: string;
  label: string;
  value: string;
  note: string;
}

export const TODAY_PLACEHOLDERS: TodayPlaceholder[] = [
  {
    id: "weather",
    label: "Weather & rain warning",
    value: "Not connected yet",
    note: "Uses your saved location from Settings (live Open-Meteo arrives in Stage 2).",
  },
  {
    id: "classes",
    label: "Current & next class",
    value: "No timetable yet",
    note: "Upload your timetable in Stage 2.",
  },
  {
    id: "deadlines",
    label: "Upcoming deadlines",
    value: "No deadlines yet",
    note: "Tasks and mail deadlines arrive in Stage 5.",
  },
];
