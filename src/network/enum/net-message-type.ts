/**
 * 网络消息语义类型。
 * 用于显式区分单向通知、请求、响应与服务端推送。
 */
export enum NetMessageType {
    /**
     * 未知类型。
     * 主要用于兼容缺少显式 `type` 字段的旧协议包。
     */
    Unknown = 0,

    /**
     * 单向通知消息。
     * 不需要响应，序号固定为 `0`。
     */
    Notify = 1,

    /**
     * 请求消息。
     * 需要服务端返回响应，序号必须大于 `0`。
     */
    Request = 2,

    /**
     * 响应消息。
     * 需要命中等待中的 RPC 请求，序号必须大于 `0`。
     */
    Response = 3,

    /**
     * 服务端主动推送消息。
     * 不属于某个等待中的 RPC 请求。
     */
    Push = 4
}

/**
 * 解析网络消息语义类型。
 * 兼容数字枚举值与字符串名称。
 * @param value 原始消息类型值。
 * @returns 标准化后的消息类型。
 */
export function resolveNetMessageType(value: unknown): NetMessageType {
    if (typeof value === "number" && NetMessageType[value] != null) {
        return value;
    }

    if (typeof value === "string") {
        switch (value.toLowerCase()) {
            case "notify":
                return NetMessageType.Notify;
            case "request":
                return NetMessageType.Request;
            case "response":
                return NetMessageType.Response;
            case "push":
                return NetMessageType.Push;
        }
    }

    return NetMessageType.Unknown;
}

/**
 * 解析网络消息序号。
 * 优先读取新协议的 `seq` 字段，若不存在则回退到旧协议的 `rpcCallId`。
 * @param seq 新协议序号字段。
 * @param rpcCallId 旧协议请求编号字段。
 * @returns 标准化后的消息序号；返回 `0` 表示非 RPC 消息。
 */
export function resolveNetMessageSequence(seq: unknown, rpcCallId: unknown): number {
    if (typeof seq === "number" && Number.isFinite(seq) && seq >= 0) {
        return seq;
    }

    if (typeof rpcCallId === "number" && Number.isFinite(rpcCallId) && rpcCallId >= 0) {
        return rpcCallId;
    }

    return 0;
}
