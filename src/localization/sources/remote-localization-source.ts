import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { HttpCodeEnum, HttpRequestHeaders } from "../../http/http-enum";
import { IHttpModule } from "../../http/i-http-module";
import { HttpTransportExecution, HttpTransportResponse, IHttpTransportBackend } from "../../http/i-http-transport-backend";
import { ILocalizationSource } from "../i-localization-source";
import { LocalizationTextMap } from "../i-localization-module";
import { LanguageType } from "../language-type";

/**
 * 跨平台 `fetch` 请求初始化参数契约（兼容标准 `RequestInit` 且不依赖全局 `DOM` 类型库）。
 */
export interface RemoteLocalizationRequestInit {
    /** 请求方法。 */
    method?: string;
    /** 请求头集合。 */
    headers?: Record<string, string> | [string, string][] | object;
    /** 请求体载荷。 */
    body?: string | ArrayBuffer | ArrayBufferView | object | null;
    /** 跨域模式。 */
    mode?: string;
    /** 凭证携带策略。 */
    credentials?: string;
    /** 缓存模式。 */
    cache?: string;
    /** 重定向策略。 */
    redirect?: string;
    /** 引用来源。 */
    referrer?: string;
    /** 中止信号对象。 */
    signal?: object | null;
}

/**
 * 跨平台 `fetch` 响应最小契约。
 */
export interface RemoteLocalizationFetchResponse {
    /** 状态码是否在 200-299 范围内。 */
    readonly ok: boolean;
    /** HTTP 状态码。 */
    readonly status: number;
    /** HTTP 状态描述文本。 */
    readonly statusText: string;
    /**
     * 解析 JSON 响应体。
     * @returns 解析后的 JSON 数据。
     */
    json(): Promise<unknown>;
}

/**
 * 跨平台自定义 `fetch` 请求函数签名。
 */
export type RemoteLocalizationFetcher = (
    input: string,
    init?: RemoteLocalizationRequestInit
) => Promise<RemoteLocalizationFetchResponse>;

/**
 * 远程本地化数据源配置接口。
 */
export interface RemoteLocalizationSourceOptions {
    /**
     * URL 构建器。
     */
    urlBuilder: (language: LanguageType) => string;

    /**
     * 响应转换函数。
     */
    transform?: (data: unknown, language: LanguageType) => LocalizationTextMap;

    /**
     * 基于 `fetch` 时的请求初始化参数。
     */
    requestInit?: RemoteLocalizationRequestInit;

    /**
     * 自定义 `fetch` 请求器。
     */
    fetcher?: RemoteLocalizationFetcher;

    /**
     * 可选的框架 `IHttpModule` 实例（用于无全局 `fetch` 的小游戏或 GodotJS 宿主）。
     */
    httpModule?: IHttpModule;

    /**
     * 可选的跨引擎 `IHttpTransportBackend` 实例（优先级次于 `httpModule`，高于默认 `fetch`）。
     */
    httpBackend?: IHttpTransportBackend;

    /**
     * 通过 `httpModule` 或 `httpBackend` 请求时的自定义请求头。
     */
    headers?: HttpRequestHeaders;

    /**
     * 通过 `httpModule` 或 `httpBackend` 请求时的超时时间（毫秒）。
     */
    timeoutMs?: number;
}

export class RemoteLocalizationSource implements ILocalizationSource {
    private readonly _urlBuilder: (language: LanguageType) => string;
    private readonly _transform: (data: unknown, language: LanguageType) => LocalizationTextMap;
    private readonly _requestInit?: RemoteLocalizationRequestInit;
    private readonly _fetcher?: RemoteLocalizationFetcher;
    private readonly _httpModule?: IHttpModule;
    private readonly _httpBackend?: IHttpTransportBackend;
    private readonly _headers?: HttpRequestHeaders;
    private readonly _timeoutMs?: number;

    constructor(options: RemoteLocalizationSourceOptions) {
        if (!options?.urlBuilder) {
            throw new FlFrameworkException("Localization remote urlBuilder is invalid.");
        }

        this._urlBuilder = options.urlBuilder;
        this._transform = options.transform ?? ((data) => data as LocalizationTextMap);
        this._requestInit = options.requestInit;
        this._httpModule = options.httpModule;
        this._httpBackend = options.httpBackend;
        this._headers = options.headers;
        this._timeoutMs = options.timeoutMs;

        if (!this._httpModule && !this._httpBackend) {
            this._fetcher = options.fetcher ?? this.resolveDefaultFetcher();
        } else {
            this._fetcher = options.fetcher;
        }
    }

    async loadTexts(language: LanguageType): Promise<LocalizationTextMap | null> {
        const url = this._urlBuilder(language);
        const data = await this.fetchRawData(url);
        const texts = this._transform(data, language) ?? null;
        if (texts != null && (typeof texts !== "object" || Array.isArray(texts))) {
            throw new FlFrameworkException("Localization remote texts are invalid.");
        }
        return texts;
    }

    private async fetchRawData(url: string): Promise<unknown> {
        if (this._httpModule) {
            const result = await this._httpModule.getResult(url, "json", this._headers, this._timeoutMs);
            try {
                if (result.status !== HttpCodeEnum.SUCCESS) {
                    throw new FlFrameworkException(
                        `Localization request failed: ${result.httpStatus ?? result.status} ${result.statusText}`
                    );
                }
                return result.data;
            } finally {
                ReferencePool.release(result);
            }
        }

        if (this._httpBackend) {
            const rawExecution = this._httpBackend.send({
                url,
                method: "GET",
                responseType: "json",
                headers: this._headers ? { ...this._headers } : {},
                timeoutMs: this._timeoutMs ?? 0
            });
            const response: HttpTransportResponse = isExecution(rawExecution)
                ? await rawExecution.promise
                : await rawExecution;
            if (response.status !== HttpCodeEnum.SUCCESS) {
                throw new FlFrameworkException(
                    `Localization request failed: ${response.httpStatus ?? response.status} ${response.statusText}`
                );
            }
            return response.data;
        }

        const fetcher = this._fetcher ?? this.resolveDefaultFetcher();
        const response = await fetcher(url, this._requestInit);
        if (!response.ok) {
            throw new FlFrameworkException(`Localization request failed: ${response.status} ${response.statusText}`);
        }

        return response.json();
    }

    private resolveDefaultFetcher(): RemoteLocalizationFetcher {
        const globalFetch = (globalThis as { fetch?: RemoteLocalizationFetcher }).fetch;
        if (typeof globalFetch !== "function") {
            throw new FlFrameworkException("Localization fetcher is invalid.");
        }

        return globalFetch.bind(globalThis);
    }
}

function isExecution(
    value: HttpTransportExecution | Promise<HttpTransportResponse>
): value is HttpTransportExecution {
    return typeof value === "object"
        && value !== null
        && "promise" in value
        && typeof (value as HttpTransportExecution).promise?.then === "function";
}
