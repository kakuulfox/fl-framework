/*
 * @Author: Feeling
 * @Date: 2025-07-20 21:21:10
 * @LastEditTime: 2025-09-02 11:13:27
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\net-request-object.ts
 * @Description: 
 */

import { IReference } from "../../base/reference-pool/i-reference";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { UUIDGenerator } from "../../util/uuid-generator";
import { NetDataType } from "../enum/net-enum";
import { IMessage } from "../index";

export class NetRequestObject implements IReference {

    private _message: IMessage = null;

    /**
     * rpc 调用id
    */
    private _rpcCallId: number = 0;

    /**
     * 消息id
    */
    private _messageId: number | string = 0;


    private updateRpcCallId(): void {
        this._rpcCallId = UUIDGenerator.getNextUUID("net-rpc-uuid");
    }

    // setRpcCallId(rpcCallId: number): void {
    //     this._rpcCallId = rpcCallId;
    // }



    getRpcCallId(): number {
        return this._rpcCallId;
    }

    get message(): IMessage {
        return this._message;
    }

    get messageId(): number | string {
        return this._messageId;
    }


    clear(): void {
        this._message = null;
        this._rpcCallId = 0;
    }

    static create(message: IMessage, messageId: number | string): NetRequestObject {
        let request = ReferencePool.acquire(NetRequestObject);
        request._message = message;
        request._messageId = messageId;
        request.updateRpcCallId();
        return request;
    }

}