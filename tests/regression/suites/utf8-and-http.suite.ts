import * as assert from "node:assert/strict";

import { GodotJsonNetworkCodec } from "../../../adapter/godot/network/godot-network-channel-helper";
import { ReferencePool } from "../../../src/base/reference-pool/reference-pool";
import { HttpCodeEnum } from "../../../src/http/http-enum";
import { HttpModule } from "../../../src/http/http-module";
import { HttpTransportRequest, IHttpTransportBackend } from "../../../src/http/i-http-transport-backend";
import { XhrHttpTransportBackend } from "../../../src/http/xhr-http-transport-backend";
import { LanguageType } from "../../../src/localization/language-type";
import { RemoteLocalizationSource } from "../../../src/localization/sources/remote-localization-source";
import { NetMessageType } from "../../../src/network/enum/net-message-type";
import { NetRequestObject } from "../../../src/network/impl/net-request-object";
import {
    decodeUtf8,
    decodeUtf8Pure,
    encodeUtf8,
    encodeUtf8Pure,
    resetUtf8NativeCodecCache
} from "../../../src/util/utf8-codec";
import { RegressionTestCase } from "./types";

async function testUtf8CodecPureAndMissingGlobalTextEncoder(): Promise<void> {
    const sample = "Hello 跨引擎游戏框架 🎮🔥🚀 123!";
    const nativeBytes = new TextEncoder().encode(sample);
    const pureBytes = encodeUtf8Pure(sample);
    assert.deepEqual(Array.from(pureBytes), Array.from(nativeBytes));
    assert.equal(decodeUtf8Pure(pureBytes), sample);

    // Malformed sequence should not throw and should emit U+FFFD
    const malformed = new Uint8Array([0xff, 0x41, 0xe2, 0x82, 0x42]);
    const decodedMalformed = decodeUtf8Pure(malformed);
    assert.equal(decodedMalformed.includes("A"), true);
    assert.equal(decodedMalformed.includes("B"), true);
    assert.equal(decodedMalformed.includes("\ufffd"), true);

    const globalScope = globalThis as Record<string, unknown>;
    const prevEncoder = globalScope.TextEncoder;
    const prevDecoder = globalScope.TextDecoder;
    try {
        delete globalScope.TextEncoder;
        delete globalScope.TextDecoder;
        resetUtf8NativeCodecCache();

        const fallbackEncoded = encodeUtf8(sample);
        assert.deepEqual(Array.from(fallbackEncoded), Array.from(nativeBytes));
        assert.equal(decodeUtf8(fallbackEncoded), sample);

        const codec = new GodotJsonNetworkCodec();
        const req = NetRequestObject.create({ greeting: "你好 GodotJS 🚀" } as any, 1001, NetMessageType.Request, 7);
        try {
            const packet = codec.encode(req);
            const wireBuffer = codec.packetToArrayBuffer(packet);
            const decodedPacket = codec.decode(wireBuffer);
            const body = codec.parseBody(decodedPacket) as unknown as { greeting: string; errorCode: number };
            assert.equal(decodedPacket.cmd, 1001);
            assert.equal(decodedPacket.seq, 7);
            assert.equal(body.greeting, "你好 GodotJS 🚀");
            assert.equal(body.errorCode, 0);
        } finally {
            ReferencePool.release(req);
        }
    } finally {
        globalScope.TextEncoder = prevEncoder;
        globalScope.TextDecoder = prevDecoder;
        resetUtf8NativeCodecCache();
    }
}

async function testHttpModuleCustomTransportBackendAndAbortOnDestroy(): Promise<void> {
    const httpModule = new HttpModule();
    const capturedRequests: HttpTransportRequest[] = [];
    let abortedCount = 0;

    const customBackend: IHttpTransportBackend = {
        send(request) {
            capturedRequests.push(request);
            if (request.url.endsWith("/hang")) {
                return {
                    promise: new Promise(() => {
                        // Intentionally unresolved until module destroy aborts it
                    }),
                    abort: () => {
                        abortedCount += 1;
                    }
                };
            }

            return Promise.resolve({
                status: HttpCodeEnum.SUCCESS,
                httpStatus: 200,
                statusText: "OK",
                headers: { "x-runtime": "mini-game" },
                data: {
                    echoUrl: request.url,
                    echoMethod: request.method,
                    echoBody: request.body
                }
            });
        }
    };

    httpModule.setTransportBackend(customBackend);
    assert.equal(httpModule.getTransportBackend(), customBackend);

    const postResult = await httpModule.postResult(
        "https://api.example.com/login",
        "json",
        { token: "abc" },
        { Authorization: "Bearer xyz" },
        3000
    );
    try {
        assert.equal(postResult.status, HttpCodeEnum.SUCCESS);
        assert.equal(postResult.httpStatus, 200);
        assert.equal(postResult.headers["x-runtime"], "mini-game");
        assert.deepEqual(postResult.data, {
            echoUrl: "https://api.example.com/login",
            echoMethod: "POST",
            echoBody: { token: "abc" }
        });
    } finally {
        ReferencePool.release(postResult);
    }

    assert.equal(capturedRequests.length, 1);
    assert.equal(capturedRequests[0].timeoutMs, 3000);
    assert.equal(capturedRequests[0].headers.Authorization, "Bearer xyz");

    // Start an in-flight hanging request and verify destroy() triggers transport abort()
    void httpModule.get("https://api.example.com/hang");
    assert.equal(capturedRequests.length, 2);
    httpModule.destroy();
    assert.equal(abortedCount, 1);
}

async function testXhrTransportBackendWithoutGlobalXhrReturnsGracefulError(): Promise<void> {
    const globalScope = globalThis as Record<string, unknown>;
    const previousXhr = globalScope.XMLHttpRequest;
    try {
        delete globalScope.XMLHttpRequest;
        const backend = new XhrHttpTransportBackend();
        const execution = backend.send({
            url: "https://api.example.com/ping",
            method: "GET",
            responseType: "json",
            headers: {},
            timeoutMs: 1000
        });
        const response = await execution.promise;
        assert.equal(response.status, HttpCodeEnum.ResopnseError);
        assert.equal(response.httpStatus, 0);
        assert.equal(response.statusText.includes("XMLHttpRequest"), true);
    } finally {
        globalScope.XMLHttpRequest = previousXhr;
    }
}

async function testRemoteLocalizationSourceSupportsHttpModuleWithoutFetch(): Promise<void> {
    const globalScope = globalThis as Record<string, unknown>;
    const previousFetch = globalScope.fetch;
    const httpModule = new HttpModule();

    try {
        delete globalScope.fetch;

        httpModule.setTransportBackend({
            send(request) {
                return Promise.resolve({
                    status: HttpCodeEnum.SUCCESS,
                    httpStatus: 200,
                    statusText: "OK",
                    headers: {},
                    data: {
                        "ui.confirm": request.url.endsWith(`/${LanguageType.ChineseSimplified}.json`) ? "确定" : "Confirm"
                    }
                });
            }
        });

        const source = new RemoteLocalizationSource({
            urlBuilder: (lang) => `https://cdn.example.com/i18n/${lang}.json`,
            httpModule
        });

        const texts = await source.loadTexts(LanguageType.ChineseSimplified);
        assert.deepEqual(texts, { "ui.confirm": "确定" });
    } finally {
        globalScope.fetch = previousFetch;
        httpModule.destroy();
    }
}

export function createUtf8AndHttpRegressionCases(): RegressionTestCase[] {
    return [
        { name: "utf8 codec pure fallback and json network codec work without TextEncoder", run: testUtf8CodecPureAndMissingGlobalTextEncoder },
        { name: "http module custom transport backend handles requests and aborts on destroy", run: testHttpModuleCustomTransportBackendAndAbortOnDestroy },
        { name: "xhr http transport backend returns graceful error without global XMLHttpRequest", run: testXhrTransportBackendWithoutGlobalXhrReturnsGracefulError },
        { name: "remote localization source works via HttpModule without global fetch", run: testRemoteLocalizationSourceSupportsHttpModuleWithoutFetch }
    ];
}
