import { Request, Response, NextFunction } from "express";
import { feedService } from "./feeds.service";
import { FeedQuerySchema, SaveFeedSettingsSchema } from "./feeds.schema";

export class FeedController {
  /**
   * Get Feed Settings & Configured URLs (Authenticated)
   */
  async getSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const host = req.get("host") || "localhost:5000";
      const protocol = req.protocol || "http";
      const fullHost = `${protocol}://${host}`;

      const settings = await feedService.getFeedSettings(req.tenantId!, fullHost);

      return res.status(200).json({
        success: true,
        data: settings,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Save Feed Settings (Authenticated)
   */
  async saveSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = SaveFeedSettingsSchema.parse(req.body);
      const updated = await feedService.saveFeedSettings(req.tenantId!, validated);

      return res.status(200).json({
        success: true,
        data: updated,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Serve Facebook DPA XML Feed (Public / Polled by Meta Catalog Manager)
   */
  async getFacebookXml(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.params.tenantId;
      const query = FeedQuerySchema.parse(req.query);

      const host = req.get("host") || "localhost:5000";
      const protocol = req.protocol || "http";
      const originUrl = `${protocol}://${host}`;

      const xml = await feedService.generateFacebookXml(tenantId, query, originUrl);

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=900"); // 15 min cache
      return res.status(200).send(xml);
    } catch (error) {
      return next(error);
    }
  }

  /**
   * Serve Google Merchant Center XML Feed (Public / Polled by Google)
   */
  async getGoogleXml(req: Request, res: Response, next: NextFunction) {
    try {
      const tenantId = req.params.tenantId;
      const query = FeedQuerySchema.parse(req.query);

      const host = req.get("host") || "localhost:5000";
      const protocol = req.protocol || "http";
      const originUrl = `${protocol}://${host}`;

      const xml = await feedService.generateGoogleXml(tenantId, query, originUrl);

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=900"); // 15 min cache
      return res.status(200).send(xml);
    } catch (error) {
      return next(error);
    }
  }
}

export const feedController = new FeedController();
