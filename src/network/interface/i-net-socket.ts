import { WSData, WebSocketFunc } from "./i-net-interface";

/*
 * @Author: Feeling
 * @Date: 2025-06-19 15:54:30
 * @LastEditTime: 2025-07-31 14:37:47
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\i-net-socket.ts
 * @Description: Socket接口
 */
export interface INetSocket {
    /**是否已连接 */
    isConnected: boolean;

    /**
     * 关闭网络套接字并释放资源
     */
    close(): void;

    /**
     * 关闭网络套接字
    */
    shutDown(): void;

    /**
     * 初始化处理程序
     * @param onOpen 连接成功处理程序
     * @param onMessage 接收到消息处理程序
     * @param onClose 连接关闭处理程序
     * @param onError 连接错误处理程序
     */
    initHandler?(onOpen?: (data: any) => void, onMessage?: (data: any) => void, onClose?: (data: any) => void, onError?: (data: any) => void): void;


    /**
     * 初始化数据类型
     * @param binaryType 
    */
    initBinaryType(binaryType?: BinaryType): void;
}