import { NetBinaryType, NetDataType } from "../enum/net-enum";

/**
 * 网络底层 Socket 创建工厂。
 * 可用于注入浏览器 WebSocket、微信/抖音小游戏 `wx.connectSocket`、GodotJS WebSocket/TCP/KCP 等传输实现。
 */
export type NetSocketFactory = (address: string, protocols?: string | string[]) => INetSocket;

/**
 * 网络 Socket 接口。
 * 封装底层 WebSocket、TCP、KCP 或小游戏 SocketTask 的统一收发与生命周期契约。
 */
export interface INetSocket {
    /** 当前底层连接是否已建立。 */
    isConnected: boolean;

    /**
     * 发起异步连接。
     * @returns 连接成功建立返回 `true`，失败返回 `false`。
     */
    connectAsync(): Promise<boolean>;

    /**
     * 发送原始网络数据。
     * @param data 待发送的字符串或二进制缓冲区。
     */
    send(data: NetDataType): void;

    /**
     * 主动关闭底层连接。
     */
    close(): void;

    /**
     * 销毁底层连接对象并解绑回调。
     */
    shutDown(): void;

    /**
     * 初始化底层事件处理器。
     * @param onOpen 连接建立时的回调。
     * @param onMessage 收到消息或字节流分片时的回调。
     * @param onClose 连接关闭时的回调。
     * @param onError 连接异常时的回调。
     */
    initHandler?(
        onOpen?: (data: any) => void,
        onMessage?: (data: any) => void,
        onClose?: (data: any) => void,
        onError?: (data: any) => void
    ): void;

    /**
     * 初始化底层二进制接收类型。
     * @param binaryType 目标二进制类型（如 `"arraybuffer"`）。
     */
    initBinaryType(binaryType?: NetBinaryType): void;
}
