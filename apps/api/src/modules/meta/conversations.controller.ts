/**
 * conversations.controller.ts — Controller for Inbox & Auto-Reply REST Endpoints
 */

import { Request, Response, NextFunction } from "express";
import { conversationsService } from "./conversations.service";
import { z } from "zod";

const SendManualReplySchema = z.object({
  messageText: z.string().min(1, "Message text is required").max(2000),
});

const ToggleHandoffSchema = z.object({
  isHumanHandoff: z.boolean(),
  durationMinutes: z.number().int().min(5).max(1440).optional().default(60),
});

const SaveAutoReplySettingsSchema = z.object({
  channelMappingId: z.string().uuid().nullable().optional(),
  platform: z.enum(["FACEBOOK", "WHATSAPP", "INSTAGRAM"]).nullable().optional(),
  isEnabled: z.boolean(),
  replyMode: z.enum(["RULE_BASED", "AI_RAG", "HYBRID"]).optional(),
  mode: z.enum(["RULE_BASED", "AI_RAG", "HYBRID"]).optional(),
  welcomeMessage: z.string().max(2000).nullable().optional(),
  defaultPriceTemplate: z.string().max(2000).nullable().optional(),
  outOfStockMessage: z.string().max(2000).nullable().optional(),
  humanHandoffMessage: z.string().max(2000).nullable().optional(),
  commentReplyEnabled: z.boolean().optional(),
  publicCommentTemplate: z.string().max(2000).nullable().optional(),
  deliveryPolicy: z.string().max(3000).nullable().optional(),
  returnPolicy: z.string().max(3000).nullable().optional(),
  storeAddress: z.string().max(2000).nullable().optional(),
  customFaqJson: z.string().max(10000).nullable().optional(),
  aiTone: z.enum(["FRIENDLY", "PROFESSIONAL", "DIRECT"]).optional(),
}).transform((data) => ({
  ...data,
  replyMode: (data.replyMode || data.mode || "HYBRID") as "RULE_BASED" | "AI_RAG" | "HYBRID",
}));

export class ConversationsController {
  async listThreads(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, platform, search, limit, offset } = req.query;
      const data = await conversationsService.listThreads(req.tenantId!, {
        status: status as string,
        platform: platform as string,
        search: search as string,
        limit: limit ? Number(limit) : 30,
        offset: offset ? Number(offset) : 0,
      });

      return res.status(200).json({
        success: true,
        data: data.items,
        pagination: {
          total: data.total,
          limit: limit ? Number(limit) : 30,
          offset: offset ? Number(offset) : 0,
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

  async getThreadMessages(req: Request, res: Response, next: NextFunction) {
    try {
      const messages = await conversationsService.getThreadMessages(req.tenantId!, req.params.id);
      return res.status(200).json({
        success: true,
        data: messages,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async sendManualReply(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = SendManualReplySchema.parse(req.body);
      const result = await conversationsService.sendManualReply(
        req.tenantId!,
        req.params.id,
        validated.messageText
      );

      return res.status(200).json({
        success: result.success,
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

  async toggleHumanHandoff(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = ToggleHandoffSchema.parse(req.body);
      const result = await conversationsService.toggleHumanHandoff(
        req.tenantId!,
        req.params.id,
        validated.isHumanHandoff,
        validated.durationMinutes
      );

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

  async getAutoReplySettings(req: Request, res: Response, next: NextFunction) {
    try {
      const settings = await conversationsService.getAutoReplySettings(req.tenantId!);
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

  async saveAutoReplySettings(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = SaveAutoReplySettingsSchema.parse(req.body);
      const updated = await conversationsService.saveAutoReplySettings(req.tenantId!, validated);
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
}

export const conversationsController = new ConversationsController();
