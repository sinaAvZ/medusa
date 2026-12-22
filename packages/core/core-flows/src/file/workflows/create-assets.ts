import type { FileTypes } from "@medusajs/framework/types"
import {
  createWorkflow,
  WorkflowData,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { createAssetsStep } from "../steps"

/**
 * The data to create assets.
 */
export type CreateAssetsWorkflowInput = {
  /**
   * The assets to create.
   */
  assets: FileTypes.CreateAssetDTO[]
}

export const createAssetsWorkflowId = "create-assets"
/**
 * This workflow uploads one or more files using the installed
 * [File Module Provider](https://docs.medusajs.com/resources/infrastructure-modules/file), and
 * creates an asset for each of them.
 *
 * You can use this workflow within your customizations or your own custom workflows, allowing you to
 * create assets within your custom flows.
 *
 * @since 2.26.0
 *
 * @example
 * const { result } = await createAssetsWorkflow(container)
 * .run({
 *   input: {
 *     assets: [
 *       {
 *         filename: "test.jpg",
 *         mime_type: "image/jpeg",
 *         content: "base64-string",
 *         alt_text: "A red shirt"
 *       }
 *     ]
 *   }
 * })
 *
 * @summary
 *
 * Upload files and create their assets.
 */
export const createAssetsWorkflow = createWorkflow(
  createAssetsWorkflowId,
  (
    input: WorkflowData<CreateAssetsWorkflowInput>
  ): WorkflowResponse<FileTypes.AssetDTO[]> => {
    return new WorkflowResponse(createAssetsStep(input))
  }
)
