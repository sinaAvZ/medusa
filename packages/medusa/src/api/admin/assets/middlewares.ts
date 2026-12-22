import {
  authorize,
  MiddlewareRoute,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { PolicyOperation } from "@medusajs/framework/utils"
import multer from "multer"
import * as QueryConfig from "./query-config"
import { Entities } from "./query-config"
import {
  AdminGetAssetParams,
  AdminGetAssetsParams,
  AdminUpdateAsset,
} from "./validators"

// The files are kept in memory, as that's how they're passed to the workflow. Browsers send filenames in
// UTF-8, and they're stored as the assets' display names, so multer's latin1 default would garble them.
const upload = multer({
  storage: multer.memoryStorage(),
  defParamCharset: "utf8",
})

export const adminAssetRoutesMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/assets/{*splat}",
    middlewares: [
      authorize([
        {
          resource: Entities.asset,
          operation: PolicyOperation.read,
        },
      ]),
    ],
  },
  {
    method: ["GET"],
    matcher: "/admin/assets",
    middlewares: [
      authorize([
        {
          resource: Entities.asset,
          operation: PolicyOperation.read,
        },
      ]),
      validateAndTransformQuery(
        AdminGetAssetsParams,
        QueryConfig.listTransformQueryConfig
      ),
    ],
  },
  {
    method: ["POST"],
    matcher: "/admin/assets",
    middlewares: [
      authorize([
        {
          resource: Entities.asset,
          operation: PolicyOperation.create,
        },
      ]),
      upload.array("files"),
      validateAndTransformQuery(
        AdminGetAssetParams,
        QueryConfig.retrieveTransformQueryConfig
      ),
    ],
  },
  {
    method: ["GET"],
    matcher: "/admin/assets/:id",
    middlewares: [
      validateAndTransformQuery(
        AdminGetAssetParams,
        QueryConfig.retrieveTransformQueryConfig
      ),
    ],
  },
  {
    method: ["POST"],
    matcher: "/admin/assets/:id",
    middlewares: [
      authorize([
        {
          resource: Entities.asset,
          operation: PolicyOperation.update,
        },
      ]),
      validateAndTransformBody(AdminUpdateAsset),
      validateAndTransformQuery(
        AdminGetAssetParams,
        QueryConfig.retrieveTransformQueryConfig
      ),
    ],
  },
  {
    method: ["DELETE"],
    matcher: "/admin/assets/:id",
    middlewares: [
      authorize([
        {
          resource: Entities.asset,
          operation: PolicyOperation.delete,
        },
      ]),
    ],
  },
]
