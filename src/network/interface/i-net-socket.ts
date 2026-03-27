import { WSData, WebSocketFunc } from "./i-net-interface";

/**
 * 网络 Socket 接口。
 * 封装底层 WebSocket 或其它网络载体的基础能力。
 */
export interface INetSocket {
    /** 当前底层连接是否已建立。 */
    isConnected: boolean;

    /**
     * 关闭底层连接。
     * @returns 关闭处理结果。
     */
    close(): void;

    /**
     * 销毁底层连接对象并释放资源。
     * @returns 销毁处理结果。
     */
    shutDown(): void;

    /**
     * 初始化事件处理器。
     * @param onOpen 连接建立时的回调。
     * @param onMessage 收到消息时的回调。
     * @param onClose 连接关闭时的回调。
     * @param onError 连接异常时的回调。
     * @returns 初始化结果。
     */
    initHandler?(onOpen?: (data: any) => void, onMessage?: (data: any) => void, onClose?: (data: any) => void, onError?: (data: any) => void): void;

    /**
     * 初始化底层二进制类型。
     * @param binaryType 目标二进制类型。
     * @returns 初始化结果。
     */
    initBinaryType(binaryType?: BinaryType): void;
}
