import { DeleteResponse, PaginatedResponse } from "../../common"
import { AdminAsset, AdminAssetUsage } from "./entities"

/**
 * The details of the File Module Provider that is currently configured.
 */
export interface AdminAssetActiveProvider {
  /**
   * The registered ID of the File Module Provider that is currently configured. Assets with a
   * different `provider_id` were stored by another provider, so they can't be deleted.
   */
  active_provider_id: string
}

/**
 * The asset's details.
 */
export interface AdminAssetResponse extends AdminAssetActiveProvider {
  /**
   * The asset's details.
   */
  asset: AdminAsset
}

/**
 * The details of the created assets.
 */
export interface AdminAssetCreateResponse extends AdminAssetActiveProvider {
  /**
   * The created assets, in the same order as the uploaded files.
   */
  assets: AdminAsset[]
}

/**
 * The paginated list of assets.
 */
export interface AdminAssetListResponse
  extends
    PaginatedResponse<{
      /**
       * The list of assets.
       */
      assets: AdminAsset[]
    }>,
    AdminAssetActiveProvider {}

/**
 * The details of the asset's deletion.
 */
export interface AdminAssetDeleteResponse extends DeleteResponse<"asset"> {}

/**
 * The records that an asset is linked to.
 */
export interface AdminAssetUsagesResponse {
  /**
   * The list of records that the asset is linked to.
   */
  usages: AdminAssetUsage[]
}
