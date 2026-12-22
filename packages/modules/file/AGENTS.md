# @medusajs/file

File Module (`Modules.FILE`, container key `"file"`). A facade over exactly one File Module Provider (Local, S3, or custom) for uploading, reading, and deleting files. It has two APIs:

- **Files** (`createFiles`, `deleteFiles`, ...): stateless. Nothing is stored in the database, and a file's `id` is the provider's file key.
- **Assets** (`createAssets`, `deleteAssets`, ...): each uploaded file is recorded in the `Asset` data model, so it can be listed, linked to other models, and deleted later.

## Using this package

- Registered by default via `defineConfig` as `@medusajs/medusa/file` with `@medusajs/medusa/file-local` (id `local`); on Medusa Cloud with `@medusajs/medusa/file-s3`.
- Overriding the module replaces the default provider:

```ts
module.exports = defineConfig({
  modules: [
    {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-s3",
            id: "s3",
            options: {
              file_url: process.env.S3_FILE_URL,
              access_key_id: process.env.S3_ACCESS_KEY_ID,
              secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
              region: process.env.S3_REGION,
              bucket: process.env.S3_BUCKET,
            },
          },
        ],
      },
    },
  ],
})
```

- Resolve: `container.resolve(Modules.FILE)` (`IFileModuleService`). Prefer `uploadFilesWorkflow` / `deleteFilesWorkflow` from `@medusajs/medusa/core-flows` in routes.

```ts
const fileModule = container.resolve(Modules.FILE)

const { id, url } = await fileModule.createFiles({
  filename: "report.csv",
  mimeType: "text/csv",
  content: Buffer.from(csv).toString("base64"), // base64 string
  access: "private",
})

const file = await fileModule.retrieveFile(id) // url is a presigned download URL
const buffer = await fileModule.getAsBuffer(id)
```

### Service methods (`src/services/file-module-service.ts`)

- `createFiles(data | data[])` -> `{ id, url }`
- `deleteFiles(id | ids)`
- `retrieveFile(id)`, `listFiles({ id })`, `listAndCountFiles({ id })`: return presigned download URLs
- `getUploadFileUrls({ filename, mimeType?, access?, size? })`: presigned upload URLs (provider must implement `getPresignedUploadUrl`). `size` is the exact byte length; providers that support it (S3) only accept an upload of that size, others ignore it
- Streams and buffers: `getDownloadStream(id)`, `getAsBuffer(id)`, `getUploadStream({ filename, mimeType, ... })` -> `{ writeStream, promise, url, fileKey }`
- `getProvider()`: the internal `FileProviderService`
- `getActiveProviderId()`: the provider's registered ID, `<identifier>_<id>` (e.g. `s3_s3`, `localfs_local`)

Asset methods:

- `createAssets(data | data[])`: takes `{ filename, mime_type, content, access?, alt_text?, metadata? }` (`content` is base64, `access` defaults to `public`), uploads the files, then stores the assets. If an upload or the insert fails, the uploaded files are deleted
- `retrieveAsset(id)`, `listAssets(filters)`, `listAndCountAssets(filters)`: read from the database only. `q` searches `filename` and `alt_text`
- `updateAssets({ id, filename?, alt_text?, metadata? } | [])`: any other attribute is ignored. `filename` is a display name; the stored file isn't renamed
- `relocateAssets({ id, url, file_id?, provider_id? } | [])`: the only way to change where an asset's file is. `file_id` and `provider_id` must be passed together. It only updates the row: it never calls the provider or checks the active one, and it doesn't update copies of the URL (such as `product_image.url`). Prefer `rewriteAssetUrlsWorkflow` (the URL changed) or `transferAssetsWorkflow` (move files to the active provider), which do
- `deleteAssets(id | ids)`: deletes the files, then hard-deletes the assets. It doesn't check whether an asset is in use. IDs that don't exist are ignored
- `retrieveAssetDownloadUrl(id)`: the provider's presigned download URL

### Data models, links, and events

- `Asset` (table `asset`): `file_id` (provider's file key), `provider_id`, `url`, `filename`, `mime_type`, `size` (bytes), `access`, `alt_text` (translatable), `metadata`. `(provider_id, file_id)` is unique.
- Linkables: `asset` (`asset_id`), and the virtual `file` (`file_id`), which has no data model.
- Events: `file.asset.created`, `file.asset.updated`, `file.asset.deleted`. The file methods emit none.
- Custom providers extend `AbstractFileProviderService` from `@medusajs/framework/utils`.
- Docs: https://docs.medusajs.com/resources/infrastructure-modules/file.md, https://docs.medusajs.com/resources/infrastructure-modules/file/local.md, https://docs.medusajs.com/resources/infrastructure-modules/file/s3.md

## Architecture

- `src/loaders/providers.ts`: registers each provider as `fs_<identifier>_<id>` (static `identifier` from the provider class, e.g. `localfs`) and appends to `file_providers_identifier`.
- `src/services/file-provider-service.ts`: picks the single container key starting with `fs_` and forwards every call to it. `getIdentifier()` returns that key without the prefix.
- `src/joiner-config.ts`: declares the virtual `File` entity next to the `Asset` model.

## Development

```bash
yarn build
yarn test                  # src/services/__tests__/file.spec.ts
yarn test:integration      # module.spec.ts (files), assets.spec.ts (assets); needs Postgres (fixture provider in integration-tests/__fixtures__/providers)
yarn test:integration -t "<test name>"
yarn migration:create      # after changing src/models; needs a local medusa-file database
```

## Gotchas

- Exactly one provider is allowed: `FileProviderService` throws "File module should be initialized with exactly one provider" for zero or several.
- The loader reads `options.providers` (array), but the exported `FileModuleOptions` type declares a singular `provider`. Configure with `providers`.
- `listFiles` / `listAndCountFiles` throw `INVALID_DATA` unless filtered by `id`; there is no way to enumerate files that have no asset.
- `createFiles` does not validate MIME types or size (see the TODO in the service).
- `getUploadFileUrls` throws if the provider lacks `getPresignedUploadUrl` or `filename` is missing.
- Switching the provider keeps existing assets, but `deleteAssets` and `retrieveAssetDownloadUrl` throw `NOT_ALLOWED` for assets whose `provider_id` isn't the active provider's. `deleteAssets` deletes nothing if any of the passed assets mismatch. Changing the provider's `id` in `medusa-config.ts` changes its registered ID too. Use `transferAssetsWorkflow` to move public assets to the active provider.
- `deleteAssets` keeps the assets only if the provider's `delete` throws. The S3 provider logs delete errors instead of throwing them, so the asset is removed even if the file wasn't.
- `deleteFiles` doesn't delete the asset of a file. Use `deleteAssets` for files created with `createAssets`.
