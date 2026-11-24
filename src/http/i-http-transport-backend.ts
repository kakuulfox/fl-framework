import { HttpCodeEnum, HttpMethod, HttpRequestHeaders, HttpResponseType } from "./http-enum";

/**
 * HTTP 传输层请求描述。
 */
export interface HttpTransportRequest {
    /** 请求目标 URL。 */
    url: string;

    /** HTTP 请求方法。 */
    method: HttpMethod;

    /** 期望响应数据类型。 */
    responseType: HttpResponseType;

    /** 原始或序列化前的请求参数/负载。 */
    body?: any;

    /** 请求头集合。 */
    headers: HttpRequestHeaders;

    /** 超时时间（毫秒），`0` 表示不限制。 */
    timeoutMs: number;
}

/**
 * HTTP 传输层响应描述。
 */
export interface HttpTransportResponse {
    /** 框架归一化状态码（如 `HttpCodeEnum.SUCCESS`）。 */
    status: HttpCodeEnum;

    /** 原始 HTTP 状态码（如 200、404、500；网络错误时可为 0）。 */
    httpStatus?: number;

    /** 状态描述文本。 */
    statusText: string;

    /** 响应头键值表。 */
    headers: Record<string, string>;

    /** 已按 `responseType` 解析后的响应数据。 */
    data: any;
}

/**
 * HTTP 传输执行句柄，支持取消在途请求。
 */
export interface HttpTransportExecution {
    /** 响应结果 Promise。 */
    promise: Promise<HttpTransportResponse>;

    /** 可选取消回调，在 `HttpModule.destroy()` 时调用以中断底层传输。 */
    abort?: () => void;
}

/**
 * 跨引擎 HTTP 传输后端契约。
 * Web / Cocos 默认使用 `XhrHttpTransportBackend`；
 * 微信/抖音小游戏（`wx.request` / `tt.request`）与 GodotJS / 原生宿主可通过 `HttpModule.setTransportBackend` 注入。
 */
export interface IHttpTransportBackend {
    /**
     * 发送单次 HTTP 请求。
     * @param request 归一化后的请求描述。
     * @returns 包含响应 Promise 与可选取消钩子的执行对象，或直接返回响应 Promise。
     */
    send(request: HttpTransportRequest): HttpTransportExecution | Promise<HttpTransportResponse>;
}
