/*
 * @Author: Feeling
 * @Date: 2025-07-31 10:34:11
 * @LastEditTime: 2026-03-30 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\handler\base-message-send-handler.ts
 * @Description:
 */
import { IMessageSendHandler } from "../../interface/handler/i-message-send-handler";
import { NetSendStream } from "../../stream/net-send-stream";
import { NetRequestObject } from "../net-request-object";

export class BaseMessageSendHandler implements IMessageSendHandler {
    /** 消息长度。 */
    protected readonly NetNessageLength = 4;

    /** 消息码长度。 */
    protected readonly NetCmdLength = 2;

    /** 操作类型长度。 */
    protected readonly NetOperationTypeLength = 1;

    /** 压缩标记长度。 */
    protected readonly NetCompressedFlagLength = 1;

    protected _msgHeaderLength: number;
    protected _id: number;
    protected _msgLength: number;
    protected _isCompressed: boolean;
    protected _limitCompressLength: number;

    constructor() {
        this._msgHeaderLength = this.NetNessageLength + this.NetCmdLength + this.NetOperationTypeLength + this.NetCompressedFlagLength;
    }

    get msgHeaderLength(): number {
        return this._msgHeaderLength;
    }
    get id(): number {
        return this._id;
    }
    get msgLength(): number {
        return this._msgLength;
    }
    get isCompressed(): boolean {
        return this._isCompressed;
    }
    get limitCompressLength(): number {
        return this._limitCompressLength;
    }

    handler(sendStream: NetSendStream, request: NetRequestObject): boolean {
        const message = request.message as unknown as Record<string, unknown> | null;
        const payload = message && typeof message === "object" ? { ...message } : {};
        const packet = {
            ...payload,
            cmd: Number(request.messageId),
            type: request.getMessageType(),
            seq: request.getSequence(),
            rpcCallId: request.getRpcCallId()
        };
        sendStream.setNetData(JSON.stringify(packet));
        return true;
    }
}
