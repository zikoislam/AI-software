import { Request } from "express";

declare global {
  namespace Express {
    interface Request {
      rawBody?: Buffer;
      correlationId?: string;
      tenantId?: string;
      user?: {
        userId: string;
        tenantId: string;
        role: "OWNER" | "ADMIN" | "OPS" | "STAFF";
        email?: string;
      };
    }
  }
}

export {};

