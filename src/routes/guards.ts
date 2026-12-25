import { ROUTES, buildLoginUrl } from "./paths";
import { ROUTE_CONFIGS } from "./config";
import type { RouteAccessType, RouteConfig } from "./types";

/**
 * Chuẩn hóa đường dẫn, loại bỏ query, hash và dấu / cuối.
 */
export function normalizePathname(pathname: string): string {
  const path = pathname.split(/[?#]/)[0] || "/";

  if (path === "/") {
    return path;
  }

  return path.replace(/\/+$/, "");
}

/**
 * Kiểm tra đường dẫn có khớp với route hoặc route con không.
 */
export function matchPath(
  pathname: string,
  targetPath: string
): boolean {
  const path = normalizePathname(pathname);
  const target = normalizePathname(targetPath);

  if (target === "/") {
    return path === "/";
  }

  return path === target || path.startsWith(`${target}/`);
}

/**
 * Lấy cấu hình tương ứng với đường dẫn.
 */
export function getRouteConfig(
  pathname: string
): RouteConfig | undefined {
  const path = normalizePathname(pathname);

  // Ưu tiên khớp chính xác.
  if (ROUTE_CONFIGS[path]) {
    return ROUTE_CONFIGS[path];
  }

  // Nếu là route con, chọn route cha cụ thể nhất.
  const matchedPath = Object.keys(ROUTE_CONFIGS)
    .filter((route) => matchPath(path, route))
    .sort((a, b) => b.length - a.length)[0];

  return matchedPath
    ? ROUTE_CONFIGS[matchedPath]
    : undefined;
}

/**
 * Kiểm tra quyền truy cập của một route.
 */
function hasRouteAccess(
  pathname: string,
  access: RouteAccessType
): boolean {
  return getRouteConfig(pathname)?.access === access;
}

/**
 * Kiểm tra route công khai.
 */
export function isPublicRoute(pathname: string): boolean {
  return hasRouteAccess(pathname, "public");
}

/**
 * Kiểm tra route dành cho người chưa đăng nhập.
 */
export function isAuthOnlyRoute(pathname: string): boolean {
  return hasRouteAccess(pathname, "auth-only");
}

/**
 * Kiểm tra route dành riêng cho Quản trị viên.
 */
export function isAdminRoute(pathname: string): boolean {
  return hasRouteAccess(pathname, "admin");
}

/**
 * Kiểm tra route yêu cầu đăng nhập (bao gồm cả route Admin).
 */
export function isProtectedRoute(pathname: string): boolean {
  return hasRouteAccess(pathname, "protected") || hasRouteAccess(pathname, "admin") || hasRouteAccess(pathname, "advisor");
}

/**
 * Xác định trang chủ mặc định theo vai trò (Role) của người dùng.
 */
export function getDefaultHomeByRole(role?: string | null): string {
  return role?.toUpperCase() === "ADMIN"
    ? ROUTES.ADMIN.DOCUMENTS
    : ROUTES.PORTAL.CHAT;
}

/**
 * Kiểm tra đường dẫn chuyển hướng sau đăng nhập.
 */
export function getSafePostLoginRedirect(path: string, role?: string | null): string {
  const target = path.trim();
  const defaultHome = getDefaultHomeByRole(role);

  // Chỉ cho phép đường dẫn nội bộ.
  if (
    !target.startsWith("/") ||
    target.startsWith("//") ||
    target.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(target)
  ) {
    return defaultHome;
  }

  // Không chuyển người đã đăng nhập về các trang xác thực.
  if (getRouteConfig(target)?.access === "auth-only") {
    return defaultHome;
  }

  // Không chuyển hướng sau đăng nhập tới trang mà vai trò không có quyền truy cập.
  if (determineRedirect(target, true, role, false) !== null) {
    return defaultHome;
  }

  return target;
}

/**
 * Xác định đường dẫn chuyển hướng dựa trên trạng thái đăng nhập và vai trò.
 */
export function determineRedirect(
  pathname: string,
  isAuthenticated: boolean,
  userRole?: string | null,
  mustChangePassword?: boolean
): string | null {
  const normalizedRole = userRole?.toUpperCase();

  // Nếu tài khoản bắt buộc đổi mật khẩu lần đầu (ADMIN / ADVISOR), khóa ở trang /change-password
  if (isAuthenticated && mustChangePassword) {
    if (!matchPath(pathname, ROUTES.AUTH.CHANGE_PASSWORD)) {
      return ROUTES.AUTH.CHANGE_PASSWORD;
    }
    return null;
  }

  // Đã đăng nhập thì không vào trang đăng nhập, đăng ký.
  if (isAuthenticated && isAuthOnlyRoute(pathname)) {
    return getDefaultHomeByRole(normalizedRole);
  }

  // Chưa đăng nhập thì chuyển về login.
  if (!isAuthenticated && isProtectedRoute(pathname)) {
    if (matchPath(pathname, ROUTES.AUTH.CHANGE_PASSWORD)) {
      return ROUTES.AUTH.LOGIN;
    }
    return buildLoginUrl({ redirect: pathname });
  }

  // Kiểm tra phân quyền khi đã đăng nhập.
  if (isAuthenticated) {
    // Không phải ADMIN thì không được vào các trang /admin/*
    if (isAdminRoute(pathname) && normalizedRole !== "ADMIN") {
      return getDefaultHomeByRole(normalizedRole);
    }

    if (hasRouteAccess(pathname, "advisor") && normalizedRole !== "ADVISOR") {
      return getDefaultHomeByRole(normalizedRole);
    }

    // ADMIN không sử dụng giao diện Tư vấn trực tiếp (/chat)
    if (normalizedRole === "ADMIN" && matchPath(pathname, ROUTES.PORTAL.CHAT)) {
      return getDefaultHomeByRole(normalizedRole);
    }

    // ADMIN và ADVISOR không sử dụng Chatbot AI (/chatbot)
    if (
      (normalizedRole === "ADMIN" || normalizedRole === "ADVISOR") &&
      matchPath(pathname, ROUTES.PUBLIC.CHATBOT)
    ) {
      return getDefaultHomeByRole(normalizedRole);
    }

    // Điều hướng gốc /admin và /advisor về trang làm việc chính thay vì 404
    if (normalizedRole === "ADMIN" && normalizePathname(pathname) === ROUTES.ADMIN.ROOT) {
      return ROUTES.ADMIN.DOCUMENTS;
    }

    if (normalizedRole === "ADVISOR" && normalizePathname(pathname) === ROUTES.ADVISOR.ROOT) {
      return getDefaultHomeByRole(normalizedRole);
    }
  }

  // Không cần chuyển hướng.
  return null;
}
