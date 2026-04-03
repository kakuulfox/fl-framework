import { NetChannelCloseSource } from "../enum/net-channel-close-source";
import { NetworkErrorCodeEnum } from "../enum/network-error-code-enum";
import { INetChannel } from "./i-net-channel";

/**
 * 网络重连上下文。
 * 用于向上层重连策略暴露当前通道、关闭来源、历史错误以及下一次尝试次数等信息。
 */
export interface INetworkReconnectContext {
    /**
     * 当前网络通道实例。
     */
    readonly channel: INetChannel;

    /**
     * 当前网络通道编号。
     */
    readonly channelId: number;

    /**
     * 即将执行的重连尝试次数，从 `1` 开始递增。
     */
    readonly attempt: number;

    /**
     * 上一次成功或显式发起连接时使用的地址。
     */
    readonly address: string | null;

    /**
     * 上一次成功或显式发起连接时使用的子协议。
     */
    readonly protocols: string | string[] | null;

    /**
     * 最近一次通道关闭来源。
     */
    readonly closeSource: NetChannelCloseSource;

    /**
     * 最近一次网络错误码。
     */
    readonly lastErrorCode: NetworkErrorCodeEnum | null;

    /**
     * 最近一次网络错误消息。
     */
    readonly lastErrorMessage: string | null;
}
