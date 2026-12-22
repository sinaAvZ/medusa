import type { IFileModuleService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

/**
 * The IDs of the assets to delete.
 */
export type DeleteAssetsStepInput = string[]

export const deleteAssetsStepId = "delete-assets"
/**
 * This step deletes one or more assets and their files from storage. It can't be undone, so
 * it doesn't have a compensation function and must be the last step in a workflow.
 *
 * The step doesn't check whether the assets are in use. Use `validateAssetsNotInUseStep` before it.
 *
 * @since 2.26.0
 *
 * @example
 * const data = deleteAssetsStep(["asset_123"])
 */
export const deleteAssetsStep = createStep(
  { name: deleteAssetsStepId, noCompensation: true },
  async (ids: DeleteAssetsStepInput, { container }) => {
    const service = container.resolve<IFileModuleService>(Modules.FILE)

    await service.deleteAssets(ids)

    return new StepResponse(void 0)
  }
)
