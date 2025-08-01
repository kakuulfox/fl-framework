/*
 * @Author: Feeling
 * @Date: 2025-06-21 15:49:52
 * @LastEditTime: 2025-07-17 11:59:17
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\enum\network-error-code-enum.ts
 * @Description: 
 */
export enum NetworkErrorCodeEnum {
    Unknown = 0,
    /**
     * 地址族错误。
    */
    AddressFamilyError,
    /**
     * Socket 错误
    */
    SocketError,

    /**
     * 连接错误
    */
    ConnectError,
    /**
     * 发送错误
    */
    SendError,
    /**
     * 接收错误
    */
    ReceiveError,

    /**
     * 序列化错误
    */
    SerializeError,
    /**
     * 反序列化错误
    */
    DeserializeError,


}