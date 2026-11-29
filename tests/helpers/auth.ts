import { vi } from "vitest";

export const ADMIN_SESSION = {
  user: { id: "admin1", email: "admin@example.test", name: "Admin", role: "admin", isActive: true, mfa: true },
  expires: new Date(Date.now() + 86_400_000).toISOString(),
};

export const USER_SESSION = {
  user: { id: "user1", email: "user@example.test", name: "User", role: "user", isActive: true, mfa: true },
  expires: new Date(Date.now() + 86_400_000).toISOString(),
};

export const getServerSessionMock = vi.fn();

export function asAdmin() {
  getServerSessionMock.mockResolvedValue(ADMIN_SESSION);
}
export function asUser() {
  getServerSessionMock.mockResolvedValue(USER_SESSION);
}
export function asAnonymous() {
  getServerSessionMock.mockResolvedValue(null);
}
