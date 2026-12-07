import { FLLogger } from "../base/fl-logger";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { decodeUtf8, encodeUtf8 } from "../util/utf8-codec";
import { HotUpdateSpeedSampleResult, HotUpdateSpeedTracker } from "./hot-update-speed-tracker";
import type {
    HotUpdateActiveState,
    HotUpdateBackend,
    HotUpdateBootResult,
    HotUpdateCheckRequest,
    HotUpdateCheckResult,
    HotUpdateDownloadRequest,
    HotUpdateDownloadResult,
    HotUpdateManifestAsset,
    HotUpdateManifestInfo,
    HotUpdateProgressReporter,
    HotUpdateReleaseGate,
    HotUpdateRuntimeApplyContext,
    HotUpdateVersionInfo,
    HotUpdateVersionStore
} from "./hot-update-types";

const ACTIVE_FILE_NAME = "active.json";
const HISTORY_FILE_NAME = "history.json";
const SLOTS_DIR_NAME = "slots";
const SLOT_STATE_FILE_NAME = "state.json";
const DOWNLOAD_STATE_FILE_NAME = "download-state.json";
const SLOT_MANIFEST_FILE_NAME = "project.manifest.json";
const DEFAULT_CHECKPOINT_FILES = 16;
const DEFAULT_CHECKPOINT_MS = 500;

const MD5_SHIFTS = /*#__PURE__*/ new Uint8Array([
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
]);

const MD5_CONSTANTS = /*#__PURE__*/ (() => {
    const table = new Uint32Array(64);
    for (let i = 0; i < 64; i++) {
        table[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
    }
    return table;
})();

const MD5_WORDS = /*#__PURE__*/ new Uint32Array(16);

/**
 * 计算字节数组的纯 JS MD5 十六进制摘要（零外部依赖、预计算常量表）。
 * @param bytes 待计算摘要的字节视图。
 * @returns 32 位小写十六进制 MD5 字符串。
 */
export function computeHotUpdateMd5Hex(bytes: Uint8Array): string {
    const bitLenLo = (bytes.byteLength << 3) >>> 0;
    const bitLenHi = (bytes.byteLength >>> 29) >>> 0;
    const paddedLength = (((bytes.byteLength + 8) >>> 6) + 1) << 6;
    const padded = new Uint8Array(paddedLength);
    padded.set(bytes);
    padded[bytes.byteLength] = 0x80;

    const lenOffset = paddedLength - 8;
    padded[lenOffset] = bitLenLo & 0xff;
    padded[lenOffset + 1] = (bitLenLo >>> 8) & 0xff;
    padded[lenOffset + 2] = (bitLenLo >>> 16) & 0xff;
    padded[lenOffset + 3] = (bitLenLo >>> 24) & 0xff;
    padded[lenOffset + 4] = bitLenHi & 0xff;
    padded[lenOffset + 5] = (bitLenHi >>> 8) & 0xff;
    padded[lenOffset + 6] = (bitLenHi >>> 16) & 0xff;
    padded[lenOffset + 7] = (bitLenHi >>> 24) & 0xff;

    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;

    for (let offset = 0; offset < paddedLength; offset += 64) {
        for (let j = 0; j < 16; j++) {
            const p = offset + (j << 2);
            MD5_WORDS[j] = (
                padded[p]
                | (padded[p + 1] << 8)
                | (padded[p + 2] << 16)
                | (padded[p + 3] << 24)
            ) >>> 0;
        }

        let a = a0;
        let b = b0;
        let c = c0;
        let d = d0;

        for (let i = 0; i < 64; i++) {
            let f: number;
            let g: number;
            if (i < 16) {
                f = (b & c) | (~b & d);
                g = i;
            } else if (i < 32) {
                f = (d & b) | (~d & c);
                g = (5 * i + 1) & 15;
            } else if (i < 48) {
                f = b ^ c ^ d;
                g = (3 * i + 5) & 15;
            } else {
                f = c ^ (b | ~d);
                g = (7 * i) & 15;
            }

            const sum = (a + f + MD5_CONSTANTS[i] + MD5_WORDS[g]) >>> 0;
            const shift = MD5_SHIFTS[i];
            const rotated = ((sum << shift) | (sum >>> (32 - shift))) >>> 0;
            a = d;
            d = c;
            c = b;
            b = (b + rotated) >>> 0;
        }

        a0 = (a0 + a) >>> 0;
        b0 = (b0 + b) >>> 0;
        c0 = (c0 + c) >>> 0;
        d0 = (d0 + d) >>> 0;
    }

    return `${wordToHexLe(a0)}${wordToHexLe(b0)}${wordToHexLe(c0)}${wordToHexLe(d0)}`;
}

function wordToHexLe(word: number): string {
    let hex = "";
    for (let i = 0; i < 4; i++) {
        const byte = (word >>> (i * 8)) & 0xff;
        hex += byte < 16 ? `0${byte.toString(16)}` : byte.toString(16);
    }
    return hex;
}

/**
 * 规范化热更新正斜杠路径（保留 `user://`、`res://` 等协议头与盘符）。
 * @param input 原始路径。
 * @returns 规范化后的路径。
 */
export function normalizeHotUpdatePath(input: string): string {
    const trimmed = input.trim().replace(/\\/g, "/");
    const protoMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)(.*)$/.exec(trimmed);
    if (protoMatch) {
        const prefix = protoMatch[1];
        const rest = protoMatch[2].replace(/\/+/g, "/").replace(/\/+$/, "");
        return `${prefix}${rest}`;
    }
    const isLeadingSlash = trimmed.startsWith("/");
    const cleaned = trimmed.replace(/\/+/g, "/").replace(/\/+$/, "");
    return cleaned || (isLeadingSlash ? "/" : ".");
}

/**
 * 拼接热更新路径片段。
 * @param segments 路径片段列表。
 * @returns 拼接后的规范化路径。
 */
export function joinHotUpdatePath(...segments: readonly string[]): string {
    const filtered = segments.filter((seg) => seg && seg.trim().length > 0);
    if (filtered.length === 0) {
        return ".";
    }
    let combined = filtered[0].trim().replace(/\\/g, "/");
    for (let i = 1; i < filtered.length; i++) {
        const right = filtered[i].trim().replace(/\\/g, "/").replace(/^\/+/, "");
        if (!right) {
            continue;
        }
        if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/$/.test(combined)) {
            combined = `${combined}${right}`;
        } else {
            combined = `${combined.replace(/\/+$/, "")}/${right}`;
        }
    }
    return normalizeHotUpdatePath(combined);
}

function sanitizeSlotSegment(segment: string): string {
    return segment.trim().replace(/[^a-zA-Z0-9._-]+/g, "_") || "default";
}

function dirnameHotUpdatePath(filePath: string): string {
    const normalized = normalizeHotUpdatePath(filePath);
    const protoMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)(.*)$/.exec(normalized);
    if (protoMatch) {
        const prefix = protoMatch[1];
        const rest = protoMatch[2];
        const idx = rest.lastIndexOf("/");
        return idx <= 0 ? prefix.replace(/\/+$/, "://").slice(0, prefix.length) : `${prefix}${rest.slice(0, idx)}`;
    }
    const idx = normalized.lastIndexOf("/");
    if (idx < 0) {
        return ".";
    }
    if (idx === 0) {
        return "/";
    }
    return normalized.slice(0, idx);
}

/**
 * 跨引擎热更新虚拟文件系统协议（可对接 Godot `FileAccess`/`DirAccess`、Unity `System.IO` 或内存测试桩）。
 */
export interface HotUpdateVirtualFileSystem {
    /**
     * 获取引擎默认可写根目录（如 Godot `user://`、Unity `Application.persistentDataPath`）。
     * @returns 可写根目录路径。
     */
    getWritableRoot(): string;

    /**
     * 判断文件是否存在。
     * @param filePath 文件路径。
     * @returns 存在时返回 `true`。
     */
    fileExists(filePath: string): boolean;

    /**
     * 判断目录是否存在。
     * @param dirPath 目录路径。
     * @returns 存在时返回 `true`。
     */
    directoryExists(dirPath: string): boolean;

    /**
     * 递归确保目录存在。
     * @param dirPath 目录路径。
     * @returns 创建成功或已存在时返回 `true`。
     */
    ensureDirectory(dirPath: string): boolean;

    /**
     * 读取 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @returns 文本内容；读取失败时返回 `null`。
     */
    readText(filePath: string): string | null;

    /**
     * 写入 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @param content 文本内容。
     * @returns 写入成功返回 `true`。
     */
    writeText(filePath: string, content: string): boolean;

    /**
     * 读取二进制文件字节。
     * @param filePath 文件路径。
     * @returns 字节视图；读取失败时返回 `null`。
     */
    readBytes(filePath: string): Uint8Array | null;

    /**
     * 写入二进制文件字节。
     * @param filePath 文件路径。
     * @param data 字节数据。
     * @returns 写入成功返回 `true`。
     */
    writeBytes(filePath: string, data: Uint8Array): boolean;

    /**
     * 删除单个文件。
     * @param filePath 文件路径。
     * @returns 删除成功或文件不存在时返回 `true`。
     */
    removeFile(filePath: string): boolean;

    /**
     * 递归删除目录及其全部内容。
     * @param dirPath 目录路径。
     * @returns 删除成功或目录不存在时返回 `true`。
     */
    removeDirectory(dirPath: string): boolean;

    /**
     * 可选原子重命名目录或文件（不支持时引擎会自动回退为递归拷贝后清理源目录）。
     * @param fromPath 原路径。
     * @param toPath 目标路径。
     * @returns 重命名成功返回 `true`。
     */
    rename?(fromPath: string, toPath: string): boolean;

    /**
     * 列出指定目录下的直接子目录名称列表。
     * @param dirPath 父目录路径。
     * @returns 子目录名称数组。
     */
    listSubdirectories?(dirPath: string): readonly string[];
}

/**
 * 纯内存热更新虚拟文件系统（供无头测试、编辑器预览及沙盒环境开箱使用）。
 */
export class InMemoryHotUpdateFileSystem implements HotUpdateVirtualFileSystem {
    private readonly _writableRoot: string;
    private readonly _files = new Map<string, Uint8Array>();
    private readonly _dirs = new Set<string>();

    /**
     * 创建纯内存热更新文件系统。
     * @param writableRoot 模拟可写根路径（默认 `"mem://writable"`）。
     */
    public constructor(writableRoot = "mem://writable") {
        this._writableRoot = normalizeHotUpdatePath(writableRoot);
        this._dirs.add(this._writableRoot);
    }

    /**
     * 获取模拟可写根目录。
     * @returns 根目录路径。
     */
    public getWritableRoot(): string {
        return this._writableRoot;
    }

    /**
     * 判断内存文件是否存在。
     * @param filePath 文件路径。
     * @returns 存在时返回 `true`。
     */
    public fileExists(filePath: string): boolean {
        return this._files.has(normalizeHotUpdatePath(filePath));
    }

    /**
     * 判断内存目录是否存在。
     * @param dirPath 目录路径。
     * @returns 存在时返回 `true`。
     */
    public directoryExists(dirPath: string): boolean {
        const norm = normalizeHotUpdatePath(dirPath);
        if (this._dirs.has(norm)) {
            return true;
        }
        const prefix = `${norm}/`;
        for (const f of this._files.keys()) {
            if (f.startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 递归创建内存目录。
     * @param dirPath 目录路径。
     * @returns 始终返回 `true`。
     */
    public ensureDirectory(dirPath: string): boolean {
        const norm = normalizeHotUpdatePath(dirPath);
        const protoMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)(.*)$/.exec(norm);
        if (protoMatch) {
            const prefix = protoMatch[1];
            const parts = protoMatch[2].split("/").filter(Boolean);
            let cur = prefix.replace(/\/+$/, "") + "//";
            if (!cur.endsWith("://")) {
                cur = prefix;
            }
            let acc = "";
            for (const part of parts) {
                acc = acc ? `${acc}/${part}` : part;
                this._dirs.add(`${prefix}${acc}`);
            }
            return true;
        }

        const isAbs = norm.startsWith("/");
        const parts = norm.split("/").filter(Boolean);
        let acc = isAbs ? "" : "";
        for (let i = 0; i < parts.length; i++) {
            acc = i === 0 ? (isAbs ? `/${parts[0]}` : parts[0]) : `${acc}/${parts[i]}`;
            this._dirs.add(acc);
        }
        return true;
    }

    /**
     * 读取 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @returns 文本字符串或 `null`。
     */
    public readText(filePath: string): string | null {
        const bytes = this._files.get(normalizeHotUpdatePath(filePath));
        return bytes ? decodeUtf8(bytes) : null;
    }

    /**
     * 写入 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @param content 文本内容。
     * @returns 写入成功返回 `true`。
     */
    public writeText(filePath: string, content: string): boolean {
        return this.writeBytes(filePath, encodeUtf8(content));
    }

    /**
     * 读取文件字节拷贝。
     * @param filePath 文件路径。
     * @returns 字节数组或 `null`。
     */
    public readBytes(filePath: string): Uint8Array | null {
        const bytes = this._files.get(normalizeHotUpdatePath(filePath));
        return bytes ? new Uint8Array(bytes) : null;
    }

    /**
     * 写入文件字节拷贝。
     * @param filePath 文件路径。
     * @param data 字节视图。
     * @returns 始终返回 `true`。
     */
    public writeBytes(filePath: string, data: Uint8Array): boolean {
        const norm = normalizeHotUpdatePath(filePath);
        this.ensureDirectory(dirnameHotUpdatePath(norm));
        this._files.set(norm, new Uint8Array(data));
        return true;
    }

    /**
     * 删除单个内存文件。
     * @param filePath 文件路径。
     * @returns 始终返回 `true`。
     */
    public removeFile(filePath: string): boolean {
        this._files.delete(normalizeHotUpdatePath(filePath));
        return true;
    }

    /**
     * 递归删除目录及其下所有文件与子目录。
     * @param dirPath 目录路径。
     * @returns 始终返回 `true`。
     */
    public removeDirectory(dirPath: string): boolean {
        const norm = normalizeHotUpdatePath(dirPath);
        const prefix = `${norm}/`;
        this._dirs.delete(norm);
        for (const d of Array.from(this._dirs)) {
            if (d.startsWith(prefix)) {
                this._dirs.delete(d);
            }
        }
        for (const f of Array.from(this._files.keys())) {
            if (f === norm || f.startsWith(prefix)) {
                this._files.delete(f);
            }
        }
        return true;
    }

    /**
     * 原子重命名内存目录或文件。
     * @param fromPath 原路径。
     * @param toPath 目标路径。
     * @returns 成功时返回 `true`。
     */
    public rename(fromPath: string, toPath: string): boolean {
        const fromNorm = normalizeHotUpdatePath(fromPath);
        const toNorm = normalizeHotUpdatePath(toPath);
        if (fromNorm === toNorm) {
            return true;
        }
        if (this._files.has(fromNorm)) {
            const data = this._files.get(fromNorm)!;
            this._files.delete(fromNorm);
            this.ensureDirectory(dirnameHotUpdatePath(toNorm));
            this._files.set(toNorm, data);
            return true;
        }
        if (!this.directoryExists(fromNorm)) {
            return false;
        }
        this.removeDirectory(toNorm);
        this.ensureDirectory(toNorm);
        const prefix = `${fromNorm}/`;
        for (const d of Array.from(this._dirs)) {
            if (d.startsWith(prefix)) {
                this._dirs.delete(d);
                this._dirs.add(`${toNorm}/${d.slice(prefix.length)}`);
            }
        }
        for (const [f, bytes] of Array.from(this._files.entries())) {
            if (f.startsWith(prefix)) {
                this._files.delete(f);
                this._files.set(`${toNorm}/${f.slice(prefix.length)}`, bytes);
            }
        }
        this._dirs.delete(fromNorm);
        return true;
    }

    /**
     * 列出指定路径的直接子目录名称。
     * @param dirPath 目录路径。
     * @returns 子目录名称列表。
     */
    public listSubdirectories(dirPath: string): readonly string[] {
        const norm = normalizeHotUpdatePath(dirPath);
        const prefix = `${norm}/`;
        const names = new Set<string>();
        for (const d of this._dirs) {
            if (d.startsWith(prefix)) {
                const rest = d.slice(prefix.length);
                const seg = rest.split("/")[0];
                if (seg) {
                    names.add(seg);
                }
            }
        }
        for (const f of this._files.keys()) {
            if (f.startsWith(prefix)) {
                const rest = f.slice(prefix.length);
                const slashIdx = rest.indexOf("/");
                if (slashIdx > 0) {
                    names.add(rest.slice(0, slashIdx));
                }
            }
        }
        return Array.from(names);
    }
}

/**
 * 热更新 HTTP 下载请求。
 */
export interface ManifestFileDownloadRequest {
    /** 完整请求 URL。 */
    readonly url: string;
    /** 期望响应体类型。 */
    readonly responseType: "text" | "bytes";
    /** 超时时间（毫秒）。 */
    readonly timeoutMs: number;
    /** 可选单文件字节进度回调。 */
    readonly onProgress?: (downloadedBytes: number, totalBytes: number) => void;
}

/**
 * 热更新 HTTP 下载响应。
 */
export interface ManifestFileDownloadResponse {
    /** HTTP 状态码（200~299 视为成功）。 */
    readonly status: number;
    /** 文本响应内容（当 `responseType === "text"` 时提供）。 */
    readonly text?: string;
    /** 二进制响应内容（当 `responseType === "bytes"` 时提供）。 */
    readonly bytes?: Uint8Array;
}

/**
 * 跨引擎热更新 HTTP 下载器接口。
 */
export interface HotUpdateHttpDownloader {
    /**
     * 执行单个清单或资源文件的 HTTP GET 下载。
     * @param request 下载请求参数。
     * @returns 下载响应对象。
     */
    download(request: ManifestFileDownloadRequest): Promise<ManifestFileDownloadResponse>;
}

/**
 * 宿主最小 `fetch` 响应结构契约。
 */
interface MinimalFetchResponse {
    /** HTTP 状态码。 */
    readonly status: number;
    /**
     * 读取响应体文本。
     * @returns 文本 Promise。
     */
    text(): Promise<string>;
    /**
     * 读取响应体字节缓冲。
     * @returns `ArrayBuffer` Promise。
     */
    arrayBuffer(): Promise<ArrayBuffer>;
}

type MinimalFetchFn = (url: string, init?: Record<string, unknown>) => Promise<MinimalFetchResponse>;

/**
 * 基于宿主 `globalThis.fetch` 的默认热更新 HTTP 下载器（零全局 DOM 类型污染）。
 */
export class FetchHotUpdateDownloader implements HotUpdateHttpDownloader {
    private readonly _fetchFn: MinimalFetchFn | null;

    /**
     * 创建下载器实例。
     * @param customFetch 可选显式注入的 `fetch` 实现。
     */
    public constructor(customFetch?: MinimalFetchFn) {
        const hostFetch = customFetch ?? (globalThis as unknown as { fetch?: MinimalFetchFn }).fetch;
        this._fetchFn = typeof hostFetch === "function" ? hostFetch.bind(globalThis) : null;
    }

    /**
     * 下载指定热更新 URL。
     * @param request 下载请求。
     * @returns HTTP 响应数据。
     */
    public async download(request: ManifestFileDownloadRequest): Promise<ManifestFileDownloadResponse> {
        if (!this._fetchFn) {
            throw new FlFrameworkException(
                "[HotUpdate] Host environment does not provide global fetch; supply a custom downloader in options."
            );
        }

        const AbortCtrl = (globalThis as unknown as {
            AbortController?: new () => { readonly signal: unknown; abort(): void };
        }).AbortController;
        const controller = AbortCtrl ? new AbortCtrl() : null;
        const timer = controller && request.timeoutMs > 0
            ? setTimeout(() => controller.abort(), request.timeoutMs)
            : null;

        try {
            const response = await this._fetchFn(
                request.url,
                controller ? { method: "GET", signal: controller.signal } : { method: "GET" }
            );
            if (request.responseType === "text") {
                const text = await response.text();
                request.onProgress?.(utf8Len(text), utf8Len(text));
                return { status: response.status, text };
            }
            const buffer = await response.arrayBuffer();
            const bytes = new Uint8Array(buffer);
            request.onProgress?.(bytes.byteLength, bytes.byteLength);
            return { status: response.status, bytes };
        } finally {
            if (timer !== null) {
                clearTimeout(timer);
            }
        }
    }
}

function utf8Len(text: string): number {
    return encodeUtf8(text).byteLength;
}

/**
 * 虚拟文件系统版本槽持久化配置。
 */
export interface VirtualFileHotUpdateStoreOptions {
    /** 应用标识。 */
    readonly appId: string;
    /** 渠道标识。 */
    readonly channel: string;
    /** 虚拟文件系统实现。 */
    readonly fs: HotUpdateVirtualFileSystem;
    /** 自定义热更新存储根目录；不传时默认使用 `<writableRoot>/fl-framework-hot-update/<appId>/<channel>`。 */
    readonly storageRoot?: string;
}

/**
 * 版本历史索引持久化结构。
 */
interface VersionHistoryFile {
    /** 已记录的版本槽编号列表。 */
    readonly versionIds: readonly string[];
    /** 最近更新时间戳。 */
    readonly updatedAt: number;
}

/**
 * 跨引擎虚拟文件热更新版本槽存储实现（统一管理 `active.json`、`history.json` 与 `slots/<versionId>`）。
 */
export class VirtualFileHotUpdateVersionStore implements HotUpdateVersionStore {
    private readonly _fs: HotUpdateVirtualFileSystem;
    private readonly _rootPath: string;

    /**
     * 创建版本槽存储实例。
     * @param options 存储配置。
     */
    public constructor(options: VirtualFileHotUpdateStoreOptions) {
        if (!options.appId?.trim()) {
            throw new FlFrameworkException("[HotUpdate] appId is required.");
        }
        if (!options.channel?.trim()) {
            throw new FlFrameworkException("[HotUpdate] channel is required.");
        }
        this._fs = options.fs;
        this._rootPath = normalizeHotUpdatePath(
            options.storageRoot
                ?? joinHotUpdatePath(
                    this._fs.getWritableRoot(),
                    "fl-framework-hot-update",
                    sanitizeSlotSegment(options.appId),
                    sanitizeSlotSegment(options.channel)
                )
        );
        this._fs.ensureDirectory(this._rootPath);
        this._fs.ensureDirectory(this.slotsRootPath);
    }

    /**
     * 获取虚拟文件系统实例。
     * @returns 文件系统适配器。
     */
    public get fs(): HotUpdateVirtualFileSystem {
        return this._fs;
    }

    /**
     * 热更新存储根目录。
     * @returns 根目录路径。
     */
    public get rootPath(): string {
        return this._rootPath;
    }

    /**
     * 版本槽父目录路径。
     * @returns `slots` 目录路径。
     */
    public get slotsRootPath(): string {
        return joinHotUpdatePath(this._rootPath, SLOTS_DIR_NAME);
    }

    /**
     * 当前激活状态文件路径。
     * @returns `active.json` 路径。
     */
    public get activeStatePath(): string {
        return joinHotUpdatePath(this._rootPath, ACTIVE_FILE_NAME);
    }

    /**
     * 版本历史索引文件路径。
     * @returns `history.json` 路径。
     */
    public get historyPath(): string {
        return joinHotUpdatePath(this._rootPath, HISTORY_FILE_NAME);
    }

    /**
     * 解析指定版本槽根目录。
     * @param versionId 版本槽编号。
     * @returns 版本槽目录路径。
     */
    public resolveSlotRoot(versionId: string): string {
        return joinHotUpdatePath(this.slotsRootPath, sanitizeSlotSegment(versionId));
    }

    /**
     * 解析指定版本槽元数据文件路径。
     * @param versionId 版本槽编号。
     * @returns `state.json` 路径。
     */
    public resolveSlotStatePath(versionId: string): string {
        return joinHotUpdatePath(this.resolveSlotRoot(versionId), SLOT_STATE_FILE_NAME);
    }

    /**
     * 解析指定版本槽本地 manifest 路径。
     * @param versionId 版本槽编号。
     * @returns `project.manifest.json` 路径。
     */
    public resolveSlotManifestPath(versionId: string): string {
        return joinHotUpdatePath(this.resolveSlotRoot(versionId), SLOT_MANIFEST_FILE_NAME);
    }

    /**
     * 读取当前激活状态（异步接口）。
     * @returns 激活状态或 `null`。
     */
    public async getActiveState(): Promise<HotUpdateActiveState | null> {
        return this.readActiveStateSync();
    }

    /**
     * 写入当前激活状态（异步接口）。
     * @param state 激活状态。
     */
    public async writeActiveState(state: HotUpdateActiveState): Promise<void> {
        this.writeActiveStateSync(state);
    }

    /**
     * 清空当前激活状态（异步接口）。
     */
    public async clearActiveState(): Promise<void> {
        this.clearActiveStateSync();
    }

    /**
     * 列出全部已保存版本槽（异步接口）。
     * @returns 按创建时间升序排列的版本槽列表。
     */
    public async listVersions(): Promise<HotUpdateVersionInfo[]> {
        return this.listVersionsSync();
    }

    /**
     * 获取单个版本槽信息（异步接口）。
     * @param versionId 版本槽编号。
     * @returns 版本槽信息或 `null`。
     */
    public async getVersion(versionId: string): Promise<HotUpdateVersionInfo | null> {
        return this.readVersionSync(versionId);
    }

    /**
     * 保存版本槽信息（异步接口）。
     * @param version 版本槽信息。
     */
    public async saveVersion(version: HotUpdateVersionInfo): Promise<void> {
        this.writeVersionSync(version);
    }

    /**
     * 删除指定版本槽目录及索引（异步接口）。
     * @param versionId 版本槽编号。
     * @returns 删除成功返回 `true`。
     */
    public async deleteVersion(versionId: string): Promise<boolean> {
        const slotRoot = this.resolveSlotRoot(versionId);
        if (!this._fs.directoryExists(slotRoot)) {
            return false;
        }
        const ok = this._fs.removeDirectory(slotRoot);
        if (ok) {
            this.removeVersionFromHistory(versionId);
        }
        return ok;
    }

    /**
     * 同步读取当前激活状态（供启动前 `applyBoot` 同步挂载资源包使用）。
     * @returns 激活状态或 `null`。
     */
    public readActiveStateSync(): HotUpdateActiveState | null {
        return this.readJson<HotUpdateActiveState>(this.activeStatePath);
    }

    /**
     * 同步写入当前激活状态。
     * @param state 激活状态。
     */
    public writeActiveStateSync(state: HotUpdateActiveState): void {
        this.writeJson(this.activeStatePath, state);
    }

    /**
     * 同步清除当前激活状态文件。
     */
    public clearActiveStateSync(): void {
        if (this._fs.fileExists(this.activeStatePath)) {
            this._fs.removeFile(this.activeStatePath);
        }
    }

    /**
     * 同步读取指定版本槽信息。
     * @param versionId 版本槽编号。
     * @returns 版本槽信息或 `null`。
     */
    public readVersionSync(versionId: string): HotUpdateVersionInfo | null {
        if (!versionId) {
            return null;
        }
        return this.readJson<HotUpdateVersionInfo>(this.resolveSlotStatePath(versionId));
    }

    /**
     * 同步保存版本槽信息并更新历史列表。
     * @param version 版本槽信息。
     */
    public writeVersionSync(version: HotUpdateVersionInfo): void {
        this._fs.ensureDirectory(this.resolveSlotRoot(version.versionId));
        this.writeJson(this.resolveSlotStatePath(version.versionId), version);
        this.addVersionToHistory(version.versionId);
    }

    /**
     * 同步列出所有已记录版本槽。
     * @returns 按创建时间升序排列的版本槽数组。
     */
    public listVersionsSync(): HotUpdateVersionInfo[] {
        const ids = new Set<string>(this.readHistoryIds());
        if (this._fs.listSubdirectories) {
            for (const sub of this._fs.listSubdirectories(this.slotsRootPath)) {
                if (!sub.endsWith("_temp")) {
                    ids.add(sub);
                }
            }
        }
        const active = this.readActiveStateSync();
        if (active?.activeVersionId) {
            ids.add(active.activeVersionId);
        }
        if (active?.previousVersionId) {
            ids.add(active.previousVersionId);
        }

        const versions: HotUpdateVersionInfo[] = [];
        for (const id of ids) {
            const info = this.readVersionSync(id);
            if (info) {
                versions.push(info);
            }
        }
        return versions.sort((a, b) => a.createdAt - b.createdAt);
    }

    private readHistoryIds(): readonly string[] {
        const history = this.readJson<VersionHistoryFile>(this.historyPath);
        return Array.isArray(history?.versionIds) ? history.versionIds : [];
    }

    private addVersionToHistory(versionId: string): void {
        const current = new Set<string>(this.readHistoryIds());
        current.add(versionId);
        this.writeJson(this.historyPath, {
            versionIds: Array.from(current),
            updatedAt: Date.now()
        } satisfies VersionHistoryFile);
    }

    private removeVersionFromHistory(versionId: string): void {
        const next = this.readHistoryIds().filter((id) => id !== versionId);
        this.writeJson(this.historyPath, {
            versionIds: next,
            updatedAt: Date.now()
        } satisfies VersionHistoryFile);
    }

    private readJson<T>(filePath: string): T | null {
        if (!this._fs.fileExists(filePath)) {
            return null;
        }
        const raw = this._fs.readText(filePath);
        if (!raw) {
            return null;
        }
        try {
            return JSON.parse(raw) as T;
        } catch {
            return null;
        }
    }

    private writeJson(filePath: string, data: unknown): void {
        this._fs.ensureDirectory(dirnameHotUpdatePath(filePath));
        const ok = this._fs.writeText(filePath, JSON.stringify(data));
        if (!ok) {
            throw new FlFrameworkException(`[HotUpdate] Failed to write JSON file: ${filePath}`);
        }
    }
}

/**
 * 启动期健康计数与自动故障回滚选项。
 */
export interface HotUpdateBootStateOptions {
    /** 是否允许健康检查超限时自动回滚至上一健康版本或内置包（默认 `true`）。 */
    readonly allowAutoRollback?: boolean;
    /** 等待业务调用 `confirmBootHealth()` 的最大连续启动次数（默认 `2`）。 */
    readonly maxPendingHealthBoots?: number;
}

/**
 * 同步执行启动期热更新版本健康门控、自动坏包回滚并触发宿主路径挂载。
 * @param store 版本槽存储实例。
 * @param options 启动门控选项。
 * @param applyPaths 宿主引擎挂载搜索路径或资源包的回调。
 * @returns 启动挂载结果。
 */
export function applyHotUpdateBootState(
    store: VirtualFileHotUpdateVersionStore,
    options: HotUpdateBootStateOptions,
    applyPaths: (activeVersionId: string, searchPaths: readonly string[], version: HotUpdateVersionInfo | null) => void
): HotUpdateBootResult {
    const activeState = store.readActiveStateSync();
    if (!activeState?.activeVersionId || activeState.searchPaths.length === 0) {
        return {
            applied: false,
            activeVersionId: null,
            searchPaths: [],
            rolledBack: false,
            reason: "no_active_version"
        };
    }

    const rollbackOutcome = evaluateBootRollback(store, activeState, options);
    const targetState = rollbackOutcome.state;
    if (!targetState?.activeVersionId || targetState.searchPaths.length === 0) {
        return {
            applied: false,
            activeVersionId: null,
            searchPaths: [],
            rolledBack: rollbackOutcome.rolledBack,
            reason: rollbackOutcome.rolledBack ? "rolled_back_to_embedded" : "empty_search_paths"
        };
    }

    const versionInfo = store.readVersionSync(targetState.activeVersionId);
    const slotRoot = store.resolveSlotRoot(targetState.activeVersionId);
    const resolvedPaths = targetState.searchPaths.length > 0 ? targetState.searchPaths : [slotRoot];
    applyPaths(targetState.activeVersionId, resolvedPaths, versionInfo);

    return {
        applied: true,
        activeVersionId: targetState.activeVersionId,
        searchPaths: resolvedPaths,
        rolledBack: rollbackOutcome.rolledBack
    };
}

function evaluateBootRollback(
    store: VirtualFileHotUpdateVersionStore,
    activeState: HotUpdateActiveState,
    options: HotUpdateBootStateOptions
): { readonly rolledBack: boolean; readonly state: HotUpdateActiveState | null } {
    if (options.allowAutoRollback === false || !activeState.requiresHealthCheck) {
        return { rolledBack: false, state: activeState };
    }

    const maxPending = options.maxPendingHealthBoots ?? 2;
    if (activeState.pendingHealthBoots < maxPending) {
        const incremented: HotUpdateActiveState = {
            ...activeState,
            pendingHealthBoots: activeState.pendingHealthBoots + 1
        };
        store.writeActiveStateSync(incremented);
        return { rolledBack: false, state: incremented };
    }

    markSlotBroken(store, activeState.activeVersionId);

    if (!activeState.previousVersionId) {
        store.clearActiveStateSync();
        return { rolledBack: true, state: null };
    }

    const prevVersion = store.readVersionSync(activeState.previousVersionId);
    if (!prevVersion || prevVersion.health === "broken" || prevVersion.status === "broken") {
        store.clearActiveStateSync();
        return { rolledBack: true, state: null };
    }

    const olderFallback = store.listVersionsSync()
        .filter((v) =>
            v.versionId !== prevVersion.versionId
            && v.versionId !== activeState.activeVersionId
            && v.health !== "broken"
            && v.status !== "broken"
            && v.createdAt <= prevVersion.createdAt
        )
        .sort((a, b) => b.createdAt - a.createdAt)[0]?.versionId ?? null;

    const now = Date.now();
    const restoredPaths = prevVersion.searchPaths.length > 0
        ? prevVersion.searchPaths
        : [store.resolveSlotRoot(prevVersion.versionId)];
    const restoredState: HotUpdateActiveState = {
        activeVersionId: prevVersion.versionId,
        previousVersionId: olderFallback,
        activatedAt: now,
        requiresHealthCheck: true,
        pendingHealthBoots: 0,
        searchPaths: restoredPaths
    };
    store.writeActiveStateSync(restoredState);
    store.writeVersionSync({
        ...prevVersion,
        status: "active",
        health: "pending",
        activatedAt: now,
        lastUsedAt: now
    });
    FLLogger.warn(
        `[framework][hot-update] Auto rolled back broken version "${activeState.activeVersionId}" -> "${prevVersion.versionId}".`
    );
    return { rolledBack: true, state: restoredState };
}

function markSlotBroken(store: VirtualFileHotUpdateVersionStore, versionId: string | null): void {
    if (!versionId) {
        return;
    }
    const existing = store.readVersionSync(versionId);
    if (!existing) {
        return;
    }
    store.writeVersionSync({
        ...existing,
        status: "broken",
        health: "broken"
    });
}

/**
 * 远端 JSON 热更清单结构（兼容 Cocos / Godot / Unity 统一流水线产物）。
 */
export interface ParsedRemoteHotUpdateManifest {
    /** 资源版本号。 */
    readonly version: string;
    /** 可选显式版本槽编号。 */
    readonly versionId?: string;
    /** 应用标识。 */
    readonly appId?: string;
    /** 渠道标识。 */
    readonly channel?: string;
    /** 远端包根下载地址（省略时使用 `remotePackageUrl` 或清单所在目录）。 */
    readonly packageUrl?: string;
    /** 远端完整清单 URL。 */
    readonly remoteManifestUrl?: string;
    /** 远端轻量版本清单 URL。 */
    readonly remoteVersionUrl?: string;
    /** 最小允许原生包版本。 */
    readonly minNativeVersion?: string;
    /** 最大允许原生包版本。 */
    readonly maxNativeVersion?: string;
    /** 对应原生包版本。 */
    readonly nativeVersion?: string;
    /** 对应引擎版本。 */
    readonly engineVersion?: string;
    /** 是否要求整包强更。 */
    readonly forceUpdate?: boolean;
    /** 是否允许静默预下载。 */
    readonly preloadAllowed?: boolean;
    /** 是否允许回滚至该版本。 */
    readonly rollbackAllowed?: boolean;
    /** 服务端下发的发布门控指令。 */
    readonly releaseGate?: HotUpdateReleaseGate;
    /** 自定义搜索路径（相对版本槽目录）。 */
    readonly searchPaths?: readonly string[];
    /** 资源条目映射（`assetKey -> { path?, md5?, size?, compressed? }`）。 */
    readonly assets?: Readonly<Record<string, Partial<HotUpdateManifestAsset>>>;
}

/**
 * 断点续传落盘检查点数据结构。
 */
interface PersistedDownloadCheckpoint {
    /** 目标资源版本号。 */
    readonly version: string;
    /** 目标清单 MD5 摘要。 */
    readonly manifestHash: string;
    /** 已校验完成的资源映射（`assetKey -> md5`）。 */
    readonly completedAssets: Readonly<Record<string, string>>;
    /** 检查点写入时间戳。 */
    readonly updatedAt: number;
}

/**
 * 跨引擎通用清单差分与断点续传文件热更后端配置。
 */
export interface ManifestFileHotUpdateBackendOptions {
    /** 版本槽存储实例。 */
    readonly versionStore: VirtualFileHotUpdateVersionStore;
    /** 远端 `project.manifest` 地址（完整清单 URL）。 */
    readonly remoteManifestUrl: string;
    /** 可选远端轻量 `version.manifest` 地址（若提供则先拉轻量版本再按需拉完整清单）。 */
    readonly remoteVersionUrl?: string;
    /** 可选远端资源文件根 URL（默认取 `manifest.packageUrl` 或 `remoteManifestUrl` 所在目录）。 */
    readonly remotePackageUrl?: string;
    /** 当前内置包资源版本号（默认 `"1.0.0"`）。 */
    readonly embeddedVersion?: string;
    /** 可选内置包随包清单 JSON 文本或对象（用于首次增量比对跳过未变大文件）。 */
    readonly embeddedManifest?: string | ParsedRemoteHotUpdateManifest;
    /** HTTP 下载器实现（默认使用 `FetchHotUpdateDownloader`）。 */
    readonly downloader?: HotUpdateHttpDownloader;
    /** 单请求超时毫秒数（默认 `15000`）。 */
    readonly requestTimeoutMs?: number;
    /** 单个资源下载失败最大重试次数（默认 `2`）。 */
    readonly maxAssetRetries?: number;
    /** 断点状态落盘间隔文件数（默认 `16`）。 */
    readonly checkpointIntervalFiles?: number;
    /** 断点状态落盘间隔毫秒数（默认 `500`）。 */
    readonly checkpointIntervalMs?: number;
    /** 运行时立即应用指定版本槽的宿主钩子（如 Godot 挂载 `.pck`、Unity 更新脚本搜索路径）。 */
    readonly onApplyVersion?: (
        version: HotUpdateVersionInfo,
        context: HotUpdateRuntimeApplyContext,
        store: VirtualFileHotUpdateVersionStore
    ) => Promise<void> | void;
    /** 运行时回退至内置包资源的宿主钩子。 */
    readonly onRollbackToEmbedded?: (
        context: HotUpdateRuntimeApplyContext,
        store: VirtualFileHotUpdateVersionStore
    ) => Promise<void> | void;
}

/**
 * 差分规划后的单条资源项。
 */
interface PlannedAssetEntry {
    /** 清单资源键。 */
    readonly key: string;
    /** 版本槽内相对落盘路径。 */
    readonly relativePath: string;
    /** 期望小写 MD5 摘要。 */
    readonly md5: string;
    /** 期望文件字节大小。 */
    readonly size: number;
    /** 可直接本地复用的旧槽文件路径；需重新下载时为 `null`。 */
    readonly reuseFromPath: string | null;
}

/**
 * 最近一次远端清单差分规划缓存上下文。
 */
interface CachedPlanContext {
    /** 解析后的远端清单对象。 */
    readonly remoteManifest: ParsedRemoteHotUpdateManifest;
    /** 远端清单原始 JSON 文本。 */
    readonly remoteManifestRaw: string;
    /** 远端清单 MD5 哈希。 */
    readonly manifestHash: string;
    /** 远端资源包下载基础 URL。 */
    readonly packageBaseUrl: string;
    /** 远端清单全量资源列表。 */
    readonly allAssets: readonly PlannedAssetEntry[];
    /** 实际需要从网络拉取的增量资源列表。 */
    readonly downloadAssets: readonly PlannedAssetEntry[];
}

/**
 * 跨引擎清单差分、MD5 强校验与节流断点续传热更后端（供 Godot、Unity 与通用文件宿主共用）。
 */
export class ManifestFileHotUpdateBackend implements HotUpdateBackend {
    private readonly _store: VirtualFileHotUpdateVersionStore;
    private readonly _remoteManifestUrl: string;
    private readonly _remoteVersionUrl: string | null;
    private readonly _remotePackageUrl: string | null;
    private readonly _embeddedVersion: string;
    private readonly _embeddedManifest: ParsedRemoteHotUpdateManifest | null;
    private readonly _downloader: HotUpdateHttpDownloader;
    private readonly _timeoutMs: number;
    private readonly _maxRetries: number;
    private readonly _checkpointFiles: number;
    private readonly _checkpointMs: number;
    private readonly _onApplyVersion?: ManifestFileHotUpdateBackendOptions["onApplyVersion"];
    private readonly _onRollbackToEmbedded?: ManifestFileHotUpdateBackendOptions["onRollbackToEmbedded"];
    private _lastPlan: CachedPlanContext | null = null;

    /**
     * 创建通用清单文件热更新后端。
     * @param options 后端配置。
     */
    public constructor(options: ManifestFileHotUpdateBackendOptions) {
        if (!options.remoteManifestUrl?.trim()) {
            throw new FlFrameworkException("[HotUpdate] remoteManifestUrl is required.");
        }
        this._store = options.versionStore;
        this._remoteManifestUrl = options.remoteManifestUrl.trim();
        this._remoteVersionUrl = options.remoteVersionUrl?.trim() || null;
        this._remotePackageUrl = options.remotePackageUrl?.trim() || null;
        this._embeddedVersion = options.embeddedVersion ?? "1.0.0";
        this._embeddedManifest = parseOptionalManifest(options.embeddedManifest);
        this._downloader = options.downloader ?? new FetchHotUpdateDownloader();
        this._timeoutMs = options.requestTimeoutMs ?? 15_000;
        this._maxRetries = Math.max(0, options.maxAssetRetries ?? 2);
        this._checkpointFiles = Math.max(1, options.checkpointIntervalFiles ?? DEFAULT_CHECKPOINT_FILES);
        this._checkpointMs = Math.max(0, options.checkpointIntervalMs ?? DEFAULT_CHECKPOINT_MS);
        this._onApplyVersion = options.onApplyVersion;
        this._onRollbackToEmbedded = options.onRollbackToEmbedded;
    }

    /**
     * 检查远端清单并计算与当前本地版本的差分更新计划。
     * @param request 检查请求。
     * @returns 热更新检查结果。
     */
    public async checkForUpdate(request: HotUpdateCheckRequest): Promise<HotUpdateCheckResult> {
        const localBaseline = this.resolveLocalBaseline(request.localVersion);

        if (this._remoteVersionUrl) {
            const versionManifestRaw = await this.fetchText(this._remoteVersionUrl);
            const versionManifest = parseManifestJson(versionManifestRaw, this._remoteVersionUrl);
            const nativeForceUpdate = isNativeUpgradeRequired(request.nativeVersion, versionManifest);
            if (!nativeForceUpdate && compareSemanticVersions(versionManifest.version, localBaseline.version) <= 0) {
                return {
                    supported: true,
                    hasUpdate: false,
                    localVersion: localBaseline.version,
                    remoteVersion: versionManifest.version,
                    remoteVersionId: versionManifest.versionId ?? `v_${sanitizeSlotSegment(versionManifest.version)}`,
                    totalFiles: 0,
                    totalBytes: 0,
                    forceUpdate: false,
                    preloadAllowed: versionManifest.preloadAllowed !== false,
                    manifest: toManifestInfo(versionManifest, computeHotUpdateMd5Hex(encodeUtf8(versionManifestRaw)), 0, 0),
                    releaseGate: versionManifest.releaseGate
                };
            }
        }

        const remoteManifestRaw = await this.fetchText(this._remoteManifestUrl);
        const remoteManifest = parseManifestJson(remoteManifestRaw, this._remoteManifestUrl);
        const manifestHash = computeHotUpdateMd5Hex(encodeUtf8(remoteManifestRaw));
        const forceUpdate = Boolean(remoteManifest.forceUpdate) || isNativeUpgradeRequired(request.nativeVersion, remoteManifest);
        const versionComparison = compareSemanticVersions(remoteManifest.version, localBaseline.version);
        const remoteVersionId = remoteManifest.versionId ?? `v_${sanitizeSlotSegment(remoteManifest.version)}`;

        if (forceUpdate && isNativeUpgradeRequired(request.nativeVersion, remoteManifest)) {
            return {
                supported: true,
                hasUpdate: true,
                localVersion: localBaseline.version,
                remoteVersion: remoteManifest.version,
                remoteVersionId,
                totalFiles: 0,
                totalBytes: 0,
                forceUpdate: true,
                preloadAllowed: false,
                manifest: toManifestInfo(remoteManifest, manifestHash, 0, 0),
                releaseGate: remoteManifest.releaseGate
            };
        }

        const plan = this.buildDifferentialPlan(remoteManifest, remoteManifestRaw, manifestHash, localBaseline);
        this._lastPlan = plan;

        const hasDiff = versionComparison > 0 || (versionComparison === 0 && plan.downloadAssets.length > 0 && manifestHash !== localBaseline.manifestHash);
        const totalFiles = hasDiff ? plan.downloadAssets.length : 0;
        let totalBytes = 0;
        if (hasDiff) {
            for (let i = 0; i < plan.downloadAssets.length; i++) {
                totalBytes += plan.downloadAssets[i].size;
            }
        }

        return {
            supported: true,
            hasUpdate: hasDiff,
            localVersion: localBaseline.version,
            remoteVersion: remoteManifest.version,
            remoteVersionId,
            totalFiles,
            totalBytes,
            forceUpdate,
            preloadAllowed: remoteManifest.preloadAllowed !== false,
            manifest: toManifestInfo(remoteManifest, manifestHash, totalFiles, totalBytes),
            releaseGate: remoteManifest.releaseGate
        };
    }

    /**
     * 执行差分下载、断点续传、MD5 强校验与临时槽原子提交。
     * @param request 下载请求。
     * @param reportProgress 进度上报回调。
     * @returns 下载结果。
     */
    public async downloadUpdate(
        request: HotUpdateDownloadRequest,
        reportProgress: HotUpdateProgressReporter
    ): Promise<HotUpdateDownloadResult> {
        let plan = this._lastPlan;
        if (!plan || (request.checkResult?.remoteVersion && plan.remoteManifest.version !== request.checkResult.remoteVersion)) {
            const remoteManifestRaw = await this.fetchText(this._remoteManifestUrl);
            const remoteManifest = parseManifestJson(remoteManifestRaw, this._remoteManifestUrl);
            const manifestHash = computeHotUpdateMd5Hex(encodeUtf8(remoteManifestRaw));
            const baseline = this.resolveLocalBaseline(request.checkResult?.localVersion);
            plan = this.buildDifferentialPlan(remoteManifest, remoteManifestRaw, manifestHash, baseline);
            this._lastPlan = plan;
        }

        const fs = this._store.fs;
        const formalSlotRoot = this._store.resolveSlotRoot(request.versionId);
        const tempSlotRoot = `${formalSlotRoot}_temp`;
        fs.ensureDirectory(tempSlotRoot);

        const checkpointPath = joinHotUpdatePath(tempSlotRoot, DOWNLOAD_STATE_FILE_NAME);
        const existingCheckpoint = this.readCheckpoint(checkpointPath, plan.remoteManifest.version, plan.manifestHash);
        const completedMap: Record<string, string> = existingCheckpoint ? { ...existingCheckpoint.completedAssets } : {};
        const resumed = Boolean(existingCheckpoint && Object.keys(completedMap).length > 0);

        // 1. 先复用上一本地版本槽中未发生变更的已校验文件，避免重复网络拉取
        for (let i = 0; i < plan.allAssets.length; i++) {
            const entry = plan.allAssets[i];
            if (!entry.reuseFromPath) {
                continue;
            }
            const targetPath = joinHotUpdatePath(tempSlotRoot, entry.relativePath);
            if (completedMap[entry.key] === entry.md5 && fs.fileExists(targetPath)) {
                continue;
            }
            const reusedBytes = fs.readBytes(entry.reuseFromPath);
            if (reusedBytes && verifyBytesIntegrity(reusedBytes, entry.md5, entry.size)) {
                fs.writeBytes(targetPath, reusedBytes);
                completedMap[entry.key] = entry.md5;
            }
        }

        const totalFiles = plan.downloadAssets.length;
        let totalBytes = 0;
        for (let i = 0; i < totalFiles; i++) {
            totalBytes += plan.downloadAssets[i].size;
        }

        let downloadedFiles = 0;
        let downloadedBytes = 0;
        const startTimeMs = Date.now();
        let dirtySinceFlush = 0;
        let lastFlushTimeMs = startTimeMs;

        const flushCheckpoint = (force: boolean): void => {
            if (!force && dirtySinceFlush < this._checkpointFiles && Date.now() - lastFlushTimeMs < this._checkpointMs) {
                return;
            }
            if (dirtySinceFlush === 0 && !force) {
                return;
            }
            const data: PersistedDownloadCheckpoint = {
                version: plan!.remoteManifest.version,
                manifestHash: plan!.manifestHash,
                completedAssets: completedMap,
                updatedAt: Date.now()
            };
            fs.writeText(checkpointPath, JSON.stringify(data));
            dirtySinceFlush = 0;
            lastFlushTimeMs = Date.now();
        };

        const failedAssets: string[] = [];
        const speedTracker = new HotUpdateSpeedTracker();
        speedTracker.reset(startTimeMs);

        try {
            for (let i = 0; i < totalFiles; i++) {
                const asset = plan.downloadAssets[i];
                const targetPath = joinHotUpdatePath(tempSlotRoot, asset.relativePath);

                // 断点续传：若上次临时槽已落盘且 MD5 吻合则直接跳过下载
                if (completedMap[asset.key] === asset.md5 && fs.fileExists(targetPath)) {
                    const cachedBytes = fs.readBytes(targetPath);
                    if (cachedBytes && verifyBytesIntegrity(cachedBytes, asset.md5, asset.size)) {
                        downloadedFiles++;
                        downloadedBytes += asset.size || cachedBytes.byteLength;
                        const speedSnap = speedTracker.recordResumedBaseline(downloadedBytes, totalBytes, Date.now());
                        reportProgress(buildProgressSnapshot(
                            "download_assets",
                            downloadedFiles,
                            totalFiles,
                            downloadedBytes,
                            totalBytes,
                            asset.key,
                            speedSnap,
                            true,
                            0
                        ));
                        continue;
                    }
                }

                const assetUrl = joinUrl(plan.packageBaseUrl, asset.relativePath);
                let attempt = 0;
                let succeeded = false;

                while (attempt <= this._maxRetries && !succeeded) {
                    const phase = attempt === 0 ? "download_assets" : "retry_failed_assets";
                    try {
                        const response = await this._downloader.download({
                            url: assetUrl,
                            responseType: "bytes",
                            timeoutMs: this._timeoutMs
                        });
                        if (response.status < 200 || response.status >= 300 || !response.bytes) {
                            throw new FlFrameworkException(`HTTP ${response.status} for ${assetUrl}`);
                        }
                        if (!verifyBytesIntegrity(response.bytes, asset.md5, asset.size)) {
                            throw new FlFrameworkException(`MD5/size verification failed for "${asset.relativePath}"`);
                        }
                        if (!fs.writeBytes(targetPath, response.bytes)) {
                            throw new FlFrameworkException(`Failed to write "${targetPath}"`);
                        }

                        completedMap[asset.key] = asset.md5;
                        dirtySinceFlush++;
                        downloadedFiles++;
                        downloadedBytes += asset.size || response.bytes.byteLength;
                        flushCheckpoint(false);
                        const speedSnap = speedTracker.sample(downloadedBytes, totalBytes, Date.now(), false);
                        reportProgress(buildProgressSnapshot(
                            phase,
                            downloadedFiles,
                            totalFiles,
                            downloadedBytes,
                            totalBytes,
                            asset.key,
                            speedSnap,
                            resumed,
                            attempt
                        ));
                        succeeded = true;
                    } catch (err) {
                        attempt++;
                        if (attempt > this._maxRetries) {
                            failedAssets.push(asset.key);
                            FLLogger.warn(
                                `[framework][hot-update] Asset "${asset.key}" failed after ${attempt} attempt(s): ${err instanceof Error ? err.message : String(err)}`
                            );
                        }
                    }
                }
            }
        } catch (unexpectedError) {
            flushCheckpoint(true);
            throw unexpectedError;
        }

        if (failedAssets.length > 0) {
            flushCheckpoint(true);
            return {
                versionId: request.versionId,
                version: plan.remoteManifest.version,
                manifestHash: plan.manifestHash,
                totalFiles,
                totalBytes,
                downloadedFiles,
                downloadedBytes,
                searchPaths: [formalSlotRoot],
                resumed,
                failedAssets,
                manifest: toManifestInfo(plan.remoteManifest, plan.manifestHash, totalFiles, totalBytes)
            };
        }

        // 写入完整清单并移除临时断点文件后原子提交为正式版本槽
        const verifySpeedSnap = speedTracker.sample(downloadedBytes, totalBytes, Date.now(), false);
        reportProgress(buildProgressSnapshot(
            "verify",
            downloadedFiles,
            totalFiles,
            downloadedBytes,
            totalBytes,
            "",
            verifySpeedSnap,
            resumed,
            0
        ));
        fs.writeText(joinHotUpdatePath(tempSlotRoot, SLOT_MANIFEST_FILE_NAME), plan.remoteManifestRaw);
        fs.removeFile(checkpointPath);
        commitTempSlotToFormal(fs, tempSlotRoot, formalSlotRoot);

        const resolvedSearchPaths = buildSlotSearchPaths(formalSlotRoot, plan.remoteManifest.searchPaths);
        return {
            versionId: request.versionId,
            version: plan.remoteManifest.version,
            manifestHash: plan.manifestHash,
            totalFiles,
            totalBytes,
            downloadedFiles,
            downloadedBytes,
            searchPaths: resolvedSearchPaths,
            resumed,
            failedAssets: [],
            manifest: {
                ...toManifestInfo(plan.remoteManifest, plan.manifestHash, totalFiles, totalBytes),
                searchPaths: resolvedSearchPaths
            }
        };
    }

    /**
     * 恢复未完成的断点续传下载任务。
     * @param request 下载请求。
     * @param reportProgress 进度上报回调。
     * @returns 下载结果。
     */
    public async resumeUpdate(
        request: HotUpdateDownloadRequest,
        reportProgress: HotUpdateProgressReporter
    ): Promise<HotUpdateDownloadResult> {
        return this.downloadUpdate({ ...request, mode: "resume" }, reportProgress);
    }

    /**
     * 将激活版本立即应用到宿主运行时。
     * @param version 目标版本槽信息。
     * @param context 应用原因上下文。
     */
    public async applyVersion(version: HotUpdateVersionInfo, context: HotUpdateRuntimeApplyContext): Promise<void> {
        if (this._onApplyVersion) {
            await this._onApplyVersion(version, context, this._store);
        }
    }

    /**
     * 回退到内置包资源并通知宿主清理热更覆盖层。
     * @param context 应用原因上下文。
     */
    public async rollbackToEmbedded(context: HotUpdateRuntimeApplyContext): Promise<void> {
        if (this._onRollbackToEmbedded) {
            await this._onRollbackToEmbedded(context, this._store);
        }
    }

    /**
     * 释放缓存的差分计划引用。
     */
    public dispose(): void {
        this._lastPlan = null;
    }

    private async fetchText(url: string): Promise<string> {
        const res = await this._downloader.download({
            url,
            responseType: "text",
            timeoutMs: this._timeoutMs
        });
        if (res.status < 200 || res.status >= 300 || typeof res.text !== "string") {
            throw new FlFrameworkException(`[HotUpdate] Failed to download manifest "${url}" (HTTP ${res.status}).`);
        }
        return res.text;
    }

    private resolveLocalBaseline(explicitLocalVersion?: string): {
        readonly version: string;
        readonly manifestHash: string | null;
        readonly slotRoot: string | null;
        readonly manifest: ParsedRemoteHotUpdateManifest | null;
    } {
        const activeState = this._store.readActiveStateSync();
        if (activeState?.activeVersionId) {
            const activeVersion = this._store.readVersionSync(activeState.activeVersionId);
            if (activeVersion && activeVersion.health !== "broken" && activeVersion.status !== "broken") {
                const slotRoot = this._store.resolveSlotRoot(activeVersion.versionId);
                const manifestText = this._store.fs.readText(this._store.resolveSlotManifestPath(activeVersion.versionId));
                return {
                    version: explicitLocalVersion ?? activeVersion.version,
                    manifestHash: activeVersion.manifestHash || null,
                    slotRoot,
                    manifest: parseOptionalManifest(manifestText ?? undefined)
                };
            }
        }
        return {
            version: explicitLocalVersion ?? this._embeddedVersion,
            manifestHash: null,
            slotRoot: null,
            manifest: this._embeddedManifest
        };
    }

    private buildDifferentialPlan(
        remoteManifest: ParsedRemoteHotUpdateManifest,
        remoteManifestRaw: string,
        manifestHash: string,
        baseline: {
            readonly slotRoot: string | null;
            readonly manifest: ParsedRemoteHotUpdateManifest | null;
        }
    ): CachedPlanContext {
        const packageBaseUrl = (
            this._remotePackageUrl
            ?? remoteManifest.packageUrl
            ?? dirnameHotUpdatePath(this._remoteManifestUrl)
        ).replace(/\/+$/, "");

        const remoteAssets = remoteManifest.assets ?? {};
        const baselineAssets = baseline.manifest?.assets ?? {};
        const allAssets: PlannedAssetEntry[] = [];
        const downloadAssets: PlannedAssetEntry[] = [];

        const keys = Object.keys(remoteAssets).sort();
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const item = remoteAssets[key] ?? {};
            const relativePath = (item.path ?? key).replace(/^[\\/]+/, "").replace(/\\/g, "/");
            const md5 = (item.md5 ?? "").toLowerCase();
            const size = typeof item.size === "number" && item.size >= 0 ? item.size : 0;

            const prevItem = baselineAssets[key];
            const prevMd5 = (prevItem?.md5 ?? "").toLowerCase();
            const prevPath = (prevItem?.path ?? key).replace(/^[\\/]+/, "").replace(/\\/g, "/");
            const unchangedInBaseline = Boolean(md5 && prevMd5 && md5 === prevMd5);

            if (unchangedInBaseline && baseline.slotRoot) {
                const candidateLocalPath = joinHotUpdatePath(baseline.slotRoot, prevPath);
                if (this._store.fs.fileExists(candidateLocalPath)) {
                    allAssets.push({
                        key,
                        relativePath,
                        md5,
                        size,
                        reuseFromPath: candidateLocalPath
                    });
                    continue;
                }
            } else if (unchangedInBaseline && !baseline.slotRoot && this._embeddedManifest) {
                // 内置包中已有完全一致的资源，无需下载
                allAssets.push({
                    key,
                    relativePath,
                    md5,
                    size,
                    reuseFromPath: null
                });
                continue;
            }

            const entry: PlannedAssetEntry = {
                key,
                relativePath,
                md5,
                size,
                reuseFromPath: null
            };
            allAssets.push(entry);
            downloadAssets.push(entry);
        }

        return {
            remoteManifest,
            remoteManifestRaw,
            manifestHash,
            packageBaseUrl,
            allAssets,
            downloadAssets
        };
    }

    private readCheckpoint(
        checkpointPath: string,
        expectedVersion: string,
        expectedHash: string
    ): PersistedDownloadCheckpoint | null {
        const raw = this._store.fs.readText(checkpointPath);
        if (!raw) {
            return null;
        }
        try {
            const parsed = JSON.parse(raw) as PersistedDownloadCheckpoint;
            if (
                parsed.version === expectedVersion
                && parsed.manifestHash === expectedHash
                && parsed.completedAssets
                && typeof parsed.completedAssets === "object"
            ) {
                return parsed;
            }
            return null;
        } catch {
            return null;
        }
    }
}

function parseOptionalManifest(input?: string | ParsedRemoteHotUpdateManifest): ParsedRemoteHotUpdateManifest | null {
    if (!input) {
        return null;
    }
    if (typeof input === "string") {
        try {
            return parseManifestJson(input, "<embedded>");
        } catch {
            return null;
        }
    }
    return input;
}

function parseManifestJson(rawText: string, sourceLabel: string): ParsedRemoteHotUpdateManifest {
    let parsed: ParsedRemoteHotUpdateManifest;
    try {
        parsed = JSON.parse(rawText) as ParsedRemoteHotUpdateManifest;
    } catch (err) {
        throw new FlFrameworkException(
            `[HotUpdate] Invalid manifest JSON from "${sourceLabel}": ${err instanceof Error ? err.message : String(err)}`
        );
    }
    if (!parsed || typeof parsed !== "object" || typeof parsed.version !== "string" || !parsed.version.trim()) {
        throw new FlFrameworkException(`[HotUpdate] Manifest from "${sourceLabel}" is missing valid "version".`);
    }
    return parsed;
}

/**
 * 比较两个语义化版本号（如 `"1.3.1"` vs `"1.4.0"`）。
 * @param left 左版本号。
 * @param right 右版本号。
 * @returns `left > right` 返回 `1`，相等返回 `0`，小于返回 `-1`。
 */
export function compareSemanticVersions(left: string, right: string): number {
    const leftParts = left.trim().replace(/^v/i, "").split(/[.-]/);
    const rightParts = right.trim().replace(/^v/i, "").split(/[.-]/);
    const len = Math.max(leftParts.length, rightParts.length);
    for (let i = 0; i < len; i++) {
        const lRaw = leftParts[i] ?? "0";
        const rRaw = rightParts[i] ?? "0";
        const lNum = Number(lRaw);
        const rNum = Number(rRaw);
        if (!Number.isNaN(lNum) && !Number.isNaN(rNum)) {
            if (lNum !== rNum) {
                return lNum > rNum ? 1 : -1;
            }
        } else if (lRaw !== rRaw) {
            return lRaw > rRaw ? 1 : -1;
        }
    }
    return 0;
}

function isNativeUpgradeRequired(currentNativeVersion: string | undefined, manifest: ParsedRemoteHotUpdateManifest): boolean {
    if (!currentNativeVersion || !manifest.minNativeVersion) {
        return false;
    }
    return compareSemanticVersions(currentNativeVersion, manifest.minNativeVersion) < 0;
}

function toManifestInfo(
    manifest: ParsedRemoteHotUpdateManifest,
    manifestHash: string,
    totalFiles: number,
    totalBytes: number
): HotUpdateManifestInfo {
    return {
        appId: manifest.appId,
        channel: manifest.channel,
        version: manifest.version,
        versionId: manifest.versionId ?? `v_${sanitizeSlotSegment(manifest.version)}`,
        manifestHash,
        nativeVersion: manifest.nativeVersion,
        minNativeVersion: manifest.minNativeVersion,
        maxNativeVersion: manifest.maxNativeVersion,
        engineVersion: manifest.engineVersion,
        forceUpdate: manifest.forceUpdate,
        preloadAllowed: manifest.preloadAllowed,
        rollbackAllowed: manifest.rollbackAllowed,
        totalFiles,
        totalBytes,
        searchPaths: manifest.searchPaths,
        raw: manifest
    };
}

function verifyBytesIntegrity(bytes: Uint8Array, expectedMd5: string, expectedSize: number): boolean {
    if (expectedSize > 0 && bytes.byteLength !== expectedSize) {
        return false;
    }
    if (expectedMd5 && computeHotUpdateMd5Hex(bytes) !== expectedMd5.toLowerCase()) {
        return false;
    }
    return true;
}

function joinUrl(baseUrl: string, relativePath: string): string {
    return `${baseUrl.replace(/\/+$/, "")}/${relativePath.replace(/^\/+/, "")}`;
}

function buildProgressSnapshot(
    phase: "download_assets" | "retry_failed_assets" | "verify",
    downloadedFiles: number,
    totalFiles: number,
    downloadedBytes: number,
    totalBytes: number,
    currentAssetId: string,
    speedSnap: HotUpdateSpeedSampleResult,
    isResuming: boolean,
    retryCount: number
) {
    return {
        phase,
        downloadedFiles,
        totalFiles,
        downloadedBytes,
        totalBytes,
        percentByFile: totalFiles > 0 ? Math.min(1, downloadedFiles / totalFiles) : 1,
        percentByBytes: totalBytes > 0 ? Math.min(1, downloadedBytes / totalBytes) : (totalFiles > 0 ? Math.min(1, downloadedFiles / totalFiles) : 1),
        currentAssetId,
        speedBytesPerSecond: speedSnap.bytesPerSecond,
        bytesPerSecond: speedSnap.bytesPerSecond,
        averageBytesPerSecond: speedSnap.averageBytesPerSecond,
        estimatedRemainingSeconds: speedSnap.etaSeconds,
        etaSeconds: speedSnap.etaSeconds,
        isResuming,
        retryCount
    };
}

function commitTempSlotToFormal(fs: HotUpdateVirtualFileSystem, tempSlotRoot: string, formalSlotRoot: string): void {
    // 若 formalSlotRoot 已包含 state.json，先备份保留它
    const existingStateText = fs.readText(joinHotUpdatePath(formalSlotRoot, SLOT_STATE_FILE_NAME));
    if (fs.rename) {
        fs.removeDirectory(formalSlotRoot);
        if (fs.rename(tempSlotRoot, formalSlotRoot)) {
            if (existingStateText && !fs.fileExists(joinHotUpdatePath(formalSlotRoot, SLOT_STATE_FILE_NAME))) {
                fs.writeText(joinHotUpdatePath(formalSlotRoot, SLOT_STATE_FILE_NAME), existingStateText);
            }
            return;
        }
    }
    throw new FlFrameworkException(
        `[HotUpdate] VirtualFileSystem failed to commit temporary slot "${tempSlotRoot}" -> "${formalSlotRoot}".`
    );
}

function buildSlotSearchPaths(formalSlotRoot: string, manifestSearchPaths?: readonly string[]): readonly string[] {
    const out: string[] = [formalSlotRoot];
    if (manifestSearchPaths) {
        for (let i = 0; i < manifestSearchPaths.length; i++) {
            const rel = manifestSearchPaths[i].trim();
            if (!rel || rel === "." || rel === "./") {
                continue;
            }
            const resolved = joinHotUpdatePath(formalSlotRoot, rel);
            if (!out.includes(resolved)) {
                out.push(resolved);
            }
        }
    }
    return out;
}
