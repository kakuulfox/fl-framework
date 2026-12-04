/**
 * 跨平台 `Blob` 兼容结构化契约。
 */
export interface FLZipBlobLike {
    /** 字节长度。 */
    readonly size: number;
    /** MIME 类型。 */
    readonly type: string;
}

/**
 * 跨平台可读字节流最小契约（兼容 Node `ReadableStream` 且不依赖 `@types/node`）。
 */
export interface FLZipReadableStreamLike {
    /**
     * 注册流事件回调。
     * @param event 事件名称。
     * @param listener 事件监听器。
     * @returns 当前流实例。
     */
    on?(event: string, listener: (...args: any[]) => void): this;
    /**
     * 暂停读取。
     * @returns 当前流实例。
     */
    pause?(): this;
    /**
     * 恢复读取。
     * @returns 当前流实例。
     */
    resume?(): this;
}

/**
 * ZIP 输入数据类型映射表。
 */
export interface FLZipInputByType {
    /** Base64 数据。 */
    base64: string;
    /** 字符串数据。 */
    string: string;
    /** 文本数据。 */
    text: string;
    /** 二进制字符串数据。 */
    binarystring: string;
    /** 字节数组数据。 */
    array: number[];
    /** Uint8Array 数据。 */
    uint8array: Uint8Array;
    /** ArrayBuffer 数据。 */
    arraybuffer: ArrayBuffer;
    /** Blob 数据。 */
    blob: FLZipBlobLike;
    /** 流数据。 */
    stream: FLZipReadableStreamLike;
}

/**
 * ZIP 输出数据类型映射表。
 */
export interface FLZipOutputByType {
    /** Base64 数据。 */
    base64: string;
    /** 字符串数据。 */
    string: string;
    /** 文本数据。 */
    text: string;
    /** 二进制字符串数据。 */
    binarystring: string;
    /** 字节数组数据。 */
    array: number[];
    /** Uint8Array 数据。 */
    uint8array: Uint8Array;
    /** ArrayBuffer 数据。 */
    arraybuffer: ArrayBuffer;
    /** Blob 数据。 */
    blob: FLZipBlobLike;
    /** NodeBuffer / Uint8Array 兼容字节缓冲。 */
    nodebuffer: Uint8Array;
}

export type FLZipInputType = keyof FLZipInputByType;

export type FLZipOutputType = keyof FLZipOutputByType;

/**
 * ZIP 压缩与解压辅助器接口。
 */
export interface IFLZipHelper {
    /**
     * 将一组文件打包压缩到目标路径。
     * @param filePaths 待压缩文件路径数组。
     * @param zipPath 输出 ZIP 路径。
     * @returns 压缩是否成功。
     */
    zip(filePaths: string[], zipPath: string): Promise<boolean>;

    /**
     * 解压 ZIP 二进制缓冲并按指定输出类型返回文件内容表。
     * @param buffer ZIP 字节缓冲。
     * @param dataType 目标输出数据类型。
     * @param onProgress 单文件解压完成回调。
     * @param unzipFiles 可选仅需解压的文件名白名单。
     * @returns 文件名到解压数据的映射表。
     */
    unzip<T extends FLZipOutputType>(
        buffer: ArrayBuffer,
        dataType: T,
        onProgress?: (fileName: string, data: FLZipOutputByType[T]) => void,
        unzipFiles?: string[]
    ): Promise<{ [key: string]: FLZipOutputByType[T] }>;
}
