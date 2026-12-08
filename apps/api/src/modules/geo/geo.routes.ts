/**
 * geo.routes.ts — Geo Autocomplete Router
 *
 * Implements Api-spec.md §3.7
 */

import { Router } from "express";
import { geoController } from "./geo.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";

export const geoRouter = Router();

// Geo lookup available to all authenticated tenant users
geoRouter.get("/lookup", requireAuth, (req, res, next) =>
  geoController.lookup(req, res, next)
);

