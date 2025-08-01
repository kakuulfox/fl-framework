import { NetDataType } from "../../enum/net-enum";
import { IMessageReceiveBodyHandler } from "../../interface/handler/i-message-receive-body-handler";
import { NetResponseObject } from "../net-response-object";

/*
 * @Author: Feeling
 * @Date: 2025-07-31 10:33:24
 * @LastEditTime: 2025-07-31 10:33:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\handler\base-message-receive-body-handler.ts
 * @Description: 
 */
export class BaseMessageReceiveBodyHandler implements IMessageReceiveBodyHandler {

    handler(data: NetDataType, messageObject: NetResponseObject): boolean {
        let jsonData = data;
        try {
            let msgData = JSON.parse(data as string);
            if (msgData) {
                delete msgData.cmd;
                delete msgData.rpcCallId;
                jsonData = msgData;
            }
        } catch (error) {

        }
        messageObject.messageData = jsonData;
        return true;
    }

}