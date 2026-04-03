import { NetDataType } from "../../enum/net-enum";
import { IMessageReceiveBodyHandler } from "../../interface/handler/i-message-receive-body-handler";
import { NetResponseObject } from "../net-response-object";

/*
 * @Author: Feeling
 * @Date: 2025-07-31 10:33:24
 * @LastEditTime: 2026-03-30 00:00:00
 * @LastEditors: Codex
 * @FilePath: \fl-framework\src\network\impl\handler\base-message-receive-body-handler.ts
 * @Description:
 */
export class BaseMessageReceiveBodyHandler implements IMessageReceiveBodyHandler {
    handler(data: NetDataType, messageObject: NetResponseObject): boolean {
        let jsonData = data;
        try {
            const msgData = typeof data === "string"
                ? JSON.parse(data) as Record<string, unknown> | null
                : data as unknown as Record<string, unknown> | null;
            if (msgData && typeof msgData === "object") {
                if (msgData.body != null) {
                    jsonData = msgData.body as NetDataType;
                } else {
                    const bodyData = { ...msgData };
                    delete bodyData.cmd;
                    delete bodyData.type;
                    delete bodyData.seq;
                    delete bodyData.rpcCallId;
                    delete bodyData.errorCode;
                    jsonData = bodyData as unknown as NetDataType;
                }
            }
        } catch {
        }
        messageObject.messageData = jsonData;
        return true;
    }
}
