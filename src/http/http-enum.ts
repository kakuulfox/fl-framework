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
    ResopnseError = 301,
    TimeOutError = 302,
    AbortError
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
export type HttpRequestHeaders = Record<string, string>;
export type HttpResponseType = 'json' | 'text' | 'arraybuffer' | 'blob' | 'document';
export type HttpRequestData = any;
