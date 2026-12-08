/**
 * auth.routes.ts — Express Authentication Router
 */

import { Router } from "express";
import { authController } from "./auth.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";

export const authRouter = Router();

authRouter.post("/login", (req, res, next) => authController.login(req, res, next));
authRouter.post("/refresh", (req, res, next) => authController.refresh(req, res, next));
authRouter.post("/logout", (req, res, next) => authController.logout(req, res, next));

// Protected profile route
authRouter.get(
  "/me",
  requireAuth,
  requireTenantContext,
  (req, res, next) => authController.me(req, res, next)
);

