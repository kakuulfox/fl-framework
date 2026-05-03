import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { Queue } from "../util/queue";
import { HttpBaseResult } from "./http-base-result";
import { HttpCodeEnum, HttpMethod, HttpRequestHeaders, HttpResponseType } from "./http-enum";
import { IHttpModule } from "./i-http-module";

type HttpResultSnapshot = {
    data: any;
    expire?: number;
    headers: Record<string, string>;
    status: number;
    statusText: string;
};

type PendingHttpRequest = {
    headers?: HttpRequestHeaders;
    key: string;
    method: HttpMethod;
    params?: any;
    resolve: (result: HttpBaseResult) => void;
    responseType?: HttpResponseType;
    started: boolean;
    timeout?: number;
    url: string;
};

export class HttpModule extends FLFrameworkModule implements IHttpModule {
    private readonly _waitingQueue: Queue<PendingHttpRequest> = new Queue();
    private readonly _responseCacheMap: Map<string, HttpResultSnapshot> = new Map();
    private readonly _pendingRequestMap: Map<string, Promise<HttpResultSnapshot>> = new Map();
    private readonly _activeRequestSet: Set<XMLHttpRequest> = new Set();

    private _isDestroyed = false;
    private _processingCount = 0;

    public maxConnectionPerServer: number = 5;
    public requestTimeout: number;

    public override update(elapseSeconds: number, realElapseSec: number): void {
        this.processQueue();
    }

    public override destroy(): void {
        this._isDestroyed = true;
        while (this._waitingQueue.size > 0) {
            const pending = this._waitingQueue.dequeue();
            if (!pending?.started) {
                pending.resolve(this.createFailureResult(HttpCodeEnum.AbortError, "HttpModule destroyed before request started."));
            }
        }
        for (const xhr of Array.from(this._activeRequestSet)) {
            xhr.abort();
        }
        this._pendingRequestMap.clear();
        this.clearCache();
        this._processingCount = 0;
    }

    public async requestResult(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult> {
        return this.createRawRequest(url, method, responseType, params, headers, timeout, dedupe, cache, cacheKey);
    }

    public async request<T = any>(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string): Promise<T | null> {
        const result = await this.requestResult(url, method, responseType, params, headers, timeout, dedupe, cache, cacheKey);
        try {
            if (result.status === HttpCodeEnum.SUCCESS) {
                return result.data as T;
            }

            return null;
        } finally {
            ReferencePool.release(result);
        }
    }

    public getResult(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult> {
        return this.requestResult(url, "GET", responseType, null, headers, timeout, true, cache, cacheKey);
    }

    public get<T = any>(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<T | null> {
        return this.request<T>(url, "GET", responseType, null, headers, timeout, true, cache, cacheKey);
    }

    public postResult(url: string, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult> {
        return this.requestResult(url, "POST", responseType, params, headers, timeout, false, cache, cacheKey);
    }

    public post<T = any>(url: string, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<T | null> {
        return this.request<T>(url, "POST", responseType, params, headers, timeout, false, cache, cacheKey);
    }

    public removeCache(key: string): void {
        this._responseCacheMap.delete(key);
    }

    public clearCache(): void {
        this._responseCacheMap.clear();
    }

    private processQueue(): void {
        if (this._isDestroyed) {
            return;
        }
        const maxCount = Math.max(1, this.maxConnectionPerServer || 1);
        while (this._processingCount < maxCount && this._waitingQueue.size > 0) {
            const pending = this._waitingQueue.dequeue();
            if (!pending) {
                continue;
            }
            pending.started = true;
            this.startRequest(pending);
        }
    }

    private createRawRequest(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult> {
        if (this._isDestroyed) {
            return Promise.resolve(this.createFailureResult(HttpCodeEnum.AbortError, "HttpModule has been destroyed."));
        }

        const requestKey = this.generateRequestKey(url, method, responseType, params, headers, cacheKey);

        if (dedupe && this._pendingRequestMap.has(requestKey)) {
            return this._pendingRequestMap.get(requestKey).then(snapshot => this.snapshotToResult(snapshot));
        }

        if (cache) {
            const cached = this._responseCacheMap.get(requestKey);
            if (cached && cached.expire && cached.expire > Date.now()) {
                return Promise.resolve(this.snapshotToResult(cached));
            }
            if (cached) {
                this._responseCacheMap.delete(requestKey);
            }
        }

        let resolveRequest: (result: HttpBaseResult) => void;
        const requestPromise = new Promise<HttpBaseResult>((resolve) => {
            resolveRequest = resolve;
        });

        const pending: PendingHttpRequest = {
            headers,
            key: requestKey,
            method,
            params,
            resolve: resolveRequest,
            responseType,
            started: false,
            timeout,
            url
        };

        const sharedSnapshotPromise = requestPromise.then(result => {
            try {
                const snapshot = this.resultToSnapshot(result);
                if (!this._isDestroyed && cache && snapshot.status === HttpCodeEnum.SUCCESS) {
                    const cacheTime = typeof cache === "number" ? cache : 60000;
                    snapshot.expire = Date.now() + cacheTime;
                    this._responseCacheMap.set(requestKey, snapshot);
                }
                return snapshot;
            } finally {
                ReferencePool.release(result);
            }
        });

        if (dedupe !== false) {
            this._pendingRequestMap.set(requestKey, sharedSnapshotPromise);
        }

        this._waitingQueue.enqueue(pending);
        this.processQueue();

        return sharedSnapshotPromise.then(snapshot => this.snapshotToResult(snapshot));
    }

    private startRequest(pending: PendingHttpRequest): void {
        this._processingCount++;
        this.executeRequest(pending.url, pending.method, pending.responseType, pending.params, pending.headers, pending.timeout).then((response) => {
            pending.resolve(response);
        }).catch((error) => {
            pending.resolve(this.createFailureResult(
                HttpCodeEnum.ResopnseError,
                error instanceof Error ? error.message : String(error)
            ));
        }).finally(() => {
            this._pendingRequestMap.delete(pending.key);
            this._processingCount = Math.max(0, this._processingCount - 1);
            if (!this._isDestroyed) {
                this.processQueue();
            }
        });
    }

    private executeRequest(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number): Promise<HttpBaseResult> {
        return new Promise<HttpBaseResult>((resolve) => {
            let xhr: XMLHttpRequest | null = null;
            let finished = false;
            const failRequest = (error: unknown): void => {
                if (finished) {
                    return;
                }
                finished = true;
                if (xhr) {
                    this._activeRequestSet.delete(xhr);
                }
                resolve(this.createFailureResult(
                    HttpCodeEnum.ResopnseError,
                    error instanceof Error ? error.message : String(error)
                ));
            };
            try {
                xhr = new XMLHttpRequest();
                this._activeRequestSet.add(xhr);
                const requestMethod = method || "GET";
                const requestResponseType = responseType || "json";
                const requestHeaders = headers || {};
                const finishRequest = (status: HttpCodeEnum): void => {
                    if (finished) {
                        return;
                    }
                    try {
                        const response = this.parseResponse(xhr, requestResponseType);
                        response.status = status;
                        this._activeRequestSet.delete(xhr);
                        finished = true;
                        resolve(response);
                    } catch (error) {
                        failRequest(error);
                    }
                };

                xhr.open(requestMethod, url, true);
                xhr.timeout = timeout ?? this.requestTimeout ?? 0;

                try {
                    xhr.responseType = requestResponseType === "document" ? "document"
                        : requestResponseType === "arraybuffer" ? "arraybuffer"
                            : requestResponseType === "blob" ? "blob" : "text";
                } catch {
                    xhr.responseType = "text";
                }

                for (const key in requestHeaders) {
                    if (Object.prototype.hasOwnProperty.call(requestHeaders, key)) {
                        xhr.setRequestHeader(key, requestHeaders[key]);
                    }
                }

                xhr.onload = () => finishRequest(xhr.status >= 200 && xhr.status < 300 ? HttpCodeEnum.SUCCESS : HttpCodeEnum.StatusError);
                xhr.onerror = () => finishRequest(HttpCodeEnum.ResopnseError);
                xhr.ontimeout = () => finishRequest(HttpCodeEnum.TimeOutError);
                xhr.onabort = () => finishRequest(HttpCodeEnum.AbortError);

                let args = params;
                if (requestResponseType === "arraybuffer") {
                    xhr.setRequestHeader("Content-Type", "application/octet-stream");
                } else if (params != null) {
                    if (typeof params === "object" && !(params instanceof FormData) && !(params instanceof Blob) && !(params instanceof ArrayBuffer)) {
                        if (!Object.prototype.hasOwnProperty.call(requestHeaders, "Content-Type")) {
                            xhr.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
                        }
                        args = JSON.stringify(params);
                    } else if (typeof params === "string" && !Object.prototype.hasOwnProperty.call(requestHeaders, "Content-Type")) {
                        xhr.setRequestHeader("Content-Type", "text/plain;charset=UTF-8");
                    }
                }

                xhr.send(args);
            } catch (error) {
                failRequest(error);
            }
        });
    }

    private parseResponse(xhr: XMLHttpRequest, responseType?: HttpResponseType): HttpBaseResult {
        const res = HttpBaseResult.create(HttpCodeEnum.SUCCESS, xhr.statusText);
        res.status = xhr.status;
        res.statusText = xhr.statusText;
        res.headers = {};

        const headerStr = xhr.getAllResponseHeaders();
        if (headerStr) {
            headerStr.split("\n").forEach(line => {
                const index = line.indexOf(":");
                if (index > 0) {
                    res.headers[line.substring(0, index).trim()] = line.substring(index + 1).trim();
                }
            });
        }

        try {
            switch (responseType) {
                case "arraybuffer":
                    res.data = xhr.response;
                    break;
                case "blob":
                    res.data = new Blob([xhr.response], { type: res.headers["content-type"] });
                    break;
                case "document":
                    res.data = xhr.responseXML;
                    break;
                case "text":
                    res.data = xhr.responseText;
                    break;
                default:
                    res.data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
                    break;
            }
        } catch {
            res.data = xhr.response;
        }

        return res;
    }

    private resultToSnapshot(result: HttpBaseResult): HttpResultSnapshot {
        return {
            data: result.data,
            expire: result.expire,
            headers: result.headers ? { ...result.headers } : {},
            status: result.status,
            statusText: result.statusText
        };
    }

    private snapshotToResult(snapshot: HttpResultSnapshot): HttpBaseResult {
        const result = HttpBaseResult.create(snapshot.status, snapshot.statusText, snapshot.data);
        result.headers = snapshot.headers ? { ...snapshot.headers } : {};
        result.expire = snapshot.expire;
        return result;
    }

    private createFailureResult(status: HttpCodeEnum, statusText: string): HttpBaseResult {
        const result = HttpBaseResult.create(status, statusText, null);
        result.headers = {};
        return result;
    }

    private generateRequestKey(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, cacheKey?: string): string {
        const baseKey = `${method}:${url}:${responseType ?? "json"}`;
        const paramsKey = this.serializeKeyPart(params);
        const headersKey = this.serializeKeyPart(headers);
        const customKey = cacheKey ? `:cache=${cacheKey}` : "";
        return `${baseKey}:params=${paramsKey}:headers=${headersKey}${customKey}`;
    }

    private serializeKeyPart(value: unknown, seen: WeakSet<object> = new WeakSet()): string {
        if (value == null) {
            return "null";
        }

        const valueType = typeof value;
        if (valueType === "string") {
            return JSON.stringify(value);
        }
        if (valueType === "number" || valueType === "boolean" || valueType === "bigint") {
            return String(value);
        }
        if (valueType !== "object") {
            return valueType;
        }

        if (seen.has(value as object)) {
            return "[Circular]";
        }
        seen.add(value as object);

        if (Array.isArray(value)) {
            return `[${value.map(item => this.serializeKeyPart(item, seen)).join(",")}]`;
        }

        if (value instanceof Date) {
            return `Date:${value.toISOString()}`;
        }

        if (typeof FormData !== "undefined" && value instanceof FormData) {
            const entries = Array.from(value.entries())
                .map(([key, item]) => `${key}:${this.serializeKeyPart(item, seen)}`)
                .sort();
            return `FormData:${entries.join("|")}`;
        }

        if (typeof Blob !== "undefined" && value instanceof Blob) {
            return `Blob:${value.type}:${value.size}`;
        }

        if (value instanceof ArrayBuffer) {
            return `ArrayBuffer:${value.byteLength}`;
        }

        if (ArrayBuffer.isView(value)) {
            return `${value.constructor.name}:${value.byteLength}`;
        }

        const entries = Object.keys(value as Record<string, unknown>)
            .sort()
            .map((key) => `${JSON.stringify(key)}:${this.serializeKeyPart((value as Record<string, unknown>)[key], seen)}`);
        return `{${entries.join(",")}}`;
    }
}
