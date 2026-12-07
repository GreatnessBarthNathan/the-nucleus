export interface Category {
  _id: string;
  name: string;
}

export interface Assignee {
  _id?: string;
  id?: string;
  name: string;
  position: string;
  assignmentCount?: number;
  publicUrl?: string;
}

export interface Participant {
  assignee: Assignee | string;
  assignedAt: string;
  completedAt?: string;
  report: string;
}

export interface Assignment {
  _id: string;
  title: string;
  description: string;
  category: Category | string;
  participants: Participant[];
  createdAt: string;
}

export interface EncryptedParticipant extends Omit<Participant, "report"> {
  report?: string;
  contentEncrypted?: string;
  reportEncrypted?: string;
}

export interface EncryptedAssignment extends Omit<Assignment, "title" | "description" | "participants"> {
  title?: string;
  description?: string;
  participants: EncryptedParticipant[];
}

export interface AssignmentPage {
  items: EncryptedAssignment[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AssignmentSummary {
  totalAssignments: number;
  totalReports: number;
  completedReports: number;
  categoriesInUse: number;
  recentAssignments: Assignment[];
}

export interface EncryptedAssignmentSummary extends Omit<AssignmentSummary, "recentAssignments"> {
  recentAssignments: EncryptedAssignment[];
}

const tokenKey = "tgn-auth-token";
export const getToken = () => localStorage.getItem(tokenKey);
export const setToken = (token: string | null) => {
  if (token) localStorage.setItem(tokenKey, token);
  else localStorage.removeItem(tokenKey);
};

export async function api<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  if (authenticated && getToken()) headers.set("Authorization", `Bearer ${getToken()}`);
  const response = await fetch(`/api${path}`, { ...options, headers });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({ message: "The request could not be completed." }));
    throw new Error(payload.message ?? "The request could not be completed.");
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const displayDate = (date?: string) => date ? new Date(date).toLocaleDateString() : "Not completed";
export const getAssigneeName = (assignee: Assignee | string) => typeof assignee === "string" ? "Assignee" : assignee.name;
