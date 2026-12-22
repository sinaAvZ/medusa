import { model } from "@medusajs/framework/utils"

const Asset = model
  .define("asset", {
    id: model.id({ prefix: "asset" }).primaryKey(),
    // The key of the file in the provider's storage, which `createFiles` returns as `id`.
    file_id: model.text(),
    // The registered ID of the provider that stored the file, such as `s3_s3`.
    provider_id: model.text(),
    url: model.text(),
    // A display name. Changing it doesn't rename the stored file.
    filename: model.text().searchable(),
    mime_type: model.text(),
    // The size of the file in bytes.
    size: model.number(),
    access: model.enum(["public", "private"]).default("public"),
    alt_text: model.text().searchable().translatable().nullable(),
    metadata: model.json().nullable(),
  })
  .indexes([
    {
      name: "IDX_asset_url",
      on: ["url"],
      unique: false,
      where: "deleted_at IS NULL",
    },
    {
      name: "IDX_asset_provider_id_file_id_unique",
      on: ["provider_id", "file_id"],
      unique: true,
      where: "deleted_at IS NULL",
    },
  ])

export default Asset
