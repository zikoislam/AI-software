/**
 * phone.normalizer.ts — Bangladeshi Phone Number Normalizer
 *
 * Implements:
 * 1. Bengali Unicode digit mapping (০-৯ -> 0-9)
 * 2. Strip noise, spaces, dashes, parentheses
 * 3. Standardize to E.164: +8801[3-9]\d{8}
 * 4. Strict validation against invalid operators / lengths
 */

import { ValidationError } from "../../../core/errors/app.error";

const BENGALI_DIGITS: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9",
};

export function normalizeBdPhoneNumber(rawPhone: string): string {
  if (!rawPhone || typeof rawPhone !== "string") {
    throw new ValidationError("Phone number string is required", "INVALID_PHONE_FORMAT");
  }

  // 1. Convert Bengali Unicode digits to ASCII digits
  let converted = "";
  for (const char of rawPhone) {
    converted += BENGALI_DIGITS[char] !== undefined ? BENGALI_DIGITS[char] : char;
  }

  // 2. Remove non-numeric characters (except leading +)
  let cleaned = converted.trim().replace(/[^\d+]/g, "");

  // 3. Handle international and local prefixes
  if (cleaned.startsWith("+880")) {
    cleaned = cleaned.substring(3); // becomes '01XXXXXXXXX'
  } else if (cleaned.startsWith("880")) {
    cleaned = cleaned.substring(2); // becomes '01XXXXXXXXX'
  } else if (cleaned.startsWith("00880")) {
    cleaned = cleaned.substring(4); // becomes '01XXXXXXXXX'
  }

  // Ensure it starts with 01
  if (!cleaned.startsWith("01")) {
    throw new ValidationError(
      `Invalid mobile number '${rawPhone}'. Must start with valid Bangladesh operator prefix (013-019).`,
      "INVALID_PHONE_FORMAT"
    );
  }

  // 4. Must be 11 digits: 01[3-9]XXXXXXXX
  if (cleaned.length !== 11) {
    throw new ValidationError(
      `Invalid phone number length (${cleaned.length} digits). Expected 11 digits for Bangladesh mobile numbers.`,
      "INVALID_PHONE_FORMAT"
    );
  }

  // 5. Valid BD mobile operator prefixes: 013, 014, 015, 016, 017, 018, 019
  const operatorDigit = cleaned.charAt(2);
  if (!/^[3-9]$/.test(operatorDigit)) {
    throw new ValidationError(
      `Invalid operator prefix '01${operatorDigit}' in number '${rawPhone}'.`,
      "INVALID_PHONE_FORMAT"
    );
  }

  // 6. Return standard E.164 format: +8801XXXXXXXXX
  return `+88${cleaned}`;
}

