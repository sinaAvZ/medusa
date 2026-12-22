import { Link, MedusaModule } from "@medusajs/framework/modules-sdk"
import type { ILinkModule, MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  promiseAll,
} from "@medusajs/framework/utils"

const ASSET_LINKABLE_KEY = "asset_id"

/**
 * A record that an asset is linked to.
 *
 * @since 2.26.0
 */
export type AssetUsage = {
  /**
   * The ID of the asset.
   */
  asset_id: string
  /**
   * The service name of the link between the asset and the record.
   */
  link: string
  /**
   * The ID of the record that the asset is linked to.
   */
  entity_id: string
  /**
   * The linkable key of the record's data model.
   *
   * @example
   * product_image_id
   */
  linkable_key: string
}

/**
 * Lists the records that the specified assets are linked to, across all module links
 * that involve the File Module's `asset` data model.
 *
 * Read-only links aren't considered: they have no link table, as the reference
 * is a column in one of the modules' data models.
 *
 * @since 2.26.0
 */
export async function listAssetUsages(
  container: MedusaContainer,
  assetIds: string[]
): Promise<AssetUsage[]> {
  if (!assetIds.length) {
    return []
  }

  const link = container.resolve<Link>(ContainerRegistrationKeys.LINK)

  const usages = await promiseAll(
    MedusaModule.getAllJoinerConfigs().map(async (config) => {
      if (!config.isLink || config.isReadOnlyLink) {
        return []
      }

      const [primary, foreign] = config.relationships ?? []
      const other = [
        [primary, foreign],
        [foreign, primary],
      ].find(
        ([side]) =>
          side?.serviceName === Modules.FILE &&
          side.foreignKey === ASSET_LINKABLE_KEY
      )?.[1]

      if (!other) {
        return []
      }

      const linkService = link.getLinkModule(
        primary.serviceName,
        primary.foreignKey,
        foreign.serviceName,
        foreign.foreignKey
      ) as unknown as ILinkModule

      const rows = (await linkService.list({
        [ASSET_LINKABLE_KEY]: assetIds,
      })) as Record<string, string>[]

      return rows.map((row) => ({
        asset_id: row[ASSET_LINKABLE_KEY],
        link: config.serviceName!,
        entity_id: row[other.foreignKey],
        linkable_key: other.foreignKey,
      }))
    })
  )

  return usages.flat()
}
