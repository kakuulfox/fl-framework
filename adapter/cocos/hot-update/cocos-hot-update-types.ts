import {
    FLHotUpdateService
} from "../../../src/hot-update/fl-hot-update-service";
import type { FLHotUpdateServiceOptions } from "../../../src/hot-update/fl-hot-update-service";
import type * as hotUpdate from "../../../src/hot-update/index";

export type CocosHotUpdateStatus = hotUpdate.HotUpdateStatus;
export type CocosHotUpdatePhase = hotUpdate.HotUpdatePhase;
export type CocosHotUpdateProgress = hotUpdate.HotUpdateProgress;
export type CocosHotUpdateCheckResult = hotUpdate.HotUpdateCheckResult;
export type CocosHotUpdateDownloadResult = hotUpdate.HotUpdateDownloadResult;
export type CocosHotUpdateActivationResult = hotUpdate.HotUpdateActivationResult;
export type CocosHotUpdateRollbackResult = hotUpdate.HotUpdateRollbackResult;
export type CocosHotUpdateReleaseGate = hotUpdate.HotUpdateReleaseGate;
export type CocosHotUpdateReleaseGateResult = hotUpdate.HotUpdateReleaseGateResult;
export type CocosHotUpdateVersionInfo = hotUpdate.HotUpdateVersionInfo;
export type CocosHotUpdateManifestAsset = hotUpdate.HotUpdateManifestAsset;
export type CocosHotUpdateManifestInfo = hotUpdate.HotUpdateManifestInfo;
export type CocosHotUpdateBootResult = hotUpdate.HotUpdateBootResult;
export type CocosHotUpdateBackendKind = "assets-manager" | "js";

/**
 * Cocos JS 热更新下载进度。
 */
export interface CocosJsHotUpdateDownloadProgress {
    /** 当前请求已下载字节数。 */
    readonly downloadedBytes: number;
    /** 当前请求总字节数，未知时为 0。 */
    readonly totalBytes: number;
}

/**
 * Cocos JS 热更新下载请求。
 */
export interface CocosJsHotUpdateDownloadRequest {
    /** 下载地址。 */
    readonly url: string;
    /** 响应体类型。 */
    readonly responseType: "text" | "arraybuffer";
    /** 请求超时时间，单位毫秒。 */
    readonly timeoutMs: number;
    /** 需要直接落盘的目标路径；native 环境会优先用 native.Downloader 支持字节级续传。 */
    readonly storagePath?: string;
    /** 单请求下载进度回调。 */
    readonly onProgress?: (progress: CocosJsHotUpdateDownloadProgress) => void;
}

/**
 * Cocos JS 热更新下载响应。
 */
export interface CocosJsHotUpdateDownloadResponse {
    /** 响应数据。 */
    readonly data: string | ArrayBuffer | Uint8Array;
    /** 是否已经由下载器直接写入 storagePath。 */
    readonly writtenToFile?: boolean;
    /** 直接写入的文件路径。 */
    readonly storagePath?: string;
    /** 响应头文本。 */
    readonly headers?: string;
    /** HTTP 状态码。 */
    readonly status: number;
    /** HTTP 状态说明。 */
    readonly statusText: string;
    /** 实际请求地址。 */
    readonly url: string;
}

/**
 * Cocos JS 热更新下载器抽象。
 */
export interface CocosJsHotUpdateDownloader {
    /**
     * 下载一个 manifest 或资源文件。
     * @param request 下载请求。
     * @returns 下载响应。
     */
    download(request: CocosJsHotUpdateDownloadRequest): Promise<CocosJsHotUpdateDownloadResponse>;
}

/**
 * Cocos 热更新文件系统能力。
 */
export interface CocosHotUpdateFileUtils {
    /**
     * 获取可写目录。
     * @returns 可写目录。
     */
    getWritablePath(): string;
    /**
     * 判断文件是否存在。
     * @param filename 文件路径。
     * @returns 是否存在。
     */
    isFileExist(filename: string): boolean;
    /**
     * 判断目录是否存在。
     * @param dirPath 目录路径。
     * @returns 是否存在。
     */
    isDirectoryExist(dirPath: string): boolean;
    /**
     * 创建目录。
     * @param dirPath 目录路径。
     * @returns 底层创建结果。
     */
    createDirectory(dirPath: string): unknown;
    /**
     * 读取文件文本。
     * @param filename 文件路径。
     * @returns 文件文本。
     */
    getStringFromFile(filename: string): string;
    /**
     * 写入文件文本。
     * @param dataStr 文件文本。
     * @param fullPath 文件路径。
     * @returns 是否写入成功。
     */
    writeStringToFile(dataStr: string, fullPath: string): boolean;
    /** 写入二进制文件，JS 热更后端下载非文本资源时优先使用。 */
    writeDataToFile?: (data: Uint8Array | ArrayBuffer, fullPath: string) => boolean;
    /** 读取二进制文件，用于断点续传时校验已落盘资源。 */
    getDataFromFile?: (filename: string) => Uint8Array | ArrayBuffer | string;
    /**
     * 删除文件。
     * @param filepath 文件路径。
     * @returns 是否删除成功。
     */
    removeFile(filepath: string): boolean;
    /**
     * 删除目录。
     * @param dirPath 目录路径。
     * @returns 是否删除成功。
     */
    removeDirectory(dirPath: string): boolean;
    /**
     * 获取当前搜索路径。
     * @returns 搜索路径列表。
     */
    getSearchPaths(): string[];
    /**
     * 设置当前搜索路径。
     * @param searchPaths 搜索路径列表。
     */
    setSearchPaths(searchPaths: string[]): void;
    /**
     * 清理路径缓存。
     */
    purgeCachedEntries?: () => void;
    /** 解析包内资源路径，native.fileUtils.fullPathForFilename 会优先命中当前 search path。 */
    fullPathForFilename?: (filename: string) => string;
    /** 重命名文件或目录，用于把 _temp 槽提交为正式版本槽。 */
    renameFile?: (oldPath: string, newPath: string) => boolean;
    /**
     * 列出目录下文件。
     * @param dirPath 目录路径。
     * @returns 文件路径列表。
     */
    listFiles?: (dirPath: string) => string[];
    /** 递归列出目录下的所有文件和目录。 */
    listFilesRecursively?: (dirPath: string, files: string[]) => void;
}

/**
 * Cocos 热更新存储配置。
 */
export interface CocosHotUpdateStorageOptions {
    /** 应用标识。 */
    readonly appId: string;
    /** 渠道标识。 */
    readonly channel: string;
    /** 热更新根目录，不传时使用 writable path 下的默认目录。 */
    readonly storageRoot?: string;
    /** 自定义文件系统实现，主要用于测试。 */
    readonly fileUtils?: CocosHotUpdateFileUtils;
}

/**
 * Cocos 启动前热更新配置。
 */
export interface CocosHotUpdateBootOptions extends CocosHotUpdateStorageOptions {
    /** 是否允许启动阶段自动回滚未健康确认的版本。 */
    readonly allowAutoRollback?: boolean;
    /** 等待健康确认期间允许启动的最大次数。 */
    readonly maxPendingHealthBoots?: number;
}

/**
 * 启动 bootstrap 已经读取到的远端 version.manifest 快照。
 */
export interface CocosBootVersionManifestSnapshot {
    /** 读取时间戳。 */
    readonly fetchedAt?: number;
    /** 已解析的 flReleaseGate；未传时会从 raw 中重新解析。 */
    readonly releaseGate?: CocosHotUpdateReleaseGate | null;
    /** 原始 JSON 对象。 */
    readonly raw?: unknown;
    /** 原始 manifest 文本，用于避免业务层再次下载后只为落盘重建文本。 */
    readonly text?: string;
    /** 实际读取的 version.manifest 地址。 */
    readonly url?: string;
    /** 远端 version 字段。 */
    readonly version?: string | null;
}

export type CocosBootVersionManifestSnapshotProvider =
    | CocosBootVersionManifestSnapshot
    | (() => CocosBootVersionManifestSnapshot | null | undefined)
    | null;

/**
 * Cocos 原生热更新服务配置。
 */
export interface CocosNativeHotUpdateOptions extends Omit<FLHotUpdateServiceOptions, "backend" | "versionStore"> {
    /** 本地 manifest 路径。 */
    readonly localManifestUrl: string;
    /** 热更新根目录，不传时使用 writable path 下的默认目录。 */
    readonly storageRoot?: string;
    /** Cocos 下载最大并发数。 */
    readonly maxConcurrentTask?: number;
    /** 下载失败时是否自动重试失败资源。 */
    readonly retryFailedAssets?: boolean;
    /** 自定义版本比较函数。 */
    readonly versionCompare?: (localVersion: string, remoteVersion: string) => number;
    /** 自定义资源校验函数。 */
    readonly verifyAsset?: (path: string, asset: CocosHotUpdateManifestAsset) => boolean;
    /** 自定义 manifest 校验函数。 */
    readonly verifyManifest?: (manifest: CocosHotUpdateManifestInfo) => boolean | Promise<boolean>;
    /** 自定义文件系统实现，主要用于测试。 */
    readonly fileUtils?: CocosHotUpdateFileUtils;
    /** 启动 bootstrap 传入的 version.manifest 快照，用于避免业务层重复请求。 */
    readonly versionManifestSnapshot?: CocosBootVersionManifestSnapshotProvider;
}

export type CocosNativeHotUpdateService = FLHotUpdateService;

/**
 * Cocos 纯 JS 热更新服务配置。
 */
export interface CocosJsHotUpdateOptions extends Omit<FLHotUpdateServiceOptions, "backend" | "versionStore"> {
    /** 本地 project.manifest 路径。 */
    readonly localManifestUrl: string;
    /** 热更新根目录，不传时使用 writable path 下的默认目录。 */
    readonly storageRoot?: string;
    /** JS 下载器最大并发数。 */
    readonly maxConcurrentTask?: number;
    /** 下载失败或校验失败时是否自动重试失败资源。 */
    readonly retryFailedAssets?: boolean;
    /** 单个 HTTP 请求超时时间。 */
    readonly timeoutMs?: number;
    /** 是否给 manifest 请求追加缓存穿透参数。 */
    readonly requestCacheBust?: boolean;
    /** 自定义版本比较函数。 */
    readonly versionCompare?: (localVersion: string, remoteVersion: string) => number;
    /** 自定义资源校验函数。 */
    readonly verifyAsset?: (path: string, asset: CocosHotUpdateManifestAsset) => boolean;
    /** 自定义 manifest 校验函数。 */
    readonly verifyManifest?: (manifest: CocosHotUpdateManifestInfo) => boolean | Promise<boolean>;
    /** 自定义文件系统实现，主要用于测试。 */
    readonly fileUtils?: CocosHotUpdateFileUtils;
    /** 自定义下载器，主要用于故障注入和平台专项测试。 */
    readonly downloader?: CocosJsHotUpdateDownloader;
    /** 启动 bootstrap 传入的 version.manifest 快照，用于避免业务层重复请求。 */
    readonly versionManifestSnapshot?: CocosBootVersionManifestSnapshotProvider;
}

export type CocosJsHotUpdateService = FLHotUpdateService;
