const globalScope = globalThis;

function toUint8Array(input) {
    if (input instanceof Uint8Array) {
        return input;
    }

    if (input instanceof ArrayBuffer) {
        return new Uint8Array(input);
    }

    if (ArrayBuffer.isView(input)) {
        return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    }

    return new Uint8Array(0);
}

function encodeUtf8(text) {
    const output = [];

    for (let i = 0; i < text.length; i++) {
        let codePoint = text.charCodeAt(i);

        if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < text.length) {
            const next = text.charCodeAt(i + 1);
            if (next >= 0xdc00 && next <= 0xdfff) {
                codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
                i++;
            }
        }

        if (codePoint <= 0x7f) {
            output.push(codePoint);
            continue;
        }

        if (codePoint <= 0x7ff) {
            output.push(0xc0 | (codePoint >> 6));
            output.push(0x80 | (codePoint & 0x3f));
            continue;
        }

        if (codePoint <= 0xffff) {
            output.push(0xe0 | (codePoint >> 12));
            output.push(0x80 | ((codePoint >> 6) & 0x3f));
            output.push(0x80 | (codePoint & 0x3f));
            continue;
        }

        output.push(0xf0 | (codePoint >> 18));
        output.push(0x80 | ((codePoint >> 12) & 0x3f));
        output.push(0x80 | ((codePoint >> 6) & 0x3f));
        output.push(0x80 | (codePoint & 0x3f));
    }

    return new Uint8Array(output);
}

function decodeUtf8(bytes) {
    let result = "";

    for (let i = 0; i < bytes.length; i++) {
        const byte1 = bytes[i];

        if (byte1 < 0x80) {
            result += String.fromCharCode(byte1);
            continue;
        }

        if ((byte1 & 0xe0) === 0xc0) {
            const byte2 = bytes[++i] ?? 0;
            result += String.fromCharCode(((byte1 & 0x1f) << 6) | (byte2 & 0x3f));
            continue;
        }

        if ((byte1 & 0xf0) === 0xe0) {
            const byte2 = bytes[++i] ?? 0;
            const byte3 = bytes[++i] ?? 0;
            result += String.fromCharCode(
                ((byte1 & 0x0f) << 12) |
                ((byte2 & 0x3f) << 6) |
                (byte3 & 0x3f)
            );
            continue;
        }

        const byte2 = bytes[++i] ?? 0;
        const byte3 = bytes[++i] ?? 0;
        const byte4 = bytes[++i] ?? 0;
        const codePoint =
            ((byte1 & 0x07) << 18) |
            ((byte2 & 0x3f) << 12) |
            ((byte3 & 0x3f) << 6) |
            (byte4 & 0x3f);
        const normalized = codePoint - 0x10000;
        result += String.fromCharCode(
            0xd800 + (normalized >> 10),
            0xdc00 + (normalized & 0x3ff)
        );
    }

    return result;
}

if (typeof globalScope.TextEncoder === "undefined") {
    globalScope.TextEncoder = class TextEncoder {
        encoding = "utf-8";

        encode(input = "") {
            return encodeUtf8(String(input));
        }
    };
}

if (typeof globalScope.TextDecoder === "undefined") {
    globalScope.TextDecoder = class TextDecoder {
        encoding = "utf-8";

        decode(input = new Uint8Array(0)) {
            return decodeUtf8(toUint8Array(input));
        }
    };
}
