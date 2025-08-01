/*
 * @Author: Feeling
 * @Date: 2025-07-17 11:55:11
 * @LastEditTime: 2025-07-17 11:55:51
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\event-args\network-closed-event-args.ts
 * @Description: 
 */
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { GameEventArgs } from "../../event/game-event-args";
import { INetChannel } from "../interface/i-net-channel";

export class NetworkClosedEventArgs extends GameEventArgs {

    /**
     * 网络频道。
    */
    public networkChannel: INetChannel;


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
     * @return 网络连接事件。
    */
    static create(networkChannel: INetChannel): NetworkClosedEventArgs {
        let eventArgs = ReferencePool.acquire(NetworkClosedEventArgs);
        eventArgs.networkChannel = networkChannel;
        return eventArgs;
    }

}