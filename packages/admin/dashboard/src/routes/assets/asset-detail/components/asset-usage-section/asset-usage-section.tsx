import { TriangleRightMini } from "@medusajs/icons"
import { Container, Heading, Text } from "@medusajs/ui"
import { useTranslation } from "react-i18next"
import { Link } from "react-router-dom"

import { Skeleton } from "../../../../../components/common/skeleton"
import { Thumbnail } from "../../../../../components/common/thumbnail"
import { useAssetUsages } from "../../../../../hooks/api/assets"
import { AssetWithProductImages } from "../../constants"

type AssetUsageSectionProps = {
  asset: AssetWithProductImages
}

export const AssetUsageSection = ({ asset }: AssetUsageSectionProps) => {
  const { t } = useTranslation()
  const { usages, isError, error } = useAssetUsages(asset.id)

  if (isError && !usages) {
    throw error
  }

  const productImages = (asset.product_images ?? []).flatMap((image) => {
    return image?.product ? [{ id: image.id, product: image.product }] : []
  })
  const products = [
    ...new Map(
      productImages.map(({ product }) => [product.id, product])
    ).values(),
  ]

  // Includes product images whose product couldn't be loaded, such as when the user can't read products.
  const productImageIds = new Set(productImages.map(({ id }) => id))
  const otherUsages = usages?.filter(
    ({ entity_id }) => !productImageIds.has(entity_id)
  )

  const isEmpty = !products.length && otherUsages?.length === 0

  return (
    <Container className="p-0">
      <div className="px-6 py-4">
        <Heading level="h2">{t("assets.usedBy.header")}</Heading>
      </div>
      {isEmpty ? (
        <Text size="small" className="text-ui-fg-subtle px-6 pb-4">
          {t("assets.usedBy.empty")}
        </Text>
      ) : (
        <div className="txt-small flex flex-col gap-2 px-2 pb-2">
          {products.map((product) => (
            <Link
              key={product.id}
              to={`/products/${product.id}`}
              className="focus-within:shadow-borders-interactive-with-focus [&:hover>div]:bg-ui-bg-component-hover rounded-md outline-hidden"
            >
              <div className="bg-ui-bg-component shadow-elevation-card-rest flex items-center gap-3 rounded-md px-4 py-2 transition-colors">
                <Thumbnail src={product.thumbnail} />
                <span className="text-ui-fg-base flex-1 truncate font-medium">
                  {product.title}
                </span>
                <TriangleRightMini className="text-ui-fg-muted rtl:rotate-180" />
              </div>
            </Link>
          ))}
          {otherUsages?.map(({ link, entity_id }) => (
            <div
              key={`${link}-${entity_id}`}
              className="bg-ui-bg-component shadow-elevation-card-rest flex flex-col rounded-md px-4 py-2"
            >
              <span className="text-ui-fg-base truncate">{link}</span>
              <span className="text-ui-fg-subtle truncate">{entity_id}</span>
            </div>
          ))}
          {!usages && <Skeleton className="h-12 w-full rounded-md" />}
        </div>
      )}
    </Container>
  )
}
