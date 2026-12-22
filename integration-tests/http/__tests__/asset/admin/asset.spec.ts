import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import FormData from "form-data"
import fs from "fs/promises"
import os from "os"
import path from "path"
import {
  adminHeaders,
  createAdminUser,
} from "../../../../helpers/create-admin-user"

jest.setTimeout(60000)

const uploadDir = path.join(os.tmpdir(), "uploads")

const getUploadReq = (files: { name: string; content: string }[]) => {
  const form = new FormData()
  files.forEach((file) => {
    form.append("files", Buffer.from(file.content), file.name)
  })

  return {
    form,
    meta: { headers: { ...adminHeaders.headers, ...form.getHeaders() } },
  }
}

const fileExists = (fileId: string) =>
  fs.access(path.join(uploadDir, fileId)).then(
    () => true,
    () => false
  )

medusaIntegrationTestRunner({
  testSuite: ({ dbConnection, getContainer, api, dbUtils }) => {
    const uploadedFileIds: string[] = []

    const upload = async (
      files: { name: string; content: string }[],
      query = ""
    ) => {
      const { form, meta } = getUploadReq(files)
      const response = await api.post(`/admin/assets${query}`, form, meta)
      uploadedFileIds.push(...response.data.assets.map((a) => a.file_id))
      return response
    }

    const createAsset = async (name = "shirt.jpeg") =>
      (await upload([{ name, content: "content" }])).data.assets[0]

    beforeAll(async () => {
      await createAdminUser(dbConnection, adminHeaders, getContainer())

      await dbUtils.snapshot()
    })

    afterAll(async () => {
      // The directory is shared with other specs, so only this one's files are removed.
      await Promise.all(
        uploadedFileIds.map((fileId) =>
          fs.rm(path.join(uploadDir, fileId), { force: true })
        )
      )
    })

    describe("POST /admin/assets", () => {
      it("uploads files and creates an asset for each, in order", async () => {
        const response = await upload([
          { name: "first.jpeg", content: "first" },
          { name: "café.png", content: "second file" },
        ])

        expect(response.status).toEqual(200)

        const { assets, active_provider_id } = response.data
        expect(active_provider_id).toEqual(expect.any(String))
        expect(assets).toEqual([
          {
            id: expect.stringMatching(/^asset_/),
            file_id: expect.any(String),
            provider_id: active_provider_id,
            url: expect.stringContaining("/static/"),
            filename: "first.jpeg",
            mime_type: "image/jpeg",
            size: 5,
            access: "public",
            alt_text: null,
            metadata: null,
            created_at: expect.any(String),
            updated_at: expect.any(String),
          },
          expect.objectContaining({
            provider_id: active_provider_id,
            filename: "café.png",
            mime_type: "image/png",
            size: 11,
          }),
        ])
        expect(await fileExists(assets[0].file_id)).toEqual(true)
      })

      it("returns only the requested fields and the ID", async () => {
        const response = await upload(
          [{ name: "first.jpeg", content: "first" }],
          "?fields=filename,file_id"
        )

        expect(response.data.assets).toEqual([
          {
            id: expect.any(String),
            file_id: expect.any(String),
            filename: "first.jpeg",
          },
        ])
      })

      it("rejects a request without files", async () => {
        const { form, meta } = getUploadReq([])
        form.append("name", "not a file")

        const { response } = await api
          .post("/admin/assets", form, meta)
          .catch((e) => e)

        expect(response.status).toEqual(400)
        expect(response.data).toEqual(
          expect.objectContaining({
            type: "invalid_data",
            message: "No files were uploaded",
          })
        )
      })
    })

    describe("GET /admin/assets", () => {
      let assets
      let activeProviderId

      beforeEach(async () => {
        const { data } = await upload([
          { name: "red-shirt.jpeg", content: "red" },
          { name: "blue-shirt.png", content: "blue" },
          { name: "manual.pdf", content: "manual" },
        ])
        assets = data.assets
        activeProviderId = data.active_provider_id
      })

      it("lists assets with pagination and ordering", async () => {
        const response = await api.get(
          "/admin/assets?limit=2&offset=1&order=filename",
          adminHeaders
        )

        expect(response.status).toEqual(200)
        expect(response.data).toEqual({
          assets: [
            expect.objectContaining({ filename: "manual.pdf" }),
            expect.objectContaining({
              filename: "red-shirt.jpeg",
              provider_id: activeProviderId,
            }),
          ],
          count: 3,
          limit: 2,
          offset: 1,
          active_provider_id: activeProviderId,
        })
      })

      it("searches by filename and alternative text", async () => {
        await api.post(
          `/admin/assets/${assets[2].id}`,
          { alt_text: "How to wash a shirt" },
          adminHeaders
        )

        const byBoth = await api.get(
          "/admin/assets?q=shirt&order=filename",
          adminHeaders
        )
        expect(byBoth.data.count).toEqual(3)

        const byFilename = await api.get("/admin/assets?q=blue", adminHeaders)
        expect(byFilename.data.assets.map((a) => a.id)).toEqual([assets[1].id])
      })

      it.each([
        ["id", () => `id[]=${assets[0].id}&id[]=${assets[1].id}`, 2],
        ["mime_type", () => "mime_type=application/pdf", 1],
        ["a mime_type pattern", () => "mime_type[$like]=image/%25", 2],
        ["access", () => "access=private", 0],
        ["provider_id", () => `provider_id=${activeProviderId}`, 3],
        [
          "another provider_id",
          () => "provider_id[$ne]=" + activeProviderId,
          0,
        ],
        ["created_at", () => "created_at[$gt]=2000-01-01", 3],
        ["updated_at", () => "updated_at[$lt]=2000-01-01", 0],
        [
          "$or",
          () => `$or[0][mime_type]=application/pdf&$or[1][id]=${assets[0].id}`,
          2,
        ],
      ])("filters by %s", async (_, getQuery, expected) => {
        const response = await api.get(
          `/admin/assets?${getQuery()}`,
          adminHeaders
        )

        expect(response.status).toEqual(200)
        expect(response.data.count).toEqual(expected)
      })
    })

    describe("GET /admin/assets/:id", () => {
      it("retrieves an asset", async () => {
        const asset = await createAsset()

        const response = await api.get(
          `/admin/assets/${asset.id}`,
          adminHeaders
        )

        expect(response.status).toEqual(200)
        expect(response.data).toEqual({
          asset,
          active_provider_id: asset.provider_id,
        })
      })

      it("returns 404 for a missing asset", async () => {
        const { response } = await api
          .get("/admin/assets/asset_missing", adminHeaders)
          .catch((e) => e)

        expect(response.status).toEqual(404)
        expect(response.data.message).toEqual(
          "Asset with id: asset_missing was not found"
        )
      })
    })

    describe("POST /admin/assets/:id", () => {
      it("updates only the filename, alternative text, and metadata", async () => {
        const asset = await createAsset()

        const response = await api.post(
          `/admin/assets/${asset.id}`,
          {
            filename: "renamed.jpeg",
            alt_text: "A red shirt",
            metadata: { photographer: "Ada" },
          },
          adminHeaders
        )

        expect(response.status).toEqual(200)
        expect(response.data).toEqual({
          asset: {
            ...asset,
            filename: "renamed.jpeg",
            alt_text: "A red shirt",
            metadata: { photographer: "Ada" },
            updated_at: expect.any(String),
          },
          active_provider_id: asset.provider_id,
        })
      })

      it("rejects other fields", async () => {
        const asset = await createAsset()

        const { response } = await api
          .post(
            `/admin/assets/${asset.id}`,
            { url: "https://example.com/other.jpeg" },
            adminHeaders
          )
          .catch((e) => e)

        expect(response.status).toEqual(400)
        expect(response.data.message).toContain("url")
      })

      it("returns 404 for a missing asset", async () => {
        const { response } = await api
          .post(
            "/admin/assets/asset_missing",
            { alt_text: "A red shirt" },
            adminHeaders
          )
          .catch((e) => e)

        expect(response.status).toEqual(404)
      })
    })

    describe("DELETE /admin/assets/:id", () => {
      it("deletes the asset and its file", async () => {
        const asset = await createAsset()

        const response = await api.delete(
          `/admin/assets/${asset.id}`,
          adminHeaders
        )

        expect(response.status).toEqual(200)
        expect(response.data).toEqual({
          id: asset.id,
          object: "asset",
          deleted: true,
        })
        expect(await fileExists(asset.file_id)).toEqual(false)

        const { response: error } = await api
          .get(`/admin/assets/${asset.id}`, adminHeaders)
          .catch((e) => e)
        expect(error.status).toEqual(404)
      })

      it("rejects deleting an asset stored by another provider", async () => {
        const asset = await createAsset()
        const knex = getContainer().resolve(
          ContainerRegistrationKeys.PG_CONNECTION
        )
        await knex("asset")
          .where({ id: asset.id })
          .update({ provider_id: "s3_s3" })

        const { response } = await api
          .delete(`/admin/assets/${asset.id}`, adminHeaders)
          .catch((e) => e)

        expect(response.status).toEqual(400)
        expect(response.data.type).toEqual("not_allowed")
        expect(response.data.message).toContain(`${asset.id} (stored by s3_s3)`)

        const { data } = await api.get(
          `/admin/assets/${asset.id}`,
          adminHeaders
        )
        expect(data.asset.provider_id).toEqual("s3_s3")
        expect(data.active_provider_id).toEqual(asset.provider_id)
        expect(await fileExists(asset.file_id)).toEqual(true)
      })
    })

    describe("DELETE /admin/assets/:id for an asset used by a product image", () => {
      it("is rejected until the image is removed from the product", async () => {
        const asset = await createAsset()
        const { product } = (
          await api.post(
            "/admin/products",
            {
              title: "Shirt",
              options: [{ title: "size", values: ["large"] }],
              images: [{ asset_id: asset.id }],
            },
            adminHeaders
          )
        ).data

        const { response } = await api
          .delete(`/admin/assets/${asset.id}`, adminHeaders)
          .catch((e) => e)

        expect(response.status).toEqual(400)
        expect(response.data.type).toEqual("not_allowed")
        expect(await fileExists(asset.file_id)).toEqual(true)

        await api.post(
          `/admin/products/${product.id}`,
          { images: [] },
          adminHeaders
        )
        expect(await fileExists(asset.file_id)).toEqual(true)

        const deletion = await api.delete(
          `/admin/assets/${asset.id}`,
          adminHeaders
        )

        expect(deletion.status).toEqual(200)
        expect(await fileExists(asset.file_id)).toEqual(false)

        const { response: error } = await api
          .get(`/admin/assets/${asset.id}`, adminHeaders)
          .catch((e) => e)
        expect(error.status).toEqual(404)
      })
    })

    describe("GET /admin/assets/:id with the products that use the asset", () => {
      it("expands the linked product images and their products", async () => {
        const asset = await createAsset()
        const { product } = (
          await api.post(
            "/admin/products",
            {
              title: "Shirt",
              options: [{ title: "size", values: ["large"] }],
              images: [{ asset_id: asset.id }],
            },
            adminHeaders
          )
        ).data

        const response = await api.get(
          `/admin/assets/${asset.id}?fields=*product_images,%2Bproduct_images.product.id,%2Bproduct_images.product.title,%2Bproduct_images.product.thumbnail`,
          adminHeaders
        )

        expect(response.status).toEqual(200)
        expect(response.data.asset).toEqual(
          expect.objectContaining({
            id: asset.id,
            url: asset.url,
            product_images: [
              expect.objectContaining({
                id: product.images[0].id,
                product: expect.objectContaining({
                  id: product.id,
                  title: "Shirt",
                }),
              }),
            ],
          })
        )
      })
    })

    describe("GET /admin/assets/:id/usages", () => {
      it("returns an empty list for an asset without links", async () => {
        const asset = await createAsset()

        const response = await api.get(
          `/admin/assets/${asset.id}/usages`,
          adminHeaders
        )

        expect(response.status).toEqual(200)
        expect(response.data).toEqual({ usages: [] })
      })

      it("returns 404 for a missing asset", async () => {
        const { response } = await api
          .get("/admin/assets/asset_missing/usages", adminHeaders)
          .catch((e) => e)

        expect(response.status).toEqual(404)
      })
    })
  },
})
