import { PricingTypes, ProductTypes } from "../../bundles"

/**
 * The details of the variant to create.
 */
export type CreateProductVariantWorkflowInputDTO =
  ProductTypes.CreateProductVariantDTO & {
    /**
     * The variant's prices.
     */
    prices?: PricingTypes.CreateMoneyAmountDTO[]
  }

/**
 * The details of the variant to update.
 */
export type UpdateProductVariantWorkflowInputDTO =
  ProductTypes.UpsertProductVariantDTO & {
    /**
     * The variant's prices.
     */
    prices?: PricingTypes.UpsertMoneyAmountDTO[]
  }

/**
 * The details of the product image to create or update. Either `url` or `asset_id` is required
 * to create an image.
 */
export type ProductImageWorkflowInputDTO =
  ProductTypes.UpsertProductImageDTO & {
    /**
     * The ID of the File Module's asset to use as the image. The image's URL is set to
     * the asset's URL, and `url` is ignored. The asset must be public.
     *
     * @since 2.26.0
     */
    asset_id?: string
  }

/**
 * The details of the product to create.
 */
export type CreateProductWorkflowInputDTO = Omit<
  ProductTypes.CreateProductDTO,
  "variants" | "images"
> & {
  /**
   * The product's images.
   */
  images?: ProductImageWorkflowInputDTO[]
  /**
   * The sales channels that the product is available in.
   */
  sales_channels?: { id: string }[]
  /**
   * The product's shipping profile.
   */
  shipping_profile_id?: string
  /**
   * The product's variants.
   */
  variants?: CreateProductVariantWorkflowInputDTO[]
}

export type UpdateProductWorkflowInputDTO = Omit<
  ProductTypes.UpsertProductDTO,
  "images"
> & {
  /**
   * The images to set. This replaces the product's full list of images.
   */
  images?: ProductImageWorkflowInputDTO[]
  sales_channels?: { id: string }[]
  shipping_profile_id?: string | null
}
