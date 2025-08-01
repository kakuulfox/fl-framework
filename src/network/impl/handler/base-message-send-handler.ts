

/*
 * @Author: Feeling
 * @Date: 2025-07-31 10:34:11
 * @LastEditTime: 2025-07-31 11:19:59
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\handler\base-message-send-handler.ts
 * @Description: 
 */
import { IMessageSendHandler } from "../../interface/handler/i-message-send-handler";
import { NetSendStream } from "../../stream/net-send-stream";
import { NetRequestObject } from "../net-request-object";
export class BaseMessageSendHandler implements IMessageSendHandler {

    /**
     * 消息长度
    */
    protected readonly NetNessageLength = 4;

    /**
     * 消息码长度
    */
    protected readonly NetCmdLength = 2;

    /**
     * 操作类型长度
    */
    protected readonly NetOperationTypeLength = 1;

    /**
     * 压缩标记长度
    */
    protected readonly NetCompressedFlagLength = 1;

    protected _msgHeaderLength: number;
    protected _id: number;
    protected _msgLength: number;
    protected _isCompressed: boolean;
    protected _limitCompressLength: number;



    constructor() {
        // 消息头长度 = 消息长度 + 消息码长度 + 操作类型长度 + 压缩标记长度 4+2+1+1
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
        const message: any = request.message;
        message["rpcCallId"] = request.getRpcCallId();
        sendStream.setNetData(JSON.stringify(message));
        return true;
    }
}
