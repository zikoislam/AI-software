/**
 * jwt.utils.ts — Token Generation, Verification & Blacklisting
 *
 * Implements JWT Access Tokens (15 min) & Refresh Tokens (7 days) with
 * Redis Allowlist & Denylist patterns.
 */

import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import { env } from "../config/env";
import { getRedisClient } from "../config/redis";
import { AuthenticationError } from "../errors/app.error";

export interface TokenPayload {
  userId: string;
  tenantId: string;
  role: "OWNER" | "ADMIN" | "OPS" | "STAFF";
  email: string;
  jti: string;
}

export function generateAccessToken(payload: Omit<TokenPayload, "jti">): { token: string; jti: string } {
  const jti = uuidv4();
  const token = jwt.sign({ ...payload, jti }, env.JWT_SECRET, {
    expiresIn: "15m",
  });
  return { token, jti };
}

export function generateRefreshToken(userId: string, tenantId: string): { refreshToken: string; tokenId: string } {
  const tokenId = uuidv4();
  const refreshToken = jwt.sign({ userId, tenantId, tokenId }, env.JWT_REFRESH_SECRET, {
    expiresIn: "7d",
  });
  return { refreshToken, tokenId };
}

export async function storeRefreshTokenInAllowlist(
  userId: string,
  tokenId: string,
  expiresInSeconds = 7 * 24 * 60 * 60
): Promise<void> {
  const redis = getRedisClient();
  const key = `auth:refresh:${userId}:${tokenId}`;
  await redis.set(key, "1", "EX", expiresInSeconds);
}

export async function validateAndConsumeRefreshToken(
  userId: string,
  tokenId: string
): Promise<boolean> {
  const redis = getRedisClient();
  const key = `auth:refresh:${userId}:${tokenId}`;
  const exists = await redis.get(key);
  if (!exists) return false;

  // Invalidate old token on consumption (Rotation)
  await redis.del(key);
  return true;
}

export async function addTokenToDenylist(jti: string, expiresInSeconds = 15 * 60): Promise<void> {
  const redis = getRedisClient();
  const key = `auth:denylist:${jti}`;
  await redis.set(key, "1", "EX", expiresInSeconds);
}

export async function isTokenDenylisted(jti: string): Promise<boolean> {
  const redis = getRedisClient();
  const key = `auth:denylist:${jti}`;
  const result = await redis.get(key);
  return result === "1";
}

export function verifyAccessToken(token: string): TokenPayload {
  try {
    return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
  } catch (err: any) {
    if (err.name === "TokenExpiredError") {
      throw new AuthenticationError("Access token has expired", "TOKEN_EXPIRED");
    }
    throw new AuthenticationError("Invalid access token", "INVALID_TOKEN");
  }
}

export function verifyRefreshToken(token: string): { userId: string; tenantId: string; tokenId: string } {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET) as any;
  } catch (err: any) {
    throw new AuthenticationError("Invalid or expired refresh token", "INVALID_REFRESH_TOKEN");
  }
}

