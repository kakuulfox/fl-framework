import { FLEventHandlerType } from "../../base/data-struct/type";
import { NetworkClosedEventArgs } from "../event-args/network-closed-event-args";
import { NetworkConnectedEventArgs } from "../event-args/network-connected-event-args";
import { NetworkErrorEventArgs } from "../event-args/network-error-event-args";
import { NetworkMissHeartBeatEventArgs } from "../event-args/network-miss-heartbeat-event-args";
import { NetChannelState } from "../enum/net-channel-state";
import { INetChannel } from "./i-net-channel";
import { INetChannelHelper } from "./i-net-channel-helper";
import { NetChannelCreateOptions } from "./i-net-channel-options";
import { NetSocketFactory } from "./i-net-socket";
import { INetworkDiagnosticsSnapshot } from "./i-network-diagnostics-snapshot";
import { INetworkReconnectPolicy } from "./i-network-reconnect-policy";

/**
 * 网络模块接口，统一管理网络通道的创建、查询、底层传输注入和事件分发。
 */
export interface INetworkModule {
    /**
     * 当前网络通道数量。
     * @returns 已创建的网络通道数量。
     */
    get channelCount(): number;

    /**
     * 网络连接成功事件。
     */
    networkConnectedEvent: FLEventHandlerType<NetworkConnectedEventArgs>;

    /**
     * 网络连接关闭事件。
     */
    networkClosedEvent: FLEventHandlerType<NetworkClosedEventArgs>;

    /**
     * 心跳丢失事件。
     */
    networkMissHeartBeatEvent: FLEventHandlerType<NetworkMissHeartBeatEventArgs>;

    /**
     * 网络异常事件。
     */
    networkErrorEvent: FLEventHandlerType<NetworkErrorEventArgs>;

    /**
     * 当前自动重连策略。
     * 未设置时表示关闭自动重连调度。
     */
    reconnectPolicy: INetworkReconnectPolicy | null;

    /**
     * 设置全局默认底层 `INetSocket` 工厂（如小游戏 `wx.connectSocket` 或 GodotJS WebSocket/TCP 桥接）。
     * 传入 `null` 时回退到内置 `WebNetSocket`。
     * @param socketFactory Socket 创建工厂或 `null`。
     */
    setSocketFactory(socketFactory: NetSocketFactory | null): void;

    /**
     * 获取当前全局默认底层 `INetSocket` 工厂。
     * @returns 已注入的工厂函数，未注入时返回 `null`。
     */
    getSocketFactory(): NetSocketFactory | null;

    /**
     * 检查指定通道是否存在。
     * @param channelId 通道编号。
     * @returns 是否存在对应通道。
     */
    hasNetChannel(channelId: number): boolean;

    /**
     * 获取指定通道实例。
     * @param channelId 通道编号。
     * @returns 网络通道实例。
     * @throws 当通道不存在时抛出异常。
     */
    getNetChannel(channelId: number): INetChannel;

    /**
     * 获取指定通道当前状态。
     * @param channelId 通道编号。
     * @returns 通道存在时返回当前状态，不存在时返回 `null`。
     */
    getNetChannelState(channelId: number): NetChannelState | null;

    /**
     * 按状态获取网络通道列表。
     * @param state 目标状态枚举值。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 所有匹配状态的网络通道列表。
     */
    getNetChannelsByState(state: NetChannelState, outList?: INetChannel[]): INetChannel[];

    /**
     * 获取全部通道。
     * @param outList 输出列表，传入后会复用该列表。
     * @returns 网络通道列表。
     */
    getAllNetChannel(outList?: INetChannel[]): INetChannel[];

    /**
     * 导出当前网络模块诊断快照。
     * @returns 网络模块运行态诊断数据。
     */
    dumpDiagnosticsSnapshot(): INetworkDiagnosticsSnapshot;

    /**
     * 销毁指定通道。
     * @param channelId 通道编号。
     * @returns 是否销毁成功。
     */
    destroyNetChannel(channelId: number): boolean;

    /**
     * 创建网络通道。
     * @param channelId 通道编号。
     * @param networkChannelHelper 网络通道辅助器。
     * @param rpcTimeout RPC 超时时间（毫秒）。
     * @param options 可选传输层配置（支持切换 `"packet"` / `"stream"` 分帧模式与自定义 `socketFactory`）。
     * @returns 新创建的网络通道实例。
     */
    createNetChannel(
        channelId: number,
        networkChannelHelper: INetChannelHelper,
        rpcTimeout: number,
        options?: NetChannelCreateOptions
    ): INetChannel;

    /**
     * 取消指定通道当前已排队的自动重连。
     * @param channelId 通道编号。
     * @returns 是否成功取消。
     */
    cancelReconnect(channelId: number): boolean;
}
