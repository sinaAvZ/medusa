import { Link, PencilSquare, Trash } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { toast } from "@medusajs/ui"
import copy from "copy-to-clipboard"
import { useTranslation } from "react-i18next"

import {
  ActionGroup,
  ActionMenu,
} from "../../../../components/common/action-menu"
import { useResourcePermissions } from "../../../../hooks/use-resource-permissions"
import { useDeleteAssetAction } from "../hooks/use-delete-asset-action"
import { isStoredByAnotherProvider } from "../utils"

type AssetActionMenuProps = {
  asset: HttpTypes.AdminAsset
  activeProviderId: string
  editTo: string
  onDeleted?: () => void
}

export const AssetActionMenu = ({
  asset,
  activeProviderId,
  editTo,
  onDeleted,
}: AssetActionMenuProps) => {
  const { t } = useTranslation()
  const { canUpdate, canDelete } = useResourcePermissions("asset")
  const handleDelete = useDeleteAssetAction({ asset, onDeleted })

  const handleCopyUrl = () => {
    copy(asset.url)
    toast.success(t("assets.copyUrl.successToast"))
  }

  const groups: ActionGroup[] = [
    {
      actions: [
        ...(canUpdate
          ? [
              {
                icon: <PencilSquare />,
                label: t("actions.edit"),
                to: editTo,
              },
            ]
          : []),
        {
          icon: <Link />,
          label: t("assets.copyUrl.action"),
          onClick: handleCopyUrl,
        },
      ],
    },
    ...(canDelete
      ? [
          {
            actions: [
              {
                icon: <Trash />,
                label: t("actions.delete"),
                onClick: handleDelete,
                disabled: isStoredByAnotherProvider(asset, activeProviderId),
                disabledTooltip: t("assets.otherProvider.deleteTooltip", {
                  provider: asset.provider_id,
                }),
              },
            ],
          },
        ]
      : []),
  ]

  return <ActionMenu groups={groups} />
}
