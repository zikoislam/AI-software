/**
 * pathao.adapter.ts — Pathao Courier Integration Adapter
 */

import { ICourierAdapter, BookingPayload, BookingResponse } from "./courier.adapter";
import { UpstreamCourierError } from "../../../core/errors/app.error";

export class PathaoAdapter implements ICourierAdapter {
  readonly courierName = "PATHAO" as const;

  async bookConsignment(payload: BookingPayload): Promise<BookingResponse> {
    if (payload.specialInstruction?.includes("SIMULATE_TIMEOUT")) {
      throw new UpstreamCourierError("Pathao Logistics Server 502 Bad Gateway (simulated)");
    }

    const consignmentId = `PTH_${Date.now()}`;
    const trackingCode = `PTH-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

    return {
      consignmentId,
      trackingCode,
      trackingUrl: `https://pathao.com/track/${trackingCode}`,
      deliveryCharge: payload.district.toLowerCase() === "dhaka" ? 65.0 : 120.0,
    };
  }

  async getTracking(consignmentId: string) {
    return {
      consignmentId,
      status: "PICKED_UP",
      updatedAt: new Date().toISOString(),
    };
  }
}

export const pathaoAdapter = new PathaoAdapter();

