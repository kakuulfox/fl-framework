import { FlFrameworkException } from "../../src/base/framework/core/fl-framework-exception";

/**
 * Supported asset address operations.
 */
export type AssetAddressOperation = "asset" | "prefab" | "bundle";

/**
 * 资源地址解析请求。
 */
export interface AssetAddressRequest {
    /** 调用方传入的逻辑包名。 */
    bundleName: string;

    /** 调用方传入的逻辑资源名或资源路径。 */
    assetName: string;

    /** 当前地址解析操作类型。 */
    operation: AssetAddressOperation;
}

/**
 * 标准化后的资源地址结果。
 */
export interface ResolvedAssetAddress {
    /** 标准化后的逻辑包名。 */
    packageName: string;

    /** 标准化后的逻辑资源路径。 */
    assetPath: string;

    /** 统一逻辑地址，格式为 `packageName/assetPath`。 */
    logicalAddress: string;

    /** 统一缓存键，格式为 `packageName_assetPath`。 */
    cacheKey: string;

    /** 请求中的原始包名。 */
    sourceBundleName: string;

    /** 请求中的原始资源名。 */
    sourceAssetName: string;

    /** 当前地址解析操作类型。 */
    operation: AssetAddressOperation;
}

/**
 * 资源地址解析器约定。
 */
export interface IAssetAddressResolver<TAddress extends ResolvedAssetAddress = ResolvedAssetAddress> {
    /**
     * 解析逻辑资源地址。
     * @param request 地址解析请求。
     * @returns 返回标准化地址对象。
     */
    resolve(request: AssetAddressRequest): TAddress;
}

/**
 * 通用逻辑地址解析器配置。
 */
export interface LogicalAssetAddressResolverOptions {
    /** 未显式传入包名时使用的默认包名。 */
    defaultPackageName?: string;
}

/**
 * Shared logical address resolver.
 */
export class LogicalAssetAddressResolver implements IAssetAddressResolver {
    private readonly _defaultPackageName: string;

    constructor(options?: LogicalAssetAddressResolverOptions) {
        this._defaultPackageName = options?.defaultPackageName || "resources";
    }

    /**
     * Resolve the caller-provided logical address.
     * @param request Resolution request.
     * @returns Normalized address result.
     */
    resolve(request: AssetAddressRequest): ResolvedAssetAddress {
        const packageName = normalizePackageName(request.bundleName, this._defaultPackageName);
        const sourceAssetName = request.assetName || packageName;
        const assetPath = normalizeAssetPath(sourceAssetName);
        return {
            packageName,
            assetPath,
            logicalAddress: createLogicalAddress(packageName, assetPath),
            cacheKey: createAssetCacheKey(packageName, assetPath),
            sourceBundleName: request.bundleName,
            sourceAssetName: request.assetName,
            operation: request.operation
        };
    }
}

/**
 * Normalize a logical package name.
 * @param bundleName Original package name.
 * @param defaultPackageName Default package name.
 * @returns Normalized package name.
 */
export function normalizePackageName(bundleName: string | null | undefined, defaultPackageName = "resources"): string {
    const name = (bundleName || "").trim();
    return name || defaultPackageName;
}

/**
 * Normalize an asset path.
 * @param assetName Original asset name or path.
 * @returns Normalized asset path.
 */
export function normalizeAssetPath(assetName: string | null | undefined): string {
    const path = (assetName || "").trim();
    if (!path) {
        throw new FlFrameworkException("Asset path is invalid.");
    }
    return path.replace(/\\/g, "/");
}

/**
 * Build a unified logical address.
 * @param packageName Logical package name.
 * @param assetPath Logical asset path.
 * @returns Logical address string.
 */
export function createLogicalAddress(packageName: string, assetPath: string): string {
    return `${normalizePackageName(packageName)}/${normalizeAssetPath(assetPath)}`;
}

/**
 * Build a unified cache key.
 * @param packageName Logical package name.
 * @param assetPath Logical asset path.
 * @returns Cache key string.
 */
export function createAssetCacheKey(packageName: string, assetPath: string): string {
    return `${normalizePackageName(packageName)}_${normalizeAssetPath(assetPath)}`;
}
