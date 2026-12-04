/*
 * @Author: Feeling
 * @Date: 2025-07-17 10:52:55
 * @LastEditTime: 2026-11-24
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\network\impl\network-module.ts
 * @Description: 网络模块实现。
 */

import { FCEventHandler, FLEventHandler, FLEventHandlerType } from "../../base/data-struct/type";
import { hasRuntimeProfilerTraceSinks, recordRuntimeProfilerTimelineEvent } from "../../base/fl-runtime-profiler-trace";
import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../../base/framework/fl-framework-module";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { NetChannelCloseSource } from "../enum/net-channel-close-source";
import { NetChannelState } from "../enum/net-channel-state";
import { NetworkErrorCodeEnum } from "../enum/network-error-code-enum";
import { NetworkClosedEventArgs } from "../event-args/network-closed-event-args";
import { NetworkConnectedEventArgs } from "../event-args/network-connected-event-args";
import { NetworkErrorEventArgs } from "../event-args/network-error-event-args";
import { NetworkMissHeartBeatEventArgs } from "../event-args/network-miss-heartbeat-event-args";
import { INetChannel } from "../interface/i-net-channel";
import { INetChannelHelper } from "../interface/i-net-channel-helper";
import { NetChannelCreateOptions } from "../interface/i-net-channel-options";
import { NetSocketFactory } from "../interface/i-net-socket";
import { INetworkChannelDiagnosticsInfo, INetworkDiagnosticsSnapshot, INetworkPendingReconnectInfo } from "../interface/i-network-diagnostics-snapshot";
import { INetworkReconnectContext } from "../interface/i-network-reconnect-context";
import { INetworkReconnectPolicy } from "../interface/i-network-reconnect-policy";
import { INetworkModule } from "../interface/i-network-module";
import { NetChannelBase } from "./net-channel-base";
import { StreamNetChannel } from "./stream/stream-net-channel";
import { WebSocketChannel } from "./websocket/websocket-channel";

type PendingReconnectRecord = {
    attempt: number;
    generation: number;
    isConnecting: boolean;
    remainingDelaySeconds: number;
};

type ChannelErrorSnapshot = {
    errorCode: NetworkErrorCodeEnum | null;
    errorMsg: string | null;
};

export class NetworkModule extends FLFrameworkModule implements INetworkModule {
    private readonly _channelMap: Map<number, NetChannelBase> = new Map();
    private readonly _channelList: NetChannelBase[] = [];
    private readonly _pendingReconnectMap: Map<number, PendingReconnectRecord> = new Map();
    private readonly _channelErrorMap: Map<number, ChannelErrorSnapshot> = new Map();
    private readonly _reconnectGenerationMap: Map<number, number> = new Map();

    private _networkConnectedEventHandler: FCEventHandler<NetworkConnectedEventArgs>;
    private _networkClosedEventHandler: FCEventHandler<NetworkClosedEventArgs>;
    private _networkMissHeartBeatEventHandler: FCEventHandler<NetworkMissHeartBeatEventArgs>;
    private _networkErrorEventHandler: FCEventHandler<NetworkErrorEventArgs>;
    private _reconnectPolicy: INetworkReconnectPolicy | null = null;
    private _socketFactory: NetSocketFactory | null = null;

    get channelCount(): number {
        return this._channelMap.size;
    }

    public override get diagnosticModuleId(): string {
        return "network";
    }

    get reconnectPolicy(): INetworkReconnectPolicy | null {
        return this._reconnectPolicy;
    }

    set reconnectPolicy(value: INetworkReconnectPolicy | null) {
        this._reconnectPolicy = value;
        if (!value) {
            this._pendingReconnectMap.clear();
        }
    }

    constructor() {
        super();
        this._networkConnectedEventHandler = new FCEventHandler<NetworkConnectedEventArgs>();
        this._networkClosedEventHandler = new FCEventHandler<NetworkClosedEventArgs>();
        this._networkMissHeartBeatEventHandler = new FCEventHandler<NetworkMissHeartBeatEventArgs>();
        this._networkErrorEventHandler = new FCEventHandler<NetworkErrorEventArgs>();
    }

    public setSocketFactory(socketFactory: NetSocketFactory | null): void {
        this._socketFactory = socketFactory ?? null;
    }

    public getSocketFactory(): NetSocketFactory | null {
        return this._socketFactory;
    }

    networkConnectedEvent: FLEventHandlerType<NetworkConnectedEventArgs> = {
        add: (value: FLEventHandler<NetworkConnectedEventArgs>) => {
            return this._networkConnectedEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<NetworkConnectedEventArgs>) => {
            this._networkConnectedEventHandler.unsubscribe(value);
        }
    };
    networkClosedEvent: FLEventHandlerType<NetworkClosedEventArgs> = {
        add: (value: FLEventHandler<NetworkClosedEventArgs>) => {
            return this._networkClosedEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<NetworkClosedEventArgs>) => {
            this._networkClosedEventHandler.unsubscribe(value);
        }
    };
    networkMissHeartBeatEvent: FLEventHandlerType<NetworkMissHeartBeatEventArgs> = {
        add: (value: FLEventHandler<NetworkMissHeartBeatEventArgs>) => {
            return this._networkMissHeartBeatEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<NetworkMissHeartBeatEventArgs>) => {
            this._networkMissHeartBeatEventHandler.unsubscribe(value);
        }
    };
    networkErrorEvent: FLEventHandlerType<NetworkErrorEventArgs> = {
        add: (value: FLEventHandler<NetworkErrorEventArgs>) => {
            return this._networkErrorEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<NetworkErrorEventArgs>) => {
            this._networkErrorEventHandler.unsubscribe(value);
        }
    };

    public override update(elapseSeconds: number, realElapseSec: number): void {
        const channels = this._channelList;
        for (let i = 0; i < channels.length; i++) {
            channels[i].update(elapseSeconds, realElapseSec);
        }
        if (this._pendingReconnectMap.size > 0) {
            this._updateReconnects(realElapseSec);
        }
    }

    public override destroy(): void {
        this.shutdown();
    }

    shutdown(): void {
        for (let i = 0; i < this._channelList.length; i++) {
            const channel = this._channelList[i];
            channel.onNetChannelConnected = undefined;
            channel.onNetChannelClosed = undefined;
            channel.onNetChannelMissedHeartBeat = undefined;
            channel.onNetChannelError = undefined;
            channel.destroy(true);
        }
        this._channelMap.clear();
        this._channelList.length = 0;
        this._pendingReconnectMap.clear();
        this._channelErrorMap.clear();
        this._reconnectGenerationMap.clear();
        this._networkConnectedEventHandler.clear();
        this._networkClosedEventHandler.clear();
        this._networkMissHeartBeatEventHandler.clear();
        this._networkErrorEventHandler.clear();
        this._socketFactory = null;
    }

    hasNetChannel(channelId: number): boolean {
        return this._channelMap.has(channelId);
    }

    getNetChannel(channelId: number): INetChannel {
        const channel = this._channelMap.get(channelId);
        if (!channel) {
            throw new FlFrameworkException(`NetChannel ${channelId} does not exist.`);
        }
        return channel;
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

    dumpDiagnosticsSnapshot(): INetworkDiagnosticsSnapshot {
        const pendingReconnects = Array.from(this._pendingReconnectMap.entries())
            .map(([channelId, record]) => this.createPendingReconnectDiagnosticsInfo(channelId, record))
            .sort((a, b) => a.channelId - b.channelId);
        const pendingReconnectMap = new Map<number, INetworkPendingReconnectInfo>();
        for (const item of pendingReconnects) {
            pendingReconnectMap.set(item.channelId, item);
        }

        const channels: INetworkChannelDiagnosticsInfo[] = Array.from(this._channelMap.values())
            .map((channel) => {
                const lastError = this._channelErrorMap.get(channel.channelId);
                const protocols = Array.isArray(channel.lastConnectProtocols)
                    ? [...channel.lastConnectProtocols]
                    : channel.lastConnectProtocols;
                return {
                    active: channel.active,
                    addressFamily: channel.addressFamily,
                    channelId: channel.channelId,
                    heartBeatIntervalSeconds: channel.heartBeatIntervalSeconds,
                    heartBeatTimeoutSeconds: channel.heartBeatTimeoutSeconds,
                    isConnected: channel.isConnected,
                    isConnecting: channel.isConnecting,
                    lastCloseSource: channel.lastCloseSource,
                    lastConnectAddress: channel.lastConnectAddress,
                    lastConnectProtocols: protocols,
                    lastErrorCode: lastError?.errorCode ?? null,
                    lastErrorMessage: lastError?.errorMsg ?? null,
                    missedHeartBeatCount: channel.missedHeartBeatCount,
                    pendingReconnect: pendingReconnectMap.get(channel.channelId) ?? null,
                    pendingSendMsgCount: channel.hasSendMsgCount,
                    receiveMsgCount: channel.receiveMsgCount,
                    sendMsgCount: channel.sendMsgCount,
                    state: channel.state
                };
            })
            .sort((a, b) => a.channelId - b.channelId);

        return {
            channelCount: this._channelMap.size,
            channels,
            pendingReconnectCount: pendingReconnects.length,
            pendingReconnects,
            reconnectPolicyEnabled: this._reconnectPolicy != null
        };
    }

    destroyNetChannel(channelId: number): boolean {
        if (channelId == null) {
            return false;
        }
        const channel = this._channelMap.get(channelId);
        if (channel) {
            channel.onNetChannelConnected = undefined;
            channel.onNetChannelClosed = undefined;
            channel.onNetChannelMissedHeartBeat = undefined;
            channel.onNetChannelError = undefined;
            channel.destroy(true);
            const idx = this._channelList.indexOf(channel);
            if (idx >= 0) {
                this._channelList.splice(idx, 1);
            }
        }
        this._pendingReconnectMap.delete(channelId);
        this._channelErrorMap.delete(channelId);
        this._reconnectGenerationMap.delete(channelId);
        const removed = this._channelMap.delete(channelId);
        if (removed) {
            this.traceNetworkEvent("network.channel.destroyed", {
                channelId
            });
        }
        return removed;
    }

    createNetChannel(
        channelId: number,
        networkChannelHelper: INetChannelHelper,
        rpcTimeout: number,
        options?: NetChannelCreateOptions
    ): INetChannel {
        if (channelId == null) {
            throw new FlFrameworkException("channelId can not be null.");
        }
        if (!networkChannelHelper) {
            throw new FlFrameworkException("networkChannelHelper can not be null.");
        }
        if (this.hasNetChannel(channelId)) {
            throw new FlFrameworkException(`NetChannel ${channelId} already exists.`);
        }

        const channel = this.createNetChannelInstance(channelId, networkChannelHelper, rpcTimeout, options);
        channel.onNetChannelConnected = this._onNetChannelConnected.bind(this);
        channel.onNetChannelClosed = this._onNetChannelClosed.bind(this);
        channel.onNetChannelMissedHeartBeat = this._onNetChannelMissedHeartBeat.bind(this);
        channel.onNetChannelError = this._onNetChannelError.bind(this);
        this._channelMap.set(channelId, channel);
        this._channelList.push(channel);
        this.traceNetworkEvent("network.channel.created", {
            channelId,
            rpcTimeout,
            transportMode: options?.transportMode ?? "packet"
        });
        return channel;
    }

    cancelReconnect(channelId: number): boolean {
        const channel = this._channelMap.get(channelId);
        const hasPendingReconnect = this._pendingReconnectMap.delete(channelId);
        const nextGeneration = (this._reconnectGenerationMap.get(channelId) ?? 0) + 1;
        this._reconnectGenerationMap.set(channelId, nextGeneration);

        if (channel?.isConnecting) {
            channel.close();
            return true;
        }

        return hasPendingReconnect;
    }

    /**
     * 创建底层网络通道实例。
     * 子类可覆写该方法，或通过 `options` / `setSocketFactory` 注入自定义传输与流式分帧模式。
     * @param channelId 通道编号。
     * @param networkChannelHelper 通道辅助器。
     * @param rpcTimeout RPC 超时时间。
     * @param options 可选传输层配置。
     * @returns 网络通道实例。
     */
    protected createNetChannelInstance(
        channelId: number,
        networkChannelHelper: INetChannelHelper,
        rpcTimeout: number,
        options?: NetChannelCreateOptions
    ): NetChannelBase {
        const socketFactory = options?.socketFactory ?? this._socketFactory ?? undefined;
        if (options?.transportMode === "stream") {
            return new StreamNetChannel(
                channelId,
                networkChannelHelper,
                rpcTimeout,
                socketFactory,
                options.frameOptions
            );
        }

        return new WebSocketChannel(channelId, networkChannelHelper, rpcTimeout, socketFactory);
    }

    private _onNetChannelConnected(channel: NetChannelBase): void {
        this._pendingReconnectMap.delete(channel.channelId);
        this._channelErrorMap.delete(channel.channelId);
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceNetworkEvent("network.channel.connected", this.createChannelTraceData(channel));
        }
        const eventArgs = NetworkConnectedEventArgs.create(channel);
        this._networkConnectedEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    private _onNetChannelClosed(channel: NetChannelBase): void {
        this._scheduleReconnect(channel);
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceNetworkEvent("network.channel.closed", this.createChannelTraceData(channel));
        }
        const eventArgs = NetworkClosedEventArgs.create(channel);
        this._networkClosedEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    private _onNetChannelMissedHeartBeat(channel: NetChannelBase, missCount: number): void {
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceNetworkEvent("network.heartbeat.missed", {
                ...this.createChannelTraceData(channel),
                missCount
            }, "warning");
        }
        const eventArgs = NetworkMissHeartBeatEventArgs.create(channel, missCount);
        this._networkMissHeartBeatEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    private _onNetChannelError(channel: NetChannelBase, errorCode: NetworkErrorCodeEnum, errorMsg: string): void {
        this._channelErrorMap.set(channel.channelId, {
            errorCode,
            errorMsg: errorMsg ?? null
        });
        if (hasRuntimeProfilerTraceSinks()) {
            this.traceNetworkEvent("network.channel.error", {
                ...this.createChannelTraceData(channel),
                errorCode,
                errorMsg
            }, "error");
        }
        const eventArgs = NetworkErrorEventArgs.create(channel, errorCode, errorMsg);
        this._networkErrorEventHandler?.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    private _updateReconnects(realElapseSec: number): void {
        if (!this._reconnectPolicy || this._pendingReconnectMap.size <= 0) {
            return;
        }

        let readyList: Array<[number, PendingReconnectRecord]> | null = null;
        for (const [channelId, record] of this._pendingReconnectMap) {
            if (record.isConnecting) {
                continue;
            }

            record.remainingDelaySeconds -= realElapseSec;
            if (record.remainingDelaySeconds > 0) {
                continue;
            }

            readyList ??= [];
            readyList.push([channelId, record]);
        }

        if (readyList) {
            for (let i = 0; i < readyList.length; i++) {
                const [channelId, record] = readyList[i];
                void this._tryReconnect(channelId, record);
            }
        }
    }

    private async _tryReconnect(channelId: number, record: PendingReconnectRecord): Promise<void> {
        const channel = this._channelMap.get(channelId);
        if (!channel) {
            this._pendingReconnectMap.delete(channelId);
            return;
        }

        if (!channel.lastConnectAddress) {
            this._pendingReconnectMap.delete(channelId);
            return;
        }

        record.isConnecting = true;

        try {
            const result = await channel.connect(channel.lastConnectAddress, channel.lastConnectProtocols ?? undefined);
            const currentGeneration = this._reconnectGenerationMap.get(channelId) ?? 0;
            if (!this._channelMap.has(channelId) || currentGeneration !== record.generation) {
                if (result) {
                    channel.close();
                }
                return;
            }

            if (result) {
                this._pendingReconnectMap.delete(channelId);
                return;
            }

            const currentRecord = this._pendingReconnectMap.get(channelId);
            if (currentRecord !== record) {
                return;
            }

            currentRecord.isConnecting = false;
            this._scheduleReconnect(channel, currentRecord.attempt + 1);
        } catch (error) {
            const currentGeneration = this._reconnectGenerationMap.get(channelId) ?? 0;
            const currentRecord = this._pendingReconnectMap.get(channelId);
            if (!this._channelMap.has(channelId) || currentGeneration !== record.generation || currentRecord !== record) {
                return;
            }

            currentRecord.isConnecting = false;
            this._channelErrorMap.set(channelId, {
                errorCode: NetworkErrorCodeEnum.ConnectError,
                errorMsg: error instanceof Error ? error.message : String(error)
            });
            this._scheduleReconnect(channel, currentRecord.attempt + 1);
        }
    }

    private _scheduleReconnect(channel: NetChannelBase, attempt?: number): void {
        if (!this._reconnectPolicy) {
            this._pendingReconnectMap.delete(channel.channelId);
            return;
        }

        if (channel.lastCloseSource === NetChannelCloseSource.Manual) {
            this._pendingReconnectMap.delete(channel.channelId);
            return;
        }

        if (!channel.lastConnectAddress) {
            this._pendingReconnectMap.delete(channel.channelId);
            return;
        }

        const nextAttempt = Math.max(1, attempt ?? (this._pendingReconnectMap.get(channel.channelId)?.attempt ?? 0) + 1);
        const context = this._createReconnectContext(channel, nextAttempt);
        if (!this._reconnectPolicy.shouldReconnect(context)) {
            this._pendingReconnectMap.delete(channel.channelId);
            return;
        }

        const delay = Math.max(0, this._reconnectPolicy.getReconnectDelaySeconds(context) || 0);
        this._pendingReconnectMap.set(channel.channelId, {
            attempt: nextAttempt,
            generation: this._reconnectGenerationMap.get(channel.channelId) ?? 0,
            isConnecting: false,
            remainingDelaySeconds: delay
        });
        this.traceNetworkEvent("network.reconnect.scheduled", {
            ...this.createChannelTraceData(channel),
            attempt: nextAttempt,
            delaySeconds: delay
        }, nextAttempt > 1 ? "warning" : "info");
    }

    private _createReconnectContext(channel: NetChannelBase, attempt: number): INetworkReconnectContext {
        const lastError = this._channelErrorMap.get(channel.channelId);
        return {
            address: channel.lastConnectAddress,
            attempt,
            channel,
            channelId: channel.channelId,
            closeSource: channel.lastCloseSource,
            lastErrorCode: lastError?.errorCode ?? null,
            lastErrorMessage: lastError?.errorMsg ?? null,
            protocols: channel.lastConnectProtocols
        };
    }

    private createPendingReconnectDiagnosticsInfo(channelId: number, record: PendingReconnectRecord): INetworkPendingReconnectInfo {
        return {
            attempt: record.attempt,
            channelId,
            generation: record.generation,
            isConnecting: record.isConnecting,
            remainingDelaySeconds: record.remainingDelaySeconds
        };
    }

    private createChannelTraceData(channel: NetChannelBase): Record<string, unknown> {
        return {
            active: channel.active,
            channelId: channel.channelId,
            closeSource: channel.lastCloseSource,
            isConnected: channel.isConnected,
            isConnecting: channel.isConnecting,
            pendingSendMsgCount: channel.hasSendMsgCount,
            receiveMsgCount: channel.receiveMsgCount,
            sendMsgCount: channel.sendMsgCount,
            state: channel.state
        };
    }

    private traceNetworkEvent(
        name: string,
        data: Readonly<Record<string, unknown>>,
        severity: "info" | "warning" | "error" = "info"
    ): void {
        if (!hasRuntimeProfilerTraceSinks()) {
            return;
        }
        recordRuntimeProfilerTimelineEvent({
            category: "network",
            data,
            name,
            ownerId: String(data.channelId ?? name),
            ownerType: "network-channel",
            severity,
            source: "NetworkModule",
            tags: ["network"]
        });
    }
}
