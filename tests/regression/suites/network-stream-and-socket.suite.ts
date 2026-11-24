import * as assert from "node:assert/strict";

import { GodotJsonNetworkCodec, GodotNetworkChannelHelper } from "../../../adapter/godot/network/godot-network-channel-helper";
import { FlFrameworkException } from "../../../src/base/framework/core/fl-framework-exception";
import { NetDataType } from "../../../src/network/enum/net-enum";
import { NetMessageType } from "../../../src/network/enum/net-message-type";
import { NetworkErrorCodeEnum } from "../../../src/network/enum/network-error-code-enum";
import { NetMessageCMDHandler } from "../../../src/network/impl/net-message-cmd-handler";
import { NetMessageHandler } from "../../../src/network/impl/net-message-handler";
import { NetworkModule } from "../../../src/network/impl/network-module";
import { StreamNetChannel } from "../../../src/network/impl/stream/stream-net-channel";
import { INetSocket } from "../../../src/network/interface/i-net-socket";
import { IMessage } from "../../../src/network/interface/message/i-message";
import { IResponseMessage } from "../../../src/network/interface/message/i-response-message";
import { LengthPrefixedPacketFramer } from "../../../src/network/stream/length-prefixed-packet-framer";
import { encodeUtf8 } from "../../../src/util/utf8-codec";
import { RegressionTestCase } from "./types";

class MockStreamSocket implements INetSocket {
    public isConnected = false;
    public binaryType: BinaryType = "arraybuffer";
    public readonly sentChunks: Uint8Array[] = [];

    private _onOpen?: (data: unknown) => void;
    private _onMessage?: (data: NetDataType) => void;
    private _onClose?: (data: unknown) => void;

    initHandler(
        onOpen?: (data: unknown) => void,
        onMessage?: (data: NetDataType) => void,
        onClose?: (data: unknown) => void
    ): void {
        this._onOpen = onOpen;
        this._onMessage = onMessage;
        this._onClose = onClose;
    }

    initBinaryType(binaryType?: BinaryType): void {
        if (binaryType) {
            this.binaryType = binaryType;
        }
    }

    async connectAsync(): Promise<boolean> {
        this.isConnected = true;
        this._onOpen?.({});
        return true;
    }

    send(data: NetDataType): void {
        if (data instanceof Uint8Array) {
            this.sentChunks.push(data.slice());
            return;
        }
        if (ArrayBuffer.isView(data)) {
            this.sentChunks.push(new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice());
            return;
        }
        if (data instanceof ArrayBuffer) {
            this.sentChunks.push(new Uint8Array(data).slice());
            return;
        }
        if (typeof data === "string") {
            this.sentChunks.push(encodeUtf8(data));
        }
    }

    emitRawChunk(chunk: Uint8Array): void {
        this._onMessage?.(chunk);
    }

    simulateRemoteDrop(reason = "tcp reset"): void {
        this.isConnected = false;
        this._onClose?.({ reason });
    }

    close(): void {
        this.isConnected = false;
    }

    shutDown(): void {
        this.isConnected = false;
        this._onOpen = undefined;
        this._onMessage = undefined;
        this._onClose = undefined;
    }
}

function concatUint8Arrays(arrays: readonly Uint8Array[]): Uint8Array {
    const total = arrays.reduce((sum, item) => sum + item.byteLength, 0);
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const item of arrays) {
        merged.set(item, offset);
        offset += item.byteLength;
    }
    return merged;
}

async function testLengthPrefixedPacketFramerStickyHalfAndOverflow(): Promise<void> {
    const framer = new LengthPrefixedPacketFramer({
        headerBytes: 4,
        littleEndian: false,
        lengthIncludesHeader: false,
        maxFrameBytes: 64,
        initialBufferBytes: 16
    });

    const p1 = new Uint8Array([1, 2, 3]);
    const p2 = new Uint8Array([10, 20, 30, 40, 50]);
    const p3 = new Uint8Array([99]);

    const sticky = concatUint8Arrays([
        framer.encodeFrame(p1),
        framer.encodeFrame(p2),
        framer.encodeFrame(p3)
    ]);

    // 1) Push sticky chunk all at once -> 3 frames
    const stickyFrames = framer.push(sticky);
    assert.equal(stickyFrames.length, 3);
    assert.deepEqual(Array.from(stickyFrames[0]), [1, 2, 3]);
    assert.deepEqual(Array.from(stickyFrames[1]), [10, 20, 30, 40, 50]);
    assert.deepEqual(Array.from(stickyFrames[2]), [99]);
    assert.equal(framer.pendingByteLength, 0);

    // 2) Push byte-by-byte (extreme half-packet across header and body)
    const trickleDecoded: Uint8Array[] = [];
    for (let i = 0; i < sticky.byteLength; i++) {
        const singleByte = sticky.subarray(i, i + 1);
        const out = framer.push(singleByte);
        trickleDecoded.push(...out);
    }
    assert.equal(trickleDecoded.length, 3);
    assert.deepEqual(Array.from(trickleDecoded[1]), [10, 20, 30, 40, 50]);
    assert.equal(framer.pendingByteLength, 0);

    // 3) 2-byte little-endian + lengthIncludesHeader=true
    const leFramer = new LengthPrefixedPacketFramer({
        headerBytes: 2,
        littleEndian: true,
        lengthIncludesHeader: true,
        maxFrameBytes: 128
    });
    const leFrame = leFramer.encodeFrame(new Uint8Array([7, 8, 9, 10]));
    // total length = 2 + 4 = 6 -> little endian [6, 0]
    assert.equal(leFrame[0], 6);
    assert.equal(leFrame[1], 0);
    const leDecoded = leFramer.push(leFrame);
    assert.equal(leDecoded.length, 1);
    assert.deepEqual(Array.from(leDecoded[0]), [7, 8, 9, 10]);

    // 4) Overflow frame length guard resets buffer and throws FlFrameworkException
    const corrupt = new Uint8Array([0, 0, 1, 0]); // 256 bytes > maxFrameBytes(64)
    assert.throws(() => framer.push(corrupt), FlFrameworkException);
    assert.equal(framer.pendingByteLength, 0);
}

class StreamRpcRequestMessage extends IMessage {
    constructor(public uid = "") {
        super();
    }

    clear(): void {
        this.uid = "";
    }
}

async function testStreamNetChannelRpcAndPushWithInjectedSocketFactory(): Promise<void> {
    if (!NetMessageCMDHandler.getMessageHandlerByCMD(2001)) {
        NetMessageCMDHandler.addMessageCMDHandler(2001, StreamRpcRequestMessage);
    }

    const networkModule = new NetworkModule();
    const sockets: MockStreamSocket[] = [];
    networkModule.setSocketFactory(() => {
        const socket = new MockStreamSocket();
        sockets.push(socket);
        return socket;
    });

    const codec = new GodotJsonNetworkCodec();
    const helper = new GodotNetworkChannelHelper(codec);
    const receivedPushes: Array<{ bonus: number }> = [];
    const pushTarget = {
        onPush(msg: { bonus: number } & IResponseMessage) {
            receivedPushes.push({ bonus: msg.bonus });
        }
    };
    NetMessageHandler.addMessageHandler(9002, pushTarget, pushTarget.onPush);

    const errorEvents: Array<{ code: NetworkErrorCodeEnum; message: string }> = [];
    networkModule.networkErrorEvent.add((_sender, e) => {
        errorEvents.push({ code: e.errorCode, message: e.errorMsg });
    });

    try {
        const channel = networkModule.createNetChannel(1, helper, 5000, {
            transportMode: "stream",
            frameOptions: {
                headerBytes: 4,
                littleEndian: true,
                maxFrameBytes: 8192
            }
        }) as StreamNetChannel;

        assert.equal(channel instanceof StreamNetChannel, true);
        const connected = await channel.connect("tcp://127.0.0.1:9500");
        assert.equal(connected, true);
        assert.equal(sockets.length, 1);

        const activeSocket = sockets[0];
        const serverFramer = new LengthPrefixedPacketFramer({
            headerBytes: 4,
            littleEndian: true,
            maxFrameBytes: 8192
        });

        // Client initiates RPC request
        const reqMsg = new StreamRpcRequestMessage("u1");
        const rpcPromise = channel.sendAsync<StreamRpcRequestMessage, IResponseMessage & { level: number }>(reqMsg);
        networkModule.update(0.016, 0.016);

        assert.equal(activeSocket.sentChunks.length, 1);
        const clientFrames = serverFramer.push(activeSocket.sentChunks[0]);
        assert.equal(clientFrames.length, 1);
        const clientPacket = codec.decode(clientFrames[0]);
        assert.equal(clientPacket.cmd, 2001);
        assert.equal(clientPacket.type, NetMessageType.Request);

        // Server sends back RPC response + Push message sticky-concatenated and split into 2 arbitrary TCP chunks!
        const rpcRespBytes = new Uint8Array(codec.packetToArrayBuffer({
            cmd: 2001,
            type: NetMessageType.Response,
            seq: clientPacket.seq,
            rpcCallId: clientPacket.rpcCallId,
            errorCode: 0,
            errorMessage: null,
            payload: encodeUtf8(JSON.stringify({ errorCode: 0, level: 42 }))
        }));
        const pushBytes = new Uint8Array(codec.packetToArrayBuffer({
            cmd: 9002,
            type: NetMessageType.Push,
            seq: 0,
            rpcCallId: 0,
            errorCode: 0,
            errorMessage: null,
            payload: encodeUtf8(JSON.stringify({ errorCode: 0, bonus: 888 }))
        }));

        const combinedServerStream = concatUint8Arrays([
            serverFramer.encodeFrame(rpcRespBytes),
            serverFramer.encodeFrame(pushBytes)
        ]);

        // Feed first 5 bytes (partial header + 1 byte of body), verify pendingStreamByteLength > 0
        activeSocket.emitRawChunk(combinedServerStream.subarray(0, 5));
        assert.equal(channel.pendingStreamByteLength, 5);

        // Feed remaining bytes -> unpacks both RPC response and Push message!
        activeSocket.emitRawChunk(combinedServerStream.subarray(5));
        assert.equal(channel.pendingStreamByteLength, 0);

        networkModule.update(0.016, 0.016);
        const rpcResponse = await rpcPromise;
        assert.equal(rpcResponse.level, 42);
        assert.deepEqual(receivedPushes, [{ bonus: 888 }]);

        // Feed a dangling half-packet then simulate TCP drop -> buffer must reset cleanly!
        activeSocket.emitRawChunk(new Uint8Array([99, 0]));
        assert.equal(channel.pendingStreamByteLength, 2);
        activeSocket.simulateRemoteDrop("connection lost");
        assert.equal(channel.pendingStreamByteLength, 0);
        assert.equal(errorEvents.some((item) => item.code === NetworkErrorCodeEnum.ChannelClosed), true);
    } finally {
        NetMessageHandler.removeHandlersByTarget(pushTarget);
        networkModule.destroy();
    }
}

export function createNetworkStreamAndSocketRegressionCases(): RegressionTestCase[] {
    return [
        { name: "length prefixed packet framer unpacks sticky and half packets and guards max frame size", run: testLengthPrefixedPacketFramerStickyHalfAndOverflow },
        { name: "stream net channel and injected socket factory complete rpc and push over split tcp stream", run: testStreamNetChannelRpcAndPushWithInjectedSocketFactory }
    ];
}
