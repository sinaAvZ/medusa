export enum Entities {
  asset = "asset",
}

export const defaultAdminAssetFields = [
  "id",
  "file_id",
  "provider_id",
  "url",
  "filename",
  "mime_type",
  "size",
  "access",
  "alt_text",
  "metadata",
  "created_at",
  "updated_at",
]

export const retrieveTransformQueryConfig = {
  defaults: defaultAdminAssetFields,
  isList: false,
  entity: Entities.asset,
}

export const listTransformQueryConfig = {
  defaults: defaultAdminAssetFields,
  defaultLimit: 20,
  isList: true,
  entity: Entities.asset,
}
