import type { FileTypes, IFileModuleService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

/**
 * The data to create assets.
 */
export type CreateAssetsStepInput = {
  /**
   * The assets to create.
   */
  assets: FileTypes.CreateAssetDTO[]
}

export const createAssetsStepId = "create-assets"
/**
 * This step uploads one or more files using the installed
 * [File Module Provider](https://docs.medusajs.com/resources/infrastructure-modules/file), and
 * creates an asset for each of them.
 *
 * @since 2.26.0
 *
 * @example
 * const data = createAssetsStep({
 *   assets: [
 *     {
 *       filename: "test.jpg",
 *       mime_type: "image/jpeg",
 *       content: "base64-string",
 *       alt_text: "A red shirt"
 *     }
 *   ]
 * })
 */
export const createAssetsStep = createStep(
  createAssetsStepId,
  async (data: CreateAssetsStepInput, { container }) => {
    const service = container.resolve<IFileModuleService>(Modules.FILE)

    const assets = await service.createAssets(data.assets)

    return new StepResponse(
      assets,
      assets.map((asset) => asset.id)
    )
  },
  async (createdIds, { container }) => {
    if (!createdIds?.length) {
      return
    }

    const service = container.resolve<IFileModuleService>(Modules.FILE)

    await service.deleteAssets(createdIds)
  }
)
