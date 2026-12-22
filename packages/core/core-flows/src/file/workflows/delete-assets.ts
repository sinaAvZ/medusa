import { createWorkflow, WorkflowData } from "@medusajs/framework/workflows-sdk"
import { deleteAssetsStep, validateAssetsNotInUseStep } from "../steps"

/**
 * The data to delete assets.
 */
export type DeleteAssetsWorkflowInput = {
  /**
   * The IDs of the assets to delete.
   */
  ids: string[]
}

export const deleteAssetsWorkflowId = "delete-assets"
/**
 * This workflow deletes one or more assets and their files from storage. If any of the assets is
 * linked to a record, such as through a custom module link, the workflow throws an error and no
 * assets are deleted.
 *
 * You can use this workflow within your customizations or your own custom workflows, allowing you to
 * delete assets within your custom flows. Deleting an asset can't be undone, so run it as the last step.
 *
 * @since 2.26.0
 *
 * @example
 * const { result } = await deleteAssetsWorkflow(container)
 * .run({
 *   input: {
 *     ids: ["asset_123"]
 *   }
 * })
 *
 * @summary
 *
 * Delete assets that aren't in use, and their files.
 */
export const deleteAssetsWorkflow = createWorkflow(
  deleteAssetsWorkflowId,
  (input: WorkflowData<DeleteAssetsWorkflowInput>): WorkflowData<void> => {
    // The window between this check and the deletion isn't locked, so a link created in between is missed.
    validateAssetsNotInUseStep(input.ids)

    // Must be the last step: deleted files can't be restored, so it has no compensation.
    deleteAssetsStep(input.ids)
  }
)
