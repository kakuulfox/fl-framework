

/*
 * @Author: Feeling
 * @Date: 2025-07-22 17:56:43
 * @LastEditTime: 2025-07-27 21:33:18
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\net-response-object.ts
 * @Description: 
 */

import { IReference } from "../../base/reference-pool/i-reference";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
export class NetResponseObject implements IReference {
    /**
     * 消息的唯一标识符，用于区分不同类型的网络消息。
     * 默认值为 0。
     */
    public messageId: number = 0;
    /**
     * 消息携带的数据，数据类型由 NetDataType 定义。
     * 默认值为 null。
     */
    public messageData: any = null;

    /**
     * rpc 调用id
    */
    public rpcCallId: number = 0;

    /**
     * 错误码。
    */
    public errorCode: number = 0;

    setRpcCallId(rpcCallId: number): void {
        this.rpcCallId = rpcCallId;
    }

    getRpcCallId(): number {
        return this.rpcCallId;
    }

    setErrorCode(errorCode: number): void {
        this.errorCode = errorCode;
    }

    getErrorCode(): number {
        return this.errorCode;
    }

    clear(): void {
        this.messageId = 0;
        this.messageData = null;
    }

    static create(): NetResponseObject {
        return ReferencePool.acquire(NetResponseObject);
    }
}