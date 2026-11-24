import { native } from "cc";
import { FLLogger } from "../../../src/base/fl-logger";
import type * as hotUpdate from "../../../src/hot-update/index";
import {
    CocosHotUpdateFileUtils,
    CocosHotUpdateStorageOptions
} from "./cocos-hot-update-types";

const ACTIVE_FILE_NAME = "active.json";
const HISTORY_FILE_NAME = "history.json";
const SLOTS_DIR_NAME = "slots";

/**
 * Cocos 本地热更新版本槽持久化索引。
 */
interface CocosHotUpdateVersionHistory {
    /** 已记录的本地版本槽编号列表。 */
    readonly versionIds: readonly string[];
    /** 最近一次索引更新时间戳。 */
    readonly updatedAt: number;
}

export class CocosHotUpdateFileVersionStore implements hotUpdate.HotUpdateVersionStore {
    private readonly _appId: string;
    private readonly _channel: string;
    private readonly _fileUtils: CocosHotUpdateFileUtils;
    private readonly _rootPath: string;

    constructor(options: CocosHotUpdateStorageOptions) {
        if (!options.appId) {
            throw new Error("Cocos hot update appId is invalid.");
        }
        if (!options.channel) {
            throw new Error("Cocos hot update channel is invalid.");
        }

        this._appId = options.appId;
        this._channel = options.channel;
        this._fileUtils = options.fileUtils ?? resolveCocosHotUpdateFileUtils();
        this._rootPath = normalizePath(options.storageRoot ?? this.createDefaultRootPath());
        this.ensureDirectory(this._rootPath);
        this.ensureDirectory(this.slotsRootPath);
    }

    get rootPath(): string {
        return this._rootPath;
    }

    get slotsRootPath(): string {
        return joinPath(this._rootPath, SLOTS_DIR_NAME);
    }

    get activeStatePath(): string {
        return joinPath(this._rootPath, ACTIVE_FILE_NAME);
    }

    get historyPath(): string {
        return joinPath(this._rootPath, HISTORY_FILE_NAME);
    }

    resolveSlotRoot(versionId: string): string {
        return joinPath(this.slotsRootPath, sanitizePathSegment(versionId));
    }

    resolveSlotStatePath(versionId: string): string {
        return joinPath(this.resolveSlotRoot(versionId), "state.json");
    }

    async getActiveState(): Promise<hotUpdate.HotUpdateActiveState | null> {
        return this.readActiveStateSync();
    }

    async writeActiveState(state: hotUpdate.HotUpdateActiveState): Promise<void> {
        this.writeActiveStateSync(state);
    }

    async clearActiveState(): Promise<void> {
        this.clearActiveStateSync();
    }

    async listVersions(): Promise<hotUpdate.HotUpdateVersionInfo[]> {
        return this.listVersionsSync();
    }

    async getVersion(versionId: string): Promise<hotUpdate.HotUpdateVersionInfo | null> {
        return this.readVersionSync(versionId);
    }

    async saveVersion(version: hotUpdate.HotUpdateVersionInfo): Promise<void> {
        this.writeVersionSync(version);
    }

    async deleteVersion(versionId: string): Promise<boolean> {
        const slotRoot = this.resolveSlotRoot(versionId);
        if (!this._fileUtils.isDirectoryExist(slotRoot)) {
            return false;
        }

        const removed = this._fileUtils.removeDirectory(slotRoot);
        if (removed) {
            this.removeVersionFromHistory(versionId);
        }

        return removed;
    }

    readActiveStateSync(): hotUpdate.HotUpdateActiveState | null {
        return this.readJsonFile<hotUpdate.HotUpdateActiveState>(this.activeStatePath);
    }

    writeActiveStateSync(state: hotUpdate.HotUpdateActiveState): void {
        this.writeJsonFile(this.activeStatePath, state);
    }

    clearActiveStateSync(): void {
        if (this._fileUtils.isFileExist(this.activeStatePath)) {
            this._fileUtils.removeFile(this.activeStatePath);
        }
    }

    listVersionsSync(): hotUpdate.HotUpdateVersionInfo[] {
        const versionIds = new Set<string>();
        for (const versionId of this.readHistoryVersionIds()) {
            versionIds.add(versionId);
        }
        for (const versionId of this.readDirectoryVersionIds()) {
            versionIds.add(versionId);
        }

        const activeState = this.readActiveStateSync();
        if (activeState?.activeVersionId) {
            versionIds.add(activeState.activeVersionId);
        }
        if (activeState?.previousVersionId) {
            versionIds.add(activeState.previousVersionId);
        }

        const versions: hotUpdate.HotUpdateVersionInfo[] = [];
        for (const versionId of versionIds) {
            if (!versionId) {
                continue;
            }

            const version = this.readVersionSync(versionId);
            if (version) {
                versions.push(version);
            }
        }

        return versions.sort((left, right) => left.createdAt - right.createdAt);
    }

    readVersionSync(versionId: string): hotUpdate.HotUpdateVersionInfo | null {
        if (!versionId) {
            return null;
        }

        return this.readJsonFile<hotUpdate.HotUpdateVersionInfo>(this.resolveSlotStatePath(versionId));
    }

    writeVersionSync(version: hotUpdate.HotUpdateVersionInfo): void {
        this.ensureDirectory(this.resolveSlotRoot(version.versionId));
        this.writeJsonFile(this.resolveSlotStatePath(version.versionId), version);
        this.addVersionToHistory(version.versionId);
    }

    private createDefaultRootPath(): string {
        return joinPath(
            this._fileUtils.getWritablePath(),
            "fl-framework-hot-update",
            sanitizePathSegment(this._appId),
            sanitizePathSegment(this._channel)
        );
    }

    private readJsonFile<T>(filePath: string): T | null {
        if (!this._fileUtils.isFileExist(filePath)) {
            return null;
        }

        try {
            const content = this._fileUtils.getStringFromFile(filePath);
            if (!content) {
                return null;
            }

            return JSON.parse(content) as T;
        } catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update] read json failed: ${filePath}`, error);
            return null;
        }
    }

    private writeJsonFile(filePath: string, value: unknown): void {
        const dirPath = getPathDir(filePath);
        this.ensureDirectory(dirPath);
        const ok = this._fileUtils.writeStringToFile(JSON.stringify(value, null, 2), filePath);
        if (!ok) {
            throw new Error(`Write hot update file failed: ${filePath}`);
        }
    }

    private readHistoryVersionIds(): string[] {
        const history = this.readJsonFile<CocosHotUpdateVersionHistory>(this.historyPath);
        if (!history || !Array.isArray(history.versionIds)) {
            return [];
        }

        return history.versionIds
            .filter((versionId): versionId is string => typeof versionId === "string")
            .map((versionId) => versionId.trim())
            .filter((versionId) => versionId.length > 0);
    }

    private writeHistoryVersionIds(versionIds: readonly string[]): void {
        const uniqueVersionIds = Array.from(new Set(versionIds.filter((versionId) => versionId.length > 0)));
        this.writeJsonFile(this.historyPath, {
            updatedAt: Date.now(),
            versionIds: uniqueVersionIds
        } satisfies CocosHotUpdateVersionHistory);
    }

    private addVersionToHistory(versionId: string): void {
        const versionIds = this.readHistoryVersionIds();
        if (!versionIds.includes(versionId)) {
            versionIds.push(versionId);
        }
        this.writeHistoryVersionIds(versionIds);
    }

    private removeVersionFromHistory(versionId: string): void {
        if (!this._fileUtils.isFileExist(this.historyPath)) {
            return;
        }

        this.writeHistoryVersionIds(this.readHistoryVersionIds().filter((item) => item !== versionId));
    }

    private readDirectoryVersionIds(): string[] {
        if (!this._fileUtils.isDirectoryExist(this.slotsRootPath)) {
            return [];
        }

        if (!this._fileUtils.listFiles) {
            return [];
        }

        let entries: unknown;
        try {
            entries = this._fileUtils.listFiles?.(this.slotsRootPath);
        } catch (error) {
            FLLogger.warn(`[framework][cocos][hot-update] list versions failed: ${this.slotsRootPath}`, error);
            return [];
        }

        if (!isIterableStringCollection(entries)) {
            return [];
        }

        const versionIds: string[] = [];
        for (const entry of entries) {
            const versionId = getVersionIdFromListEntry(entry);
            if (versionId) {
                versionIds.push(versionId);
            }
        }

        return versionIds;
    }

    private ensureDirectory(dirPath: string): void {
        const normalized = normalizePath(dirPath);
        if (!normalized || this._fileUtils.isDirectoryExist(normalized)) {
            return;
        }

        const parts = normalized.split("/").filter((part) => part.length > 0);
        let current = normalized.startsWith("/") ? "/" : "";
        for (const part of parts) {
            current = current === "/" || current.length === 0 ? `${current}${part}` : `${current}/${part}`;
            if (current.endsWith(":")) {
                continue;
            }
            if (!this._fileUtils.isDirectoryExist(current)) {
                this._fileUtils.createDirectory(current);
            }
        }
    }
}

export function resolveCocosHotUpdateFileUtils(): CocosHotUpdateFileUtils {
    if (!native?.fileUtils) {
        throw new Error("Cocos hot update file utils are only available on native runtime.");
    }

    return native.fileUtils as CocosHotUpdateFileUtils;
}

export function normalizePath(path: string): string {
    return path.replace(/\\/g, "/").replace(/\/+/g, "/");
}

export function joinPath(...parts: string[]): string {
    const joined = parts
        .filter((part) => part != null && part.length > 0)
        .join("/");
    return normalizePath(joined);
}

export function sanitizePathSegment(value: string): string {
    return value.trim().replace(/[^a-zA-Z0-9._-]/g, "_") || "default";
}

function getPathDir(filePath: string): string {
    const normalized = normalizePath(filePath);
    const index = normalized.lastIndexOf("/");
    return index >= 0 ? normalized.slice(0, index) : "";
}

function getPathBasename(filePath: string): string {
    const normalized = normalizePath(filePath).replace(/\/$/, "");
    const index = normalized.lastIndexOf("/");
    return index >= 0 ? normalized.slice(index + 1) : normalized;
}

function getVersionIdFromListEntry(entry: string): string {
    const normalized = normalizePath(entry).replace(/\/$/, "");
    if (getPathBasename(normalized) === "state.json") {
        return getPathBasename(getPathDir(normalized));
    }

    return getPathBasename(normalized);
}

function isIterableStringCollection(value: unknown): value is Iterable<string> {
    if (typeof value === "string" || value == null) {
        return false;
    }
    if (typeof (value as { [Symbol.iterator]?: unknown })[Symbol.iterator] !== "function") {
        return false;
    }

    for (const item of value as Iterable<unknown>) {
        if (typeof item !== "string") {
            return false;
        }
    }

    return true;
}
