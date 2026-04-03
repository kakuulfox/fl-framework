/*
 * @Author: Feeling
 * @Date: 2025-07-22 17:56:43
 * @LastEditTime: 2026-03-30 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\net-response-object.ts
 * @Description:
 */

import { IReference } from "../../base/reference-pool/i-reference";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { NetMessageType } from "../enum/net-message-type";

export class NetResponseObject implements IReference {
    /** 消息协议号。 */
    public messageId: number | string = 0;

    /** 消息体数据。 */
    public messageData: any = null;

    /** 消息序号，`0` 表示非 RPC 消息。 */
    public sequence = 0;

    /** 消息语义类型。 */
    public messageType: NetMessageType = NetMessageType.Unknown;

    /** 错误码。 */
    public errorCode = 0;

    /** 错误消息。 */
    public errorMessage: string | null = null;

    setSequence(sequence: number): void {
        this.sequence = sequence;
    }

    getSequence(): number {
        return this.sequence;
    }

    setRpcCallId(rpcCallId: number): void {
        this.sequence = rpcCallId;
    }

    getRpcCallId(): number {
        return this.sequence;
    }

    setMessageType(messageType: NetMessageType): void {
        this.messageType = messageType;
    }

    getMessageType(): NetMessageType {
        return this.messageType;
    }

    setErrorCode(errorCode: number): void {
        this.errorCode = errorCode;
    }

    getErrorCode(): number {
        return this.errorCode;
    }

    setErrorMessage(errorMessage: string | null): void {
        this.errorMessage = errorMessage ?? null;
    }

    getErrorMessage(): string | null {
        return this.errorMessage;
    }

    clear(): void {
        this.messageId = 0;
        this.messageData = null;
        this.sequence = 0;
        this.messageType = NetMessageType.Unknown;
        this.errorCode = 0;
        this.errorMessage = null;
    }

    static create(): NetResponseObject {
        return ReferencePool.acquire(NetResponseObject);
    }
}
