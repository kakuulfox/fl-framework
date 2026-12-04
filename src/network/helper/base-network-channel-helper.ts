import { NetBinaryType, NetDataType } from "../enum/net-enum";
import { NetRequestObject } from "../impl/net-request-object";
import { NetResponseObject } from "../impl/net-response-object";
import { INetChannel } from "../interface/i-net-channel";
import { INetChannelHelper } from "../interface/i-net-channel-helper";
import { NetSendStream } from "../stream/net-send-stream";

export abstract class BaseNetworkChannelHelper implements INetChannelHelper {
    protected _channel: INetChannel | null = null;

    get binaryType(): NetBinaryType {
        return "arraybuffer";
    }

    abstract init(channel: INetChannel): void;

    shutDown(): void {
        this._channel = null;
    }

    abstract prepareConnect(): void;

    sendHeartBeat(): boolean {
        return false;
    }

    deserializeMessageHeader(data: NetDataType): boolean {
        if (!this._channel?.messageReceiveHeaderHandler) {
            return false;
        }
        return this._channel.messageReceiveHeaderHandler.handler(data);
    }

    deserializeMessageBody(data: NetDataType | null, messageObject: NetResponseObject): any {
        if (!this._channel?.messageReceiveBodyHandler) {
            return false;
        }
        return this._channel.messageReceiveBodyHandler.handler(data as NetDataType, messageObject);
    }

    serializeMessage(sendStream: NetSendStream, request: NetRequestObject): boolean {
        if (!this._channel?.messageSendHandler) {
            return false;
        }
        return this._channel.messageSendHandler.handler(sendStream, request);
    }
}
