/*
 * @Author: Feeling
 * @Date: 2025-05-14 14:14:06
 * @LastEditTime: 2025-05-15 15:23:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\helper\fl-i-zip-helper.ts
 * @Description: 
*/

/**
 * flzipinputby类型接口。
 */
export interface FLZipInputByType {
                            /**
     * Base64 数据。
     */
    base64: string;
                            /**
     * 字符串数据。
     */
    string: string;
                            /**
     * 文本数据。
     */
    text: string;
                            /**
     * 二进制字符串数据。
     */
    binarystring: string;
                            /**
     * 数组数据。
     */
    array: number[];
                            /**
     * Uint8Array 数据。
     */
    uint8array: Uint8Array;
                            /**
     * ArrayBuffer 数据。
     */
    arraybuffer: ArrayBuffer;
                            /**
     * Blob 数据。
     */
    blob: Blob;
                            /**
     * 流数据。
     */
    stream: NodeJS.ReadableStream;
}

/**
 * flzipoutputby类型接口。
 */
export interface FLZipOutputByType {
                            /**
     * Base64 数据。
     */
    base64: string;
                            /**
     * 字符串数据。
     */
    string: string;
                            /**
     * 文本数据。
     */
    text: string;
                            /**
     * 二进制字符串数据。
     */
    binarystring: string;
                            /**
     * 数组数据。
     */
    array: number[];
                            /**
     * Uint8Array 数据。
     */
    uint8array: Uint8Array;
                            /**
     * ArrayBuffer 数据。
     */
    arraybuffer: ArrayBuffer;
                            /**
     * Blob 数据。
     */
    blob: Blob;
                            /**
     * NodeBuffer 数据。
     */
    nodebuffer: Buffer;
}

export type FLZipInputType = keyof FLZipInputByType;

export type FLZipOutputType = keyof FLZipOutputByType;

/**
 * flzip辅助器接口。
 */
export interface IFLZipHelper {
                        /**
     * 执行zip。
     * @param filePaths filepaths。
     * @param zipPath zip路径。
     * @returns 异步结果。
     */
    zip(filePaths: string[], zipPath: string): Promise<boolean>;

                        /**
     * 执行unzip。
     * @param buffer 缓冲区。
     * @param dataType 数据类型。
     * @param onProgress onprogress。
     * @param unzipFiles unzipfiles。
     * @returns 异步结果。
     */
    unzip<T extends FLZipOutputType>(buffer: ArrayBuffer, dataType: T, onProgress?: (fileName: string, data: FLZipOutputByType[T]) => void, unzipFiles?: string[]): Promise<{ [key: string]: FLZipOutputByType[T] }>
}