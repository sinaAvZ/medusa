import { listAssetUsages } from "@medusajs/core-flows"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { HttpTypes } from "@medusajs/framework/types"
import { refetchAsset } from "../../helpers"

/**
 * @since 2.26.0
 */
export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse<HttpTypes.AdminAssetUsagesResponse>
) => {
  const { id } = req.params

  await refetchAsset(id, req.scope, ["id"])

  const usages = await listAssetUsages(req.scope, [id])

  res.json({ usages })
}
