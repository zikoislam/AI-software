/**
 * risk.controller.ts — Risk Evaluation & OTP Controller
 */

import { Request, Response, NextFunction } from "express";
import { riskScoreService } from "./risk-score.service";
import { otpService } from "./otp.service";
import { conditionalCodService } from "./conditional-cod.service";
import {
  PhoneParamSchema,
  BlacklistCustomerSchema,
  DispatchOtpSchema,
  VerifyOtpSchema,
  SaveFraudSettingsSchema,
  UnlockCodSchema,
} from "./risk.schema";

export class RiskController {
  /**
   * GET /api/v1/customers/risk/:phone
   */
  async evaluateRisk(req: Request, res: Response, next: NextFunction) {
    try {
      const params = PhoneParamSchema.parse(req.params);
      const result = await riskScoreService.evaluateCustomerRisk(
        req.tenantId!,
        params.phone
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

  /**
   * POST /api/v1/customers/blacklist
   */
  async blacklistCustomer(req: Request, res: Response, next: NextFunction) {
    try {
      const body = BlacklistCustomerSchema.parse(req.body);
      const result = await riskScoreService.blacklistCustomer(
        req.tenantId!,
        body.phone,
        body.reason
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

  /**
   * POST /api/v1/orders/:id/dispatch-otp
   */
  async dispatchOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const body = DispatchOtpSchema.parse(req.body);
      const result = await otpService.dispatchOtp(
        req.tenantId!,
        req.params.id,
        body.method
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

  /**
   * POST /api/v1/orders/:id/verify-otp
   */
  async verifyOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const body = VerifyOtpSchema.parse(req.body);
      const result = await otpService.verifyOtp(
        req.tenantId!,
        req.params.id,
        body.otpCode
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

  /**
   * GET /api/v1/risk/fraud-settings
   */
  async getFraudSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const settings = await conditionalCodService.getSettings(req.tenantId!);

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
   * PUT /api/v1/risk/fraud-settings
   */
  async saveFraudSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = SaveFraudSettingsSchema.parse(req.body);
      const settings = await conditionalCodService.saveSettings(req.tenantId!, validated);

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
   * POST /api/v1/orders/:id/unlock-cod
   */
  async unlockCod(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = UnlockCodSchema.parse(req.body);
      const updated = await conditionalCodService.unlockOrderCod(
        req.tenantId!,
        req.params.id,
        validated.advancePaid,
        validated.trxId
      );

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

export const riskController = new RiskController();

