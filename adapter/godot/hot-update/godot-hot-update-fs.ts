import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import {
    HotUpdateVirtualFileSystem,
    joinHotUpdatePath,
    normalizeHotUpdatePath
} from "../../../src/hot-update/manifest-file-hot-update-engine";

declare const require: ((moduleId: string) => unknown) | undefined;

const GODOT_FILE_WRITE_MODE = 2;

/**
 * Godot `FileAccess` 实例最小结构化契约（零全局 `godot` 模块类型污染）。
 */
export interface GodotFileAccessHandleLike {
    /**
     * 写入文本内容。
     * @param content 文本内容。
     * @returns 可选布尔写入状态。
     */
    store_string?(content: string): boolean | void;
    /**
     * 写入二进制缓冲。
     * @param buffer 字节数组。
     * @returns 可选布尔写入状态。
     */
    store_buffer?(buffer: Uint8Array): boolean | void;
    /**
     * 刷新缓冲区。
     */
    flush?(): void;
    /**
     * 关闭文件句柄。
     */
    close?(): void;
}

/**
 * Godot 4 热更新宿主桥接契约（兼容 GodotJS `FileAccess` / `DirAccess` / `ProjectSettings` 与单元测试模拟桩）。
 */
export interface GodotHotUpdateHostLike {
    /** Godot `FileAccess` 静态接口。 */
    readonly FileAccess?: {
        /**
         * 判断文件是否存在。
         * @param path 文件路径（如 `user://...`）。
         * @returns 存在时返回 `true`。
         */
        file_exists(path: string): boolean;
        /**
         * 读取 UTF-8 文本文件。
         * @param path 文件路径。
         * @returns 文件文本。
         */
        get_file_as_string(path: string): string;
        /**
         * 读取文件字节数组。
         * @param path 文件路径。
         * @returns 字节数组或 `ArrayBuffer`。
         */
        get_file_as_bytes(path: string): Uint8Array | ArrayBuffer | ArrayLike<number>;
        /**
         * 以指定模式打开文件句柄（`2 = WRITE`）。
         * @param path 文件路径。
         * @param modeFlags 打开模式常量。
         * @returns 文件句柄或 `null`。
         */
        open(path: string, modeFlags: number): GodotFileAccessHandleLike | null | undefined;
        /** 可选写入模式枚举值（默认 `2`）。 */
        readonly ModeFlags?: { readonly WRITE?: number };
    };
    /** Godot `DirAccess` 静态接口。 */
    readonly DirAccess?: {
        /**
         * 判断目录是否存在。
         * @param path 目录路径。
         * @returns 存在时返回 `true`。
         */
        dir_exists_absolute(path: string): boolean;
        /**
         * 递归创建目录（返回 `0` / `0n` 表示 `OK`）。
         * @param path 目录路径。
         * @returns Godot `Error` 状态码或布尔值。
         */
        make_dir_recursive_absolute(path: string): number | bigint | boolean | void;
        /**
         * 删除单个文件或空目录（返回 `0` / `0n` 表示 `OK`）。
         * @param path 目标路径。
         * @returns Godot `Error` 状态码或布尔值。
         */
        remove_absolute(path: string): number | bigint | boolean | void;
        /**
         * 重命名文件或目录（返回 `0` / `0n` 表示 `OK`）。
         * @param fromPath 原路径。
         * @param toPath 新路径。
         * @returns Godot `Error` 状态码或布尔值。
         */
        rename_absolute?(fromPath: string, toPath: string): number | bigint | boolean | void;
        /**
         * 列出目录下的直接子目录名称。
         * @param path 目录路径。
         * @returns 子目录名称集合。
         */
        get_directories_at?(path: string): ArrayLike<string>;
        /**
         * 列出目录下的直接文件名称。
         * @param path 目录路径。
         * @returns 文件名称集合。
         */
        get_files_at?(path: string): ArrayLike<string>;
    };
    /** Godot `ProjectSettings` 单例接口。 */
    readonly ProjectSettings?: {
        /**
         * 动态挂载 `.pck` 或 `.zip` 资源包到 `res://` 虚拟文件系统。
         * @param pack 资源包路径（如 `user://.../patch.pck`）。
         * @param replaceFiles 是否覆盖已有同名 `res://` 资源（默认 `true`）。
         * @param offset 包字节偏移（默认 `0`）。
         * @returns 挂载成功返回 `true`。
         */
        load_resource_pack(pack: string, replaceFiles?: boolean, offset?: number): boolean;
        /**
         * 将 `user://` 或 `res://` 路径转换为操作系统原生绝对路径。
         * @param path Godot 虚拟路径。
         * @returns 原生路径字符串。
         */
        globalize_path?(path: string): string;
    };
}

let cachedGodotHostProbe: GodotHotUpdateHostLike | null | undefined;

/**
 * 自动探测当前运行时的 Godot 热更新宿主命名空间。
 * @param explicitHost 可选显式注入宿主。
 * @returns 解析到的宿主对象或 `null`。
 */
export function resolveGodotHotUpdateHost(explicitHost?: GodotHotUpdateHostLike | null): GodotHotUpdateHostLike | null {
    if (explicitHost) {
        return explicitHost;
    }
    const globalCandidate = (globalThis as unknown as { godot?: GodotHotUpdateHostLike }).godot;
    if (globalCandidate && (globalCandidate.FileAccess || globalCandidate.ProjectSettings)) {
        return globalCandidate;
    }
    if (cachedGodotHostProbe !== undefined) {
        return cachedGodotHostProbe;
    }
    if (typeof require === "function") {
        try {
            const mod = require("godot") as GodotHotUpdateHostLike | undefined;
            if (mod && (mod.FileAccess || mod.ProjectSettings)) {
                cachedGodotHostProbe = mod;
                return mod;
            }
        } catch {
            // 非 Godot 原生宿主环境忽略
        }
    }
    cachedGodotHostProbe = null;
    return null;
}

function isGodotErrorOk(result: number | bigint | boolean | void): boolean {
    if (result === undefined) {
        return true;
    }
    if (typeof result === "boolean") {
        return result;
    }
    if (typeof result === "bigint") {
        return result === 0n;
    }
    return result === 0;
}

/**
 * 基于 Godot 4 `FileAccess` / `DirAccess` 的 `user://` 热更新虚拟文件系统实现。
 */
export class GodotHotUpdateFileSystem implements HotUpdateVirtualFileSystem {
    private readonly _host: GodotHotUpdateHostLike;
    private readonly _writableRoot: string;

    /**
     * 创建 Godot 热更新文件系统适配器。
     * @param host 可选显式注入的 Godot 宿主桥接对象。
     * @param writableRoot 默认可写根目录（默认 `"user://"`）。
     */
    public constructor(host?: GodotHotUpdateHostLike | null, writableRoot = "user://") {
        const resolved = resolveGodotHotUpdateHost(host);
        if (!resolved?.FileAccess || !resolved?.DirAccess) {
            throw new FlFrameworkException(
                "[GodotHotUpdate] Missing Godot FileAccess/DirAccess host; pass fs or godotHost in options."
            );
        }
        this._host = resolved;
        this._writableRoot = normalizeHotUpdatePath(writableRoot);
    }

    /**
     * 获取 Godot 默认可写根目录（`user://`）。
     * @returns 可写根目录字符串。
     */
    public getWritableRoot(): string {
        return this._writableRoot;
    }

    /**
     * 判断文件是否存在。
     * @param filePath 文件路径。
     * @returns 存在时返回 `true`。
     */
    public fileExists(filePath: string): boolean {
        return Boolean(this._host.FileAccess!.file_exists(normalizeHotUpdatePath(filePath)));
    }

    /**
     * 判断目录是否存在。
     * @param dirPath 目录路径。
     * @returns 存在时返回 `true`。
     */
    public directoryExists(dirPath: string): boolean {
        return Boolean(this._host.DirAccess!.dir_exists_absolute(normalizeHotUpdatePath(dirPath)));
    }

    /**
     * 递归确保目录存在。
     * @param dirPath 目录路径。
     * @returns 成功或已存在返回 `true`。
     */
    public ensureDirectory(dirPath: string): boolean {
        const norm = normalizeHotUpdatePath(dirPath);
        if (this.directoryExists(norm)) {
            return true;
        }
        const res = this._host.DirAccess!.make_dir_recursive_absolute(norm);
        return isGodotErrorOk(res) || this.directoryExists(norm);
    }

    /**
     * 读取 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @returns 文件文本或 `null`。
     */
    public readText(filePath: string): string | null {
        const norm = normalizeHotUpdatePath(filePath);
        if (!this.fileExists(norm)) {
            return null;
        }
        return this._host.FileAccess!.get_file_as_string(norm);
    }

    /**
     * 写入 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @param content 文本内容。
     * @returns 写入成功返回 `true`。
     */
    public writeText(filePath: string, content: string): boolean {
        const norm = normalizeHotUpdatePath(filePath);
        this.ensureParentDir(norm);
        const writeFlag = this._host.FileAccess!.ModeFlags?.WRITE ?? GODOT_FILE_WRITE_MODE;
        const handle = this._host.FileAccess!.open(norm, writeFlag);
        if (!handle || typeof handle.store_string !== "function") {
            return false;
        }
        try {
            const ok = handle.store_string(content);
            handle.flush?.();
            return ok !== false;
        } finally {
            handle.close?.();
        }
    }

    /**
     * 读取二进制文件字节。
     * @param filePath 文件路径。
     * @returns `Uint8Array` 或 `null`。
     */
    public readBytes(filePath: string): Uint8Array | null {
        const norm = normalizeHotUpdatePath(filePath);
        if (!this.fileExists(norm)) {
            return null;
        }
        const raw = this._host.FileAccess!.get_file_as_bytes(norm);
        if (raw instanceof Uint8Array) {
            return raw;
        }
        if (raw instanceof ArrayBuffer) {
            return new Uint8Array(raw);
        }
        return Array.isArray(raw) || (raw && typeof raw.length === "number")
            ? Uint8Array.from(raw as ArrayLike<number>)
            : null;
    }

    /**
     * 写入二进制文件字节。
     * @param filePath 文件路径。
     * @param data 字节视图。
     * @returns 写入成功返回 `true`。
     */
    public writeBytes(filePath: string, data: Uint8Array): boolean {
        const norm = normalizeHotUpdatePath(filePath);
        this.ensureParentDir(norm);
        const writeFlag = this._host.FileAccess!.ModeFlags?.WRITE ?? GODOT_FILE_WRITE_MODE;
        const handle = this._host.FileAccess!.open(norm, writeFlag);
        if (!handle || typeof handle.store_buffer !== "function") {
            return false;
        }
        try {
            const ok = handle.store_buffer(data);
            handle.flush?.();
            return ok !== false;
        } finally {
            handle.close?.();
        }
    }

    /**
     * 删除单个文件。
     * @param filePath 文件路径。
     * @returns 删除成功或文件不存在时返回 `true`。
     */
    public removeFile(filePath: string): boolean {
        const norm = normalizeHotUpdatePath(filePath);
        if (!this.fileExists(norm)) {
            return true;
        }
        return isGodotErrorOk(this._host.DirAccess!.remove_absolute(norm));
    }

    /**
     * 递归删除目录及其全部内容。
     * @param dirPath 目录路径。
     * @returns 删除成功返回 `true`。
     */
    public removeDirectory(dirPath: string): boolean {
        const norm = normalizeHotUpdatePath(dirPath);
        if (!this.directoryExists(norm)) {
            return true;
        }
        const dirApi = this._host.DirAccess!;
        if (dirApi.get_files_at) {
            const files = dirApi.get_files_at(norm);
            for (let i = 0; i < files.length; i++) {
                this.removeFile(joinHotUpdatePath(norm, files[i]));
            }
        }
        if (dirApi.get_directories_at) {
            const subDirs = dirApi.get_directories_at(norm);
            for (let i = 0; i < subDirs.length; i++) {
                const sub = subDirs[i];
                if (sub && sub !== "." && sub !== "..") {
                    this.removeDirectory(joinHotUpdatePath(norm, sub));
                }
            }
        }
        return isGodotErrorOk(dirApi.remove_absolute(norm));
    }

    /**
     * 重命名目录或文件（若底层跨区不支持则回退为递归拷贝加删除）。
     * @param fromPath 原路径。
     * @param toPath 目标路径。
     * @returns 成功返回 `true`。
     */
    public rename(fromPath: string, toPath: string): boolean {
        const fromNorm = normalizeHotUpdatePath(fromPath);
        const toNorm = normalizeHotUpdatePath(toPath);
        const dirApi = this._host.DirAccess!;
        if (dirApi.rename_absolute) {
            const res = dirApi.rename_absolute(fromNorm, toNorm);
            if (isGodotErrorOk(res)) {
                return true;
            }
        }
        if (this.directoryExists(fromNorm) && this.copyDirectoryFallback(fromNorm, toNorm)) {
            this.removeDirectory(fromNorm);
            return true;
        }
        return false;
    }

    /**
     * 列出指定目录下的直接子目录名称。
     * @param dirPath 父目录路径。
     * @returns 子目录名称列表。
     */
    public listSubdirectories(dirPath: string): readonly string[] {
        const norm = normalizeHotUpdatePath(dirPath);
        if (!this.directoryExists(norm) || !this._host.DirAccess!.get_directories_at) {
            return [];
        }
        const raw = this._host.DirAccess!.get_directories_at(norm);
        const out: string[] = [];
        for (let i = 0; i < raw.length; i++) {
            const name = raw[i];
            if (name && name !== "." && name !== "..") {
                out.push(name);
            }
        }
        return out;
    }

    private ensureParentDir(filePath: string): void {
        const protoMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)(.*)$/.exec(filePath);
        if (protoMatch) {
            const idx = protoMatch[2].lastIndexOf("/");
            if (idx > 0) {
                this.ensureDirectory(`${protoMatch[1]}${protoMatch[2].slice(0, idx)}`);
            }
            return;
        }
        const idx = filePath.lastIndexOf("/");
        if (idx > 0) {
            this.ensureDirectory(filePath.slice(0, idx));
        }
    }

    private copyDirectoryFallback(srcDir: string, dstDir: string): boolean {
        const dirApi = this._host.DirAccess!;
        if (!dirApi.get_files_at || !dirApi.get_directories_at) {
            return false;
        }
        this.ensureDirectory(dstDir);
        const files = dirApi.get_files_at(srcDir);
        for (let i = 0; i < files.length; i++) {
            const name = files[i];
            const bytes = this.readBytes(joinHotUpdatePath(srcDir, name));
            if (!bytes || !this.writeBytes(joinHotUpdatePath(dstDir, name), bytes)) {
                return false;
            }
        }
        const dirs = dirApi.get_directories_at(srcDir);
        for (let i = 0; i < dirs.length; i++) {
            const sub = dirs[i];
            if (sub && sub !== "." && sub !== "..") {
                if (!this.copyDirectoryFallback(joinHotUpdatePath(srcDir, sub), joinHotUpdatePath(dstDir, sub))) {
                    return false;
                }
            }
        }
        return true;
    }
}
