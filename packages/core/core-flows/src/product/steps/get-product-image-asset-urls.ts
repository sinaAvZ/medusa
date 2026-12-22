import type { IFileModuleService } from "@medusajs/framework/types"
import {
  arrayDifference,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

/**
 * The assets to use as product images.
 *
 * @since 2.26.0
 */
export type GetProductImageAssetUrlsStepInput = {
  /**
   * The IDs of the assets.
   */
  asset_ids: string[]
}

export const getProductImageAssetUrlsStepId = "get-product-image-asset-urls"
/**
 * This step retrieves the URLs of the assets to use as product images, as an object whose
 * keys are the assets' IDs. It throws an error if an asset doesn't exist or is private.
 *
 * @since 2.26.0
 *
 * @example
 * const assetUrls = getProductImageAssetUrlsStep({
 *   asset_ids: ["asset_123"]
 * })
 */
export const getProductImageAssetUrlsStep = createStep(
  getProductImageAssetUrlsStepId,
  async (data: GetProductImageAssetUrlsStepInput, { container }) => {
    if (!data.asset_ids.length) {
      return new StepResponse<Record<string, string>>({})
    }

    const service = container.resolve<IFileModuleService>(Modules.FILE)
    const assets = await service.listAssets(
      { id: data.asset_ids },
      { select: ["id", "url", "access"], take: null }
    )

    const missingIds = arrayDifference(
      data.asset_ids,
      assets.map((asset) => asset.id)
    )

    if (missingIds.length) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Assets with ids: ${missingIds.join(", ")} were not found`
      )
    }

    const privateIds = assets
      .filter((asset) => asset.access === "private")
      .map((asset) => asset.id)

    if (privateIds.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Private assets can't be used as product images: ${privateIds.join(
          ", "
        )}`
      )
    }

    return new StepResponse<Record<string, string>>(
      Object.fromEntries(assets.map((asset) => [asset.id, asset.url]))
    )
  }
)
