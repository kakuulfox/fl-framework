/*
 * @Author: Feeling
 * @Date: 2025-06-19 15:17:00
 * @LastEditTime: 2025-06-19 20:42:31
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\i-net-interface.ts
 * @Description: 
*/
/**WebSocket数据类型 */
export type WSData = (string | ArrayBufferLike | Blob | ArrayBufferView);

/**WebSocket回调类型 */
export type WSCallFunc = (cmd: number, data: any) => void;

export type WebSocketFunc = (event: any) => void;
export type WSMessageFunc = (msg: WSData) => void;

/**发送协议 */
export interface IResquestProtocol {
    /**消息号 */
    cmd: number;
    /**协议数据 */
    data: any
}

/**响应协议 */
export interface IResponseProtocol {
    /**消息号 */
    cmd: number;

    /**错误码 */
    errorCode: number;

    /**协议数据 */
    data: any;

    /**消息名称 */
    apiName?: string
}

/** 请求对象 */
export interface WSRequestObject {
    buffer: WSData,                           // 请求的Buffer
    rspCmd: number,                             // 等待响应指令
    rspObject?: WSCallbackObject | null,      // 等待响应的回调对象
    rspUserdata?: any | null,                     // 自定义数据
}

/**回调对象 */
export interface WSCallbackObject {
    target?: any,                // 回调对象，不为null时调用target.callback(xxx)
    callback: WSCallFunc,      // 回调函数

    /**cmd号 */
    cmd?: number
}

export const HeaderFlag = {
    /**普通 */
    NORMAL: -194984896,
    /**压缩 */
    COMPRESSED: 194984896
}