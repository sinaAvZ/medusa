import { createAssetsWorkflow } from "@medusajs/core-flows"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
  refetchEntities,
} from "@medusajs/framework/http"
import { HttpTypes } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { getActiveProviderId } from "./helpers"

/**
 * @since 2.26.0
 */
export const GET = async (
  req: AuthenticatedMedusaRequest<HttpTypes.AdminAssetListParams>,
  res: MedusaResponse<HttpTypes.AdminAssetListResponse>
) => {
  const { data: assets, metadata } = await refetchEntities({
    entity: "asset",
    idOrFilter: req.filterableFields,
    scope: req.scope,
    fields: req.queryConfig.fields,
    pagination: req.queryConfig.pagination,
    withDeleted: req.queryConfig.withDeleted,
  })

  res.json({
    assets,
    count: metadata.count,
    offset: metadata.skip,
    limit: metadata.take,
    active_provider_id: getActiveProviderId(req.scope),
  })
}

/**
 * @since 2.26.0
 */
export const POST = async (
  req: AuthenticatedMedusaRequest<
    HttpTypes.AdminUploadFile,
    HttpTypes.AdminAssetParams
  >,
  res: MedusaResponse<HttpTypes.AdminAssetCreateResponse>
) => {
  const files = req.files as Express.Multer.File[]

  if (!files?.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "No files were uploaded"
    )
  }

  const { result } = await createAssetsWorkflow(req.scope).run({
    input: {
      assets: files.map((file) => ({
        filename: file.originalname,
        mime_type: file.mimetype,
        content: file.buffer.toString("base64"),
        access: "public",
      })),
    },
  })

  const ids = result.map((asset) => asset.id)
  const { data } = await refetchEntities({
    entity: "asset",
    idOrFilter: { id: ids },
    scope: req.scope,
    // The ID is needed to restore the order of the uploaded files.
    fields: [...new Set([...req.queryConfig.fields, "id"])],
  })
  const assetsById = new Map(data.map((asset) => [asset.id, asset]))

  res.status(200).json({
    assets: ids.map((id) => assetsById.get(id)),
    active_provider_id: getActiveProviderId(req.scope),
  })
}
