import { FileAccessPermission } from "../../../file"

/**
 * The asset's details. An asset is the record of a file stored through the File Module.
 */
export interface AdminAsset {
  /**
   * The asset's ID.
   */
  id: string
  /**
   * The key of the file in the File Module Provider's storage.
   */
  file_id: string
  /**
   * The registered ID of the File Module Provider that stored the file. If it's different from the
   * response's `active_provider_id`, the asset can't be deleted.
   *
   * @example
   * s3_s3
   */
  provider_id: string
  /**
   * The URL of the file.
   */
  url: string
  /**
   * The display name of the file.
   */
  filename: string
  /**
   * The mimetype of the file.
   *
   * @example
   * image/png
   */
  mime_type: string
  /**
   * The size of the file in bytes.
   */
  size: number
  /**
   * The access level of the file.
   */
  access: FileAccessPermission
  /**
   * The alternative text that describes the file.
   */
  alt_text: string | null
  /**
   * Key-value pairs of custom data.
   */
  metadata: Record<string, unknown> | null
  /**
   * The date the asset was created.
   */
  created_at: string
  /**
   * The date the asset was updated.
   */
  updated_at: string
}

/**
 * The details of a record that an asset is linked to.
 */
export interface AdminAssetUsage {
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
