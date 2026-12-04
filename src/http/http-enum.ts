/*
 * @Author: Feeling
 * @Date: 2025-06-18 10:41:00
 * @LastEditTime: 2025-06-18 17:17:01
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\http\http-enum.ts
 * @Description: 
 */
export enum HttpCodeEnum {
    SUCCESS = 0,
    StatusError = 201,
    /**
     * 响应或网络传输异常。
     */
    ResponseError = 301,
    /**
     * 响应异常（保留历史拼写兼容）。
     * @deprecated 请改用 `HttpCodeEnum.ResponseError`。
     */
    ResopnseError = 301,
    TimeOutError = 302,
    AbortError = 303
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
export type HttpRequestHeaders = Record<string, string>;
export type HttpResponseType = 'json' | 'text' | 'arraybuffer' | 'blob' | 'document';
export type HttpRequestData = any;
