/*
 * @Author: Feeling
 * @Date: 2025-07-31 10:31:29
 * @LastEditTime: 2026-03-30 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\handler\base-message-receive-header-handler.ts
 * @Description:
 */

import { NetMessageType, resolveNetMessageSequence, resolveNetMessageType } from "../../enum/net-message-type";
import { NetDataType } from "../../enum/net-enum";
import { IMessageReceiveHeaderHandler } from "../../interface/handler/i-message-receive-header-handler";

export class BaseMessageReceiveHeaderHandler implements IMessageReceiveHeaderHandler {
    msgHeaderLength: number;
    id: number;
    msgLength: number;
    isCompressed: boolean;
    sequence: number;
    limitCompressLength: number;
    rpcCallId: number;
    messageType: NetMessageType;
    bodyData: NetDataType | null;
    errorCode: number;
    errorMessage: string | null;

    constructor() {
        this.clear();
    }

    clear(): void {
        this.msgHeaderLength = 0;
        this.id = 0;
        this.msgLength = 0;
        this.isCompressed = false;
        this.sequence = 0;
        this.limitCompressLength = 0;
        this.rpcCallId = 0;
        this.messageType = NetMessageType.Unknown;
        this.errorCode = 0;
        this.errorMessage = null;
        this.bodyData = null;
    }

    handler(data: NetDataType): boolean {
        this.clear();
        try {
            const msgData = JSON.parse(data as string) as Record<string, unknown> | null;
            if (!msgData || typeof msgData !== "object" || msgData.cmd == null) {
                return false;
            }

            this.id = Number(msgData.cmd);
            this.sequence = resolveNetMessageSequence(msgData.seq, msgData.rpcCallId);
            this.rpcCallId = this.sequence;
            this.messageType = resolveNetMessageType(msgData.type);
            this.errorCode = typeof msgData.errorCode === "number" ? msgData.errorCode : 0;
            this.errorMessage = typeof msgData.errorMessage === "string" ? msgData.errorMessage : null;
            this.bodyData = msgData as unknown as NetDataType;
            return true;
        } catch {
            return false;
        }
    }
}
