export const USER_MANAGEMENT_ROLES = ["user", "admin"] as const;

export type UserManagementRole = (typeof USER_MANAGEMENT_ROLES)[number];

export type UserSignInMethod = "google" | "password" | "both" | "none";

export interface UserListItem {
  id: string;
  email: string;
  name: string | null;
  firstName: string;
  lastName: string;
  role: string;
  hasProfile: boolean;
  signInMethod: UserSignInMethod;
  createdAt: Date;
}
