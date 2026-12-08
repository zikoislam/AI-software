/**
 * courier.adapter.ts — Common Interface for Courier Integrations
 */

export interface BookingPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  district: string;
  thana: string;
  codAmount: number;
  weightKg: number;
  specialInstruction?: string;
}

export interface BookingResponse {
  consignmentId: string;
  trackingCode: string;
  trackingUrl: string;
  deliveryCharge: number;
}

export interface ICourierAdapter {
  readonly courierName: "STEADFAST" | "PATHAO" | "REDX";
  bookConsignment(payload: BookingPayload): Promise<BookingResponse>;
  getTracking(consignmentId: string): Promise<any>;
}

