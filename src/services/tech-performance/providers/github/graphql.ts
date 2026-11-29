import { GITHUB_CONFIG } from "./config";
import { TechProviderError } from "../../types";
import { fetchWithTimeout } from "@/lib/tech-performance/fetchWithTimeout";
import type { GitHubGraphQLResponse } from "./types";
import type { GitHubYearlyTotals } from "@/types/techPerformance";

/**
 * REST doesn't expose the contribution calendar — GraphQL's
 * `contributionsCollection` is the only way to get it, so this single query
 * also pulls profile, repo list + per-repo languages, and PR/issue counts
 * via the Search API, to keep this at one upstream call per sync instead of
 * five.
 */
const REPO_FRAGMENT = /* GraphQL */ `
  fragment RepoFields on Repository {
    name
    nameWithOwner
    description
    url
    homepageUrl
    stargazerCount
    forkCount
    isPrivate
    isFork
    pushedAt
    primaryLanguage {
      name
    }
    openIssues: issues(states: OPEN) {
      totalCount
    }
    languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
      edges {
        size
        node {
          name
        }
      }
    }
  }
`;

const QUERY = /* GraphQL */ `
  ${REPO_FRAGMENT}
  query (
    $login: String!
    $maxRepos: Int!
    $prsMergedQuery: String!
    $prsOpenedQuery: String!
    $issuesOpenedQuery: String!
    $ossQuery: String!
    $maxOss: Int!
  ) {
    user(login: $login) {
      login
      name
      avatarUrl
      bio
      company
      location
      createdAt
      url
      followers {
        totalCount
      }
      following {
        totalCount
      }
      repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
        totalCount
      }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
        totalCommitContributions
        totalIssueContributions
        totalPullRequestContributions
        totalPullRequestReviewContributions
        contributionYears
      }
      pinnedItems(first: 6, types: [REPOSITORY]) {
        nodes {
          ... on Repository {
            ...RepoFields
          }
        }
      }
      repos: repositories(
        first: $maxRepos
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        nodes {
          ...RepoFields
        }
      }
    }
    prsMerged: search(query: $prsMergedQuery, type: ISSUE) {
      issueCount
    }
    prsOpened: search(query: $prsOpenedQuery, type: ISSUE) {
      issueCount
    }
    issuesOpened: search(query: $issuesOpenedQuery, type: ISSUE) {
      issueCount
    }
    ossContribRepos: search(query: $ossQuery, type: ISSUE, first: $maxOss) {
      nodes {
        ... on PullRequest {
          repository {
            nameWithOwner
            url
            isFork
            isPrivate
          }
        }
      }
    }
  }
`;

export async function fetchGitHubGraphQL(
  token: string,
  username: string
): Promise<GitHubGraphQLResponse> {
  const variables = {
    login: username,
    maxRepos: GITHUB_CONFIG.MAX_REPOS,
    // Searches run with the owner's token: `is:public` keeps private/org repos
    // (names and counts) out of data served on the public dashboard.
    prsMergedQuery: `author:${username} is:pr is:merged is:public`,
    prsOpenedQuery: `author:${username} is:pr is:public`,
    issuesOpenedQuery: `author:${username} is:issue is:public`,
    ossQuery: `author:${username} is:pr is:public -user:${username}`,
    maxOss: GITHUB_CONFIG.MAX_OSS_SEARCH_RESULTS,
  };

  const response = await fetchWithTimeout(
    GITHUB_CONFIG.GRAPHQL_API_URL,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: QUERY, variables }),
    },
    30_000
  );

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new TechProviderError(
      `GitHub GraphQL error: ${response.status} ${text}`.slice(0, 500),
      response.status
    );
  }

  const json = (await response.json()) as GitHubGraphQLResponse;

  if (json.errors?.length) {
    throw new TechProviderError(
      `GitHub GraphQL error: ${json.errors.map((e) => e.message).join("; ")}`
    );
  }

  return json;
}

/**
 * Per-year contribution totals. `contributionsCollection` covers at most one
 * year per call, so each year in `contributionYears` gets an aliased
 * collection in a single request.
 */
export async function fetchGitHubYearlyHistory(
  token: string,
  username: string,
  years: number[]
): Promise<GitHubYearlyTotals[]> {
  if (!years.length) return [];
  const fields = years
    .map(
      (y) => `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") {
        contributionCalendar { totalContributions }
        totalCommitContributions
        totalPullRequestContributions
        totalPullRequestReviewContributions
        totalIssueContributions
      }`
    )
    .join("\n");
  const query = `query ($login: String!) { user(login: $login) { ${fields} } }`;

  const response = await fetchWithTimeout(
    GITHUB_CONFIG.GRAPHQL_API_URL,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables: { login: username } }),
    },
    30_000
  );
  if (!response.ok) {
    throw new TechProviderError(`GitHub GraphQL history error: ${response.status}`, response.status);
  }
  const json = (await response.json()) as {
    data?: { user: Record<string, YearlyCollection> | null };
    errors?: Array<{ message: string }>;
  };
  if (json.errors?.length || !json.data?.user) {
    throw new TechProviderError(
      `GitHub GraphQL history error: ${json.errors?.map((e) => e.message).join("; ") ?? "no user"}`
    );
  }
  const user = json.data.user;
  return years
    .map((year) => {
      const c = user[`y${year}`];
      if (!c) return null;
      return {
        year,
        contributions: c.contributionCalendar.totalContributions,
        commits: c.totalCommitContributions,
        pullRequests: c.totalPullRequestContributions,
        reviews: c.totalPullRequestReviewContributions,
        issues: c.totalIssueContributions,
      };
    })
    .filter((x): x is GitHubYearlyTotals => x !== null)
    .sort((a, b) => a.year - b.year);
}

interface YearlyCollection {
  contributionCalendar: { totalContributions: number };
  totalCommitContributions: number;
  totalPullRequestContributions: number;
  totalPullRequestReviewContributions: number;
  totalIssueContributions: number;
}
