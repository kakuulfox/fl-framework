/*
 * @Author: Feeling
 * @Date: 2025-07-31 10:31:29
 * @LastEditTime: 2025-08-04 17:25:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\handler\base-message-receive-header-handler.ts
 * @Description: 
 */


import { NetDataType } from "../../enum/net-enum";
import { IMessageReceiveHeaderHandler } from "../../interface/handler/i-message-receive-header-handler";
export class BaseMessageReceiveHeaderHandler implements IMessageReceiveHeaderHandler {
    msgHeaderLength: number;
    id: number;
    msgLength: number;
    isCompressed: boolean;
    limitCompressLength: number;
    rpcCallId: number;
    bodyData: NetDataType;
    constructor() {
        this.clear();
    }
    errorCode: number;


    clear(): void {
        this.msgHeaderLength = 0;
        this.id = 0;
        this.msgLength = 0;
        this.isCompressed = false;
        this.limitCompressLength = 0;
        this.rpcCallId = 0;
        this.bodyData = null;
    }
    handler(data: NetDataType): boolean {
        this.clear();
        try {
            let msgData = JSON.parse(data as string);
            if (msgData) {
                this.id = msgData.cmd;
                this.rpcCallId = msgData.rpcCallId;
                this.bodyData = msgData;
            }
        } catch (error) {

        }
        return true;
    }

}