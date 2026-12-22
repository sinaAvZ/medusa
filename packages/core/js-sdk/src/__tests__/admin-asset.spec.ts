import { Asset } from "../admin/asset"
import { Client } from "../client"

describe("Admin asset", () => {
  let asset: Asset
  let fetchSpy: jest.SpyInstance

  beforeEach(() => {
    const client = new Client({ baseUrl: "https://someurl.com" })
    fetchSpy = jest.spyOn(client, "fetch").mockResolvedValue({} as any)
    asset = new Asset(client)
  })

  it("should create assets with a multipart request", async () => {
    await asset.create(
      {
        files: [
          new File(["hello"], "hello.txt", { type: "text/plain" }),
          { name: "raw.txt", content: "raw content" },
        ],
      },
      { fields: "id" }
    )

    expect(fetchSpy).toHaveBeenCalledTimes(1)

    const [path, init] = fetchSpy.mock.calls[0]
    expect(path).toEqual("/admin/assets")
    expect(init.method).toEqual("POST")
    expect(init.query).toEqual({ fields: "id" })
    expect(init.headers["content-type"]).toBeNull()

    const files = (init.body as FormData).getAll("files") as unknown as File[]
    expect(
      await Promise.all(
        files.map(async (file) => ({
          name: file.name,
          content: await file.text(),
        }))
      )
    ).toEqual([
      { name: "hello.txt", content: "hello" },
      { name: "raw.txt", content: "raw content" },
    ])
  })

  it("should send the expected requests for the other methods", async () => {
    await asset.list({ q: "shirt" })
    await asset.retrieve("asset_1", { fields: "id" })
    await asset.update("asset_1", { alt_text: "A shirt" })
    await asset.delete("asset_1")
    await asset.listUsages("asset_1")

    expect(fetchSpy.mock.calls).toEqual([
      ["/admin/assets", { query: { q: "shirt" } }],
      ["/admin/assets/asset_1", { query: { fields: "id" } }],
      [
        "/admin/assets/asset_1",
        { method: "POST", body: { alt_text: "A shirt" } },
      ],
      ["/admin/assets/asset_1", { method: "DELETE" }],
      ["/admin/assets/asset_1/usages", {}],
    ])
  })
})
