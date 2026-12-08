/**
 * auth.middleware.ts — JWT Authentication Middleware
 *
 * Verifies Authorization: Bearer <token>, checks Redis denylist,
 * and attaches decoded user to req.user.
 */

import { Request, Response, NextFunction } from "express";
import { AuthenticationError } from "../errors/app.error";
import { verifyAccessToken, isTokenDenylisted } from "../utils/jwt.utils";

export const requireAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AuthenticationError("Bearer token missing from Authorization header");
    }

    const token = authHeader.substring(7).trim();
    const payload = verifyAccessToken(token);

    // Verify token has not been revoked (e.g. via logout)
    if (payload.jti && (await isTokenDenylisted(payload.jti))) {
      throw new AuthenticationError("Token has been revoked", "TOKEN_REVOKED");
    }

    req.user = {
      userId: payload.userId,
      tenantId: payload.tenantId,
      role: payload.role,
      email: payload.email,
    };

    next();
  } catch (error) {
    next(error);
  }
};

