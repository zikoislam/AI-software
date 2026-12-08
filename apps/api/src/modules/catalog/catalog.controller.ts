/**
 * catalog.controller.ts — Catalog & Stock API Endpoints
 */

import { Request, Response, NextFunction } from "express";
import { catalogService } from "./catalog.service";
import { inventoryService } from "../inventory/inventory.service";
import {
  CreateProductSchema,
  CreateProductWithMatrixSchema,
  UpdateProductSchema,
  CreateVariantSchema,
  StockAdjustmentSchema,
  ProductQuerySchema,
  VariantQuerySchema,
} from "./catalog.schema";

export class CatalogController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = ProductQuerySchema.parse(req.query);
      const result = await catalogService.listProducts(
        req.tenantId!,
        query.page,
        query.limit,
        query.category,
        query.search,
        query.status
      );

      return res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async listVariants(req: Request, res: Response, next: NextFunction) {
    try {
      const query = VariantQuerySchema.parse(req.query);
      const result = await catalogService.listVariants(
        req.tenantId!,
        query.page,
        query.limit,
        query.category,
        query.search,
        query.stockStatus
      );

      return res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
        summary: result.summary,
        categories: result.categories,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getOne(req: Request, res: Response, next: NextFunction) {
    try {
      const product = await catalogService.getProductById(req.tenantId!, req.params.id);

      return res.status(200).json({
        success: true,
        data: product,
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
      if (Array.isArray(req.body.variants) && req.body.variants.length > 0) {
        const validated = CreateProductWithMatrixSchema.parse(req.body);
        const created = await catalogService.createProductWithMatrix(req.tenantId!, validated);
        return res.status(201).json({
          success: true,
          data: created,
          meta: {
            correlationId: req.correlationId,
            timestamp: new Date().toISOString(),
          },
        });
      }

      const validated = CreateProductSchema.parse(req.body);
      const created = await catalogService.createProduct(req.tenantId!, validated);

      return res.status(201).json({
        success: true,
        data: created,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async createWithMatrix(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = CreateProductWithMatrixSchema.parse(req.body);
      const created = await catalogService.createProductWithMatrix(req.tenantId!, validated);

      return res.status(201).json({
        success: true,
        data: created,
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
      const result = await catalogService.deleteProduct(req.tenantId!, req.params.id);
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

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = UpdateProductSchema.parse(req.body);
      const updated = await catalogService.updateProduct(req.tenantId!, req.params.id, validated);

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

  async createVariant(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = CreateVariantSchema.parse(req.body);
      const created = await catalogService.createVariant(req.tenantId!, req.params.id, validated);

      return res.status(201).json({
        success: true,
        data: created,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async adjustStock(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = StockAdjustmentSchema.parse(req.body);
      const result = await inventoryService.adjustStock({
        tenantId: req.tenantId!,
        variantId: req.params.id,
        userId: req.user?.userId,
        adjustmentType: validated.adjustmentType,
        quantity: validated.quantity,
        reason: validated.reason,
        correlationId: req.correlationId,
      });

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

export const catalogController = new CatalogController();

