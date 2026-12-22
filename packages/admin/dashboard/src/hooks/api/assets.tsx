import { FetchError } from "@medusajs/js-sdk"
import { HttpTypes } from "@medusajs/types"
import {
  QueryKey,
  UseMutationOptions,
  UseQueryOptions,
  useMutation,
  useQuery,
} from "@tanstack/react-query"
import { sdk } from "../../lib/client"
import { queryClient } from "../../lib/query-client"
import { queryKeysFactory } from "../../lib/query-key-factory"

const ASSETS_QUERY_KEY = "assets" as const
const _assetsQueryKeys = queryKeysFactory(ASSETS_QUERY_KEY)

export const assetsQueryKeys = {
  ..._assetsQueryKeys,
  usages: (id: string) => [..._assetsQueryKeys.detail(id), "usages"] as const,
}

export const useAsset = (
  id: string,
  query?: HttpTypes.AdminAssetParams,
  options?: Omit<
    UseQueryOptions<
      HttpTypes.AdminAssetResponse,
      FetchError,
      HttpTypes.AdminAssetResponse,
      QueryKey
    >,
    "queryFn" | "queryKey"
  >
) => {
  const { data, ...rest } = useQuery({
    queryKey: assetsQueryKeys.detail(id, query),
    queryFn: async () => sdk.admin.asset.retrieve(id, query),
    ...options,
  })

  return { ...data, ...rest }
}

export const useAssets = (
  query?: HttpTypes.AdminAssetListParams,
  options?: Omit<
    UseQueryOptions<
      HttpTypes.AdminAssetListResponse,
      FetchError,
      HttpTypes.AdminAssetListResponse,
      QueryKey
    >,
    "queryFn" | "queryKey"
  >
) => {
  const { data, ...rest } = useQuery({
    queryKey: assetsQueryKeys.list(query),
    queryFn: async () => sdk.admin.asset.list(query),
    ...options,
  })

  return { ...data, ...rest }
}

export const useAssetUsages = (
  id: string,
  options?: Omit<
    UseQueryOptions<
      HttpTypes.AdminAssetUsagesResponse,
      FetchError,
      HttpTypes.AdminAssetUsagesResponse,
      QueryKey
    >,
    "queryFn" | "queryKey"
  >
) => {
  const { data, ...rest } = useQuery({
    queryKey: assetsQueryKeys.usages(id),
    queryFn: async () => sdk.admin.asset.listUsages(id),
    ...options,
  })

  return { ...data, ...rest }
}

export const useCreateAssets = (
  query?: HttpTypes.AdminAssetParams,
  options?: UseMutationOptions<
    HttpTypes.AdminAssetCreateResponse,
    FetchError,
    HttpTypes.AdminUploadFile
  >
) => {
  return useMutation({
    mutationFn: async (payload) => sdk.admin.asset.create(payload, query),
    onSuccess: (data, variables, onMutateResult, context) => {
      queryClient.invalidateQueries({ queryKey: assetsQueryKeys.lists() })

      options?.onSuccess?.(data, variables, onMutateResult, context)
    },
    ...options,
  })
}

export const useUpdateAsset = (
  id: string,
  query?: HttpTypes.AdminAssetParams,
  options?: UseMutationOptions<
    HttpTypes.AdminAssetResponse,
    FetchError,
    HttpTypes.AdminUpdateAsset
  >
) => {
  return useMutation({
    mutationFn: async (payload) => sdk.admin.asset.update(id, payload, query),
    onSuccess: (data, variables, onMutateResult, context) => {
      queryClient.invalidateQueries({ queryKey: assetsQueryKeys.lists() })
      queryClient.invalidateQueries({ queryKey: assetsQueryKeys.detail(id) })

      options?.onSuccess?.(data, variables, onMutateResult, context)
    },
    ...options,
  })
}

export const useDeleteAsset = (
  id: string,
  options?: UseMutationOptions<
    HttpTypes.AdminAssetDeleteResponse,
    FetchError,
    void
  >
) => {
  return useMutation({
    mutationFn: async () => sdk.admin.asset.delete(id),
    onSuccess: (data, variables, onMutateResult, context) => {
      queryClient.invalidateQueries({ queryKey: assetsQueryKeys.lists() })
      queryClient.invalidateQueries({ queryKey: assetsQueryKeys.detail(id) })

      options?.onSuccess?.(data, variables, onMutateResult, context)
    },
    ...options,
  })
}

export const useDeleteAssetLazy = (
  options?: UseMutationOptions<
    HttpTypes.AdminAssetDeleteResponse,
    FetchError,
    string
  >
) => {
  return useMutation({
    mutationFn: async (id: string) => sdk.admin.asset.delete(id),
    onSuccess: (data, variables, onMutateResult, context) => {
      queryClient.invalidateQueries({ queryKey: assetsQueryKeys.lists() })
      queryClient.invalidateQueries({
        queryKey: assetsQueryKeys.detail(variables),
      })

      options?.onSuccess?.(data, variables, onMutateResult, context)
    },
    ...options,
  })
}
