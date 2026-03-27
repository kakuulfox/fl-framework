/**
 * 消息处理器类型接口。
 */
export interface MessageHandlerType {
                            /**
     * 目标对象。
     */
    target: Object;
                            /**
     * 处理函数。
     */
    func: Function;
}

/**WebSocket数据类型 */
export type NetDataType = (string | ArrayBufferLike | Blob | ArrayBufferView);