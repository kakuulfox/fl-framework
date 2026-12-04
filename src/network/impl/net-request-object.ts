/*
 * @Author: Feeling
 * @Date: 2025-07-20 21:21:10
 * @LastEditTime: 2026-03-30 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\net-request-object.ts
 * @Description:
 */

import { IReference } from "../../base/reference-pool/i-reference";
import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { NetMessageType } from "../enum/net-message-type";
import { IMessage } from "../index";

export class NetRequestObject implements IReference {
    private _message: IMessage = null!;
    private _sequence = 0;
    private _messageId: number | string = 0;
    private _messageType: NetMessageType = NetMessageType.Unknown;

    /**
     * 设置请求序号。
     * @param sequence 请求序号，`0` 表示不参与 RPC 匹配。
     */
    setSequence(sequence: number): void {
        this._sequence = sequence;
    }

    /**
     * 获取请求序号。
     * @returns 当前请求序号。
     */
    getSequence(): number {
        return this._sequence;
    }

    /**
     * 兼容旧字段名 `rpcCallId`。
     * @param rpcCallId 旧协议请求编号。
     */
    setRpcCallId(rpcCallId: number): void {
        this._sequence = rpcCallId;
    }

    /**
     * 兼容旧字段名 `rpcCallId`。
     * @returns 当前请求编号。
     */
    getRpcCallId(): number {
        return this._sequence;
    }

    /**
     * 设置消息类型。
     * @param messageType 消息语义类型。
     */
    setMessageType(messageType: NetMessageType): void {
        this._messageType = messageType;
    }

    /**
     * 获取消息类型。
     * @returns 当前消息语义类型。
     */
    getMessageType(): NetMessageType {
        return this._messageType;
    }

    get message(): IMessage {
        return this._message;
    }

    get messageId(): number | string {
        return this._messageId;
    }

    clear(): void {
        this._message = null!;
        this._sequence = 0;
        this._messageId = 0;
        this._messageType = NetMessageType.Unknown;
    }

    static create(
        message: IMessage,
        messageId: number | string,
        messageType: NetMessageType = NetMessageType.Unknown,
        sequence = 0
    ): NetRequestObject {
        const request = ReferencePool.acquire(NetRequestObject);
        request._message = message;
        request._messageId = messageId;
        request._messageType = messageType;
        request._sequence = sequence;
        return request;
    }
}
