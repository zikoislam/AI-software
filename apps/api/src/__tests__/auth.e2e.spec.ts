import request from "supertest";
import { app } from "../app";

describe("Phase 13: E2E Auth Flow & Token Invalidation", () => {
  let accessToken: string;
  let refreshTokenCookie: string;

  it("1. Successful Login should return Access Token and set Refresh Token cookie", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "owner@demo.fcommerce.local",
        password: "Password123!",
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();

    accessToken = res.body.data.accessToken;

    const cookies = res.headers["set-cookie"];
    expect(cookies).toBeDefined();
    const refreshCookie = (cookies as unknown as string[]).find((c: string) => c.startsWith("refreshToken="));
    expect(refreshCookie).toBeDefined();
    refreshTokenCookie = refreshCookie!.split(";")[0];
  });

  it("2. Access Protected Route (/auth/me) with Access Token", async () => {
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.Email || res.body.data.user.email).toBe("owner@demo.fcommerce.local");
  });

  it("3. Rotate Tokens via /auth/refresh with HttpOnly Cookie", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", [refreshTokenCookie]);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();

    // Update tokens for subsequent tests
    accessToken = res.body.data.accessToken;
    const cookies = res.headers["set-cookie"];
    if (cookies) {
      const refreshCookie = (cookies as unknown as string[]).find((c: string) => c.startsWith("refreshToken="));
      if (refreshCookie) {
        refreshTokenCookie = refreshCookie.split(";")[0];
      }
    }
  });

  it("4. Logout should invalidate tokens", async () => {
    const res = await request(app)
      .post("/api/v1/auth/logout")
      .set("Authorization", `Bearer ${accessToken}`)
      .set("Cookie", [refreshTokenCookie]);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("5. Reusing Invalidated Refresh Token should fail with 401 UNAUTHORIZED", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", [refreshTokenCookie]);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});
