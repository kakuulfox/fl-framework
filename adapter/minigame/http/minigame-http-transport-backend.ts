import * as fl from "../../../src/fl-framework-core";
import {
    MiniGameHost,
    MiniGameRequestTask,
    tryResolveMiniGameHost
} from "../minigame-types";

/**
 * 小游戏 HTTP 传输后端配置。
 */
export interface MiniGameHttpTransportOptions {
    /** 可选显式注入的小游戏宿主对象（如 `wx` 或 `tt`）；未传时自动探测全局宿主。 */
    host?: MiniGameHost | null;
}

/**
 * 基于微信/抖音小游戏 `wx.request` / `tt.request` 的 HTTP 传输后端实现。
 * 支持 `RequestTask.abort()` 取消在途请求、JSON 自动解析回退以及超时/中断错误码精确映射。
 */
export class MiniGameHttpTransportBackend implements fl.http.IHttpTransportBackend {
    constructor(private readonly _options: MiniGameHttpTransportOptions = {}) {
    }

    /**
     * 发送单次小游戏 HTTP 请求。
     * @param request 归一化请求描述。
     * @returns 支持取消的传输执行句柄。
     */
    public send(request: fl.http.HttpTransportRequest): fl.http.HttpTransportExecution {
        const host = tryResolveMiniGameHost(this._options.host);
        if (!host || typeof host.request !== "function") {
            return {
                promise: Promise.resolve({
                    status: fl.http.HttpCodeEnum.ResponseError,
                    httpStatus: 0,
                    statusText: "MiniGame host.request is not available in current runtime.",
                    headers: {},
                    data: null
                })
            };
        }

        let task: MiniGameRequestTask | void;
        let settled = false;

        const promise = new Promise<fl.http.HttpTransportResponse>((resolve) => {
            const responseType = request.responseType || "json";
            const requestHeaders: Record<string, string> = { ...(request.headers || {}) };
            let payload: unknown = request.body;

            if (payload != null) {
                const isBinary = payload instanceof ArrayBuffer || ArrayBuffer.isView(payload);
                if (ArrayBuffer.isView(payload)) {
                    payload = payload.byteOffset === 0 && payload.byteLength === payload.buffer.byteLength
                        ? payload.buffer
                        : payload.buffer.slice(payload.byteOffset, payload.byteOffset + payload.byteLength);
                }
                if (isBinary) {
                    if (!hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                        requestHeaders["Content-Type"] = "application/octet-stream";
                    }
                } else if (typeof payload === "object") {
                    if (!hasHeaderCaseInsensitive(requestHeaders, "Content-Type")) {
                        requestHeaders["Content-Type"] = "application/json;charset=UTF-8";
                    }
                }
            }

            try {
                task = host.request!({
                    url: request.url,
                    method: request.method || "GET",
                    data: payload,
                    header: requestHeaders,
                    timeout: request.timeoutMs > 0 ? request.timeoutMs : undefined,
                    dataType: responseType === "json" ? "json" : "其他",
                    responseType: responseType === "arraybuffer" ? "arraybuffer" : "text",
                    success: (res) => {
                        if (settled) {
                            return;
                        }
                        settled = true;
                        const statusCode = typeof res?.statusCode === "number" ? res.statusCode : 200;
                        const isOk = statusCode >= 200 && statusCode < 300;
                        let parsedData: unknown = res?.data ?? null;
                        let parseFailed = false;

                        if (responseType === "json" && typeof parsedData === "string") {
                            const trimmed = parsedData.trim();
                            if (trimmed.length === 0) {
                                parsedData = null;
                            } else {
                                try {
                                    parsedData = JSON.parse(trimmed);
                                } catch {
                                    parseFailed = true;
                                }
                            }
                        }

                        resolve({
                            status: !isOk
                                ? fl.http.HttpCodeEnum.StatusError
                                : parseFailed
                                    ? fl.http.HttpCodeEnum.ResponseError
                                    : fl.http.HttpCodeEnum.SUCCESS,
                            httpStatus: statusCode,
                            statusText: parseFailed
                                ? "Invalid JSON response."
                                : (res?.errMsg ?? (isOk ? "OK" : `HTTP ${statusCode}`)),
                            headers: normalizeHeaders(res?.header),
                            data: parsedData
                        });
                    },
                    fail: (err) => {
                        if (settled) {
                            return;
                        }
                        settled = true;
                        const errMsg = err?.errMsg ?? "MiniGame request failed.";
                        const lower = errMsg.toLowerCase();
                        const status = lower.includes("abort")
                            ? fl.http.HttpCodeEnum.AbortError
                            : lower.includes("timeout") || lower.includes("time out")
                                ? fl.http.HttpCodeEnum.TimeOutError
                                : fl.http.HttpCodeEnum.ResponseError;
                        resolve({
                            status,
                            httpStatus: 0,
                            statusText: errMsg,
                            headers: {},
                            data: null
                        });
                    }
                });
            } catch (error) {
                if (!settled) {
                    settled = true;
                    resolve({
                        status: fl.http.HttpCodeEnum.ResponseError,
                        httpStatus: 0,
                        statusText: error instanceof Error ? error.message : String(error),
                        headers: {},
                        data: null
                    });
                }
            }
        });

        return {
            promise,
            abort: () => {
                if (task && typeof task.abort === "function") {
                    task.abort();
                }
            }
        };
    }
}

function hasHeaderCaseInsensitive(headers: Record<string, string>, targetKey: string): boolean {
    const lowerTarget = targetKey.toLowerCase();
    return Object.keys(headers).some((key) => key.toLowerCase() === lowerTarget);
}

function normalizeHeaders(raw?: Record<string, unknown>): Record<string, string> {
    const result: Record<string, string> = {};
    if (!raw || typeof raw !== "object") {
        return result;
    }
    for (const [key, value] of Object.entries(raw)) {
        if (value != null) {
            result[key] = String(value);
        }
    }
    return result;
}
