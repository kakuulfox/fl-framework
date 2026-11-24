/*
 * @Author: Feeling
 * @Date: 2025-06-17 15:14:58
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\http\i-http-module.ts
 * @Description: Web 请求管理接口，提供兼容旧式空值返回、完整结果返回与跨宿主传输后端注入。
 */

import { HttpBaseResult } from "./http-base-result";
import { HttpMethod, HttpRequestHeaders, HttpResponseType } from "./http-enum";
import { IHttpTransportBackend } from "./i-http-transport-backend";

/**
 * HTTP 模块接口，统一管理请求并支持去重、缓存、跨引擎传输后端与完整结果查询。
 */
export interface IHttpModule {
    /**
     * 每个服务端允许的最大并发连接数。
     */
    maxConnectionPerServer: number;

    /**
     * 注入自定义 HTTP 传输后端（例如 `wx.request`、`tt.request` 或 GodotJS HTTP 桥接）。
     * 传入 `null` 时回退到默认的 `XhrHttpTransportBackend`。
     * @param backend 自定义传输后端实例或 `null`。
     */
    setTransportBackend(backend: IHttpTransportBackend | null): void;

    /**
     * 获取当前生效的 HTTP 传输后端实例。
     * @returns 当前传输后端。
     */
    getTransportBackend(): IHttpTransportBackend;

    /**
     * 发起 HTTP 请求并返回完整结果对象。
     * @param url 请求地址。
     * @param method 请求方法。
     * @param responseType 响应数据类型。
     * @param params 请求参数或请求体。
     * @param headers 自定义请求头。
     * @param timeout 超时时间，单位为毫秒。
     * @param dedupe 是否对同键请求进行复用。
     * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
     * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
     * @returns 完整的 HTTP 结果对象，使用完毕后需调用 `ReferencePool.release` 释放。
     */
    requestResult(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult>;

    /**
     * 发起 HTTP 请求并在成功时返回响应数据，失败时返回 `null`。
     * @param url 请求地址。
     * @param method 请求方法。
     * @param responseType 响应数据类型。
     * @param params 请求参数或请求体。
     * @param headers 自定义请求头。
     * @param timeout 超时时间，单位为毫秒。
     * @param dedupe 是否对同键请求进行复用。
     * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
     * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
     * @returns 请求成功时返回响应数据，失败时返回 `null`。
     */
    request<T = any>(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string): Promise<T | null>;

    /**
     * 执行 GET 请求并返回完整结果对象。
     * @param url 请求地址。
     * @param responseType 响应数据类型。
     * @param headers 自定义请求头。
     * @param timeout 超时时间，单位为毫秒。
     * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
     * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
     * @returns 完整的 HTTP 结果对象，使用完毕后需调用 `ReferencePool.release` 释放。
     */
    getResult(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult>;

    /**
     * 执行 GET 请求并在成功时返回响应数据，失败时返回 `null`。
     * @param url 请求地址。
     * @param responseType 响应数据类型。
     * @param headers 自定义请求头。
     * @param timeout 超时时间，单位为毫秒。
     * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
     * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
     * @returns 请求成功时返回响应数据，失败时返回 `null`。
     */
    get<T = any>(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<T | null>;

    /**
     * 执行 POST 请求并返回完整结果对象。
     * @param url 请求地址。
     * @param responseType 响应数据类型。
     * @param params 请求体数据。
     * @param headers 自定义请求头。
     * @param timeout 超时时间，单位为毫秒。
     * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
     * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
     * @returns 完整的 HTTP 结果对象，使用完毕后需调用 `ReferencePool.release` 释放。
     */
    postResult(url: string, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult>;

    /**
     * 执行 POST 请求并在成功时返回响应数据，失败时返回 `null`。
     * @param url 请求地址。
     * @param responseType 响应数据类型。
     * @param params 请求体数据。
     * @param headers 自定义请求头。
     * @param timeout 超时时间，单位为毫秒。
     * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
     * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
     * @returns 请求成功时返回响应数据，失败时返回 `null`。
     */
    post<T = any>(url: string, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<T | null>;

    /**
     * 移除指定缓存键的缓存数据。
     * @param key 缓存键。
     */
    removeCache(key: string): void;

    /**
     * 清空所有 HTTP 响应缓存。
     */
    clearCache(): void;
}
