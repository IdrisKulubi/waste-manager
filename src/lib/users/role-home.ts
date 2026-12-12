export function getRoleHomePath(role?: string | null) {
  switch (role) {
    case "admin":
      return "/dashboard";
    case "user":
      return "/dashboard";
    default:
      return "/dashboard";
  }
}
