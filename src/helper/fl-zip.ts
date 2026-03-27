import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLZipOutputByType, FLZipOutputType, IFLZipHelper } from "./fl-i-zip-helper";

/*
 * @Author: Feeling
 * @Date: 2025-05-14 14:42:09
 * @LastEditTime: 2025-05-15 15:24:17
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\helper\fl-zip.ts
 * @Description: 
 */
export class FLZip {
    private static _zipHelper: IFLZipHelper | null = null;

    static setZipHelper(zipHelper: IFLZipHelper) {
        this._zipHelper = zipHelper;
    }

    /**
     * 解压文件
     * @param buffer 文件二进制流
     * @param onProgress 文件解压进度处理函数
     * @param dataType 解压的数据类型
     * @param unzipFiles 解压的文件列表
     */
    static unzip<T extends FLZipOutputType>(buffer: ArrayBuffer, dataType: T, onProgress?: (fileName: string, data: FLZipOutputByType[T]) => void, unzipFiles?: string[]): Promise<{ [key: string]: FLZipOutputByType[T] }> {
        if (!this._zipHelper) {
            throw new FlFrameworkException("FLZip helper is invalid.");
        }
        return this._zipHelper.unzip(buffer, dataType, onProgress, unzipFiles);

    }
}
