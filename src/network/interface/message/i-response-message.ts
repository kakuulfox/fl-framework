/**
 * 响应消息接口。
 * 用于承载服务端返回的业务错误码等公共字段。
 */
export interface IResponseMessage {
    /** 业务错误码。 */
    errorCode: number;
}
