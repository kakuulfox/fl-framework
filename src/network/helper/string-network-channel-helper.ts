import { BaseMessageReceiveBodyHandler } from "../impl/handler/base-message-receive-body-handler";
import { BaseMessageReceiveHeaderHandler } from "../impl/handler/base-message-receive-header-handler";
import { BaseMessageSendHandler } from "../impl/handler/base-message-send-handler";
import { INetChannel } from "../interface/i-net-channel";
import { BaseNetworkChannelHelper } from "./base-network-channel-helper";

export class StringNetworkChannelHelper extends BaseNetworkChannelHelper {
    init(channel: INetChannel): void {
        this._channel = channel;
        this._channel.registerReceiveHeaderHandler(new BaseMessageReceiveHeaderHandler());
        this._channel.registerReceiveBodyHandler(new BaseMessageReceiveBodyHandler());
        this._channel.registerSendHandler(new BaseMessageSendHandler());
    }

    prepareConnect(): void {

    }
}
