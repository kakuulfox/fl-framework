/**
 * 网络通道关闭来源。
 */
export enum NetChannelCloseSource {
    /**
     * 当前没有关闭记录。
     */
    None = 0,

    /**
     * 由业务层主动调用 `close()` 关闭。
     */
    Manual,

    /**
     * 由框架内部逻辑触发关闭，例如心跳超时。
     */
    Internal,

    /**
     * 由底层连接中断、服务端断开等远端原因触发关闭。
     */
    Remote,
}
