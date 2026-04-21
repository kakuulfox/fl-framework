import { AddressFamily } from "../enum/address-family";
import { NetChannelCloseSource } from "../enum/net-channel-close-source";
import { NetChannelState } from "../enum/net-channel-state";
import { NetworkErrorCodeEnum } from "../enum/network-error-code-enum";

/**
 * 网络通道待重连诊断信息。
 */
export interface INetworkPendingReconnectInfo {
    /**
     * 通道编号。
     */
    readonly channelId: number;

    /**
     * 当前重连尝试次数。
     */
    readonly attempt: number;

    /**
     * 重连调度代际编号。
     */
    readonly generation: number;

    /**
     * 当前是否已经进入连接流程。
     */
    readonly isConnecting: boolean;

    /**
     * 剩余重连等待时间，单位秒。
     */
    readonly remainingDelaySeconds: number;
}

/**
 * 网络通道诊断信息。
 */
export interface INetworkChannelDiagnosticsInfo {
    /**
     * 通道编号。
     */
    readonly channelId: number;

    /**
     * 通道当前状态。
     */
    readonly state: NetChannelState;

    /**
     * 当前是否已连接。
     */
    readonly isConnected: boolean;

    /**
     * 当前是否正在连接。
     */
    readonly isConnecting: boolean;

    /**
     * 当前是否处于激活状态。
     */
    readonly active: boolean;

    /**
     * 网络地址族。
     */
    readonly addressFamily: AddressFamily;

    /**
     * 最近一次连接地址。
     */
    readonly lastConnectAddress: string | null;

    /**
     * 最近一次连接子协议。
     */
    readonly lastConnectProtocols: string | string[] | null;

    /**
     * 最近一次关闭来源。
     */
    readonly lastCloseSource: NetChannelCloseSource;

    /**
     * 成功发送消息数量。
     */
    readonly sendMsgCount: number;

    /**
     * 当前待发送消息数量。
     */
    readonly pendingSendMsgCount: number;

    /**
     * 已接收消息数量。
     */
    readonly receiveMsgCount: number;

    /**
     * 已丢失心跳数量。
     */
    readonly missedHeartBeatCount: number;

    /**
     * 心跳发送间隔，单位秒。
     */
    readonly heartBeatIntervalSeconds: number;

    /**
     * 心跳超时时间，单位秒。
     */
    readonly heartBeatTimeoutSeconds: number;

    /**
     * 最近一次错误码。
     */
    readonly lastErrorCode: NetworkErrorCodeEnum | null;

    /**
     * 最近一次错误信息。
     */
    readonly lastErrorMessage: string | null;

    /**
     * 当前待重连信息。
     */
    readonly pendingReconnect: INetworkPendingReconnectInfo | null;
}

/**
 * 网络模块诊断快照。
 */
export interface INetworkDiagnosticsSnapshot {
    /**
     * 当前网络通道数量。
     */
    readonly channelCount: number;

    /**
     * 当前是否启用自动重连策略。
     */
    readonly reconnectPolicyEnabled: boolean;

    /**
     * 当前待重连通道数量。
     */
    readonly pendingReconnectCount: number;

    /**
     * 网络通道诊断列表。
     */
    readonly channels: INetworkChannelDiagnosticsInfo[];

    /**
     * 待重连诊断列表。
     */
    readonly pendingReconnects: INetworkPendingReconnectInfo[];
}
