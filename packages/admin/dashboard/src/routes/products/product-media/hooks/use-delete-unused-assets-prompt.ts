import { HttpTypes } from "@medusajs/types"
import { toast, usePrompt } from "@medusajs/ui"
import { useRef } from "react"
import { useTranslation } from "react-i18next"
import { useDeleteAssetLazy } from "../../../../hooks/api/assets"
import { sdk } from "../../../../lib/client"
import { usePermissions } from "../../../../providers/permissions-provider"

type ImageAsset = Pick<HttpTypes.AdminAsset, "id" | "provider_id">

/**
 * Finds the assets that nothing uses anymore and that can be deleted, which
 * excludes the ones stored by a previously configured provider.
 */
const listDeletableAssets = async (
  assets: ImageAsset[]
): Promise<ImageAsset[]> => {
  const isUnused = await Promise.all(
    assets.map(async ({ id }) => {
      const { usages } = await sdk.admin.asset.listUsages(id)
      return !usages.length
    })
  )
  const unused = assets.filter((_, index) => isUnused[index])

  if (!unused.length) {
    return []
  }

  const { active_provider_id } = await sdk.admin.asset.retrieve(unused[0].id, {
    fields: "id",
  })

  return unused.filter((asset) => asset.provider_id === active_provider_id)
}

/**
 * Returns a function that offers to delete the files of images that were
 * removed from a product, if nothing else uses them. Call it after the product
 * is updated, with the removed images as they were before the update.
 */
export const useDeleteUnusedAssetsPrompt = () => {
  const { t } = useTranslation()
  const prompt = usePrompt()
  const { hasAllPermissions } = usePermissions()
  const { mutateAsync: deleteAsset } = useDeleteAssetLazy()
  const queue = useRef<Promise<void>>(Promise.resolve())

  const canDeleteAssets = hasAllPermissions(["asset:read", "asset:delete"])

  const promptAndDelete = async (assets: ImageAsset[]) => {
    let deletable: ImageAsset[] = []

    try {
      deletable = await listDeletableAssets(assets)
    } catch (error) {
      // The product is already updated and the files stay in storage, so there's nothing for the user to fix.
      console.error("Failed to check for unused product files", error)
    }

    if (!deletable.length) {
      return
    }

    const confirmed = await prompt({
      title: t("products.media.deleteUnusedFiles.title"),
      description: t("products.media.deleteUnusedFiles.description", {
        count: deletable.length,
      }),
      confirmText: t("actions.delete"),
      cancelText: t("actions.cancel"),
    })

    if (!confirmed) {
      return
    }

    let deletedCount = 0

    for (const { id } of deletable) {
      try {
        await deleteAsset(id)
        deletedCount++
      } catch (error) {
        toast.error((error as Error).message)
      }
    }

    if (deletedCount) {
      toast.success(
        t("products.media.deleteUnusedFiles.successToast", {
          count: deletedCount,
        })
      )
    }
  }

  return (removedImages: HttpTypes.AdminProductImage[]): Promise<void> => {
    const assets = removedImages.flatMap<ImageAsset>(
      ({ asset }) => asset ?? []
    )
    const uniqueAssets = [
      ...new Map(assets.map((asset) => [asset.id, asset])).values(),
    ]

    if (!canDeleteAssets || !uniqueAssets.length) {
      return Promise.resolve()
    }

    // `usePrompt` returns the open prompt's answer to a second call, so overlapping calls would delete
    // files the user wasn't asked about. Run them one at a time.
    queue.current = queue.current.then(() => promptAndDelete(uniqueAssets))

    return queue.current
  }
}
