import { INetworkReconnectContext } from "./i-network-reconnect-context";

/**
 * 网络重连策略接口。
 * 由业务层或上层网络管理器决定是否需要自动重连，以及每次重连前的等待时长。
 */
export interface INetworkReconnectPolicy {
    /**
     * 判断当前上下文下是否应继续重连。
     * @param context 当前重连上下文。
     * @returns 返回 `true` 时表示允许继续发起重连。
     */
    shouldReconnect(context: INetworkReconnectContext): boolean;

    /**
     * 获取当前这次重连前需要等待的秒数。
     * @param context 当前重连上下文。
     * @returns 等待秒数，小于 `0` 时会按 `0` 处理。
     */
    getReconnectDelaySeconds(context: INetworkReconnectContext): number;
}
