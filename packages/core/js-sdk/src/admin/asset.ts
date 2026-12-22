import { HttpTypes } from "@medusajs/types"
import { Client } from "../client.js"
import { ClientHeaders } from "../types.js"

export class Asset {
  /**
   * @ignore
   */
  private client: Client
  /**
   * @ignore
   */
  constructor(client: Client) {
    this.client = client
  }

  /**
   * This method retrieves a paginated list of assets. It sends a request to the
   * `/admin/assets` API route.
   *
   * @param query - Filters and pagination configurations.
   * @param headers - Headers to pass in the request.
   * @returns The paginated list of assets, and the ID of the configured File Module Provider.
   *
   * @since 2.26.0
   *
   * @example
   * To retrieve the list of assets:
   *
   * ```ts
   * sdk.admin.asset.list()
   * .then(({ assets, count, limit, offset, active_provider_id }) => {
   *   console.log(assets)
   * })
   * ```
   *
   * To configure the pagination, pass the `limit` and `offset` query parameters.
   *
   * For example, to retrieve only 10 items and skip 10 items:
   *
   * ```ts
   * sdk.admin.asset.list({
   *   limit: 10,
   *   offset: 10
   * })
   * .then(({ assets, count, limit, offset }) => {
   *   console.log(assets)
   * })
   * ```
   *
   * To retrieve only images, filter by the mimetype:
   *
   * ```ts
   * sdk.admin.asset.list({
   *   mime_type: { $like: "image/%" }
   * })
   * .then(({ assets, count, limit, offset }) => {
   *   console.log(assets)
   * })
   * ```
   *
   * Using the `fields` query parameter, you can specify the fields and relations to retrieve
   * in each asset:
   *
   * ```ts
   * sdk.admin.asset.list({
   *   fields: "id,url"
   * })
   * .then(({ assets, count, limit, offset }) => {
   *   console.log(assets)
   * })
   * ```
   */
  async list(query?: HttpTypes.AdminAssetListParams, headers?: ClientHeaders) {
    return this.client.fetch<HttpTypes.AdminAssetListResponse>(
      `/admin/assets`,
      {
        headers,
        query,
      }
    )
  }

  /**
   * This method retrieves an asset by its ID. It sends a request to the
   * `/admin/assets/:id` API route.
   *
   * @param id - The asset's ID.
   * @param query - Configure the fields and relations to retrieve in the asset.
   * @param headers - Headers to pass in the request.
   * @returns The asset's details, and the ID of the configured File Module Provider.
   *
   * @since 2.26.0
   *
   * @example
   * sdk.admin.asset.retrieve("asset_123")
   * .then(({ asset, active_provider_id }) => {
   *   console.log(asset)
   * })
   */
  async retrieve(
    id: string,
    query?: HttpTypes.AdminAssetParams,
    headers?: ClientHeaders
  ) {
    return this.client.fetch<HttpTypes.AdminAssetResponse>(
      `/admin/assets/${encodeURIComponent(id)}`,
      {
        headers,
        query,
      }
    )
  }

  /**
   * This method uploads files and creates an asset for each of them. It sends a request to the
   * `/admin/assets` API route.
   *
   * @param body - The details of the files to upload.
   * @param query - Configure the fields and relations to retrieve in the created assets.
   * @param headers - Headers to pass in the request.
   * @returns The created assets, and the ID of the configured File Module Provider.
   *
   * @since 2.26.0
   *
   * @example
   * sdk.admin.asset.create(
   *   {
   *     files: [
   *        // file uploaded as a binary string
   *       {
   *         name: "test.txt",
   *         content: "test", // Should be the binary string of the file
   *       },
   *       // file uploaded as a File object
   *       new File(["test"], "test.txt", { type: "text/plain" })
   *     ],
   *   }
   * )
   * .then(({ assets, active_provider_id }) => {
   *   console.log(assets)
   * })
   */
  async create(
    body: HttpTypes.AdminUploadFile,
    query?: HttpTypes.AdminAssetParams,
    headers?: ClientHeaders
  ) {
    const form = new FormData()
    if (!("files" in body)) {
      Array.from(body).forEach((file) => {
        form.append("files", file)
      })
    } else {
      body.files.forEach((file) => {
        form.append(
          "files",
          "content" in file
            ? new Blob([file.content], {
                type: "text/plain",
              })
            : file,
          file.name
        )
      })
    }

    return this.client.fetch<HttpTypes.AdminAssetCreateResponse>(
      `/admin/assets`,
      {
        method: "POST",
        headers: {
          ...headers,
          // Let the browser determine the content type.
          "content-type": null,
        },
        body: form,
        query,
      }
    )
  }

  /**
   * This method updates an asset's display name, alternative text, or metadata. It doesn't change
   * the stored file. It sends a request to the `/admin/assets/:id` API route.
   *
   * @param id - The asset's ID.
   * @param body - The data to update in the asset.
   * @param query - Configure the fields and relations to retrieve in the asset.
   * @param headers - Headers to pass in the request.
   * @returns The asset's details, and the ID of the configured File Module Provider.
   *
   * @since 2.26.0
   *
   * @example
   * sdk.admin.asset.update("asset_123", {
   *   alt_text: "A red shirt"
   * })
   * .then(({ asset }) => {
   *   console.log(asset)
   * })
   */
  async update(
    id: string,
    body: HttpTypes.AdminUpdateAsset,
    query?: HttpTypes.AdminAssetParams,
    headers?: ClientHeaders
  ) {
    return this.client.fetch<HttpTypes.AdminAssetResponse>(
      `/admin/assets/${encodeURIComponent(id)}`,
      {
        method: "POST",
        headers,
        body,
        query,
      }
    )
  }

  /**
   * This method deletes an asset and its file from storage. The request fails if the asset is linked
   * to a record, or if its file was stored by a File Module Provider other than the configured one.
   * It sends a request to the `/admin/assets/:id` API route.
   *
   * @param id - The asset's ID.
   * @param headers - Headers to pass in the request.
   * @returns The deletion's details.
   *
   * @since 2.26.0
   *
   * @example
   * sdk.admin.asset.delete("asset_123")
   * .then(({ deleted }) => {
   *   console.log(deleted)
   * })
   */
  async delete(id: string, headers?: ClientHeaders) {
    return this.client.fetch<HttpTypes.AdminAssetDeleteResponse>(
      `/admin/assets/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers,
      }
    )
  }

  /**
   * This method retrieves the records that an asset is linked to. An asset can be deleted only if it
   * has no usages. It sends a request to the `/admin/assets/:id/usages` API route.
   *
   * @param id - The asset's ID.
   * @param headers - Headers to pass in the request.
   * @returns The list of the asset's usages.
   *
   * @since 2.26.0
   *
   * @example
   * sdk.admin.asset.listUsages("asset_123")
   * .then(({ usages }) => {
   *   console.log(usages)
   * })
   */
  async listUsages(id: string, headers?: ClientHeaders) {
    return this.client.fetch<HttpTypes.AdminAssetUsagesResponse>(
      `/admin/assets/${encodeURIComponent(id)}/usages`,
      {
        headers,
      }
    )
  }
}
