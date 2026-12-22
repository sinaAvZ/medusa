import { HttpTypes } from "@medusajs/types"
import { assetsQueryKeys } from "../../../../hooks/api/assets"
import { sdk } from "../../../../lib/client"
import { queryClient } from "../../../../lib/query-client"
import { usePermissions } from "../../../../providers/permissions-provider"

export type UploadedProductMedia = {
  url: string
  /**
   * Set when the file was uploaded as an asset.
   */
  asset_id?: string
}

/**
 * Returns a function that uploads files to use as product images. The results
 * are in the same order as the files.
 */
export const useUploadProductMedia = () => {
  const { hasAllPermissions } = usePermissions()

  // Roles created before the `asset` resource existed can have `file:create` only. They fall back to
  // untracked uploads, so they don't lose the ability to add product images. Setting an image's
  // `asset_id` requires `asset:read`.
  const canUseAssets = hasAllPermissions(["asset:create", "asset:read"])

  return async (files: File[]): Promise<UploadedProductMedia[]> => {
    if (!canUseAssets) {
      const { files: uploads } = await sdk.admin.upload.create({ files })
      return uploads.map(({ url }) => ({ url }))
    }

    const { assets } = await sdk.admin.asset.create({ files })
    queryClient.invalidateQueries({ queryKey: assetsQueryKeys.lists() })

    return assets.map(({ id, url }) => ({ url, asset_id: id }))
  }
}

/**
 * Builds the product image payload of newly uploaded media.
 */
export const toNewProductImage = ({
  url,
  asset_id,
}: UploadedProductMedia): NonNullable<
  HttpTypes.AdminCreateProduct["images"]
>[number] => {
  return asset_id ? { asset_id } : { url }
}
