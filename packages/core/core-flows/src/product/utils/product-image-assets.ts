import type {
  ProductImageWorkflowInputDTO,
  ProductTypes,
} from "@medusajs/framework/types"

type ProductWithImages = { images?: ProductImageWorkflowInputDTO[] }

export function getImageAssetIds(products: ProductWithImages[]): string[] {
  const assetIds = products.flatMap((product) =>
    (product.images ?? []).flatMap((image) => image.asset_id ?? [])
  )

  return [...new Set(assetIds)]
}

/**
 * The Product Module only knows image URLs, so images passed as assets are replaced by the assets' URLs.
 */
export function replaceImageAssets<T extends ProductWithImages>(
  product: T,
  assetUrls: Record<string, string>
): Omit<T, "images"> & { images?: ProductTypes.UpsertProductImageDTO[] } {
  const { images, ...rest } = product

  if (!images) {
    return product
  }

  return {
    ...rest,
    images: images.map(({ asset_id, ...image }) =>
      asset_id ? { ...image, url: assetUrls[asset_id] } : image
    ),
  }
}
