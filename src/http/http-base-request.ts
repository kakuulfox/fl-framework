


/*
 * @Author: Feeling
 * @Date: 2025-06-17 16:03:13
 * @LastEditTime: 2025-06-18 16:03:16
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\http\http-base-request.ts
 * @Description: 
*/

import { IReference } from "../base/reference-pool/i-reference";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { HttpMethod, HttpRequestHeaders, HttpResponseType } from "./http-enum";
export class HttpBaseRequest<T = any> implements IReference {

    method?: HttpMethod;
    headers?: HttpRequestHeaders;
    data?: T;
    timeout?: number;
    responseType?: HttpResponseType;
    URL: string;

    static create(
        url: string,
        method?: HttpMethod,
        headers?: HttpRequestHeaders,
        data?: any,
        timeout?: number,
        responseType?: HttpResponseType,
    ): HttpBaseRequest {
        const result = ReferencePool.acquire(HttpBaseRequest);
        result.URL = url;
        result.method = method;
        result.headers = headers;
        result.data = data;
        result.timeout = timeout;
        result.responseType = responseType;
        return result;
    }




    clear(): void {
        this.URL = null;
        this.method = null;
        this.headers = null;
        this.data = null;
        this.timeout = null;
        this.responseType = null;

    }
}