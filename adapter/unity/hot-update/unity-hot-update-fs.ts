import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import {
    HotUpdateVirtualFileSystem,
    joinHotUpdatePath,
    normalizeHotUpdatePath
} from "../../../src/hot-update/manifest-file-hot-update-engine";

/**
 * Unity / PuerTS C# 文件系统桥接最小结构化契约（零全局 `CS` 类型污染）。
 */
export interface UnityCSharpHotUpdateHostLike {
    /** `UnityEngine.Application` 静态属性契约。 */
    readonly Application?: {
        /** Unity 可持久化写目录路径。 */
        readonly persistentDataPath?: string;
    };
    /** `System.IO.File` 静态方法契约。 */
    readonly File?: {
        /**
         * 判断文件是否存在。
         * @param path 文件路径。
         * @returns 存在时返回 `true`。
         */
        Exists(path: string): boolean;
        /**
         * 读取 UTF-8 文本文件。
         * @param path 文件路径。
         * @returns 文件文本。
         */
        ReadAllText(path: string): string;
        /**
         * 写入 UTF-8 文本文件。
         * @param path 文件路径。
         * @param contents 文本内容。
         */
        WriteAllText(path: string, contents: string): void;
        /**
         * 读取二进制文件字节。
         * @param path 文件路径。
         * @returns 字节缓冲或类数组。
         */
        ReadAllBytes(path: string): Uint8Array | ArrayBuffer | ArrayLike<number>;
        /**
         * 写入二进制文件字节。
         * @param path 文件路径。
         * @param bytes 字节缓冲。
         */
        WriteAllBytes(path: string, bytes: Uint8Array): void;
        /**
         * 删除单个文件。
         * @param path 文件路径。
         */
        Delete(path: string): void;
        /**
         * 移动/重命名文件。
         * @param sourceFileName 原文件路径。
         * @param destFileName 目标文件路径。
         */
        Move?(sourceFileName: string, destFileName: string): void;
    };
    /** `System.IO.Directory` 静态方法契约。 */
    readonly Directory?: {
        /**
         * 判断目录是否存在。
         * @param path 目录路径。
         * @returns 存在时返回 `true`。
         */
        Exists(path: string): boolean;
        /**
         * 递归创建目录。
         * @param path 目录路径。
         * @returns 底层目录信息对象。
         */
        CreateDirectory(path: string): unknown;
        /**
         * 删除目录。
         * @param path 目录路径。
         * @param recursive 是否递归删除子项。
         */
        Delete(path: string, recursive: boolean): void;
        /**
         * 移动/重命名目录。
         * @param sourceDirName 原目录路径。
         * @param destDirName 目标目录路径。
         */
        Move?(sourceDirName: string, destDirName: string): void;
        /**
         * 获取目录下直接子目录完整路径列表。
         * @param path 父目录路径。
         * @returns 子目录路径集合。
         */
        GetDirectories?(path: string): ArrayLike<string>;
    };
}

/**
 * 自动从 PuerTS `globalThis.CS` 或显式入参提取 Unity 文件系统桥接宿主。
 * @param explicitHost 可选显式注入宿主。
 * @returns 解析到的宿主对象或 `null`。
 */
export function resolveUnityHotUpdateHost(explicitHost?: UnityCSharpHotUpdateHostLike | null): UnityCSharpHotUpdateHostLike | null {
    if (explicitHost) {
        return explicitHost;
    }
    const cs = (globalThis as unknown as {
        CS?: {
            UnityEngine?: { Application?: UnityCSharpHotUpdateHostLike["Application"] };
            System?: { IO?: { File?: UnityCSharpHotUpdateHostLike["File"]; Directory?: UnityCSharpHotUpdateHostLike["Directory"] } };
        };
    }).CS;
    if (!cs) {
        return null;
    }
    const File = cs.System?.IO?.File;
    const Directory = cs.System?.IO?.Directory;
    const Application = cs.UnityEngine?.Application;
    if (!File && !Directory && !Application) {
        return null;
    }
    return { Application, File, Directory };
}

/**
 * 基于 Unity `Application.persistentDataPath` 与 `System.IO` 的热更新虚拟文件系统实现。
 */
export class UnityHotUpdateFileSystem implements HotUpdateVirtualFileSystem {
    private readonly _host: UnityCSharpHotUpdateHostLike;
    private readonly _writableRoot: string;

    /**
     * 创建 Unity 热更新文件系统适配器。
     * @param host 可选显式注入的 C# 桥接宿主。
     * @param writableRoot 可选覆盖可写根目录（默认取 `Application.persistentDataPath`）。
     */
    public constructor(host?: UnityCSharpHotUpdateHostLike | null, writableRoot?: string) {
        const resolved = resolveUnityHotUpdateHost(host);
        if (!resolved?.File || !resolved?.Directory) {
            throw new FlFrameworkException(
                "[UnityHotUpdate] Missing CS.System.IO.File/Directory host; pass fs or csharpHost in options."
            );
        }
        this._host = resolved;
        const root = writableRoot ?? resolved.Application?.persistentDataPath;
        if (!root) {
            throw new FlFrameworkException("[UnityHotUpdate] Missing writableRoot / Application.persistentDataPath.");
        }
        this._writableRoot = normalizeHotUpdatePath(root);
    }

    /**
     * 获取 Unity 可持久化根目录。
     * @returns 根目录路径。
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
        return Boolean(this._host.File!.Exists(normalizeHotUpdatePath(filePath)));
    }

    /**
     * 判断目录是否存在。
     * @param dirPath 目录路径。
     * @returns 存在时返回 `true`。
     */
    public directoryExists(dirPath: string): boolean {
        return Boolean(this._host.Directory!.Exists(normalizeHotUpdatePath(dirPath)));
    }

    /**
     * 递归创建目录。
     * @param dirPath 目录路径。
     * @returns 创建成功返回 `true`。
     */
    public ensureDirectory(dirPath: string): boolean {
        const norm = normalizeHotUpdatePath(dirPath);
        if (this.directoryExists(norm)) {
            return true;
        }
        try {
            this._host.Directory!.CreateDirectory(norm);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 读取 UTF-8 文本文件。
     * @param filePath 文件路径。
     * @returns 文本内容或 `null`。
     */
    public readText(filePath: string): string | null {
        const norm = normalizeHotUpdatePath(filePath);
        if (!this.fileExists(norm)) {
            return null;
        }
        try {
            return this._host.File!.ReadAllText(norm);
        } catch {
            return null;
        }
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
        try {
            this._host.File!.WriteAllText(norm, content);
            return true;
        } catch {
            return false;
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
        try {
            const raw = this._host.File!.ReadAllBytes(norm);
            if (raw instanceof Uint8Array) {
                return raw;
            }
            if (raw instanceof ArrayBuffer) {
                return new Uint8Array(raw);
            }
            return raw && typeof raw.length === "number" ? Uint8Array.from(raw as ArrayLike<number>) : null;
        } catch {
            return null;
        }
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
        try {
            this._host.File!.WriteAllBytes(norm, data);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 删除单个文件。
     * @param filePath 文件路径。
     * @returns 删除成功返回 `true`。
     */
    public removeFile(filePath: string): boolean {
        const norm = normalizeHotUpdatePath(filePath);
        if (!this.fileExists(norm)) {
            return true;
        }
        try {
            this._host.File!.Delete(norm);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 递归删除目录。
     * @param dirPath 目录路径。
     * @returns 删除成功返回 `true`。
     */
    public removeDirectory(dirPath: string): boolean {
        const norm = normalizeHotUpdatePath(dirPath);
        if (!this.directoryExists(norm)) {
            return true;
        }
        try {
            this._host.Directory!.Delete(norm, true);
            return true;
        } catch {
            return false;
        }
    }

    /**
     * 移动或重命名目录/文件。
     * @param fromPath 原路径。
     * @param toPath 目标路径。
     * @returns 成功返回 `true`。
     */
    public rename(fromPath: string, toPath: string): boolean {
        const fromNorm = normalizeHotUpdatePath(fromPath);
        const toNorm = normalizeHotUpdatePath(toPath);
        try {
            if (this.fileExists(fromNorm) && this._host.File!.Move) {
                if (this.fileExists(toNorm)) {
                    this.removeFile(toNorm);
                }
                this.ensureParentDir(toNorm);
                this._host.File!.Move(fromNorm, toNorm);
                return true;
            }
            if (this.directoryExists(fromNorm) && this._host.Directory!.Move) {
                if (this.directoryExists(toNorm)) {
                    this.removeDirectory(toNorm);
                }
                this.ensureParentDir(toNorm);
                this._host.Directory!.Move(fromNorm, toNorm);
                return true;
            }
        } catch {
            return false;
        }
        return false;
    }

    /**
     * 列出直接子目录名称（自动剥离父路径前缀）。
     * @param dirPath 父目录路径。
     * @returns 子目录名称列表。
     */
    public listSubdirectories(dirPath: string): readonly string[] {
        const norm = normalizeHotUpdatePath(dirPath);
        if (!this.directoryExists(norm) || !this._host.Directory!.GetDirectories) {
            return [];
        }
        const raw = this._host.Directory!.GetDirectories(norm);
        const out: string[] = [];
        for (let i = 0; i < raw.length; i++) {
            const item = normalizeHotUpdatePath(raw[i]);
            const idx = item.lastIndexOf("/");
            const base = idx >= 0 ? item.slice(idx + 1) : item;
            if (base) {
                out.push(base);
            }
        }
        return out;
    }

    private ensureParentDir(filePath: string): void {
        const idx = filePath.lastIndexOf("/");
        if (idx > 0) {
            this.ensureDirectory(filePath.slice(0, idx));
        }
    }
}

export { joinHotUpdatePath };
