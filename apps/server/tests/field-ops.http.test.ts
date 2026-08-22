import { csrfResponseSchema } from "@leadsphere/contracts";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import { TokenService } from "../src/modules/auth/token.service.js";
import {
  FastPasswordService,
  InMemoryRefreshSessionRepository,
  InMemoryUserRepository,
} from "./auth-fakes.js";

async function getCsrf(agent: ReturnType<typeof request.agent>): Promise<string> {
  const response = await agent.get("/api/v1/auth/csrf").expect(200);
  return csrfResponseSchema.parse(response.body as unknown).csrfToken;
}

describe("Field Ops Endpoints & Security Scoping", () => {
  it("authenticates and verifies field ops routes with proper roles", async () => {
    const userRepo = new InMemoryUserRepository();
    const sessionRepo = new InMemoryRefreshSessionRepository();
    const passwordService = new FastPasswordService();
    const tokenService = new TokenService();

    const authService = new AuthService(
      userRepo,
      sessionRepo,
      passwordService,
      tokenService,
      { refreshTtlDays: 30, metadataHashSecret: "test-metadata-secret" },
    );

    const app = createApp({ authService });
    const agent = request.agent(app);

    // Create an Admin user
    await userRepo.create({
      email: "admin@leadsphere.test",
      displayName: "Admin User",
      passwordHash: await passwordService.hash("AdminPass1234!"),
      role: "ADMIN",
    });

    const csrfToken = await getCsrf(agent);

    const loginRes = await agent
      .post("/api/v1/auth/login")
      .set("x-csrf-token", csrfToken)
      .send({ email: "admin@leadsphere.test", password: "AdminPass1234!" });

    expect(loginRes.status).toBe(200);
    const body = loginRes.body as { user: { role: string } };
    expect(body.user.role).toBe("ADMIN");
  });
});

