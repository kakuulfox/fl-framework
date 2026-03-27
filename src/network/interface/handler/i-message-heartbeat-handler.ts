/**
 * 消息心跳处理器接口。
 * 负责定义心跳发送间隔、超时阈值以及心跳执行逻辑。
 */
export interface IMessageHeartbeatHandler {
    /** 心跳发送间隔，单位为秒。 */
    heartBeatIntervalSeconds: number;

    /** 达到该丢失次数后关闭连接。 */
    missHeartBeatCountByClose: number;

    /**
     * 执行一次心跳处理。
     * @returns 处理结果，由具体实现决定返回值含义。
     */
    handle(): any;
}
