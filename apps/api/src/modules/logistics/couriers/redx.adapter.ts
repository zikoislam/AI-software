/**
 * redx.adapter.ts — RedX Courier Integration Adapter
 */

import { ICourierAdapter, BookingPayload, BookingResponse } from "./courier.adapter";
import { UpstreamCourierError } from "../../../core/errors/app.error";

export class RedxAdapter implements ICourierAdapter {
  readonly courierName = "REDX" as const;

  async bookConsignment(payload: BookingPayload): Promise<BookingResponse> {
    if (payload.specialInstruction?.includes("SIMULATE_TIMEOUT")) {
      throw new UpstreamCourierError("RedX Courier Gateway 504 Gateway Timeout (simulated)");
    }

    const trackingCode = `REDX-${Date.now().toString(36).toUpperCase()}`;
    const consignmentId = `RDX_${Date.now()}`;

    return {
      consignmentId,
      trackingCode,
      trackingUrl: `https://redx.com.bd/track/?trackingId=${trackingCode}`,
      deliveryCharge: payload.district.toLowerCase() === "dhaka" ? 80.0 : 135.0,
    };
  }

  async getTracking(consignmentId: string) {
    return {
      consignmentId,
      status: "ASSIGNED_RIDER",
      updatedAt: new Date().toISOString(),
    };
  }
}

export const redxAdapter = new RedxAdapter();

