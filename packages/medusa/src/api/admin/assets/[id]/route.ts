import {
  deleteAssetsWorkflow,
  updateAssetsWorkflow,
} from "@medusajs/core-flows"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { HttpTypes } from "@medusajs/framework/types"
import { getActiveProviderId, refetchAsset } from "../helpers"

/**
 * @since 2.26.0
 */
export const GET = async (
  req: AuthenticatedMedusaRequest<HttpTypes.AdminAssetParams>,
  res: MedusaResponse<HttpTypes.AdminAssetResponse>
) => {
  const asset = await refetchAsset(
    req.params.id,
    req.scope,
    req.queryConfig.fields
  )

  res.json({ asset, active_provider_id: getActiveProviderId(req.scope) })
}

/**
 * @since 2.26.0
 */
export const POST = async (
  req: AuthenticatedMedusaRequest<
    HttpTypes.AdminUpdateAsset,
    HttpTypes.AdminAssetParams
  >,
  res: MedusaResponse<HttpTypes.AdminAssetResponse>
) => {
  const { id } = req.params

  await updateAssetsWorkflow(req.scope).run({
    input: { assets: [{ ...req.validatedBody, id }] },
  })

  const asset = await refetchAsset(id, req.scope, req.queryConfig.fields)

  res.json({ asset, active_provider_id: getActiveProviderId(req.scope) })
}

/**
 * @since 2.26.0
 */
export const DELETE = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse<HttpTypes.AdminAssetDeleteResponse>
) => {
  const { id } = req.params

  await deleteAssetsWorkflow(req.scope).run({
    input: { ids: [id] },
  })

  res.json({
    id,
    object: "asset",
    deleted: true,
  })
}
