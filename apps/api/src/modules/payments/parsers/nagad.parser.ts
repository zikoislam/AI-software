/**
 * nagad.parser.ts — Regex Parser for Nagad Inbound SMS
 *
 * Example:
 * "Money Received. Amount: Tk 500.00. Sender: 01912345678. TxnID: 71A6B3D9. Balance: Tk 2,340.00"
 */

import { ParsedMfsMessage } from "./bkash.parser";
import { normalizeBdPhoneNumber } from "../../webhooks/normalizers/phone.normalizer";

export function parseNagadSms(text: string): ParsedMfsMessage | null {
  if (!text) return null;

  // Extract TrxID: "TxnID: 71A6B3D9" or "TrxID 71A6B3D9"
  const trxMatch = text.match(/(?:TxnID|TrxID|TxID)[:\s]+([A-Za-z0-9]+)/i);
  if (!trxMatch) return null;
  const trxId = trxMatch[1].toUpperCase();

  // Extract Amount: "Amount: Tk 500.00" or "Tk 500.00"
  const amountMatch = text.match(/(?:Amount:?\s*)?(?:Tk|BDT)?\s*([\d,]+\.?\d*)/i);
  if (!amountMatch) return null;
  const amount = parseFloat(amountMatch[1].replace(/,/g, ""));

  // Extract Sender Phone: "Sender: 01XXXXXXXXX"
  const phoneMatch = text.match(/(?:Sender|from)[:\s]+(\+?880?1[3-9]\d{8}|01[3-9]\d{8})/i);
  let senderPhone = "";
  if (phoneMatch) {
    try {
      senderPhone = normalizeBdPhoneNumber(phoneMatch[1]);
    } catch {
      senderPhone = phoneMatch[1];
    }
  }

  // Extract Fee
  const feeMatch = text.match(/Fee:?\s*(?:Tk|BDT)?\s*([\d,]+\.?\d*)/i);
  const feeDeducted = feeMatch ? parseFloat(feeMatch[1].replace(/,/g, "")) : 0.0;

  // Extract Reference
  const refMatch = text.match(/Ref:?\s*([A-Za-z0-9_-]+)/i);
  const reference = refMatch ? refMatch[1] : undefined;

  return {
    gateway: "NAGAD",
    amount,
    senderPhone,
    trxId,
    feeDeducted,
    reference,
  };
}

