export interface MessageHandlerType {
    target: Object;
    func: Function;
}

/**WebSocket数据类型 */
export type NetDataType = (string | ArrayBufferLike | Blob | ArrayBufferView);