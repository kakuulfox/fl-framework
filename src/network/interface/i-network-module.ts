

/*
 * @Author: Feeling
 * @Date: 2025-06-20 16:43:33
 * @LastEditTime: 2025-07-17 14:27:29
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\i-network-module.ts
 * @Description: 
*/
import { FLEventHandlerType } from "../../base/data-struct/type";
import { NetworkClosedEventArgs } from "../event-args/network-closed-event-args";
import { NetworkConnectedEventArgs } from "../event-args/network-connected-event-args";
import { NetworkErrorEventArgs } from "../event-args/network-error-event-args";
import { NetworkMissHeartBeatEventArgs } from "../event-args/network-miss-heartbeat-event-args";
import { INetChannel } from "./i-net-channel";
import { INetChannelHelper } from "./i-net-channel-helper";

export interface INetworkModule {
    /**
     * 获取网络频道数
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
    * 网络心跳包丢失事件。
    */
    networkMissHeartBeatEvent: FLEventHandlerType<NetworkMissHeartBeatEventArgs>;

    /**
    * 网络错误事件。
    */
    networkErrorEvent: FLEventHandlerType<NetworkErrorEventArgs>;

    /**
     * 检查是否存在网络频道。
     * @param index 频道索引
    */
    hasNetChannel(channelId: number): boolean;

    /**
     * 获取网络频道。
     * @param index 频道索引
    */
    getNetChannel(channelId: number): INetChannel;

    /**
     * 获取所有网络频道。
    */
    getAllNetChannel(outList?: INetChannel[]): INetChannel[];

    /**
     * 销毁网络频道。
     * @param index 频道索引
    */
    destroyNetChannel(channelId: number): boolean;

    /**
     * 创建网络频道。
     * @param channelId 频道ID
     * @param networkChannelHelper 网络频道助手
     * @param rpcTimeout 超时时间
    */
    createNetChannel(channelId: number, networkChannelHelper: INetChannelHelper, rpcTimeout: number): INetChannel;
}
