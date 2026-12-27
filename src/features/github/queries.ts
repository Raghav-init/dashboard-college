import { cache } from "react";
import type {
  GitHubCommitItem,
  GitHubIssueOrPrItem,
  GitHubPageData,
  GitHubRepoItem,
} from "@/features/github/types";
import { decryptSecret } from "@/lib/crypto";
import { getEncryptionKeyBuffer } from "@/lib/env";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

async function fetchGitHubJson<T>(
  url: string,
  token: string,
): Promise<{ ok: true; data: T } | { ok: false; status: number }> {
  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) {
      return { ok: false, status: response.status };
    }
    return { ok: true, data: (await response.json()) as T };
  } catch {
    return { ok: false, status: 500 };
  }
}

export const loadGitHubData = cache(async (): Promise<GitHubPageData> => {
  const user = await getCurrentUser();
  if (!user) {
    return {
      status: "error",
      title: "Not signed in",
      message: "Sign in again to view your GitHub activity.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      status: "error",
      title: "Supabase is not configured",
      message: "Configure Supabase environment variables first.",
    };
  }

  const encryptionKey = getEncryptionKeyBuffer();
  if (!encryptionKey) {
    return {
      status: "error",
      title: "Server encryption key missing",
      message: "ENCRYPTION_KEY must be set to decrypt your GitHub token.",
    };
  }

  // Strictly use ONLY the signed-in user's own GitHub token — never fall back to any owner token
  const { data: keyRow, error: keyError } = await supabase
    .from("user_api_keys")
    .select("ciphertext, iv, auth_tag")
    .eq("user_id", user.id)
    .eq("provider", "github")
    .maybeSingle();

  if (keyError) {
    return {
      status: "error",
      title: "Could not read GitHub token",
      message: "Check your Supabase connection and try again.",
    };
  }

  if (!keyRow) {
    return { status: "missing_token" };
  }

  let token: string;
  try {
    token = decryptSecret(
      {
        ciphertext: keyRow.ciphertext,
        iv: keyRow.iv,
        authTag: keyRow.auth_tag,
      },
      encryptionKey,
    );
  } catch {
    return {
      status: "error",
      title: "Could not decrypt GitHub token",
      message: "Replace your GitHub token in Settings and try again.",
    };
  }

  const [meRes, reposRes, issuesRes] = await Promise.all([
    fetchGitHubJson<{ login: string }>("https://api.github.com/user", token),
    fetchGitHubJson<
      Array<{
        id: number;
        name: string;
        full_name: string;
        html_url: string;
        description: string | null;
        language: string | null;
        stargazers_count: number;
        private: boolean;
        updated_at: string;
      }>
    >(
      "https://api.github.com/user/repos?sort=updated&per_page=10&type=owner",
      token,
    ),
    fetchGitHubJson<{
      items?: Array<{
        id: number;
        title: string;
        html_url: string;
        repository_url: string;
        updated_at: string;
        pull_request?: unknown;
      }>;
    }>(
      "https://api.github.com/search/issues?q=author:@me+is:open&per_page=20&sort=updated",
      token,
    ),
  ]);

  if (!meRes.ok) {
    if (meRes.status === 401 || meRes.status === 403) {
      // Surface an alert on Home if none exists yet
      const { data: existingAlert } = await supabase
        .from("app_alerts")
        .select("id")
        .eq("user_id", user.id)
        .eq("kind", "github_token_expired")
        .eq("is_resolved", false)
        .limit(1)
        .maybeSingle();

      if (!existingAlert) {
        await supabase.from("app_alerts").insert({
          user_id: user.id,
          kind: "github_token_expired",
          severity: "warning",
          title: "GitHub token expired or invalid",
          message:
            "Replace your GitHub personal access token in Settings to restore GitHub activity.",
        });
      }

      return {
        status: "error",
        title: "GitHub token expired or rejected",
        message:
          "Your personal GitHub token returned unauthorized. Replace it in Settings (read-only repo access is enough).",
      };
    }

    return {
      status: "error",
      title: "Could not reach GitHub",
      message: "GitHub API is temporarily unavailable. Try again shortly.",
    };
  }

  const repos: GitHubRepoItem[] = (reposRes.ok ? reposRes.data : []).map(
    (repo) => ({
      id: repo.id,
      name: repo.name,
      fullName: repo.full_name,
      url: repo.html_url,
      description: repo.description,
      language: repo.language,
      stars: repo.stargazers_count,
      isPrivate: repo.private,
      updatedAt: repo.updated_at,
    }),
  );

  // Fetch recent commits across top 4 updated repos in parallel
  const commitResults = await Promise.all(
    repos.slice(0, 4).map(async (repo) => {
      const res = await fetchGitHubJson<
        Array<{
          sha: string;
          html_url: string;
          commit: {
            message: string;
            author?: { date?: string };
          };
        }>
      >(
        `https://api.github.com/repos/${repo.fullName}/commits?per_page=3`,
        token,
      );
      if (!res.ok || !Array.isArray(res.data)) return [];
      return res.data.map(
        (c): GitHubCommitItem => ({
          sha: c.sha.slice(0, 7),
          repoName: repo.name,
          message: c.commit.message.split("\n")[0]?.slice(0, 120) ?? "Commit",
          url: c.html_url,
          date: c.commit.author?.date ?? "",
        }),
      );
    }),
  );

  const commits = commitResults
    .flat()
    .toSorted((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10);

  const allOpen: GitHubIssueOrPrItem[] = (
    issuesRes.ok ? issuesRes.data.items ?? [] : []
  ).map((item) => ({
    id: item.id,
    title: item.title,
    repoName: item.repository_url.split("/").slice(-1)[0] ?? "repo",
    url: item.html_url,
    isPullRequest: Boolean(item.pull_request),
    updatedAt: item.updated_at,
  }));

  return {
    status: "ok",
    username: meRes.data.login,
    repos,
    commits,
    openIssues: allOpen.filter((item) => !item.isPullRequest),
    openPrs: allOpen.filter((item) => item.isPullRequest),
  };
});
