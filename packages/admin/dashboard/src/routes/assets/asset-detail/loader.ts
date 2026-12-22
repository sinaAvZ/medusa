import { LoaderFunctionArgs } from "react-router-dom"

import { assetsQueryKeys } from "../../../hooks/api/assets"
import { sdk } from "../../../lib/client"
import { queryClient } from "../../../lib/query-client"
import { ASSET_DETAIL_FIELDS } from "./constants"

const assetDetailQuery = (id: string) => ({
  queryKey: assetsQueryKeys.detail(id, { fields: ASSET_DETAIL_FIELDS }),
  queryFn: async () =>
    sdk.admin.asset.retrieve(id, { fields: ASSET_DETAIL_FIELDS }),
})

export const assetLoader = async ({ params }: LoaderFunctionArgs) => {
  return queryClient.ensureQueryData(assetDetailQuery(params.id!))
}
