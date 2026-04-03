/**
 * 响应消息接口。
 * 用于承载服务端返回的业务错误码与错误消息等公共字段。
 */
export interface IResponseMessage {
    /**
     * 业务错误码。
     * `0` 表示成功，非 `0` 表示业务失败。
     */
    errorCode: number;

    /**
     * 业务错误消息。
     * 可选字段，适用于把服务端可读错误原因透传给业务层。
     */
    errorMessage?: string | null;
}
