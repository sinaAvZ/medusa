import {
  Context,
  CreateFileDTO,
  DAL,
  FileDTO,
  FileTypes,
  FilterableFileProps,
  FindConfig,
  GetUploadFileUrlDTO,
  InferEntityType,
  Logger,
  ModuleJoinerConfig,
  ModulesSdkTypes,
  UploadFileUrlDTO,
} from "@medusajs/framework/types"
import type { Readable, Writable } from "stream"

import {
  EmitEvents,
  InjectManager,
  isDefined,
  MedusaContext,
  MedusaError,
  MedusaService,
  promiseAll,
  removeUndefined,
} from "@medusajs/framework/utils"
import { Asset } from "@models"
import { joinerConfig } from "../joiner-config"
import FileProviderService from "./file-provider-service"

type InjectedDependencies = {
  logger?: Logger
  baseRepository: DAL.RepositoryService
  assetService: ModulesSdkTypes.IMedusaInternalService<typeof Asset>
  fileProviderService: FileProviderService
}

type StoredAsset = Pick<
  InferEntityType<typeof Asset>,
  "id" | "file_id" | "provider_id"
>

export default class FileModuleService
  extends MedusaService<{
    Asset: { dto: FileTypes.AssetDTO }
  }>({ Asset })
  implements FileTypes.IFileModuleService
{
  protected readonly logger_?: Logger
  protected baseRepository_: DAL.RepositoryService
  protected readonly assetService_: ModulesSdkTypes.IMedusaInternalService<
    typeof Asset
  >
  protected readonly fileProviderService_: FileProviderService

  constructor({
    logger,
    baseRepository,
    assetService,
    fileProviderService,
  }: InjectedDependencies) {
    // @ts-ignore
    super(...arguments)
    this.logger_ = logger
    this.baseRepository_ = baseRepository
    this.assetService_ = assetService
    this.fileProviderService_ = fileProviderService
  }

  __joinerConfig(): ModuleJoinerConfig {
    return joinerConfig
  }

  getProvider() {
    return this.fileProviderService_
  }

  getActiveProviderId(): string {
    return this.fileProviderService_.getIdentifier()
  }

  createFiles(
    data: CreateFileDTO[],
    sharedContext?: Context
  ): Promise<FileDTO[]>
  createFiles(data: CreateFileDTO, sharedContext?: Context): Promise<FileDTO>

  async createFiles(
    data: CreateFileDTO[] | CreateFileDTO
  ): Promise<FileDTO[] | FileDTO> {
    const input = Array.isArray(data) ? data : [data]
    // TODO: Validate file mime type, have config for allowed types

    const files = await Promise.all(
      input.map((file) => this.fileProviderService_.upload(file))
    )
    const result = files.map((file) => ({
      id: file.key,
      url: file.url,
    }))

    return Array.isArray(data) ? result : result[0]
  }

  getUploadFileUrls(
    data: GetUploadFileUrlDTO[],
    sharedContext?: Context
  ): Promise<UploadFileUrlDTO[]>
  getUploadFileUrls(
    data: GetUploadFileUrlDTO,
    sharedContext?: Context
  ): Promise<UploadFileUrlDTO>

  async getUploadFileUrls(
    data: GetUploadFileUrlDTO[] | GetUploadFileUrlDTO
  ): Promise<UploadFileUrlDTO[] | UploadFileUrlDTO> {
    const input = Array.isArray(data) ? data : [data]

    const result = await Promise.all(
      input.map((file) => this.fileProviderService_.getPresignedUploadUrl(file))
    )

    return Array.isArray(data) ? result : result[0]
  }

  async deleteFiles(ids: string[], sharedContext?: Context): Promise<void>
  async deleteFiles(id: string, sharedContext?: Context): Promise<void>
  async deleteFiles(ids: string[] | string): Promise<void> {
    const input = Array.isArray(ids) ? ids : [ids]
    await this.fileProviderService_.delete(
      input.map((id) => {
        return { fileKey: id }
      })
    )
  }

  async retrieveFile(id: string): Promise<FileDTO> {
    const res = await this.fileProviderService_.getPresignedDownloadUrl({
      fileKey: id,
    })

    return {
      id,
      url: res,
    }
  }

  async listFiles(
    filters?: FilterableFileProps,
    config?: FindConfig<FileDTO>,
    sharedContext?: Context
  ): Promise<FileDTO[]> {
    if (!filters?.id) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Listing of files is only supported when filtering by ID."
      )
    }

    const ids = Array.isArray(filters?.id) ? filters?.id : [filters?.id]

    const res = await Promise.all(
      ids.map(async (id) => {
        const res = await this.fileProviderService_.getPresignedDownloadUrl({
          fileKey: id,
        })
        return { id, url: res }
      })
    )

    return res
  }

  async listAndCountFiles(
    filters?: FilterableFileProps,
    config?: FindConfig<FileDTO>,
    sharedContext?: Context
  ): Promise<[FileDTO[], number]> {
    if (!filters?.id) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Listing of files is only supported when filtering by ID."
      )
    }

    const ids = Array.isArray(filters?.id) ? filters?.id : [filters?.id]

    const res = await Promise.all(
      ids.map(async (id) => {
        const res = await this.fileProviderService_.getPresignedDownloadUrl({
          fileKey: id,
        })
        return { id, url: res }
      })
    )

    return [res, res.length]
  }

  /**
   * Get the file contents as a readable stream.
   *
   * @example
   * const stream = await fileModuleService.getAsStream("file_123")
   * writeable.pipe(stream)
   */
  getDownloadStream(id: string): Promise<Readable> {
    return this.fileProviderService_.getDownloadStream({ fileKey: id })
  }

  /**
   * Get the file contents as a Node.js Buffer
   *
   * @example
   * const contents = await fileModuleService.getAsBuffer("file_123")
   * contents.toString('utf-8')
   */
  getAsBuffer(id: string): Promise<Buffer> {
    return this.fileProviderService_.getAsBuffer({ fileKey: id })
  }

  /**
   * Get a writeable stream to upload a file.
   *
   * @example
   * const { writeStream, promise } = await fileModuleService.getUploadStream({
   *   filename: "test.csv",
   *   mimeType: "text/csv",
   * })
   *
   * stream.pipe(writeStream)
   * const result = await promise
   */
  getUploadStream(data: FileTypes.ProviderUploadStreamDTO): Promise<{
    writeStream: Writable
    promise: Promise<FileTypes.ProviderFileResultDTO>
    url: string
    fileKey: string
  }> {
    return this.fileProviderService_.getUploadStream(data)
  }

  // @ts-expect-error
  createAssets(
    data: FileTypes.CreateAssetDTO[],
    sharedContext?: Context
  ): Promise<FileTypes.AssetDTO[]>
  // @ts-expect-error
  createAssets(
    data: FileTypes.CreateAssetDTO,
    sharedContext?: Context
  ): Promise<FileTypes.AssetDTO>

  @InjectManager()
  @EmitEvents()
  // @ts-expect-error
  async createAssets(
    data: FileTypes.CreateAssetDTO | FileTypes.CreateAssetDTO[],
    @MedusaContext() sharedContext: Context = {}
  ): Promise<FileTypes.AssetDTO | FileTypes.AssetDTO[]> {
    const input = Array.isArray(data) ? data : [data]

    const assets = await this.createAssets_(input, sharedContext)
    const serialized =
      await this.baseRepository_.serialize<FileTypes.AssetDTO[]>(assets)

    return Array.isArray(data) ? serialized : serialized[0]
  }

  protected async createAssets_(
    data: FileTypes.CreateAssetDTO[],
    sharedContext: Context
  ): Promise<InferEntityType<typeof Asset>[]> {
    const uploadedKeys: string[] = []

    try {
      // Waits for every upload to settle, so that a failed one doesn't leave others untracked.
      const toCreate = await promiseAll(
        data.map(async (asset) => {
          // Providers treat a missing access as private, whereas assets are public by default.
          const access = asset.access ?? "public"

          const file = await this.fileProviderService_.upload({
            filename: asset.filename,
            mimeType: asset.mime_type,
            content: asset.content,
            access,
          })
          uploadedKeys.push(file.key)

          return {
            file_id: file.key,
            provider_id: this.getActiveProviderId(),
            url: file.url,
            filename: asset.filename,
            mime_type: asset.mime_type,
            size: Buffer.from(asset.content, "base64").byteLength,
            access,
            alt_text: asset.alt_text,
            metadata: asset.metadata,
          }
        })
      )

      return await this.assetService_.create(toCreate, sharedContext)
    } catch (error) {
      await this.deleteUploadedFiles_(uploadedKeys)
      throw error
    }
  }

  /**
   * Best-effort removal of files whose assets couldn't be created. It never throws, so that
   * the original error is the one that surfaces.
   */
  protected async deleteUploadedFiles_(keys: string[]): Promise<void> {
    if (!keys.length) {
      return
    }

    try {
      // A provider may return the key of an existing file (for example, if it uses the filename as
      // the key), and that file must outlive the failed creation. The lookup uses its own context,
      // since the caller's transaction may be aborted. If it fails, no asset is known to own the keys.
      const owned = await this.assetService_
        .list(
          { provider_id: this.getActiveProviderId(), file_id: keys },
          { select: ["file_id"], withDeleted: true }
        )
        .catch(() => [])
      const ownedKeys = new Set(owned.map((asset) => asset.file_id))
      const orphanedKeys = keys.filter((key) => !ownedKeys.has(key))

      if (orphanedKeys.length) {
        await this.fileProviderService_.delete(
          orphanedKeys.map((fileKey) => ({ fileKey }))
        )
      }
    } catch (error) {
      this.logger_?.error(
        `Failed to delete uploaded files after their assets couldn't be created: ${keys.join(
          ", "
        )}. ${error.message}`
      )
    }
  }

  // @ts-expect-error
  updateAssets(
    data: FileTypes.UpdateAssetDTO[],
    sharedContext?: Context
  ): Promise<FileTypes.AssetDTO[]>
  // @ts-expect-error
  updateAssets(
    data: FileTypes.UpdateAssetDTO,
    sharedContext?: Context
  ): Promise<FileTypes.AssetDTO>

  @InjectManager()
  @EmitEvents()
  // @ts-expect-error
  async updateAssets(
    data: FileTypes.UpdateAssetDTO | FileTypes.UpdateAssetDTO[],
    @MedusaContext() sharedContext: Context = {}
  ): Promise<FileTypes.AssetDTO | FileTypes.AssetDTO[]> {
    const input = Array.isArray(data) ? data : [data]

    // The other attributes describe the stored file, so they're dropped if passed.
    const toUpdate = input.map(({ id, filename, alt_text, metadata }) =>
      removeUndefined({ id, filename, alt_text, metadata })
    )

    const assets = await this.assetService_.update(toUpdate, sharedContext)
    const serialized =
      await this.baseRepository_.serialize<FileTypes.AssetDTO[]>(assets)

    return Array.isArray(data) ? serialized : serialized[0]
  }

  relocateAssets(
    data: FileTypes.RelocateAssetDTO[],
    sharedContext?: Context
  ): Promise<FileTypes.AssetDTO[]>
  relocateAssets(
    data: FileTypes.RelocateAssetDTO,
    sharedContext?: Context
  ): Promise<FileTypes.AssetDTO>

  @InjectManager()
  @EmitEvents()
  async relocateAssets(
    data: FileTypes.RelocateAssetDTO | FileTypes.RelocateAssetDTO[],
    @MedusaContext() sharedContext: Context = {}
  ): Promise<FileTypes.AssetDTO | FileTypes.AssetDTO[]> {
    const input = Array.isArray(data) ? data : [data]

    const incomplete = input.filter(
      ({ file_id, provider_id }) =>
        isDefined(file_id) !== isDefined(provider_id)
    )

    if (incomplete.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `file_id and provider_id must be passed together to relocate the following assets: ${incomplete
          .map((asset) => asset.id)
          .join(", ")}`
      )
    }

    // The provider isn't validated, since the previous one may no longer be configured.
    const toUpdate = input.map(({ id, url, file_id, provider_id }) =>
      removeUndefined({ id, url, file_id, provider_id })
    )

    const assets = await this.assetService_.update(toUpdate, sharedContext)
    const serialized =
      await this.baseRepository_.serialize<FileTypes.AssetDTO[]>(assets)

    return Array.isArray(data) ? serialized : serialized[0]
  }

  @InjectManager()
  @EmitEvents()
  // @ts-expect-error
  async deleteAssets(
    ids: string | string[],
    @MedusaContext() sharedContext: Context = {}
  ): Promise<void> {
    const assets = await this.assetService_.list(
      { id: Array.isArray(ids) ? ids : [ids] },
      { select: ["id", "file_id", "provider_id"] },
      sharedContext
    )

    if (!assets.length) {
      return
    }

    this.validateActiveProvider_(assets)

    // The files are deleted first, so that the assets remain and the deletion can be retried if it fails.
    await this.fileProviderService_.delete(
      assets.map((asset) => ({ fileKey: asset.file_id }))
    )

    await this.assetService_.delete(
      assets.map((asset) => asset.id),
      sharedContext
    )
  }

  @InjectManager()
  async retrieveAssetDownloadUrl(
    id: string,
    @MedusaContext() sharedContext: Context = {}
  ): Promise<string> {
    const asset = await this.assetService_.retrieve(
      id,
      { select: ["id", "file_id", "provider_id"] },
      sharedContext
    )

    this.validateActiveProvider_([asset])

    return await this.fileProviderService_.getPresignedDownloadUrl({
      fileKey: asset.file_id,
    })
  }

  /**
   * The module has access only to the files of its configured provider, so a file
   * stored by another provider can't be downloaded or deleted.
   */
  protected validateActiveProvider_(assets: StoredAsset[]): void {
    const activeProviderId = this.getActiveProviderId()
    const mismatched = assets.filter(
      (asset) => asset.provider_id !== activeProviderId
    )

    if (!mismatched.length) {
      return
    }

    const details = mismatched
      .map((asset) => `${asset.id} (stored by ${asset.provider_id})`)
      .join(", ")

    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      `The active file provider is ${activeProviderId}, so it can't access the files of the following assets: ${details}`
    )
  }
}
