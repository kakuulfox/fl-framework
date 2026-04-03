import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { IResponseMessage } from "../interface/message/i-response-message";

/**
 * RPC 响应失败时抛出的标准错误对象。
 * 业务层可以稳定读取错误码、错误消息、请求序号以及原始响应体。
 */
export class NetRpcResponseError<TResult extends IResponseMessage = IResponseMessage> extends FlFrameworkException {
    /**
     * 服务端或协议层返回的错误码。
     */
    public readonly errorCode: number;

    /**
     * 对应 RPC 的请求序号。
     */
    public readonly sequence: number;

    /**
     * 对应响应的消息协议号。
     */
    public readonly messageId: number | string;

    /**
     * 标准化后的错误消息。
     */
    public readonly errorMessage: string | null;

    /**
     * 原始响应对象。
     * 可能来自响应体解析结果，也可能为 `null`。
     */
    public readonly response: TResult | null;

    /**
     * 创建 RPC 响应错误对象。
     * @param errorCode 错误码。
     * @param sequence RPC 请求序号。
     * @param messageId 响应消息协议号。
     * @param errorMessage 错误消息。
     * @param response 原始响应对象。
     */
    constructor(
        errorCode: number,
        sequence: number,
        messageId: number | string,
        errorMessage?: string | null,
        response?: TResult | null
    ) {
        const normalizedMessage = errorMessage?.trim() || null;
        super(normalizedMessage
            ? `RPC response error, code: ${errorCode}, message: ${normalizedMessage}.`
            : `RPC response error, code: ${errorCode}.`);
        this.name = "NetRpcResponseError";
        this.errorCode = errorCode;
        this.sequence = sequence;
        this.messageId = messageId;
        this.errorMessage = normalizedMessage;
        this.response = response ?? null;
    }
}
