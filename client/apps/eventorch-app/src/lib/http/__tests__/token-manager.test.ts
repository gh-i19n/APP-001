import { beforeEach, describe, expect, it, vi } from "vitest";
import { bffClient } from "../bff-client";
import { tokenManager } from "../token-manager";

vi.mock("../bff-client", () => ({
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
