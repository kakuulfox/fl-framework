/*
 * @Author: Feeling
 * @Date: 2025-05-14 14:14:06
 * @LastEditTime: 2025-05-15 15:23:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\helper\fl-i-zip-helper.ts
 * @Description: 
*/

export interface FLZipInputByType {
    base64: string;
    string: string;
    text: string;
    binarystring: string;
    array: number[];
    uint8array: Uint8Array;
    arraybuffer: ArrayBuffer;
    blob: Blob;
    stream: NodeJS.ReadableStream;
}

export interface FLZipOutputByType {
    base64: string;
    string: string;
    text: string;
    binarystring: string;
    array: number[];
    uint8array: Uint8Array;
    arraybuffer: ArrayBuffer;
    blob: Blob;
    nodebuffer: Buffer;
}

export type FLZipInputType = keyof FLZipInputByType;

export type FLZipOutputType = keyof FLZipOutputByType;

export interface IFLZipHelper {
    /**
     * 压缩文件
     * @param filePaths 文件路径
     * @param zipPath 压缩文件路径
     */
    zip(filePaths: string[], zipPath: string): Promise<boolean>;

    /**
     * 解压文件
     * @param buffer 文件二进制流
     * @param onProgress 文件解压进度处理函数
     * @param dataType 解压的数据类型
     * @param unzipFiles 解压的文件列表 
     */
    unzip<T extends FLZipOutputType>(buffer: ArrayBuffer, dataType: T, onProgress?: (fileName: string, data: FLZipOutputByType[T]) => void, unzipFiles?: string[]): Promise<{ [key: string]: FLZipOutputByType[T] }>
}