import { Request, Response, NextFunction } from "express";
import { couponService } from "./coupons.service";
import {
  CreateCouponSchema,
  UpdateCouponSchema,
  ValidateCouponSchema,
  CouponQuerySchema,
} from "./coupons.schema";

export class CouponController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = CouponQuerySchema.parse(req.query);
      const result = await couponService.listCoupons(req.tenantId!, query);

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

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const coupon = await couponService.getCouponById(req.tenantId!, req.params.id);

      return res.status(200).json({
        success: true,
        data: coupon,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = CreateCouponSchema.parse(req.body);
      const coupon = await couponService.createCoupon(req.tenantId!, validated);

      return res.status(201).json({
        success: true,
        data: coupon,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = UpdateCouponSchema.parse(req.body);
      const updated = await couponService.updateCoupon(req.tenantId!, req.params.id, validated);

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

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await couponService.deleteCoupon(req.tenantId!, req.params.id);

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

  async validate(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = ValidateCouponSchema.parse(req.body);
      const result = await couponService.validateCoupon(req.tenantId!, validated);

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
}

export const couponController = new CouponController();
