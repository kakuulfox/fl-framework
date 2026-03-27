/**
 * 资源地址解析操作类型。
 * - `asset`：普通资源加载。
 * - `prefab`：预制体加载。
 * - `bundle`：资源包加载。
 */
export type AssetAddressOperation = "asset" | "prefab" | "bundle";

/**
 * 资源地址解析请求。
 */
export interface AssetAddressRequest {
    /** 业务侧传入的逻辑包名。 */
    bundleName: string;

    /** 业务侧传入的资源名或逻辑资源路径。 */
    assetName: string;

    /** 当前解析动作类型。 */
    operation: AssetAddressOperation;
}

/**
 * 统一后的资源地址结果。
 */
export interface ResolvedAssetAddress {
    /** 规范化后的逻辑包名。 */
    packageName: string;

    /** 规范化后的逻辑资源路径。 */
    assetPath: string;

    /** 统一逻辑地址，格式为 `packageName/assetPath`。 */
    logicalAddress: string;

    /** 统一缓存键，格式为 `packageName_assetPath`。 */
    cacheKey: string;

    /** 原始请求中的包名。 */
    sourceBundleName: string;

    /** 原始请求中的资源名。 */
    sourceAssetName: string;

    /** 当前解析动作类型。 */
    operation: AssetAddressOperation;
}

/**
 * 资源地址解析器接口。
 * 适配层负责把业务统一语义映射到具体引擎的真实资源定位方式。
 */
export interface IAssetAddressResolver<TAddress extends ResolvedAssetAddress = ResolvedAssetAddress> {
    /**
     * 解析逻辑资源地址。
     * @param request 解析请求。
     * @returns 统一地址对象。
     */
    resolve(request: AssetAddressRequest): TAddress;
}

/**
 * 通用逻辑地址解析器选项。
 */
export interface LogicalAssetAddressResolverOptions {
    /** 默认逻辑包名，未显式传入时使用。 */
    defaultPackageName?: string;
}

/**
 * 通用逻辑地址解析器。
 * 负责把 `bundleName + assetName` 规范化为稳定的逻辑地址与缓存键。
 */
export class LogicalAssetAddressResolver implements IAssetAddressResolver {
    private readonly _defaultPackageName: string;

    constructor(options?: LogicalAssetAddressResolverOptions) {
        this._defaultPackageName = options?.defaultPackageName || "resources";
    }

    /**
     * 解析业务层传入的统一资源地址。
     * @param request 解析请求。
     * @returns 标准化后的地址结果。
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
 * 规范化逻辑包名。
 * @param bundleName 原始包名。
 * @param defaultPackageName 默认包名。
 * @returns 规范化后的包名。
 */
export function normalizePackageName(bundleName: string | null | undefined, defaultPackageName = "resources"): string {
    const name = (bundleName || "").trim();
    return name || defaultPackageName;
}

/**
 * 规范化资源路径。
 * @param assetName 原始资源名或路径。
 * @returns 规范化后的资源路径。
 */
export function normalizeAssetPath(assetName: string | null | undefined): string {
    const path = (assetName || "").trim();
    if (!path) {
        throw new Error("Asset path is invalid.");
    }
    return path.replace(/\\/g, "/");
}

/**
 * 生成统一逻辑地址。
 * @param packageName 逻辑包名。
 * @param assetPath 逻辑资源路径。
 * @returns 逻辑地址字符串。
 */
export function createLogicalAddress(packageName: string, assetPath: string): string {
    return `${normalizePackageName(packageName)}/${normalizeAssetPath(assetPath)}`;
}

/**
 * 生成统一缓存键。
 * @param packageName 逻辑包名。
 * @param assetPath 逻辑资源路径。
 * @returns 缓存键字符串。
 */
export function createAssetCacheKey(packageName: string, assetPath: string): string {
    return `${normalizePackageName(packageName)}_${normalizeAssetPath(assetPath)}`;
}
