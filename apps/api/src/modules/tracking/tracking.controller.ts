import { Request, Response, NextFunction } from "express";
import { trackingService } from "./tracking.service";
import { SaveTrackingSettingsSchema, DispatchServerEventSchema } from "./tracking.schema";

export class TrackingController {
  async getSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const settings = await trackingService.getSettings(req.tenantId!);
      const snippet = trackingService.generateSnippet(settings);

      return res.status(200).json({
        success: true,
        data: {
          settings,
          snippet,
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

  async saveSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = SaveTrackingSettingsSchema.parse(req.body);
      const updated = await trackingService.saveSettings(req.tenantId!, validated);
      const snippet = trackingService.generateSnippet(updated);

      return res.status(200).json({
        success: true,
        data: {
          settings: updated,
          snippet,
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

  async dispatchEvent(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = DispatchServerEventSchema.parse(req.body);
      const result = await trackingService.dispatchServerEvent(req.tenantId!, validated);

      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async sendTestEvent(req: Request, res: Response, next: NextFunction) {
    try {
      const testEvent = {
        eventName: "purchase" as const,
        eventId: `test_evt_${Date.now()}`,
        orderNumber: `TEST-ORD-${Date.now().toString().slice(-4)}`,
        value: 1200,
        currency: "BDT",
        customerPhone: "+8801711223344",
        customerEmail: "test@example.com",
        customerName: "Test Customer",
        district: "Dhaka",
        items: [
          {
            sku: "TEST-SKU-001",
            title: "Premium Test Panjabi",
            price: 1200,
            quantity: 1,
            category: "Panjabi",
          },
        ],
      };

      const result = await trackingService.dispatchServerEvent(req.tenantId!, testEvent);

      return res.status(200).json({
        success: true,
        message: "Test event dispatched to GA4 & Meta CAPI",
        data: result,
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

export const trackingController = new TrackingController();
