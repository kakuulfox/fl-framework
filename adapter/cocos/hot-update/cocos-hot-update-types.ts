import {
    FLHotUpdateService
} from "../../../src/fl-framework-core";
import type { FLHotUpdateServiceOptions } from "../../../src/hot-update/fl-hot-update-service";
import type * as hotUpdate from "../../../src/hot-update";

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
    /**
     * 列出目录下文件。
     * @param dirPath 目录路径。
     * @returns 文件路径列表。
     */
    listFiles?: (dirPath: string) => string[];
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
}

export type CocosNativeHotUpdateService = FLHotUpdateService;
