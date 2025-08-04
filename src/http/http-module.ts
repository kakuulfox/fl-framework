/*
 * @Author: Feeling
 * @Date: 2025-06-17 15:30:22
 * @LastEditTime: 2025-08-04 14:10:31
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\http\http-module.ts
 * @Description: 
 */
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { Queue } from "../util/queue";
import { HttpBaseRequest } from "./http-base-request";
import { HttpBaseResult } from "./http-base-result";
import { HttpCodeEnum, HttpMethod, HttpRequestHeaders, HttpResponseType } from "./http-enum";
import { IHttpModule } from "./i-http-module";

export class HttpModule extends FLFrameworkModule implements IHttpModule {

    // 等待队列
    private readonly _waitingQueue: Queue<Promise<HttpBaseResult>> = new Queue();

    //处理列表
    private readonly _processingList: Array<Promise<HttpBaseResult>> = new Array();

    private readonly _responseCacheMap: Map<string, HttpBaseResult> = new Map();
    private readonly _pendingRequestMap: Map<string, Promise<HttpBaseResult>> = new Map();

    /**
     * 获取或设置每个服务器的最大连接数
    */
    public maxConnectionPerServer: number = 5;

    /**
     * 超时时间
    */
    public requestTimeout: number;

    private mockAdapter: any;

    public override update(elapseSeconds: number, realElapseSec: number): void {
        this.processQueue();
    }


    private parseResponse(xhr: XMLHttpRequest, responseType?: HttpResponseType) {
        const res = HttpBaseResult.create(HttpCodeEnum.SUCCESS, xhr.statusText);
        res.status = xhr.status;
        res.statusText = xhr.statusText;

        // 重用headers对象
        res.headers = {};
        const headerStr = xhr.getAllResponseHeaders();
        if (headerStr) {
            headerStr.split('\n').forEach(line => {
                const index = line.indexOf(':');
                if (index > 0) {
                    res.headers[line.substring(0, index).trim()] = line.substring(index + 1).trim();
                }
            });
        }

        try {
            switch (responseType) {
                case 'arraybuffer':
                    res.data = xhr.response;
                    break;
                case 'blob':
                    res.data = new Blob([xhr.response], { type: res.headers['content-type'] });
                    break;
                case 'document':
                    res.data = xhr.responseXML;
                    break;
                case 'text':
                    res.data = xhr.responseText;
                    break;
                default:
                    res.data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
            }
        } catch {
            res.data = xhr.response;
        }

        return res;
    }

    private getRequestHeaders(xhr: XMLHttpRequest): Record<string, string> {
        const headers: Record<string, string> = {};
        const headerLines = xhr.getAllResponseHeaders().trim().split(/[\r\n]+/);

        headerLines.forEach(line => {
            const parts = line.split(': ');
            const header = parts.shift();
            const value = parts.join(': ');
            headers[header] = value;
        });
        return headers;
    }

    private async processQueue() {
        const requestsToProcess = [];
        if (this._processingList.length < this.maxConnectionPerServer) {
            if (this._waitingQueue.size > 0) {
                const requestTask = this._waitingQueue.dequeue();
                requestsToProcess.push(requestTask);
            }
        }
        try {
            this._processingList.push(...requestsToProcess);
            Promise.all(requestsToProcess);
        } catch (error) {
            console.error('处理队列时出错:', error);
        }


    }





    public async request<T = any>(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string) {

        let result = await this.createRawRequest(url, method, responseType, params, headers, timeout, dedupe, cache, cacheKey);
        // return result;
        if (result.status === HttpCodeEnum.SUCCESS) {
            const data = result.data;
            ReferencePool.release(result);
            return data as T;
        } else {
            ReferencePool.release(result);
            return null;
        }
    }

    private async createRawRequest(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string) {
        const requestKey = this.generateRequestKey(url, method, responseType, params, cacheKey);
        // 请求去重检查
        if (dedupe) {
            if (this._pendingRequestMap.has(requestKey)) {
                return this._pendingRequestMap.get(requestKey);
            }
        }

        //缓存检查
        if (cache) {
            let response = this._responseCacheMap.get(requestKey);
            if (response && response.expire && response.expire > Date.now()) {
                return response;
            }
        }

        const requestPromise = new Promise<HttpBaseResult>((resolve, reject) => {

            const xhr = new XMLHttpRequest();
            method = method || 'GET';
            responseType = responseType || 'json';

            xhr.open(method, url, true);
            xhr.timeout = timeout || 0;

            // 设置响应类型
            try {
                xhr.responseType = responseType === 'document' ? 'document' :
                    responseType === 'arraybuffer' ? 'arraybuffer' :
                        responseType === 'blob' ? 'blob' : 'text';
            } catch (e) {
                console.warn(`Unsupported response type: ${responseType}`);
            }

            // 设置请求头
            for (const key in headers) {
                if (headers.hasOwnProperty(key)) {
                    xhr.setRequestHeader(key, headers[key]);
                }
            }

            xhr.onload = () => {
                const response = this.parseResponse(xhr, responseType);
                if (cache && xhr.status >= 200 && xhr.status < 300) {
                    const cacheTime = typeof cache === 'number' ? cache : 60000;
                    response.expire = Date.now() + cacheTime;
                    this._responseCacheMap.set(requestKey, response);
                }

                if (xhr.status >= 200 && xhr.status < 300) {
                    response.status = HttpCodeEnum.SUCCESS;
                    resolve(response);
                } else {
                    response.status = HttpCodeEnum.StatusError;
                    resolve(response);
                }
            };

            xhr.onerror = () => {
                const response = this.parseResponse(xhr, responseType);
                response.status = HttpCodeEnum.ResopnseError;
                resolve(response);
            };

            xhr.ontimeout = () => {
                const response = this.parseResponse(xhr, responseType);
                response.status = HttpCodeEnum.TimeOutError;
                resolve(response);
            };
            let args = params;
            if (responseType === "arraybuffer") {
                xhr.setRequestHeader('Content-Type', 'application/octet-stream');
            } else {
                if (params) {
                    if (typeof params === 'object' && !(params instanceof FormData) &&
                        !(params instanceof Blob) && !(params instanceof ArrayBuffer)) {
                        xhr.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
                        args = JSON.stringify(params);
                    } else if (typeof params === 'string') {
                        if (xhr.getResponseHeader("Content-Type") != "application/x-www-form-urlencoded;charset=UTF-8") {
                            xhr.setRequestHeader("Content-Type", "text/plain;charset=UTF-8");
                        }

                    }
                }
            }
            xhr.send(args);

        }).finally(() => {
            this._pendingRequestMap.delete(requestKey);
            this._processingList.splice(this._processingList.indexOf(requestPromise), 1)
        });

        if (dedupe !== false) {
            this._pendingRequestMap.set(requestKey, requestPromise);
        }
        this._waitingQueue.enqueue(requestPromise);
        return requestPromise;


    }

    private generateRequestKey(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, cacheKey?: string) {
        const baseKey = `${method}:${url}:${responseType}`;
        if (cacheKey) {
            return `${baseKey}:${cacheKey}`;
        }
        if (params && method !== "GET") {
            try {
                const dataStr = typeof params === 'object' ? JSON.stringify(params) : String(params);
                return `${baseKey}:${dataStr}`;
            } catch {
                return `${baseKey}:${typeof params}`;
            }
        }
        return baseKey;

    }

    removeCache(key: string) {
        this._responseCacheMap.delete(key);
    }

    clearCache() {
        this._responseCacheMap.clear();
    }


    get<T = any>(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string) {
        return this.request<T>(url, 'GET', responseType, null, headers, timeout, true, cache, cacheKey);
    }

    post<T = any>(url: string, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string) {
        return this.request<T>(url, 'POST', responseType, params, headers, timeout, false, cache, cacheKey);
    }

}