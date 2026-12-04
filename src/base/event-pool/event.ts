/*
 * @Author: Feeling
 * @Date: 2025-03-19 14:28:08
 * @LastEditTime: 2025-03-19 14:33:32
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\event-pool\event.ts
 * @Description: 
 */

import { ReferencePool } from "../reference-pool/reference-pool";
import { BaseEventArgs } from "./base-event-args";

export class FLEvent<T extends BaseEventArgs>{
    private _sender:Object;
    private _eventArgs:T;
    constructor(){
        this._sender = null!;
        this._eventArgs = null!;
    }

    get sender():Object{
        return this._sender;
    }

    get eventArgs():T{
        return this._eventArgs;
    }

    static create<T extends BaseEventArgs>(sender:Object,eventArgs:T):FLEvent<T>{
        let event = ReferencePool.acquire(FLEvent<T>);
        event._sender = sender;
        event._eventArgs = eventArgs;
        return event;
    }

    clear():void{
        this._sender = null!;
        this._eventArgs = null!;
    }
}
