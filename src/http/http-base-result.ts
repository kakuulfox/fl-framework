/*
 * @Author: Feeling
 * @Date: 2025-06-17 17:02:34
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\http\http-base-result.ts
 * @Description: HTTP 结果引用池对象
 */

import { IReference } from "../base/reference-pool/i-reference";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { HttpCodeEnum } from "./http-enum";

export class HttpBaseResult implements IReference {
    status: HttpCodeEnum = 0;
    httpStatus?: number;
    statusText: string = "";
    data: any = null;
    headers: Record<string, string> = null!;
    expire?: number;

    static create(status: HttpCodeEnum, statusText: string, data?: any, httpStatus?: number): HttpBaseResult {
        const result = ReferencePool.acquire(HttpBaseResult);
        result.status = status;
        result.httpStatus = httpStatus;
        result.statusText = statusText;
        result.data = data;
        return result;
    }

    clear(): void {
        this.status = 0;
        this.httpStatus = undefined;
        this.statusText = null!;
        this.data = null;
        this.headers = null!;
        this.expire = undefined;
    }
}
