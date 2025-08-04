import { NetDataType } from "../../enum/net-enum";

/*
 * @Author: Feeling
 * @Date: 2025-06-21 16:18:51
 * @LastEditTime: 2025-07-31 11:52:50
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\i-message-receive-header-handler.ts
 * @Description: 消息接收头处理程序接口。
*/
export interface IMessageReceiveHeaderHandler {
    /**
     * 消息接收头长度
    */
    msgHeaderLength: number;
    /**
     * 获取网络消息包协议编号。
    */
    id: number;

    /**
     * 获取网络消息长度。
    */
    msgLength: number;

    /**
    * 获取网络消息包是否压缩。
    */
    isCompressed: boolean;
    /**
      * 获取网络消息包RPC调用编号。
    */
    rpcCallId: number;

    /**
     *错误码 
    */
    errorCode: number;

    /**
     * 消息体数据。
    */
    bodyData: NetDataType;

    handler(data: Object): boolean;
}