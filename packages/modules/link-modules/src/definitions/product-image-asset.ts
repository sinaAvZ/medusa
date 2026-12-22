import { ModuleJoinerConfig } from "@medusajs/framework/types"
import { LINKS, Modules } from "@medusajs/framework/utils"

export const ProductImageAsset: ModuleJoinerConfig = {
  serviceName: LINKS.ProductImageAsset,
  isLink: true,
  databaseConfig: {
    tableName: "product_image_asset",
    idPrefix: "prodimgasset",
  },
  alias: [
    {
      name: ["product_image_asset", "product_image_assets"],
      entity: "LinkProductImageAsset",
    },
  ],
  primaryKeys: ["id", "product_image_id", "asset_id"],
  relationships: [
    {
      serviceName: Modules.PRODUCT,
      entity: "ProductImage",
      primaryKey: "id",
      foreignKey: "product_image_id",
      alias: "product_image",
      args: {
        methodSuffix: "ProductImages",
      },
      hasMany: true,
    },
    {
      serviceName: Modules.FILE,
      entity: "Asset",
      primaryKey: "id",
      foreignKey: "asset_id",
      alias: "asset",
      args: {
        methodSuffix: "Assets",
      },
    },
  ],
  extends: [
    {
      serviceName: Modules.PRODUCT,
      entity: "ProductImage",
      fieldAlias: {
        asset: "asset_link.asset",
      },
      relationship: {
        serviceName: LINKS.ProductImageAsset,
        primaryKey: "product_image_id",
        foreignKey: "id",
        alias: "asset_link",
      },
    },
    {
      serviceName: Modules.FILE,
      entity: "Asset",
      fieldAlias: {
        product_images: {
          path: "product_images_link.product_image",
          isList: true,
        },
      },
      relationship: {
        serviceName: LINKS.ProductImageAsset,
        primaryKey: "asset_id",
        foreignKey: "id",
        alias: "product_images_link",
        isList: true,
      },
    },
  ],
}
