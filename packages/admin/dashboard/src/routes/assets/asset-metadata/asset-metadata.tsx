import { useParams } from "react-router-dom"
import { MetadataForm } from "../../../components/forms/metadata-form/metadata-form"
import { useAsset, useUpdateAsset } from "../../../hooks/api/assets"
import { ASSET_DETAIL_FIELDS } from "../asset-detail/constants"

export const AssetMetadata = () => {
  const { id } = useParams()

  const { asset, isPending, isError, error } = useAsset(id!, {
    fields: ASSET_DETAIL_FIELDS,
  })

  const { mutateAsync, isPending: isMutating } = useUpdateAsset(id!)

  if (isError) {
    throw error
  }

  return (
    <MetadataForm
      metadata={asset?.metadata}
      hook={mutateAsync}
      isPending={isPending}
      isMutating={isMutating}
    />
  )
}
