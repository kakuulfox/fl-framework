/*
 * @Author: Feeling
 * @Date: 2025-06-27 16:15:23
 * @LastEditTime: 2025-08-04 16:34:59
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\websocket\websocket-channel.ts
 * @Description: 
 */

import { FlFrameworkException } from "../../../base/framework/core/fl-framework-exception";
import { ReferencePool } from "../../../base/reference-pool/reference-pool";
import { NetDataType } from "../../enum/net-enum";
import { NetworkErrorCodeEnum } from "../../enum/network-error-code-enum";
import { NetChannelBase } from "../net-channel-base";
import { NetRequestObject } from "../net-request-object";
import { NetResponseObject } from "../net-response-object";
import { WebNetSocket } from "./web-net-socket";

export class WebSocketChannel extends NetChannelBase {

    override async connect(address: string, protocols?: string | string[]): Promise<boolean> {
        if (this.isConnecting) {
            return;
        }
        await super.connect(address, protocols);
        this.socket = new WebNetSocket(address, protocols);
        if (!this.socket) {
            const errorMessage = "Initialize network channel failure.";
            if (this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.SocketError, errorMessage);
                return;
            }
            throw new FlFrameworkException("Initialize network channel failure.");
        }
        this.socket.initBinaryType(this._networkChannelHelper.binaryType);
        this.socket.initHandler(null, this._onMessage.bind(this), this._onClose.bind(this));
        this._networkChannelHelper.prepareConnect();
        return await this._connectAsync();

    }

    private async _connectAsync(userData?: Object) {
        try {
            this.isConnecting = true;
            const socket: WebNetSocket = this.socket as WebNetSocket;
            await socket.connectAsync();
            return this._onConnected(userData);
        } catch (error) {
            if (!this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.ConnectError, error.message);
                return;
            }
            throw error;
        }
    }

    private _onConnected(userData?: Object) {
        this.isConnecting = false;
        try {
            const socket: WebNetSocket = this.socket as WebNetSocket;
            if (!socket.isConnected) {
                throw new FlFrameworkException(NetworkErrorCodeEnum.ConnectError.toString());
            }
        } catch (error) {
            this.active = false;
            if (!this.onNetChannelError) {
                this.onNetChannelError(this, NetworkErrorCodeEnum.ConnectError, error.message);
                return;
            }
            throw error;
        }

        this.sendMsgCount = 0;
        this.receiveMsgCount = 0;
        this._sendMessagePoolQueue.clear();
        //重置心跳 TODO
        this.onNetChannelConnected?.(this, userData);
        this.active = true;
        return true;
    }
    protected override _processSendMessage(request: NetRequestObject): boolean {
        if (this.isClosed) {
            this.active = false;
            this.onNetChannelError?.(this, NetworkErrorCodeEnum.SendError, "net channel is closed");
            return false;
        }

        let serializeResult = super._processSendMessage(request);
        if (!serializeResult) {
            // this.active = false;
            throw new FlFrameworkException("serialize message error");
        }
        const socket: WebNetSocket = this.socket as WebNetSocket;
        const data = this._sendStream.getNetData();
        socket.send(data);
        this._sendStream.reset();
        ReferencePool.release(request);
        return serializeResult;
    }

    private _onMessage(data: NetDataType) {
        try {
            this.receiveMsgCount++;
            let processSuccess = this._networkChannelHelper.deserializeMessageHeader(data);
            if (processSuccess) {
                // let bodyLength = dateArray[2] + dateArray[3] * 256;
                if (this.messageReceiveHeaderHandler) {
                    data = this.messageReceiveHeaderHandler.bodyData;
                    if (!this.messageReceiveHeaderHandler.errorCode) {
                        let isCompressed = this.messageReceiveHeaderHandler.isCompressed;
                        if (isCompressed) {
                            //是否需要解压
                            if (this.messageDecompressHandler) {
                                data = this.messageDecompressHandler.handler(data);
                            }
                        }
                    }


                }
                //反序列化数据
                let messageObject = NetResponseObject.create();
                let cmd = 0;
                if (this.messageReceiveHeaderHandler) {
                    cmd = this.messageReceiveHeaderHandler.id;
                    messageObject.setRpcCallId(this.messageReceiveHeaderHandler.rpcCallId);
                    messageObject.setErrorCode(this.messageReceiveHeaderHandler.errorCode);

                }
                messageObject.messageId = cmd;
                if (!messageObject.getErrorCode()) {
                    processSuccess = this._networkChannelHelper.deserializeMessageBody(data, messageObject);
                    if (!messageObject) {
                        if (this.onNetChannelError) {
                            this.onNetChannelError(this, NetworkErrorCodeEnum.DeserializeError, "message body is invalid.");
                            return;
                        }
                    }
                }
                // 将收到的消息加入到链表最后
                this._executionMessageLinkedList.addLast(messageObject);

            } else {
                this.onNetChannelError?.(this, NetworkErrorCodeEnum.DeserializeError, "message header is invalid.");
            }
        } catch (error) {
            this.onNetChannelError?.(this, NetworkErrorCodeEnum.DeserializeError, "message body is invalid.");
        }
    }

    private _onClose(ev: CloseEvent) {
        this.active = false;
        this.onNetChannelClosed?.(this);
        this.onNetChannelError?.(this, NetworkErrorCodeEnum.ConnectError, ev.reason);
    }

    private get isClosed(): boolean {
        return !this.socket.isConnected;
    }
}