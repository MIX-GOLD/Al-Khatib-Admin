import { describe, expect, it } from "vitest";
import { SEED_FAMILY_TREE } from "../shared/data/seedFamily";
import { familyTreeRouter } from "./familyTreeRouter";
import type { TrpcContext } from "./_core/context";

function contextWithRole(role: "user" | "admin" | null): TrpcContext {
  const user: TrpcContext["user"] = role === null ? null : {
    id: 1,
    openId: "family-tree-test-user",
    name: "اختبار",
    email: "test@example.com",
    loginMethod: "manus",
    teamRole: null,
    role,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("family tree admin authorization", () => {
  it("rejects unauthenticated reads", async () => {
    const caller = familyTreeRouter.createCaller(contextWithRole(null));
    await expect(caller.getState()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects every tree-management operation for a regular user", async () => {
    const caller = familyTreeRouter.createCaller(contextWithRole("user"));

    await expect(caller.getState()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.initializeFromCurrentSite()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.saveDraft({ expectedVersion: 1, document: SEED_FAMILY_TREE }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.publish({ expectedVersion: 1 }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
