/*
 * @Author: Feeling
 * @Date: 2025-07-17 11:23:23
 * @LastEditTime: 2025-07-17 11:54:50
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\event-args\network-connected-event-args.ts
 * @Description: 
 */

import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { GameEventArgs } from "../../event/game-event-args";
import { INetChannel } from "../interface/i-net-channel";

export class NetworkConnectedEventArgs extends GameEventArgs {

    /**
     * 网络频道。
    */
    public networkChannel: INetChannel;

    /**
     * 用户自定义数据。
    */
    public userData: Object;

    override clear(): void {
        this.networkChannel = null;
        this.userData = null;
    }

    constructor() {
        super();
        this.clear();
    }

    /**
     * 创建网络连接事件。
     * @param networkChannel 网络频道。
     * @param userData 用户自定义数据。
     * @return 网络连接事件。
    */
    static create(networkChannel: INetChannel, userData?: Object): NetworkConnectedEventArgs {
        let eventArgs = ReferencePool.acquire(NetworkConnectedEventArgs);
        eventArgs.networkChannel = networkChannel;
        eventArgs.userData = userData;
        return eventArgs;
    }

}