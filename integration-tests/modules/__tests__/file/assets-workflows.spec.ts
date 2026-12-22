import {
  createAssetsWorkflow,
  createAssetsWorkflowId,
  deleteAssetsWorkflow,
  listAssetUsages,
  updateAssetsWorkflow,
  updateAssetsWorkflowId,
} from "@medusajs/core-flows"
import {
  createStep,
  createWorkflow,
  WorkflowData,
} from "@medusajs/framework/workflows-sdk"
import FileModule from "@medusajs/medusa/file"
import ProductModule from "@medusajs/product"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import {
  AssetDTO,
  CreateAssetDTO,
  IFileModuleService,
  MedusaContainer,
  UpdateAssetDTO,
} from "@medusajs/types"
import {
  ContainerRegistrationKeys,
  defineLink,
  MedusaError,
  Modules,
} from "@medusajs/utils"

jest.setTimeout(100000)

const failStep = createStep("fail-after-assets", async () => {
  throw new Error("Failed on purpose")
})

const createAssetsThenFailWorkflow = createWorkflow(
  `${createAssetsWorkflowId}-then-fail`,
  (input: WorkflowData<{ assets: CreateAssetDTO[] }>) => {
    createAssetsWorkflow.runAsStep({ input })
    failStep()
  }
)

const updateAssetsThenFailWorkflow = createWorkflow(
  `${updateAssetsWorkflowId}-then-fail`,
  (input: WorkflowData<{ assets: UpdateAssetDTO[] }>) => {
    updateAssetsWorkflow.runAsStep({ input })
    failStep()
  }
)

const buildAsset = (data: Partial<CreateAssetDTO> = {}): CreateAssetDTO => ({
  filename: "shirt.png",
  mime_type: "image/png",
  content: Buffer.from("shirt").toString("base64"),
  ...data,
})

medusaIntegrationTestRunner({
  hooks: {
    beforeServerStart: async () => {
      // No core data model is linked to assets, so the tests define their own links, with the
      // asset on either side.
      defineLink(
        { linkable: ProductModule.linkable.product, isList: true },
        { linkable: FileModule.linkable.asset, isList: true }
      )
      defineLink(
        { linkable: FileModule.linkable.asset, isList: true },
        { linkable: ProductModule.linkable.productCollection, isList: true }
      )
    },
  },
  testSuite: ({ getContainer }) => {
    describe("Asset workflows", () => {
      let container: MedusaContainer
      let service: IFileModuleService

      beforeEach(() => {
        container = getContainer()
        service = container.resolve(Modules.FILE)
      })

      afterEach(async () => {
        jest.restoreAllMocks()

        // Removes the files that the local provider wrote to disk.
        const assets = await service.listAssets()
        await service.deleteAssets(assets.map((asset) => asset.id))
      })

      const createAssets = async (
        ...assets: CreateAssetDTO[]
      ): Promise<AssetDTO[]> => {
        const { result } = await createAssetsWorkflow(container).run({
          input: { assets },
        })
        return result
      }

      describe("createAssetsWorkflow", () => {
        it("uploads the file and creates its asset", async () => {
          const [created] = await createAssets(
            buildAsset({ alt_text: "A shirt" })
          )

          expect(await service.retrieveAsset(created.id)).toEqual(
            expect.objectContaining({
              provider_id: service.getActiveProviderId(),
              filename: "shirt.png",
              mime_type: "image/png",
              alt_text: "A shirt",
            })
          )
          expect((await service.getAsBuffer(created.file_id)).toString()).toBe(
            "shirt"
          )
        })

        it("deletes the asset and its file when a later step fails", async () => {
          const createSpy = jest.spyOn(service, "createAssets")

          const { errors } = await createAssetsThenFailWorkflow(container).run({
            input: { assets: [buildAsset()] },
            throwOnError: false,
          })

          expect(errors).toHaveLength(1)
          expect(errors[0].error.message).toContain("Failed on purpose")

          const [created] = (await createSpy.mock.results[0]
            .value) as unknown as AssetDTO[]

          expect(await service.listAssets({ id: created.id })).toEqual([])
          await expect(service.getAsBuffer(created.file_id)).rejects.toThrow()
        })
      })

      describe("updateAssetsWorkflow", () => {
        it("updates the assets", async () => {
          const [asset] = await createAssets(buildAsset())

          const { result } = await updateAssetsWorkflow(container).run({
            input: {
              assets: [
                {
                  id: asset.id,
                  filename: "red-shirt.png",
                  alt_text: "A red shirt",
                  metadata: { color: "red" },
                },
              ],
            },
          })

          const expected = expect.objectContaining({
            id: asset.id,
            filename: "red-shirt.png",
            alt_text: "A red shirt",
            metadata: { color: "red" },
          })
          expect(result).toEqual([expected])
          expect(await service.retrieveAsset(asset.id)).toEqual(expected)
        })

        it("restores the previous values when a later step fails", async () => {
          const [withValues, withoutValues] = await createAssets(
            buildAsset({ alt_text: "A shirt", metadata: { color: "blue" } }),
            buildAsset({ filename: "hat.png" })
          )

          const update = {
            filename: "updated.png",
            alt_text: "Updated",
            metadata: { color: "red", size: "S" },
          }
          const updateSpy = jest.spyOn(service, "updateAssets")

          const { errors } = await updateAssetsThenFailWorkflow(container).run({
            input: {
              assets: [
                { id: withValues.id, ...update },
                { id: withoutValues.id, ...update },
              ],
            },
            throwOnError: false,
          })

          expect(errors).toHaveLength(1)
          expect(errors[0].error.message).toContain("Failed on purpose")
          // The update and its compensation.
          expect(updateSpy).toHaveBeenCalledTimes(2)

          expect(await service.retrieveAsset(withValues.id)).toEqual(
            expect.objectContaining({
              filename: "shirt.png",
              alt_text: "A shirt",
              metadata: { color: "blue" },
            })
          )
          expect(await service.retrieveAsset(withoutValues.id)).toEqual(
            expect.objectContaining({
              filename: "hat.png",
              alt_text: null,
              metadata: null,
            })
          )
        })
      })

      describe("deleteAssetsWorkflow", () => {
        it("deletes an unused asset and its file", async () => {
          const [asset] = await createAssets(buildAsset())

          await deleteAssetsWorkflow(container).run({
            input: { ids: [asset.id] },
          })

          expect(await service.listAssets({ id: asset.id })).toEqual([])
          await expect(service.getAsBuffer(asset.file_id)).rejects.toThrow()
        })

        it("rejects deleting assets in use until their links are dismissed", async () => {
          const link = container.resolve(ContainerRegistrationKeys.LINK)
          const [used, unused] = await createAssets(
            buildAsset(),
            buildAsset({ filename: "hat.png" })
          )
          const ids = [used.id, unused.id]

          const links = [
            {
              [Modules.PRODUCT]: { product_id: "prod_1" },
              [Modules.FILE]: { asset_id: used.id },
            },
            {
              [Modules.FILE]: { asset_id: used.id },
              [Modules.PRODUCT]: { product_collection_id: "pcol_1" },
            },
          ]
          await link.create(links)

          const usages = await listAssetUsages(container, ids)
          expect(usages).toHaveLength(2)
          expect(usages).toEqual(
            expect.arrayContaining([
              {
                asset_id: used.id,
                link: "ProductProductFileAssetLink",
                entity_id: "prod_1",
                linkable_key: "product_id",
              },
              {
                asset_id: used.id,
                link: "FileAssetProductProductCollectionLink",
                entity_id: "pcol_1",
                linkable_key: "product_collection_id",
              },
            ])
          )

          const { errors } = await deleteAssetsWorkflow(container).run({
            input: { ids },
            throwOnError: false,
          })

          expect(errors).toHaveLength(1)
          expect(errors[0].error).toEqual(
            expect.objectContaining({
              type: MedusaError.Types.NOT_ALLOWED,
              message: `The following assets are in use and can't be deleted: ${used.id} (2 links)`,
            })
          )
          expect(await service.listAssets({ id: ids })).toHaveLength(2)
          expect((await service.getAsBuffer(used.file_id)).toString()).toBe(
            "shirt"
          )

          await link.dismiss(links)
          await deleteAssetsWorkflow(container).run({ input: { ids } })

          expect(await service.listAssets({ id: ids })).toEqual([])
        })
      })
    })
  },
})
