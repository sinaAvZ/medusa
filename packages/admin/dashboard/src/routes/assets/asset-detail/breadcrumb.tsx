import { HttpTypes } from "@medusajs/types"
import { UIMatch } from "react-router-dom"
import { useAsset } from "../../../hooks/api/assets"
import { ASSET_DETAIL_FIELDS } from "./constants"

type AssetDetailBreadcrumbProps = UIMatch<HttpTypes.AdminAssetResponse>

export const AssetDetailBreadcrumb = (props: AssetDetailBreadcrumbProps) => {
  const { id } = props.params || {}

  const { asset } = useAsset(
    id!,
    { fields: ASSET_DETAIL_FIELDS },
    {
      initialData: props.loaderData,
      enabled: Boolean(id),
    }
  )

  if (!asset) {
    return null
  }

  return <span>{asset.filename}</span>
}

export const seo = (match: UIMatch<HttpTypes.AdminAssetResponse>) => ({
  title: match.loaderData?.asset?.filename,
})
