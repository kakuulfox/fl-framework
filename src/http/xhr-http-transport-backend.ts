import { HttpCodeEnum, HttpRequestHeaders, HttpResponseType } from "./http-enum";
import {
    HttpTransportExecution,
    HttpTransportRequest,
    HttpTransportResponse,
    IHttpTransportBackend
} from "./i-http-transport-backend";

/**
 * 基于宿主 `XMLHttpRequest` 的默认 HTTP 传输后端。
 * 若运行环境不存在全局 `XMLHttpRequest`（例如纯 GodotJS 或小游戏无适配层环境），不会在模块加载期崩溃，
 * 而是在发起请求时返回明确的 `HttpCodeEnum.ResopnseError` 错误结果。
 */
export class XhrHttpTransportBackend implements IHttpTransportBackend {
    /**
     * 发送单次 XHR 请求。
     * @param request 传输请求参数。
     * @returns 支持 abort 的传输执行对象。
     */
    public send(request: HttpTransportRequest): HttpTransportExecution {
        const XhrCtor = (globalThis as { XMLHttpRequest?: typeof XMLHttpRequest }).XMLHttpRequest;
        if (typeof XhrCtor !== "function") {
            return {
                promise: Promise.resolve({
                    status: HttpCodeEnum.ResopnseError,
                    httpStatus: 0,
                    statusText: "XMLHttpRequest is not available in current runtime. Configure HttpModule.setTransportBackend() instead.",
                    headers: {},
                    data: null
                })
            };
        }

        let xhr: XMLHttpRequest | null = null;
        let finished = false;

        const promise = new Promise<HttpTransportResponse>((resolve) => {
            const failRequest = (error: unknown): void => {
                if (finished) {
                    return;
                }
                finished = true;
                resolve({
                    status: HttpCodeEnum.ResopnseError,
                    httpStatus: 0,
                    statusText: error instanceof Error ? error.message : String(error),
                    headers: {},
                    data: null
                });
            };

            try {
                xhr = new XhrCtor();
                const requestMethod = request.method || "GET";
                const requestResponseType = request.responseType || "json";
                const requestHeaders: HttpRequestHeaders = { ...(request.headers || {}) };

                const finishRequest = (status: HttpCodeEnum): void => {
                    if (finished || !xhr) {
                        return;
                    }
                    try {
                        const { response: parsed, parseFailed } = this.parseXhrResponse(xhr, requestResponseType);
                        parsed.status = status === HttpCodeEnum.SUCCESS && parseFailed
                            ? HttpCodeEnum.ResopnseError
                            : status;
                        if (status === HttpCodeEnum.SUCCESS && parseFailed) {
                            parsed.statusText = parsed.statusText || "Invalid JSON response.";
                        }
                        finished = true;
                        resolve(parsed);
                    } catch (error) {
                        failRequest(error);
                    }
                };

                xhr.open(requestMethod, request.url, true);
                xhr.timeout = request.timeoutMs > 0 ? request.timeoutMs : 0;

                try {
                    xhr.responseType = requestResponseType === "document" ? "document"
                        : requestResponseType === "arraybuffer" ? "arraybuffer"
                            : requestResponseType === "blob" ? "blob" : "text";
                } catch {
                    xhr.responseType = "text";
                }

                const params = request.body;
                let payload = params;
                if (params != null) {
                    const isFormData = typeof FormData !== "undefined" && params instanceof FormData;
                    const isBlob = typeof Blob !== "undefined" && params instanceof Blob;
                    const isBinary = params instanceof ArrayBuffer || ArrayBuffer.isView(params);
                    if (isBinary) {
                        if (!hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                            requestHeaders["Content-Type"] = "application/octet-stream";
                        }
                    } else if (typeof params === "object" && !isFormData && !isBlob) {
                        if (!hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                            requestHeaders["Content-Type"] = "application/json;charset=UTF-8";
                        }
                        payload = JSON.stringify(params);
                    } else if (typeof params === "string" && !hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                        requestHeaders["Content-Type"] = "text/plain;charset=UTF-8";
                    }
                }

                for (const key of Object.keys(requestHeaders)) {
                    xhr.setRequestHeader(key, requestHeaders[key]);
                }

                xhr.onload = () => finishRequest(xhr!.status >= 200 && xhr!.status < 300 ? HttpCodeEnum.SUCCESS : HttpCodeEnum.StatusError);
                xhr.onerror = () => finishRequest(HttpCodeEnum.ResopnseError);
                xhr.ontimeout = () => finishRequest(HttpCodeEnum.TimeOutError);
                xhr.onabort = () => finishRequest(HttpCodeEnum.AbortError);

                xhr.send(payload);
            } catch (error) {
                failRequest(error);
            }
        });

        return {
            promise,
            abort: () => {
                if (!finished && xhr) {
                    xhr.abort();
                }
            }
        };
    }

    private parseXhrResponse(xhr: XMLHttpRequest, responseType: HttpResponseType): { response: HttpTransportResponse; parseFailed: boolean } {
        const headers: Record<string, string> = {};
        const headerStr = xhr.getAllResponseHeaders();
        if (headerStr) {
            for (const line of headerStr.split(/\r?\n/)) {
                const index = line.indexOf(":");
                if (index > 0) {
                    headers[line.substring(0, index).trim()] = line.substring(index + 1).trim();
                }
            }
        }

        let data: any = null;
        let parseFailed = false;
        try {
            switch (responseType) {
                case "arraybuffer":
                    data = xhr.response;
                    break;
                case "blob":
                    data = typeof Blob !== "undefined"
                        ? new Blob([xhr.response], { type: headers["content-type"] || headers["Content-Type"] })
                        : xhr.response;
                    break;
                case "document":
                    data = xhr.responseXML;
                    break;
                case "text":
                    data = xhr.responseText;
                    break;
                default:
                    data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
                    break;
            }
        } catch {
            parseFailed = true;
            data = null;
        }

        return {
            parseFailed,
            response: {
                status: HttpCodeEnum.SUCCESS,
                httpStatus: xhr.status,
                statusText: xhr.statusText,
                headers,
                data
            }
        };
    }
}

function hasHeaderCaseInsensitive(headers: HttpRequestHeaders, targetKey: string): boolean {
    const normalized = targetKey.toLowerCase();
    return Object.keys(headers).some((key) => key.toLowerCase() === normalized);
}
