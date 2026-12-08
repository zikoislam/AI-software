/**
 * rbac.middleware.ts — Role-Based Access Control Middleware Guard
 *
 * Implements Api-spec.md §3 role matrix:
 * Validates req.user.role is contained in the allowedRoles list.
 * Throws ForbiddenError (403 FORBIDDEN_ROLE) if unauthorized.
 */

import { Request, Response, NextFunction } from "express";
import { ForbiddenError, AuthenticationError } from "../errors/app.error";

export type Role = "OWNER" | "ADMIN" | "OPS" | "STAFF";

export const requireRole = (...allowedRoles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AuthenticationError("Authentication required before role check"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(
          `User role '${req.user.role}' is not authorized to access this endpoint. Allowed: [${allowedRoles.join(", ")}]`,
          "FORBIDDEN_ROLE"
        )
      );
    }

    next();
  };
};

