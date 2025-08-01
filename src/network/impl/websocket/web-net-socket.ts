

/*
 * @Author: Feeling
 * @Date: 2025-06-27 16:01:44
 * @LastEditTime: 2025-07-31 14:37:19
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\impl\websocket\web-net-socket.ts
 * @Description: 
*/

import { FLAsyncTask } from "../../../base/fl-async-task-queue/fl-async-task";
import { NetDataType } from "../../enum/net-enum";
import { INetSocket } from "../../interface/i-net-socket";
export class WebNetSocket implements INetSocket {


    private _isConnecting: boolean = false;

    private _socket: WebSocket;

    private _connectTask: FLAsyncTask<boolean>;

    private _address: string;

    private _protocols: string | string[];

    private _isConnected: boolean = false;

    private _binaryType: BinaryType = "blob";

    private _onMessage?: (data: any) => void;
    private _onClose?: (data: any) => void;

    private _onError?: (data: any) => void;
    private _onOpen?: (data: any) => void;

    constructor(address: string, protocols?: string | string[]) {
        this._address = address;
        this._protocols = protocols;
    }

    initHandler(onOpen?: (data: any) => void, onMessage?: (data: any) => void, onClose?: (data: any) => void, onError?: (data: any) => void): void {
        this._onOpen = onOpen;
        this._onMessage = onMessage;
        this._onClose = onClose;
        this._onError = onError;
    }

    initBinaryType(binaryType?: BinaryType): void {
        if (binaryType) {
            this._binaryType = binaryType;
        }

    }

    close(): void {
        throw new Error("Method not implemented.");
    }
    shutDown(): void {
        throw new Error("Method not implemented.");
    }

    async connectAsync(): Promise<boolean> {
        this._isConnecting = true;
        this._connectTask = FLAsyncTask.create<boolean>(false);
        this._socket = new WebSocket(this._address, this._protocols);
        this._socket.onopen = this.onOpen.bind(this);
        this._socket.onmessage = this.onMessage.bind(this);
        this._socket.onerror = this.onError.bind(this);
        this._socket.onclose = this.onClose.bind(this);
        this._socket.binaryType = this._binaryType;
        return this._connectTask.task;
    }

    private onOpen(ev: Event) {
        this._isConnecting = false;
        this._isConnected = true;
        this._connectTask.finish(true, true);

    }

    private onError(ev: Event) {
        this._isConnecting = false;
        this._isConnected = false;
        this._connectTask.finish(true, false);
    }
    private onMessage(ev: MessageEvent) {
        this._onMessage?.(ev.data);
    }
    private onClose(ev: CloseEvent) {
        this._isConnected = false;
        this._onClose?.(ev);
    }

    public send(data: NetDataType) {
        this._socket?.send(data);
    }

    public get isConnected(): boolean {
        return this._isConnected;
    }
}
