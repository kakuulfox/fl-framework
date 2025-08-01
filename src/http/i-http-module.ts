/*
 * @Author: Feeling
 * @Date: 2025-06-17 15:14:58
 * @LastEditTime: 2025-06-19 09:59:31
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\http\i-http-module.ts
 * @Description: Web请求管理器接口，提供HTTP GET和POST请求的功能
 */

import { HttpRequestHeaders, HttpResponseType } from "./http-enum";

export interface IHttpModule {

    /**
     * 最大请求数
     */
    maxConnectionPerServer: number


    get<T = any>(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<any>;
}