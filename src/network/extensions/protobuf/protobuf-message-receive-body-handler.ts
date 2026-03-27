import { NetDataType } from "../../enum/net-enum";
import { BaseMessageReceiveBodyHandler } from "../../impl/handler/base-message-receive-body-handler";
import { NetResponseObject } from "../../adapter/index";

/**
 * protobuf 消息体接收处理器。
 * 负责把已解码的 protobuf 消息体挂载到响应对象上。
 */
export class ProtobufMessageReceiveBodyHandler extends BaseMessageReceiveBodyHandler {
    override handler(data: NetDataType, messageObject: NetResponseObject): boolean {
        messageObject.messageData = data;
        return true;
    }
}
