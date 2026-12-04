/**
 * 消息处理器类型接口。
 */
export interface MessageHandlerType {
    /** 目标对象。 */
    target: Object;
    /** 处理函数。 */
    func: Function;
}

/** 跨平台二进制接收格式（兼容浏览器 `BinaryType` 而不依赖全局 `DOM` 类型库）。 */
export type NetBinaryType = "arraybuffer" | "blob";

/**
 * 跨平台 `Blob` 最小结构化契约（兼容浏览器 `Blob` 且不依赖全局 `DOM` 类型库）。
 */
export interface NetBlobLike {
    /** 字节大小。 */
    readonly size: number;
    /** MIME 类型。 */
    readonly type: string;
}

/**
 * 跨平台连接关闭事件最小契约（兼容浏览器 `CloseEvent` 与小游戏关闭回调）。
 */
export interface NetCloseEventLike {
    /** 关闭状态码。 */
    readonly code?: number;
    /** 关闭原因描述。 */
    readonly reason?: string;
    /** 是否正常握手关闭。 */
    readonly wasClean?: boolean;
}

/** 跨平台网络帧数据类型。 */
export type NetDataType = string | ArrayBufferLike | NetBlobLike | ArrayBufferView;
