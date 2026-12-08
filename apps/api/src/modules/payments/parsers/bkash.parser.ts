/**
 * bkash.parser.ts — Regex Parser for bKash Inbound SMS
 *
 * Example:
 * "You have received Tk 150.00 from 01719876543. Fee Tk 0.00. Balance Tk 5,500.00. TrxID BLA99228811 at 11/11/2026 10:30"
 * "You have received Tk 1,500.00 from 01812345678. Ref ORD123. TrxID 9K8J7H6G5F"
 */

import { normalizeBdPhoneNumber } from "../../webhooks/normalizers/phone.normalizer";

export interface ParsedMfsMessage {
  gateway: "BKASH" | "NAGAD";
  amount: number;
  senderPhone: string;
  trxId: string;
  feeDeducted: number;
  reference?: string;
}

export function parseBkashSms(text: string): ParsedMfsMessage | null {
  if (!text) return null;

  // Extract TrxID: alphanumeric 8-12 chars
  const trxMatch = text.match(/TrxID\s+([A-Za-z0-9]+)/i);
  if (!trxMatch) return null;
  const trxId = trxMatch[1].toUpperCase();

  // Extract Amount: "Tk 150.00" or "Tk 1,500.00"
  const amountMatch = text.match(/(?:received|amount)\s+(?:Tk|BDT)?\s*([\d,]+\.?\d*)/i);
  if (!amountMatch) return null;
  const amount = parseFloat(amountMatch[1].replace(/,/g, ""));

  // Extract Sender Phone: "from 01XXXXXXXXX" or "from +8801XXXXXXXXX"
  const phoneMatch = text.match(/from\s+(\+?880?1[3-9]\d{8}|01[3-9]\d{8})/i);
  let senderPhone = "";
  if (phoneMatch) {
    try {
      senderPhone = normalizeBdPhoneNumber(phoneMatch[1]);
    } catch {
      senderPhone = phoneMatch[1];
    }
  }

  // Extract Fee: "Fee Tk 0.00"
  const feeMatch = text.match(/Fee\s+(?:Tk|BDT)?\s*([\d,]+\.?\d*)/i);
  const feeDeducted = feeMatch ? parseFloat(feeMatch[1].replace(/,/g, "")) : 0.0;

  // Extract Reference: "Ref XXX"
  const refMatch = text.match(/Ref\s+([A-Za-z0-9_-]+)/i);
  const reference = refMatch ? refMatch[1] : undefined;

  return {
    gateway: "BKASH",
    amount,
    senderPhone,
    trxId,
    feeDeducted,
    reference,
  };
}

