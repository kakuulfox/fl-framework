


/*
 * @Author: Feeling
 * @Date: 2025-06-17 17:02:34
 * @LastEditTime: 2025-06-18 16:36:41
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\http\http-base-result.ts
 * @Description: 
 */

import { IReference } from "../base/reference-pool/i-reference";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { HttpCodeEnum } from "./http-enum";

export class HttpBaseResult implements IReference {

    status: HttpCodeEnum;
    statusText: string;
    data: any;
    headers: Record<string, string>;
    expire?: number;

    static create(status: HttpCodeEnum, statusText: string, data?: any): HttpBaseResult {
        const result = ReferencePool.acquire(HttpBaseResult);
        result.status = status;
        result.statusText = statusText;
        result.data = data;
        return result;
    }

    clear(): void {
        this.status = 0;
        this.statusText = null;
        this.data = null;
    }

}