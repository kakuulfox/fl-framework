/*
 * @Author: Feeling
 * @Date: 2025-06-21 15:49:52
 * @LastEditTime: 2026-03-24 18:18:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\enum\network-error-code-enum.ts
 * @Description: 网络错误码定义。
 */
export enum NetworkErrorCodeEnum {
    Unknown = 0,
    /**
     * 地址族错误。
    */
    AddressFamilyError,
    /**
     * Socket 初始化或底层套接字错误。
    */
    SocketError,

    /**
     * 连接建立失败。
    */
    ConnectError,
    /**
     * 发送消息失败。
    */
    SendError,
    /**
     * 接收消息失败。
    */
    ReceiveError,

    /**
     * 消息序列化失败。
    */
    SerializeError,
    /**
     * 消息反序列化失败。
    */
    DeserializeError,

    /**
     * 连接建立前被关闭。
    */
    ConnectClosed,
    /**
     * 已建立的网络通道被关闭。
    */
    ChannelClosed,
}
