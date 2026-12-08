/**
 * order-state-machine.ts — Order State Transitions
 *
 * Implements Api-spec.md §3.5 & prompt.md Phase 7:
 * - PENDING -> CONFIRMED | CANCELLED
 * - CONFIRMED -> DISPATCHED | CANCELLED
 * - DISPATCHED -> DELIVERED | RTO_INITIATED
 * - RTO_INITIATED -> RTO_RETURNED
 */

import { ConflictError } from "../../core/errors/app.error";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "DISPATCHED"
  | "DELIVERED"
  | "CANCELLED"
  | "RTO_INITIATED"
  | "RTO_RETURNED";

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "DISPATCHED", "CANCELLED"],
  PROCESSING: ["DISPATCHED", "CANCELLED"],
  DISPATCHED: ["DELIVERED", "RTO_INITIATED"],
  DELIVERED: [], // Terminal state
  CANCELLED: [], // Terminal state
  RTO_INITIATED: ["RTO_RETURNED"],
  RTO_RETURNED: [], // Terminal state
};

export function validateStateTransition(currentStatus: OrderStatus, targetStatus: OrderStatus) {
  if (currentStatus === targetStatus) {
    return; // No-op
  }

  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(targetStatus)) {
    throw new ConflictError(
      `Invalid order status transition from '${currentStatus}' to '${targetStatus}'. Allowed: [${allowed.join(", ")}]`,
      "INVALID_TRANSITION"
    );
  }
}

