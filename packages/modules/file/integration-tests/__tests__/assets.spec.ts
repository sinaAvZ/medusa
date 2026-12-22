import {
  CreateAssetDTO,
  IFileModuleService,
  RelocateAssetDTO,
} from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import { resolve } from "path"

jest.setTimeout(100000)

const PROVIDER_ID = "fixtures-file-provider_default-provider"
const OTHER_PROVIDER_ID = "s3_s3"

const moduleOptions = {
  providers: [
    {
      resolve: resolve(
        process.cwd() +
          "/integration-tests/__fixtures__/providers/default-provider"
      ),
      id: "default-provider",
    },
  ],
}

const toBase64 = (content: string) => Buffer.from(content).toString("base64")

const buildAsset = (data: Partial<CreateAssetDTO> = {}): CreateAssetDTO => ({
  filename: "shirt.png",
  mime_type: "image/png",
  content: toBase64("héllo"),
  ...data,
})

moduleIntegrationTestRunner<IFileModuleService>({
  moduleName: Modules.FILE,
  moduleOptions,
  testSuite: ({ service, MikroOrmWrapper }) => {
    const storedContent = (key: string) =>
      service.getProvider().getPresignedDownloadUrl({ fileKey: key })

    const moveToOtherProvider = (id: string) =>
      MikroOrmWrapper.forkManager().execute(
        `update "asset" set "provider_id" = ? where "id" = ?`,
        [OTHER_PROVIDER_ID, id]
      )

    describe("File Module Service - Assets", () => {
      afterEach(() => {
        jest.restoreAllMocks()
      })

      it("returns the registered ID of the active provider", () => {
        expect(service.getActiveProviderId()).toEqual(PROVIDER_ID)
      })

      describe("createAssets", () => {
        it("uploads the file and stores its asset", async () => {
          const upload = jest.spyOn(service.getProvider(), "upload")

          const asset = await service.createAssets(
            buildAsset({ alt_text: "A red shirt", metadata: { color: "red" } })
          )

          expect(asset).toEqual(
            expect.objectContaining({
              id: expect.stringMatching(/^asset_/),
              file_id: "shirt.png",
              provider_id: PROVIDER_ID,
              url: "shirt.png",
              filename: "shirt.png",
              mime_type: "image/png",
              // "é" takes two bytes
              size: 6,
              access: "public",
              alt_text: "A red shirt",
              metadata: { color: "red" },
            })
          )
          expect(await service.retrieveAsset(asset.id)).toEqual(asset)
          expect(await storedContent("shirt.png")).toEqual(toBase64("héllo"))

          // The provider would otherwise default to private
          expect(upload).toHaveBeenCalledWith(
            expect.objectContaining({ access: "public" })
          )
        })

        it("creates several assets in the order they're passed", async () => {
          const assets = await service.createAssets([
            buildAsset({ filename: "a.png", access: "private" }),
            buildAsset({ filename: "b.png" }),
          ])

          expect(assets.map((a) => [a.filename, a.access])).toEqual([
            ["a.png", "private"],
            ["b.png", "public"],
          ])
        })

        it("deletes the uploaded files if persisting the assets fails", async () => {
          const err = await service
            .createAssets([
              buildAsset({ filename: "a.png" }),
              buildAsset({ filename: "b.png", mime_type: null as any }),
            ])
            .catch((e) => e)

          expect(err.message).toContain("mime_type")
          expect(await service.listAssets()).toHaveLength(0)
          expect(await storedContent("a.png")).toEqual("")
          expect(await storedContent("b.png")).toEqual("")
        })

        it("deletes the uploaded files if another upload fails", async () => {
          const provider = service.getProvider()
          const upload = provider.upload.bind(provider)
          jest.spyOn(provider, "upload").mockImplementation(async (file) => {
            if (file.filename === "bad.png") {
              throw new Error("upload failed")
            }
            await new Promise((r) => setTimeout(r, 20))
            return await upload(file)
          })

          await expect(
            service.createAssets([
              buildAsset({ filename: "bad.png" }),
              buildAsset({ filename: "slow.png" }),
            ])
          ).rejects.toThrow("upload failed")

          expect(await service.listAssets()).toHaveLength(0)
          expect(await storedContent("slow.png")).toEqual("")
        })

        it("keeps a file that an existing asset owns if creating another with the same key fails", async () => {
          const existing = await service.createAssets(buildAsset())

          await expect(service.createAssets(buildAsset())).rejects.toThrow(
            "already exists"
          )

          expect(await service.listAssets()).toEqual([existing])
          expect(await storedContent("shirt.png")).not.toEqual("")
        })

        it("surfaces the original error if deleting the uploaded files fails", async () => {
          jest
            .spyOn(service.getProvider(), "delete")
            .mockRejectedValue(new Error("delete failed"))

          await expect(
            service.createAssets(buildAsset({ mime_type: null as any }))
          ).rejects.toThrow("mime_type")
        })
      })

      describe("listAssets", () => {
        it("filters assets without calling the provider", async () => {
          await service.createAssets([
            buildAsset({ filename: "a.png", alt_text: "A red shirt" }),
            buildAsset({ filename: "b.pdf", mime_type: "application/pdf" }),
          ])
          const getUrl = jest.spyOn(
            service.getProvider(),
            "getPresignedDownloadUrl"
          )

          const [byUrl, count] = await service.listAndCountAssets({
            url: "b.pdf",
          })
          const byTerm = await service.listAssets({ q: "red" })

          expect(count).toEqual(1)
          expect(byUrl[0].filename).toEqual("b.pdf")
          expect(byTerm.map((a) => a.filename)).toEqual(["a.png"])
          expect(getUrl).not.toHaveBeenCalled()
        })
      })

      describe("updateAssets", () => {
        it("updates the filename, alternative text, and metadata", async () => {
          const { id } = await service.createAssets(
            buildAsset({ alt_text: "A red shirt" })
          )

          const updated = await service.updateAssets({
            id,
            filename: "renamed.png",
            alt_text: null,
            metadata: { color: "blue" },
          })

          expect(updated).toEqual(
            expect.objectContaining({
              id,
              filename: "renamed.png",
              alt_text: null,
              metadata: { color: "blue" },
              file_id: "shirt.png",
              url: "shirt.png",
            })
          )
        })

        it("ignores the attributes that describe the stored file", async () => {
          const asset = await service.createAssets(buildAsset())

          const [updated] = await service.updateAssets([
            {
              id: asset.id,
              alt_text: "A red shirt",
              file_id: "other",
              provider_id: OTHER_PROVIDER_ID,
              url: "other",
              mime_type: "text/plain",
              size: 1,
              access: "private",
            } as any,
          ])

          expect(updated).toEqual({
            ...asset,
            alt_text: "A red shirt",
            updated_at: expect.anything(),
          })
          expect(await service.retrieveAsset(asset.id)).toEqual(updated)
        })
      })

      describe("relocateAssets", () => {
        it("updates only the URL if the provider key isn't passed", async () => {
          const asset = await service.createAssets(buildAsset())

          const relocated = await service.relocateAssets({
            id: asset.id,
            url: "https://cdn.test/shirt.png",
            filename: "ignored.png",
          } as RelocateAssetDTO)

          expect(relocated).toEqual({
            ...asset,
            url: "https://cdn.test/shirt.png",
            updated_at: expect.anything(),
          })
          expect(await service.retrieveAsset(asset.id)).toEqual(relocated)
        })

        it("moves assets to and from a provider that isn't configured", async () => {
          const asset = await service.createAssets(buildAsset())
          const location = {
            id: asset.id,
            url: "https://s3.test/key",
            file_id: "key",
            provider_id: OTHER_PROVIDER_ID,
          }

          const [relocated] = await service.relocateAssets([location])
          expect(relocated).toEqual(expect.objectContaining(location))

          const restored = await service.relocateAssets({
            id: asset.id,
            url: asset.url,
            file_id: asset.file_id,
            provider_id: asset.provider_id,
          })
          expect(restored).toEqual({
            ...asset,
            updated_at: expect.anything(),
          })
          expect(await storedContent("shirt.png")).toEqual(toBase64("héllo"))
        })

        it.each([{ file_id: "key" }, { provider_id: OTHER_PROVIDER_ID }])(
          "fails if only %p is passed",
          async (partial) => {
            const asset = await service.createAssets(buildAsset())

            const err = await service
              .relocateAssets({ id: asset.id, url: "other", ...partial })
              .catch((e) => e)

            expect(err.type).toEqual(MedusaError.Types.INVALID_DATA)
            expect(err.message).toContain(asset.id)
            expect(await service.retrieveAsset(asset.id)).toEqual(asset)
          }
        )

        it("fails if another asset has the same provider and key", async () => {
          const [a, b] = await service.createAssets([
            buildAsset({ filename: "a.png" }),
            buildAsset({ filename: "b.png" }),
          ])

          await expect(
            service.relocateAssets({
              id: b.id,
              url: a.url,
              file_id: a.file_id,
              provider_id: a.provider_id,
            })
          ).rejects.toThrow("already exists")
          expect(await service.retrieveAsset(b.id)).toEqual(b)
        })
      })

      describe("deleteAssets", () => {
        it("deletes the files, then permanently deletes the assets", async () => {
          const assets = await service.createAssets(
            Array.from({ length: 20 }, (_, i) =>
              buildAsset({ filename: `${i}.png` })
            )
          )
          const provider = service.getProvider()
          const deleteFile = provider.delete.bind(provider)
          let assetsDuringFileDeletion = 0
          const spy = jest
            .spyOn(provider, "delete")
            .mockImplementation(async (files) => {
              assetsDuringFileDeletion = (await service.listAssets()).length
              return await deleteFile(files)
            })

          await service.deleteAssets(assets.map((a) => a.id))

          expect(spy).toHaveBeenCalledTimes(1)
          expect(assetsDuringFileDeletion).toEqual(20)
          expect(await storedContent("0.png")).toEqual("")
          expect(
            await service.listAssets({}, { withDeleted: true })
          ).toHaveLength(0)
        })

        it("does nothing if the asset doesn't exist", async () => {
          const spy = jest.spyOn(service.getProvider(), "delete")

          await service.deleteAssets("asset_missing")

          expect(spy).not.toHaveBeenCalled()
        })

        it("keeps the asset if the provider fails to delete the file", async () => {
          const { id } = await service.createAssets(buildAsset())
          const spy = jest
            .spyOn(service.getProvider(), "delete")
            .mockRejectedValueOnce(new Error("delete failed"))

          await expect(service.deleteAssets(id)).rejects.toThrow(
            "delete failed"
          )
          expect((await service.retrieveAsset(id)).id).toEqual(id)

          await service.deleteAssets(id)
          expect(spy).toHaveBeenCalledTimes(2)
          expect(await service.listAssets()).toHaveLength(0)
        })

        it("deletes nothing if another provider stored one of the files", async () => {
          const [own, other] = await service.createAssets([
            buildAsset({ filename: "own.png" }),
            buildAsset({ filename: "other.png" }),
          ])
          await moveToOtherProvider(other.id)
          const spy = jest.spyOn(service.getProvider(), "delete")

          const err = await service
            .deleteAssets([own.id, other.id])
            .catch((e) => e)

          expect(err.type).toEqual(MedusaError.Types.NOT_ALLOWED)
          expect(err.message).toContain(other.id)
          expect(err.message).toContain(OTHER_PROVIDER_ID)
          expect(err.message).toContain(PROVIDER_ID)
          expect(err.message).not.toContain(own.id)
          expect(spy).not.toHaveBeenCalled()
          expect(await service.listAssets()).toHaveLength(2)
        })
      })

      describe("retrieveAssetDownloadUrl", () => {
        it("returns the provider's download URL", async () => {
          const { id } = await service.createAssets(buildAsset())

          // The fake provider returns the file content as the url
          expect(await service.retrieveAssetDownloadUrl(id)).toEqual(
            toBase64("héllo")
          )
        })

        it("fails if the asset doesn't exist", async () => {
          await expect(
            service.retrieveAssetDownloadUrl("asset_missing")
          ).rejects.toThrow("was not found")
        })

        it("fails if another provider stored the file", async () => {
          const { id } = await service.createAssets(buildAsset())
          await moveToOtherProvider(id)

          const err = await service.retrieveAssetDownloadUrl(id).catch((e) => e)

          expect(err.type).toEqual(MedusaError.Types.NOT_ALLOWED)
          expect((await service.retrieveAsset(id)).id).toEqual(id)
        })
      })
    })
  },
})
