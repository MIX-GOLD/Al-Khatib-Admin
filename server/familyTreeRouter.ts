import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { validateFamilyTree } from "@shared/familyValidation";
import {
  getFamilyTreeState,
  initializeFamilyTree,
  publishFamilyTreeDraft,
  saveFamilyTreeDraft,
} from "./familyTreeDb";
import { adminProcedure, router } from "./_core/trpc";

function conflictError(): TRPCError {
  return new TRPCError({
    code: "CONFLICT",
    message: "تغيرت المسودة في جلسة أخرى. حدّث الصفحة قبل المتابعة.",
  });
}

export const familyTreeRouter = router({
  getState: adminProcedure.query(async () => getFamilyTreeState()),

  initializeFromCurrentSite: adminProcedure.mutation(async ({ ctx }) =>
    initializeFamilyTree(ctx.user.openId),
  ),

  saveDraft: adminProcedure
    .input(z.object({
      expectedVersion: z.number().int().min(1),
      document: z.unknown(),
    }))
    .mutation(async ({ ctx, input }) => {
      const validation = validateFamilyTree(input.document);
      if (validation.ok === false) {
        throw new TRPCError({ code: "BAD_REQUEST", message: validation.error });
      }
      const state = await saveFamilyTreeDraft(
        validation.document,
        input.expectedVersion,
        ctx.user.openId,
      );
      if (!state) throw conflictError();
      return state;
    }),

  publish: adminProcedure
    .input(z.object({ expectedVersion: z.number().int().min(1) }))
    .mutation(async ({ input }) => {
      const state = await publishFamilyTreeDraft(input.expectedVersion);
      if (!state) throw conflictError();
      return state;
    }),
});
