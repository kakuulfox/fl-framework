import { NetBlobLike } from "../enum/net-enum";

/** WebSocket 消息数据类型。 */
export type WSData = string | ArrayBufferLike | NetBlobLike | ArrayBufferView;

/** WebSocket 协议回调函数类型。 */
export type WSCallFunc = (cmd: number, data: any) => void;

/** WebSocket 事件回调函数类型。 */
export type WebSocketFunc = (event: any) => void;

/** WebSocket 消息回调函数类型。 */
export type WSMessageFunc = (msg: WSData) => void;

/** 请求协议对象。 */
export interface IResquestProtocol {
    /** 协议编号。 */
    cmd: number;

    /** 协议数据。 */
    data: any;
}

/** 响应协议对象。 */
export interface IResponseProtocol {
    /** 协议编号。 */
    cmd: number;

    /** 业务错误码。 */
    errorCode: number;

    /** 协议数据。 */
    data: any;

    /** 可选的接口名称。 */
    apiName?: string;
}

/** WebSocket 请求对象。 */
export interface WSRequestObject {
    /** 待发送的底层数据缓冲区。 */
    buffer: WSData;

    /** 等待响应的消息命令号。 */
    rspCmd: number;

    /** 等待响应时绑定的回调对象。 */
    rspObject?: WSCallbackObject | null;

    /** 等待响应时附带的业务自定义数据。 */
    rspUserdata?: any | null;
}

/** WebSocket 回调对象。 */
export interface WSCallbackObject {
    /** 回调目标对象。 */
    target?: any;

    /** 回调函数。 */
    callback: WSCallFunc;

    /** 可选的消息命令号。 */
    cmd?: number;
}

/** 通用包头标记。 */
export const HeaderFlag = {
    /** 普通消息。 */
    NORMAL: -194984896,

    /** 压缩消息。 */
    COMPRESSED: 194984896
};
