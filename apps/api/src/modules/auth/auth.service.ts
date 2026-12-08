/**
 * auth.service.ts — Authentication Business Logic Layer
 *
 * Implements:
 * - Login (bcrypt verification + JWT generation)
 * - Refresh Token Rotation (Redis allowlist)
 * - Logout (Redis denylist)
 * - Current User Profile retrieval
 */

import bcrypt from "bcryptjs";
import { getDbPool } from "../../database/connection";
import { AuthenticationError, ForbiddenError, NotFoundError } from "../../core/errors/app.error";
import {
  generateAccessToken,
  generateRefreshToken,
  storeRefreshTokenInAllowlist,
  validateAndConsumeRefreshToken,
  addTokenToDenylist,
  verifyRefreshToken,
  verifyAccessToken,
} from "../../core/utils/jwt.utils";

export class AuthService {
  /**
   * Authenticates user, verifies password, and issues access & refresh tokens.
   */
  async login(email: string, passwordPlain: string) {
    const pool = await getDbPool();

    // Query across users joined with tenant (enable auth bypass to look up credentials across tenants)
    const request = pool.request();
    request.input("Email", email);
    const result = await request.query(`
      EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

      SELECT 
        u.Id AS UserId,
        u.TenantId,
        u.Email,
        u.PasswordHash,
        u.FullName,
        u.Role,
        u.IsActive AS UserActive,
        t.Name AS TenantName,
        t.IsActive AS TenantActive
      FROM dbo.Users u
      INNER JOIN dbo.Tenants t ON u.TenantId = t.Id
      WHERE u.Email = @Email;

      EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
    `);

    if (result.recordset.length === 0) {
      throw new AuthenticationError("Invalid email or password", "INVALID_CREDENTIALS");
    }

    const user = result.recordset[0];

    // Check account status
    if (!user.UserActive) {
      throw new ForbiddenError("User account is deactivated", "ACCOUNT_DISABLED");
    }
    if (!user.TenantActive) {
      throw new ForbiddenError("Tenant account is suspended", "TENANT_SUSPENDED");
    }

    // Verify bcrypt password hash
    const isPasswordValid = await bcrypt.compare(passwordPlain, user.PasswordHash);
    if (!isPasswordValid) {
      throw new AuthenticationError("Invalid email or password", "INVALID_CREDENTIALS");
    }

    // Update LastLoginAt
    await pool
      .request()
      .input("UserId", user.UserId)
      .query("UPDATE dbo.Users SET LastLoginAt = SYSUTCDATETIME() WHERE Id = @UserId");

    // Generate Tokens
    const { token: accessToken, jti } = generateAccessToken({
      userId: user.UserId,
      tenantId: user.TenantId,
      role: user.Role,
      email: user.Email,
    });

    const { refreshToken, tokenId } = generateRefreshToken(user.UserId, user.TenantId);
    await storeRefreshTokenInAllowlist(user.UserId, tokenId);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.UserId,
        email: user.Email,
        fullName: user.FullName,
        role: user.Role,
        tenantId: user.TenantId,
        tenantName: user.TenantName,
      },
    };
  }

  /**
   * Validates refresh token from Redis allowlist and rotates with a new token pair.
   */
  async refresh(refreshToken: string) {
    const decoded = verifyRefreshToken(refreshToken);

    // Validate and consume from Redis (Rotation pattern)
    const isValid = await validateAndConsumeRefreshToken(decoded.userId, decoded.tokenId);
    if (!isValid) {
      throw new AuthenticationError("Refresh token has expired or has been revoked", "INVALID_REFRESH_TOKEN");
    }

    // Fetch user details for fresh token issuance with TenantContext
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", decoded.tenantId);
    req.input("UserId", decoded.userId);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT u.Id, u.TenantId, u.Email, u.Role, u.IsActive AS UserActive, t.IsActive AS TenantActive
      FROM dbo.Users u
      INNER JOIN dbo.Tenants t ON u.TenantId = t.Id
      WHERE u.Id = @UserId;
    `);

    if (result.recordset.length === 0 || !result.recordset[0].UserActive || !result.recordset[0].TenantActive) {
      throw new ForbiddenError("Account is no longer active", "ACCOUNT_DISABLED");
    }

    const user = result.recordset[0];

    const { token: newAccessToken } = generateAccessToken({
      userId: user.Id,
      tenantId: user.TenantId,
      role: user.Role,
      email: user.Email,
    });

    const { refreshToken: newRefreshToken, tokenId: newTokenId } = generateRefreshToken(user.Id, user.TenantId);
    await storeRefreshTokenInAllowlist(user.Id, newTokenId);

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  }

  /**
   * Logs out user: adds current access token to denylist and revokes refresh token.
   */
  async logout(accessToken?: string, refreshToken?: string) {
    if (accessToken) {
      try {
        const decoded = verifyAccessToken(accessToken);
        if (decoded.jti) {
          await addTokenToDenylist(decoded.jti);
        }
      } catch {
        // Ignore token errors during logout cleanup
      }
    }

    if (refreshToken) {
      try {
        const decoded = verifyRefreshToken(refreshToken);
        await validateAndConsumeRefreshToken(decoded.userId, decoded.tokenId);
      } catch {
        // Ignore token errors during logout cleanup
      }
    }
  }

  /**
   * Retrieves authenticated user's current profile from database.
   */
  async getProfile(userId: string, tenantId: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("UserId", userId);
    req.input("TenantId", tenantId);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT 
        u.Id,
        u.TenantId,
        u.Email,
        u.FullName,
        u.Role,
        u.IsActive,
        u.LastLoginAt,
        u.CreatedAt,
        t.Name AS TenantName,
        t.SubscriptionTier
      FROM dbo.Users u
      INNER JOIN dbo.Tenants t ON u.TenantId = t.Id
      WHERE u.Id = @UserId AND u.TenantId = @TenantId;
    `);

    if (result.recordset.length === 0) {
      throw new NotFoundError("User profile not found", "USER_NOT_FOUND");
    }

    const row = result.recordset[0];
    return {
      id: row.Id,
      userId: row.Id,
      tenantId: row.TenantId,
      email: row.Email,
      fullName: row.FullName,
      role: row.Role,
      isActive: row.IsActive,
      lastLoginAt: row.LastLoginAt,
      tenantName: row.TenantName,
      subscriptionTier: row.SubscriptionTier,
    };
  }
}

export const authService = new AuthService();
