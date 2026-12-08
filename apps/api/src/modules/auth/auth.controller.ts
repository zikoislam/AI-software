/**
 * auth.controller.ts — Authentication Controller
 *
 * Implements Api-spec.md §3.1 Endpoints:
 * - POST /api/v1/auth/login
 * - POST /api/v1/auth/refresh
 * - POST /api/v1/auth/logout
 * - GET /api/v1/auth/me
 */

import { Request, Response, NextFunction } from "express";
import { authService } from "./auth.service";
import { LoginSchema, RefreshTokenSchema } from "./auth.schema";
import { AuthenticationError } from "../../core/errors/app.error";

export class AuthController {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = LoginSchema.parse(req.body);
      const { accessToken, refreshToken, user } = await authService.login(
        validated.email,
        validated.password
      );

      // Set HttpOnly refresh token cookie (7 days)
      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      return res.status(200).json({
        success: true,
        data: {
          accessToken,
          user,
        },
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      // Refresh token can come from body or HttpOnly cookie
      const token = req.cookies?.refreshToken || req.body?.refreshToken;
      if (!token) {
        throw new AuthenticationError("Refresh token missing from request cookie or body");
      }

      const { accessToken, refreshToken: newRefreshToken } = await authService.refresh(token);

      res.cookie("refreshToken", newRefreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      return res.status(200).json({
        success: true,
        data: {
          accessToken,
        },
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const authHeader = req.headers.authorization;
      const accessToken = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : undefined;
      const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

      await authService.logout(accessToken, refreshToken);

      // Clear cookie
      res.clearCookie("refreshToken");

      return res.status(200).json({
        success: true,
        data: {
          message: "Logged out successfully",
        },
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new AuthenticationError("Authentication required");
      }

      const profile = await authService.getProfile(req.user.userId, req.user.tenantId);

      return res.status(200).json({
        success: true,
        data: {
          user: profile,
        },
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const authController = new AuthController();
