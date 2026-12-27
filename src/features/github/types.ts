export interface GitHubRepoItem {
  id: number;
  name: string;
  fullName: string;
  url: string;
  description: string | null;
  language: string | null;
  stars: number;
  isPrivate: boolean;
  updatedAt: string;
}

export interface GitHubCommitItem {
  sha: string;
  repoName: string;
  message: string;
  url: string;
  date: string;
}

export interface GitHubIssueOrPrItem {
  id: number;
  title: string;
  repoName: string;
  url: string;
  isPullRequest: boolean;
  updatedAt: string;
}

export type GitHubPageData =
  | { status: "missing_token" }
  | { status: "error"; title: string; message: string }
  | {
      status: "ok";
      username: string;
      repos: GitHubRepoItem[];
      commits: GitHubCommitItem[];
      openIssues: GitHubIssueOrPrItem[];
      openPrs: GitHubIssueOrPrItem[];
    };
