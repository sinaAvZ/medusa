import type { Link } from "@medusajs/framework/modules-sdk"
import type {
  IFileModuleService,
  ILinkModule,
  LinkDefinition,
  MedusaContainer,
} from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  promiseAll,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

type ImageAssetPair = { product_image_id: string; asset_id: string }

/**
 * The products whose images should be linked to their assets.
 *
 * @since 2.26.0
 */
export type SyncProductImageAssetLinksStepInput = {
  /**
   * The IDs of the products.
   */
  product_ids: string[]
  /**
   * The IDs of the images that the products had before they were updated. The links of those
   * that no longer exist are dismissed.
   */
  previous_image_ids?: string[]
}

const toLinkDefinition = ({
  product_image_id,
  asset_id,
}: ImageAssetPair): LinkDefinition => ({
  [Modules.PRODUCT]: { product_image_id },
  [Modules.FILE]: { asset_id },
})

// If multiple assets have the same URL, the oldest is used.
async function getAssetIdsByUrl(
  container: MedusaContainer,
  urls: string[]
): Promise<Map<string, string>> {
  if (!urls.length) {
    return new Map()
  }

  const assets = await container
    .resolve<IFileModuleService>(Modules.FILE)
    .listAssets(
      { url: urls },
      {
        select: ["id", "url"],
        order: { created_at: "DESC", id: "DESC" },
        take: null,
      }
    )

  // The last entry of a URL wins, which is the oldest asset.
  return new Map(assets.map((asset) => [asset.url, asset.id]))
}

export const syncProductImageAssetLinksStepId = "sync-product-image-asset-links"
/**
 * This step links each image of the specified products to the asset that has the same URL, and
 * dismisses the links that no longer match. The assets and their files are never deleted.
 *
 * If the File Module isn't installed, the step does nothing.
 *
 * @since 2.26.0
 *
 * @example
 * syncProductImageAssetLinksStep({
 *   product_ids: ["prod_123"],
 *   previous_image_ids: ["img_123"]
 * })
 */
export const syncProductImageAssetLinksStep = createStep(
  syncProductImageAssetLinksStepId,
  async (data: SyncProductImageAssetLinksStepInput, { container }) => {
    if (!data.product_ids.length && !data.previous_image_ids?.length) {
      return new StepResponse(void 0)
    }

    const link = container.resolve<Link>(ContainerRegistrationKeys.LINK)
    // The link is only loaded when both the Product and File modules are.
    const linkService = link.getLinkModule(
      Modules.PRODUCT,
      "product_image_id",
      Modules.FILE,
      "asset_id"
    ) as unknown as ILinkModule | undefined

    if (!linkService) {
      return new StepResponse(void 0)
    }

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: images } = await query.graph({
      entity: "product_image",
      fields: ["id", "url"],
      filters: { product_id: data.product_ids },
    })

    const imageIds = [
      ...new Set([
        ...images.map((image) => image.id),
        ...(data.previous_image_ids ?? []),
      ]),
    ]

    if (!imageIds.length) {
      return new StepResponse(void 0)
    }

    const [assetIdsByUrl, currentLinks] = await promiseAll([
      getAssetIdsByUrl(container, [
        ...new Set(images.map((image) => image.url)),
      ]),
      linkService.list({ product_image_id: imageIds }) as Promise<
        ImageAssetPair[]
      >,
    ])

    const assetIdsByImageId = new Map(
      images.map((image) => [image.id, assetIdsByUrl.get(image.url)])
    )
    const linkedImageIds = new Set<string>()
    const toDismiss: LinkDefinition[] = []

    for (const currentLink of currentLinks) {
      if (
        assetIdsByImageId.get(currentLink.product_image_id) ===
        currentLink.asset_id
      ) {
        linkedImageIds.add(currentLink.product_image_id)
      } else {
        toDismiss.push(toLinkDefinition(currentLink))
      }
    }

    const toCreate = [...assetIdsByImageId].flatMap(
      ([product_image_id, asset_id]) =>
        asset_id && !linkedImageIds.has(product_image_id)
          ? [toLinkDefinition({ product_image_id, asset_id })]
          : []
    )

    // An image has at most one asset, so stale links are dismissed first.
    if (toDismiss.length) {
      await link.dismiss(toDismiss)
    }

    if (toCreate.length) {
      try {
        await link.create(toCreate)
      } catch (error) {
        // The compensation doesn't receive data when the step itself fails.
        if (toDismiss.length) {
          await link.create(toDismiss)
        }

        throw error
      }
    }

    return new StepResponse(void 0, { created: toCreate, dismissed: toDismiss })
  },
  async (changes, { container }) => {
    if (!changes) {
      return
    }

    const link = container.resolve<Link>(ContainerRegistrationKeys.LINK)

    if (changes.created.length) {
      await link.dismiss(changes.created)
    }

    if (changes.dismissed.length) {
      await link.create(changes.dismissed)
    }
  }
)
