import { bffClient } from "@/infrastructure/http/bff-client";
import { tokenManager } from "@/infrastructure/http/token-manager";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/infrastructure/http/bff-client", () => ({
  bffClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe("TokenManager", () => {
  beforeEach(() => {
    tokenManager.invalidate();
    vi.clearAllMocks();
  });

  it("coalesces concurrent refresh requests", async () => {
    vi.mocked(bffClient.post).mockResolvedValue({
      accessToken: "rotated-access-token",
      expiresAt: Math.floor(Date.now() / 1000) + 300,
    });

    const [first, second] = await Promise.all([
      tokenManager.refreshAccessToken(),
      tokenManager.refreshAccessToken(),
    ]);

    expect(first).toBe("rotated-access-token");
    expect(second).toBe("rotated-access-token");
    expect(bffClient.post).toHaveBeenCalledTimes(1);
    expect(bffClient.post).toHaveBeenCalledWith("auth/refresh");
  });
});
