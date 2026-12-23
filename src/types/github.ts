export interface GitHubUser {
  login: string;
  name: string;
  avatarUrl: string;
  htmlUrl: string;
}

export interface GitHubRepoItem {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  defaultBranch: string;
  isPrivate: boolean;
  htmlUrl: string;
  description: string;
  updatedAt: string;
}

export interface GitHubAuthState {
  loading: boolean;
  configured: boolean;
  connected: boolean;
  user: GitHubUser | null;
}
