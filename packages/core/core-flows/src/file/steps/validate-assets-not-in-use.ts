import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { listAssetUsages } from "../utils"

/**
 * The IDs of the assets to validate.
 */
export type ValidateAssetsNotInUseStepInput = string[]

export const validateAssetsNotInUseStepId = "validate-assets-not-in-use"
/**
 * This step validates that no records are linked to the specified assets. If any asset is
 * in use, the step throws an error.
 *
 * All module links that involve the File Module's `asset` data model are checked, including
 * custom ones, except for read-only links.
 *
 * @since 2.26.0
 *
 * @example
 * const data = validateAssetsNotInUseStep(["asset_123"])
 */
export const validateAssetsNotInUseStep = createStep(
  validateAssetsNotInUseStepId,
  async (ids: ValidateAssetsNotInUseStepInput, { container }) => {
    const usages = await listAssetUsages(container, ids)

    if (usages.length) {
      const counts = new Map<string, number>()
      for (const { asset_id } of usages) {
        counts.set(asset_id, (counts.get(asset_id) ?? 0) + 1)
      }

      const details = [...counts]
        .map(([id, count]) => `${id} (${count} link${count > 1 ? "s" : ""})`)
        .join(", ")

      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `The following assets are in use and can't be deleted: ${details}`
      )
    }

    return new StepResponse(void 0)
  }
)
