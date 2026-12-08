/**
 * geo.controller.ts — Geolocation & Postal Autocomplete Endpoint
 */

import { Request, Response, NextFunction } from "express";
import { geoService } from "./geo.service";

export class GeoController {
  async lookup(req: Request, res: Response, next: NextFunction) {
    try {
      const q = req.query.q as string | undefined;
      const type = req.query.type as "district" | "thana" | "all" | undefined;
      const districtId = req.query.districtId as string | undefined;

      const data = await geoService.lookup(q, type, districtId);

      return res.status(200).json({
        success: true,
        data,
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

export const geoController = new GeoController();

