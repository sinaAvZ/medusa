import { refetchEntity } from "@medusajs/framework/http"
import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"

export const getActiveProviderId = (scope: MedusaContainer): string =>
  scope.resolve(Modules.FILE).getActiveProviderId()

/**
 * Retrieves an asset, or throws if it doesn't exist.
 */
export const refetchAsset = async (
  id: string,
  scope: MedusaContainer,
  fields: string[]
) => {
  const asset = await refetchEntity({
    entity: "asset",
    idOrFilter: id,
    scope,
    fields,
  })

  if (!asset) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Asset with id: ${id} was not found`
    )
  }

  return asset
}
