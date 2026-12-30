export interface NavCounts {
  unreadMails: number;
  upcomingDeadlines: number;
  openTodos: number;
}

export interface QuickJumpSearchItem {
  id: string;
  kind: "mail" | "deadline";
  title: string;
  subtitle: string;
  href: string;
}

export interface ShellLiveData {
  counts: NavCounts;
  searchItems: QuickJumpSearchItem[];
}
