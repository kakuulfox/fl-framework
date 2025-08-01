/*
 * @Author: Feeling
 * @Date: 2025-07-17 14:21:33
 * @LastEditTime: 2025-07-17 14:23:13
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\event-args\network-miss-heartbeat-event-args.ts
 * @Description: 
 */

import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { GameEventArgs } from "../../event/game-event-args";
import { INetChannel } from "../interface/i-net-channel";

export class NetworkMissHeartBeatEventArgs extends GameEventArgs {

    /**
     * 网络频道。
    */
    public networkChannel: INetChannel;

    /**
     * 丢失心跳的次数。
    */
    public missCount: number;


    override clear(): void {
        this.networkChannel = null;
    }

    constructor() {
        super();
        this.clear();
    }

    /**
     * 创建网络连接事件。
     * @param networkChannel 网络频道。
     * @param missCount 心跳包已丢失次数。
     * @return 网络连接事件。
    */
    static create(networkChannel: INetChannel, missCount: number): NetworkMissHeartBeatEventArgs {
        let eventArgs = ReferencePool.acquire(NetworkMissHeartBeatEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.missCount = missCount;
        return eventArgs;
    }

}