export type ShellUser = {
  name: string;
  email: string;
  role: "admin" | "student";
  /** One-click demo visitor: shows the guest notice. */
  isGuest?: boolean;
};

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}
