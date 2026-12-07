import { FLFrameworkModule, FLLowMemoryLevel } from "../base/framework/fl-framework-module";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { Queue } from "../util/queue";
import { HttpBaseResult } from "./http-base-result";
import { HttpCodeEnum, HttpMethod, HttpRequestHeaders, HttpResponseType } from "./http-enum";
import { IHttpModule } from "./i-http-module";
import {
    HttpTransportExecution,
    HttpTransportResponse,
    IHttpTransportBackend
} from "./i-http-transport-backend";
import { XhrHttpTransportBackend } from "./xhr-http-transport-backend";

type HttpResultSnapshot = {
    data: any;
    expire?: number;
    headers: Record<string, string>;
    httpStatus?: number;
    status: number;
    statusText: string;
};

type PendingHttpRequest = {
    deduped: boolean;
    headers?: HttpRequestHeaders;
    key: string;
    method: HttpMethod;
    params?: any;
    resolve: (result: HttpBaseResult) => void;
    responseType?: HttpResponseType;
    snapshotPromise?: Promise<HttpResultSnapshot>;
    started: boolean;
    timeout?: number;
    url: string;
};

export class HttpModule extends FLFrameworkModule implements IHttpModule {
    private readonly _waitingQueue: Queue<PendingHttpRequest> = new Queue();
    private readonly _responseCacheMap: Map<string, HttpResultSnapshot> = new Map();
    private readonly _customCacheKeyMap: Map<string, Set<string>> = new Map();
    private readonly _pendingRequestMap: Map<string, Promise<HttpResultSnapshot>> = new Map();
    private readonly _activeAbortSet: Set<() => void> = new Set();
    private readonly _defaultTransportBackend: IHttpTransportBackend = new XhrHttpTransportBackend();

    private _transportBackend: IHttpTransportBackend | null = null;
    private _isDestroyed = false;
    private _processingCount = 0;

    public maxConnectionPerServer: number = 5;
    public maxCacheEntries: number = 256;
    public requestTimeout: number;

    public override init(): void {
        this._isDestroyed = false;
    }

    public setTransportBackend(backend: IHttpTransportBackend | null): void {
        this._transportBackend = backend ?? null;
    }

    public getTransportBackend(): IHttpTransportBackend {
        return this._transportBackend ?? this._defaultTransportBackend;
    }

    public override onLowMemory(level: FLLowMemoryLevel): void {
        if (level === "critical") {
            this.clearCache();
            return;
        }
        const now = Date.now();
        for (const [reqKey, snapshot] of Array.from(this._responseCacheMap.entries())) {
            if (snapshot.expire !== undefined && snapshot.expire <= now) {
                this.deleteCachedRequestKey(reqKey);
            }
        }
        const removeCount = Math.ceil(this._responseCacheMap.size / 2);
        for (let i = 0; i < removeCount; i++) {
            const oldestKey = this._responseCacheMap.keys().next().value;
            if (oldestKey === undefined) {
                break;
            }
            this.deleteCachedRequestKey(oldestKey);
        }
    }

    public override update(elapseSeconds: number, realElapseSec: number): void {
        this.processQueue();
    }

    public override destroy(): void {
        this._isDestroyed = true;
        while (this._waitingQueue.size > 0) {
            const pending = this._waitingQueue.dequeue();
            if (pending && !pending.started) {
                pending.resolve(this.createFailureResult(HttpCodeEnum.AbortError, "HttpModule destroyed before request started."));
            }
        }
        for (const abort of Array.from(this._activeAbortSet)) {
            try {
                abort();
            } catch {
                // Ignore transport abort failures during module teardown.
            }
        }
        this._activeAbortSet.clear();
        this._pendingRequestMap.clear();
        this.clearCache();
        this._processingCount = 0;
        this._transportBackend = null;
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
        this.deleteCachedRequestKey(key);
        const mappedKeys = this._customCacheKeyMap.get(key);
        if (mappedKeys) {
            for (const requestKey of mappedKeys) {
                this._responseCacheMap.delete(requestKey);
            }
            this._customCacheKeyMap.delete(key);
        }
    }

    public clearCache(): void {
        this._responseCacheMap.clear();
        this._customCacheKeyMap.clear();
    }

    private storeCachedSnapshot(requestKey: string, snapshot: HttpResultSnapshot, cacheKey?: string): void {
        const maxEntries = Math.max(0, Math.floor(this.maxCacheEntries));
        if (maxEntries <= 0) {
            return;
        }
        if (this._responseCacheMap.has(requestKey)) {
            this._responseCacheMap.delete(requestKey);
        }
        this._responseCacheMap.set(requestKey, snapshot);
        if (cacheKey) {
            let mappedSet = this._customCacheKeyMap.get(cacheKey);
            if (!mappedSet) {
                mappedSet = new Set<string>();
                this._customCacheKeyMap.set(cacheKey, mappedSet);
            }
            mappedSet.add(requestKey);
        }
        while (this._responseCacheMap.size > maxEntries) {
            const oldestKey = this._responseCacheMap.keys().next().value;
            if (oldestKey === undefined) {
                break;
            }
            this.deleteCachedRequestKey(oldestKey);
        }
    }

    private deleteCachedRequestKey(requestKey: string): void {
        if (!this._responseCacheMap.delete(requestKey)) {
            return;
        }
        for (const [customKey, keySet] of this._customCacheKeyMap) {
            if (keySet.delete(requestKey) && keySet.size === 0) {
                this._customCacheKeyMap.delete(customKey);
            }
        }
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
        const shouldDedupe = Boolean(dedupe);

        const existingPendingSnapshot = shouldDedupe ? this._pendingRequestMap.get(requestKey) : undefined;
        if (existingPendingSnapshot) {
            return existingPendingSnapshot.then(snapshot => this.snapshotToResult(snapshot));
        }

        if (cache) {
            const cached = this._responseCacheMap.get(requestKey);
            if (cached && cached.expire && cached.expire > Date.now()) {
                return Promise.resolve(this.snapshotToResult(cached));
            }
            if (cached) {
                this.deleteCachedRequestKey(requestKey);
            }
        }

        let resolveRequest!: (result: HttpBaseResult) => void;
        const requestPromise = new Promise<HttpBaseResult>((resolve) => {
            resolveRequest = resolve;
        });

        const pending: PendingHttpRequest = {
            deduped: shouldDedupe,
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
                    this.storeCachedSnapshot(requestKey, snapshot, cacheKey);
                }
                return snapshot;
            } finally {
                ReferencePool.release(result);
            }
        });

        pending.snapshotPromise = sharedSnapshotPromise;
        if (shouldDedupe) {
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
                HttpCodeEnum.ResponseError,
                error instanceof Error ? error.message : String(error)
            ));
        }).finally(() => {
            if (pending.deduped && this._pendingRequestMap.get(pending.key) === pending.snapshotPromise) {
                this._pendingRequestMap.delete(pending.key);
            }
            this._processingCount = Math.max(0, this._processingCount - 1);
            if (!this._isDestroyed) {
                this.processQueue();
            }
        });
    }

    private async executeRequest(
        url: string,
        method: HttpMethod,
        responseType?: HttpResponseType,
        params?: any,
        headers?: HttpRequestHeaders,
        timeout?: number
    ): Promise<HttpBaseResult> {
        const backend = this.getTransportBackend();
        const requestMethod = method || "GET";
        const requestResponseType = responseType || "json";
        const requestHeaders: HttpRequestHeaders = headers ? { ...headers } : {};
        const timeoutMs = timeout ?? this.requestTimeout ?? 0;

        let abortCallback: (() => void) | undefined;
        try {
            const rawExecution = backend.send({
                url,
                method: requestMethod,
                responseType: requestResponseType,
                body: params,
                headers: requestHeaders,
                timeoutMs
            });

            const execution: HttpTransportExecution = isTransportExecution(rawExecution)
                ? rawExecution
                : { promise: rawExecution };

            abortCallback = execution.abort;
            if (abortCallback) {
                if (this._isDestroyed) {
                    abortCallback();
                    return this.createFailureResult(HttpCodeEnum.AbortError, "HttpModule has been destroyed.");
                }
                this._activeAbortSet.add(abortCallback);
            }

            const transportResponse = await execution.promise;
            return this.transportResponseToResult(transportResponse);
        } catch (error) {
            return this.createFailureResult(
                HttpCodeEnum.ResponseError,
                error instanceof Error ? error.message : String(error)
            );
        } finally {
            if (abortCallback) {
                this._activeAbortSet.delete(abortCallback);
            }
        }
    }

    private transportResponseToResult(response: HttpTransportResponse): HttpBaseResult {
        const result = HttpBaseResult.create(
            response.status,
            response.statusText ?? "",
            response.data,
            response.httpStatus
        );
        result.headers = response.headers ? { ...response.headers } : {};
        return result;
    }

    private resultToSnapshot(result: HttpBaseResult): HttpResultSnapshot {
        return {
            data: result.data,
            expire: result.expire,
            headers: result.headers ? { ...result.headers } : {},
            httpStatus: result.httpStatus,
            status: result.status,
            statusText: result.statusText
        };
    }

    private snapshotToResult(snapshot: HttpResultSnapshot): HttpBaseResult {
        const result = HttpBaseResult.create(snapshot.status, snapshot.statusText, snapshot.data, snapshot.httpStatus);
        result.headers = snapshot.headers ? { ...snapshot.headers } : {};
        result.expire = snapshot.expire;
        return result;
    }

    private createFailureResult(status: HttpCodeEnum, statusText: string): HttpBaseResult {
        const result = HttpBaseResult.create(status, statusText, null, 0);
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
            return `ArrayBuffer:${value.byteLength}:${hashBytes(new Uint8Array(value))}`;
        }

        if (ArrayBuffer.isView(value)) {
            const viewBytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
            return `${value.constructor.name}:${value.byteOffset}:${value.byteLength}:${hashBytes(viewBytes)}`;
        }

        const entries = Object.keys(value as Record<string, unknown>)
            .sort()
            .map((key) => `${JSON.stringify(key)}:${this.serializeKeyPart((value as Record<string, unknown>)[key], seen)}`);
        return `{${entries.join(",")}}`;
    }
}

function hashBytes(bytes: Uint8Array): string {
    let hash = 0x811c9dc5;
    const limit = Math.min(bytes.byteLength, 4096);
    for (let i = 0; i < limit; i++) {
        hash ^= bytes[i];
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16);
}

function isTransportExecution(
    value: HttpTransportExecution | Promise<HttpTransportResponse>
): value is HttpTransportExecution {
    return typeof value === "object"
        && value !== null
        && "promise" in value
        && typeof (value as HttpTransportExecution).promise?.then === "function";
}
