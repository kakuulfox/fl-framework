/*
 * @Author: Feeling
 * @Date: 2025-07-17 10:52:55
 * @LastEditTime: 2025-07-31 14:24:04
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\network-module.ts
 * @Description: 
 */

import { FCEventHandler, FLEventHandler, FLEventHandlerType } from "../../base/data-struct/type";
import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../../base/framework/fl-framework-module";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { NetChannelState } from "../enum/net-channel-state";
import { NetworkErrorCodeEnum } from "../enum/network-error-code-enum";
import { NetworkClosedEventArgs } from "../event-args/network-closed-event-args";
import { NetworkConnectedEventArgs } from "../event-args/network-connected-event-args";
import { NetworkErrorEventArgs } from "../event-args/network-error-event-args";
import { NetworkMissHeartBeatEventArgs } from "../event-args/network-miss-heartbeat-event-args";
import { INetChannel } from "../interface/i-net-channel";
import { INetChannelHelper } from "../interface/i-net-channel-helper";

import { INetworkModule } from "../interface/i-network-module";
import { NetChannelBase } from "./net-channel-base";
import { WebSocketChannel } from "./websocket/websocket-channel";



export class NetworkModule extends FLFrameworkModule implements INetworkModule {

    private readonly _channelMap: Map<number, NetChannelBase> = new Map();

    private _networkConnectedEventHandler: FCEventHandler<NetworkConnectedEventArgs>;
    private _networkClosedEventHandler: FCEventHandler<NetworkClosedEventArgs>;
    private _networkMissHeartBeatEventHandler: FCEventHandler<NetworkMissHeartBeatEventArgs>;
    private _networkErrorEventHandler: FCEventHandler<NetworkErrorEventArgs>;

    get channelCount(): number {
        return this._channelMap.size;
    }

    constructor() {
        super();
        this._networkConnectedEventHandler = new FCEventHandler<NetworkConnectedEventArgs>();
        this._networkClosedEventHandler = new FCEventHandler<NetworkClosedEventArgs>();
        this._networkMissHeartBeatEventHandler = new FCEventHandler<NetworkMissHeartBeatEventArgs>();
        this._networkErrorEventHandler = new FCEventHandler<NetworkErrorEventArgs>();

    }
    networkConnectedEvent: FLEventHandlerType<NetworkConnectedEventArgs> = {
        add: (value: FLEventHandler<NetworkConnectedEventArgs>) => {
            this._networkConnectedEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<NetworkConnectedEventArgs>) => {
            this._networkConnectedEventHandler.unsubscribe(value);
        }
    };;
    networkClosedEvent: FLEventHandlerType<NetworkClosedEventArgs> = {
        add: (value: FLEventHandler<NetworkClosedEventArgs>) => {
            this._networkClosedEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<NetworkClosedEventArgs>) => {
            this._networkClosedEventHandler.unsubscribe(value);
        }
    };
    networkMissHeartBeatEvent: FLEventHandlerType<NetworkMissHeartBeatEventArgs> = {
        add: (value: FLEventHandler<NetworkMissHeartBeatEventArgs>) => {
            this._networkMissHeartBeatEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<NetworkMissHeartBeatEventArgs>) => {
            this._networkMissHeartBeatEventHandler.unsubscribe(value);
        }
    };
    networkErrorEvent: FLEventHandlerType<NetworkErrorEventArgs> = {
        add: (value: FLEventHandler<NetworkErrorEventArgs>) => {
            this._networkErrorEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<NetworkErrorEventArgs>) => {
            this._networkErrorEventHandler.unsubscribe(value);
        }
    };

    public override update(elapseSeconds: number, realElapseSec: number): void {
        this._channelMap.forEach(channel => {
            channel.update(elapseSeconds, realElapseSec);
        });
    }

    public override destroy(): void {
        this.shutdown();
    }

    shutdown(): void {
        this._channelMap.forEach(channel => {
            channel.onNetChannelConnected = null;
            channel.onNetChannelClosed = null;
            channel.onNetChannelMissedHeartBeat = null;
            channel.onNetChannelError = null;
            channel.destroy(true);
        });
        this._channelMap.clear();
        this._networkConnectedEventHandler.clear();
        this._networkClosedEventHandler.clear();
        this._networkMissHeartBeatEventHandler.clear();
        this._networkErrorEventHandler.clear();
    }

    hasNetChannel(channelId: number): boolean {
        return this._channelMap.has(channelId);
    }
    getNetChannel(channelId: number): INetChannel {
        return this._channelMap.get(channelId);
    }
    getNetChannelState(channelId: number): NetChannelState | null {
        return this._channelMap.get(channelId)?.state ?? null;
    }
    getNetChannelsByState(state: NetChannelState, outList?: INetChannel[]): INetChannel[] {
        outList = outList || [];
        outList.length = 0;
        for (const channel of this._channelMap.values()) {
            if (channel.state === state) {
                outList.push(channel);
            }
        }
        return outList;
    }
    getAllNetChannel(outList?: INetChannel[]): INetChannel[] {
        outList = outList || [];
        outList.length = 0;
        outList.push(...this._channelMap.values());
        return outList;
    }
    destroyNetChannel(channelId: number): boolean {
        if (channelId == null) {
            return false;
        }
        const channel = this._channelMap.get(channelId);
        if (channel) {
            channel.onNetChannelConnected = null;
            channel.onNetChannelClosed = null;
            channel.onNetChannelMissedHeartBeat = null;
            channel.onNetChannelError = null;
            channel.destroy(true);
        }
        return this._channelMap.delete(channelId);
    }
    createNetChannel(channelId: number, networkChannelHelper: INetChannelHelper, rpcTimeout: number): INetChannel {
        if (channelId == null) {
            throw new FlFrameworkException("channelId can not be null.");
        }
        if (!networkChannelHelper) {
            throw new FlFrameworkException("networkChannelHelper can not be null.");
        }
        if (this.hasNetChannel(channelId)) {
            throw new FlFrameworkException(`NetChannel ${channelId} already exists.`);
        }

        let channel = new WebSocketChannel(channelId, networkChannelHelper, rpcTimeout);
        channel.onNetChannelConnected = this._onNetChannelConnected.bind(this);
        channel.onNetChannelClosed = this._onNetChannelClosed.bind(this);
        channel.onNetChannelMissedHeartBeat = this._onNetChannelMissedHeartBeat.bind(this);
        channel.onNetChannelError = this._onNetChannelError.bind(this);
        this._channelMap.set(channelId, channel);
        return channel;
    }

    private _onNetChannelConnected(channel: NetChannelBase) {
        const eventArgs = NetworkConnectedEventArgs.create(channel);
        this._networkConnectedEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    private _onNetChannelClosed(channel: NetChannelBase) {
        const eventArgs = NetworkClosedEventArgs.create(channel);
        this._networkClosedEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    private _onNetChannelMissedHeartBeat(channel: NetChannelBase, missCount: number) {
        const eventArgs = NetworkMissHeartBeatEventArgs.create(channel, missCount);
        this._networkMissHeartBeatEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    private _onNetChannelError(channel: NetChannelBase, errorCode: NetworkErrorCodeEnum, errorMsg: string) {
        const eventArgs = NetworkErrorEventArgs.create(channel, errorCode, errorMsg);
        this._networkErrorEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

}
