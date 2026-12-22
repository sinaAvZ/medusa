import { Modules } from "@medusajs/framework/utils"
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

process.env.ENABLE_RBAC_MODULE = "true"

medusaIntegrationTestRunner({
  testSuite: ({ dbConnection, api, getContainer }) => {
    describe("Admin assets with RBAC", () => {
      const managerHeaders = { headers: {} }
      const readerHeaders = { headers: {} }
      const fileManagerHeaders = { headers: {} }
      const uploadedFileIds: string[] = []
      let asset

      const createUserWithPolicies = async (
        headers: { headers: Record<string, string> },
        name: string,
        keys: string[]
      ) => {
        const container = getContainer()
        const rbacModule = container.resolve(Modules.RBAC)
        const role = await rbacModule.createRbacRoles({ name })
        const policies = await rbacModule.listRbacPolicies({ key: keys })
        expect(policies).toHaveLength(keys.length)

        await rbacModule.createRbacRolePolicies(
          policies.map((policy) => ({
            role_id: role.id,
            policy_id: policy.id,
          }))
        )
        await createAdminUser(dbConnection, headers, container, {
          email: `${name}@medusa.js`,
          roles: [role.id],
        })
      }

      const upload = async (headers: { headers: Record<string, string> }) => {
        const form = new FormData()
        form.append("files", Buffer.from("content"), "shirt.jpeg")

        const response = await api
          .post("/admin/assets", form, {
            headers: { ...headers.headers, ...form.getHeaders() },
          })
          .catch((e) => e.response)
        uploadedFileIds.push(
          ...(response.data.assets ?? []).map((a) => a.file_id)
        )
        return response
      }

      const requestAll = async (headers: {
        headers: Record<string, string>
      }) => {
        const url = `/admin/assets/${asset.id}`
        const requests = {
          list: () => api.get("/admin/assets", headers),
          create: () => upload(headers),
          retrieve: () => api.get(url, headers),
          usages: () => api.get(`${url}/usages`, headers),
          update: () => api.post(url, { alt_text: "A shirt" }, headers),
          delete: () => api.delete(url, headers),
        }

        const statuses: Record<string, number> = {}
        for (const [name, request] of Object.entries(requests)) {
          statuses[name] = (await request().catch((e) => e.response)).status
        }
        return statuses
      }

      beforeEach(async () => {
        await createAdminUser(dbConnection, adminHeaders, getContainer())

        await createUserWithPolicies(managerHeaders, "asset-manager", [
          "asset:read",
          "asset:create",
          "asset:update",
          "asset:delete",
        ])
        await createUserWithPolicies(readerHeaders, "asset-reader", [
          "asset:read",
        ])
        await createUserWithPolicies(fileManagerHeaders, "file-manager", [
          "file:read",
          "file:create",
          "file:delete",
        ])

        asset = (await upload(adminHeaders)).data.assets[0]
      })

      afterAll(async () => {
        await Promise.all(
          uploadedFileIds.map((fileId) =>
            fs.rm(path.join(os.tmpdir(), "uploads", fileId), { force: true })
          )
        )
      })

      it("forbids every route to a role without asset policies", async () => {
        expect(await requestAll(fileManagerHeaders)).toEqual({
          list: 403,
          create: 403,
          retrieve: 403,
          usages: 403,
          update: 403,
          delete: 403,
        })
      })

      it("allows only reading with asset:read", async () => {
        expect(await requestAll(readerHeaders)).toEqual({
          list: 200,
          create: 403,
          retrieve: 200,
          usages: 200,
          update: 403,
          delete: 403,
        })
      })

      it("allows every route to a role with all asset policies", async () => {
        expect(await requestAll(managerHeaders)).toEqual({
          list: 200,
          create: 200,
          retrieve: 200,
          usages: 200,
          update: 200,
          delete: 200,
        })
      })

      describe("when a product uses an asset as an image", () => {
        const productPolicies = [
          "product:read",
          "product:create",
          "product:update",
          "product:delete",
        ]
        const productManagerHeaders = { headers: {} }
        let product

        const buildProduct = (title: string) => ({
          title,
          options: [{ title: "size", values: ["large"] }],
        })

        beforeEach(async () => {
          product = (
            await api.post(
              "/admin/products",
              buildProduct("Existing shirt"),
              adminHeaders
            )
          ).data.product
        })

        const writeProducts = async (image: {
          url?: string
          asset_id?: string
        }) => {
          const images = [image]
          const requests = {
            create: ["", { ...buildProduct("New shirt"), images }],
            update: [`/${product.id}`, { images }],
            batchCreate: [
              "/batch",
              { create: [{ ...buildProduct("Batch shirt"), images }] },
            ],
            batchUpdate: ["/batch", { update: [{ id: product.id, images }] }],
          }

          const statuses: Record<string, number> = {}
          for (const [name, [route, body]] of Object.entries(requests)) {
            const response = await api
              .post(`/admin/products${route}`, body, productManagerHeaders)
              .catch((e) => e.response)
            statuses[name] = response.status
          }
          return statuses
        }

        const allStatuses = (status: number) => ({
          create: status,
          update: status,
          batchCreate: status,
          batchUpdate: status,
        })

        it("forbids asset IDs but allows URLs without asset:read", async () => {
          await createUserWithPolicies(
            productManagerHeaders,
            "product-manager",
            productPolicies
          )

          expect(await writeProducts({ asset_id: asset.id })).toEqual(
            allStatuses(403)
          )
          expect(await writeProducts({ url: asset.url })).toEqual(
            allStatuses(200)
          )
        })

        it("allows asset IDs with asset:read", async () => {
          await createUserWithPolicies(
            productManagerHeaders,
            "product-manager",
            [...productPolicies, "asset:read"]
          )

          expect(await writeProducts({ asset_id: asset.id })).toEqual(
            allStatuses(200)
          )
        })
      })
    })
  },
})
