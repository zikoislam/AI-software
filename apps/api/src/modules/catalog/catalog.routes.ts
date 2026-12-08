/**
 * catalog.routes.ts — Product Catalog & Stock Routes
 *
 * Implements Api-spec.md §3.4
 */

import { Router } from "express";
import { catalogController } from "./catalog.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const catalogRouter = Router();

// Apply Auth and Tenant Context to all catalog operations
catalogRouter.use(requireAuth, requireTenantContext);

// Read Endpoints (Any authenticated tenant staff: OWNER, ADMIN, OPS, STAFF)
catalogRouter.get("/products", (req, res, next) => catalogController.list(req, res, next));
catalogRouter.get("/products/variants", (req, res, next) =>
  catalogController.listVariants(req, res, next)
);
catalogRouter.get("/products/:id", (req, res, next) => catalogController.getOne(req, res, next));

// Write Endpoints (Privileged: OWNER, ADMIN, OPS)
catalogRouter.post(
  "/products",
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => catalogController.create(req, res, next)
);

catalogRouter.post(
  "/products/matrix",
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => catalogController.createWithMatrix(req, res, next)
);

catalogRouter.put(
  "/products/:id",
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => catalogController.update(req, res, next)
);

catalogRouter.delete(
  "/products/:id",
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => catalogController.delete(req, res, next)
);

catalogRouter.post(
  "/products/:id/variants",
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => catalogController.createVariant(req, res, next)
);

// Atomic Stock Adjustment Endpoint (UPDLOCK)
catalogRouter.patch(
  "/products/variants/:id/stock",
  requireRole("OWNER", "ADMIN", "OPS"),
  (req, res, next) => catalogController.adjustStock(req, res, next)
);

