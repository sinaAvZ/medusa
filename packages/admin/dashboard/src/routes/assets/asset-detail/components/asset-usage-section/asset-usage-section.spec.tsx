// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AssetWithProductImages } from "../../constants"
import { AssetUsageSection } from "./asset-usage-section"

const mocks = vi.hoisted(() => ({
  usages: undefined as { link: string; entity_id: string }[] | undefined,
}))

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock("../../../../../hooks/api/assets", () => ({
  useAssetUsages: () => ({ usages: mocks.usages, isError: false }),
}))

const productImage = (id: string, productId: string) => ({
  id,
  product: { id: productId, title: `Title of ${productId}`, thumbnail: null },
})

const renderSection = (
  product_images: AssetWithProductImages["product_images"]
) =>
  render(
    <AssetUsageSection
      asset={{ id: "asset_1", product_images } as AssetWithProductImages}
    />,
    { wrapper: MemoryRouter }
  )

const imageUsage = (entity_id: string) => ({
  link: "productImageAsset",
  entity_id,
})

describe("AssetUsageSection", () => {
  afterEach(() => {
    cleanup()
    mocks.usages = undefined
  })

  it("links each product once", () => {
    mocks.usages = ["img_1", "img_2", "img_3"].map(imageUsage)

    renderSection([
      productImage("img_1", "prod_1"),
      productImage("img_2", "prod_1"),
      productImage("img_3", "prod_2"),
    ])

    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href"))
    ).toEqual(["/products/prod_1", "/products/prod_2"])
    expect(screen.getByText("Title of prod_1")).toBeTruthy()
    expect(screen.queryByText("productImageAsset")).toBeNull()
  })

  it("lists usages that aren't product images", () => {
    mocks.usages = [
      imageUsage("img_1"),
      { link: "brandLogoAsset", entity_id: "brand_1" },
    ]

    renderSection([productImage("img_1", "prod_1")])

    expect(screen.getAllByRole("link")).toHaveLength(1)
    expect(screen.getByText("brandLogoAsset")).toBeTruthy()
    expect(screen.getByText("brand_1")).toBeTruthy()
    expect(screen.queryByText("img_1")).toBeNull()
  })

  it("lists product images whose product can't be read", () => {
    mocks.usages = [imageUsage("img_1")]

    renderSection(undefined)

    expect(screen.getByText("img_1")).toBeTruthy()
    expect(screen.queryByText("assets.usedBy.empty")).toBeNull()
  })

  it("shows the empty state only once the usages are loaded", () => {
    renderSection([])
    expect(screen.queryByText("assets.usedBy.empty")).toBeNull()
    cleanup()

    mocks.usages = []
    renderSection([])
    expect(screen.getByText("assets.usedBy.empty")).toBeTruthy()
  })
})
