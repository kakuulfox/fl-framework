/*
 * @Author: Feeling
 * @Date: 2025-06-21 16:14:19
 * @LastEditTime: 2025-06-21 16:17:04
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\handler\i-message-heartbeat-handler.ts
 * @Description: 心跳消息处理程序接口。
 */
export interface IMessageHeartbeatHandler {

    /**
     * 获取心跳间隔，以秒为单位。
    */
    heartBeatIntervalSeconds: number;

    /**
     * 获取心跳超时次数。
    */
    missHeartBeatCountByClose: number;

    /**
     * 处理心跳消息。
     * @param message 心跳消息。
    */
    handle(): any;
}
