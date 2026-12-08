/**
 * steadfast.adapter.ts — Steadfast Courier Integration Adapter
 */

import { ICourierAdapter, BookingPayload, BookingResponse } from "./courier.adapter";
import { UpstreamCourierError } from "../../../core/errors/app.error";

export class SteadfastAdapter implements ICourierAdapter {
  readonly courierName = "STEADFAST" as const;

  async bookConsignment(payload: BookingPayload): Promise<BookingResponse> {
    // Check for simulated failure mode for DLQ testing
    if (payload.specialInstruction?.includes("SIMULATE_TIMEOUT")) {
      throw new UpstreamCourierError("Steadfast API Gateway timeout (simulated 504)");
    }

    const consignmentId = `STDF_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
    const trackingCode = `CID-${Date.now().toString(36).toUpperCase()}`;

    return {
      consignmentId,
      trackingCode,
      trackingUrl: `https://steadfast.com.bd/t/${trackingCode}`,
      deliveryCharge: payload.district.toLowerCase() === "dhaka" ? 70.0 : 130.0,
    };
  }

  async getTracking(consignmentId: string) {
    return {
      consignmentId,
      status: "IN_TRANSIT",
      updatedAt: new Date().toISOString(),
    };
  }
}

export const steadfastAdapter = new SteadfastAdapter();

