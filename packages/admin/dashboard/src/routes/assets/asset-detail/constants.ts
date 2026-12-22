import { HttpTypes } from "@medusajs/types"

// Every field has a modifier, so they're added to the default fields instead of replacing them.
export const ASSET_DETAIL_FIELDS =
  "*product_images,+product_images.product.id,+product_images.product.title,+product_images.product.thumbnail"

export type AssetWithProductImages = HttpTypes.AdminAsset & {
  /**
   * Missing for users that can't read products.
   */
  product_images?:
    | (
        | (Pick<HttpTypes.AdminProductImage, "id"> & {
            product?: Pick<
              HttpTypes.AdminProduct,
              "id" | "title" | "thumbnail"
            > | null
          })
        | null
      )[]
    | null
}
