/**
 * UTF-8 编解码可选参数。
 */
export interface Utf8CodecOptions {
    /**
     * 是否强制跳过宿主 `TextEncoder` / `TextDecoder`，使用纯 TypeScript 实现。
     * 主要用于无 Web API 的宿主模拟与回归测试。
     */
    forceFallback?: boolean;
}

type NativeTextEncoderLike = {
    encode(input?: string): Uint8Array;
};

type NativeTextDecoderLike = {
    decode(input?: ArrayBuffer | ArrayBufferView): string;
};

let cachedEncoder: NativeTextEncoderLike | null | undefined;
let cachedDecoder: NativeTextDecoderLike | null | undefined;

function resolveNativeTextEncoder(): NativeTextEncoderLike | null {
    if (cachedEncoder !== undefined) {
        return cachedEncoder;
    }

    const EncoderCtor = (globalThis as { TextEncoder?: new () => NativeTextEncoderLike }).TextEncoder;
    if (typeof EncoderCtor === "function") {
        try {
            cachedEncoder = new EncoderCtor();
            return cachedEncoder;
        } catch {
            cachedEncoder = null;
            return null;
        }
    }

    cachedEncoder = null;
    return null;
}

function resolveNativeTextDecoder(): NativeTextDecoderLike | null {
    if (cachedDecoder !== undefined) {
        return cachedDecoder;
    }

    const DecoderCtor = (globalThis as { TextDecoder?: new () => NativeTextDecoderLike }).TextDecoder;
    if (typeof DecoderCtor === "function") {
        try {
            cachedDecoder = new DecoderCtor();
            return cachedDecoder;
        } catch {
            cachedDecoder = null;
            return null;
        }
    }

    cachedDecoder = null;
    return null;
}

/**
 * 纯 TypeScript UTF-8 编码实现（不依赖宿主 `TextEncoder`）。
 * 支持 BMP 字符、代理对（4 字节码点）及孤立代理项的安全替换（U+FFFD）。
 * @param input 待编码字符串。
 * @returns UTF-8 字节数组。
 */
export function encodeUtf8Pure(input: string): Uint8Array {
    if (!input) {
        return new Uint8Array(0);
    }

    const bytes: number[] = [];
    const length = input.length;

    for (let i = 0; i < length; i++) {
        let codePoint = input.charCodeAt(i);

        if (codePoint >= 0xd800 && codePoint <= 0xdbff) {
            if (i + 1 < length) {
                const next = input.charCodeAt(i + 1);
                if (next >= 0xdc00 && next <= 0xdfff) {
                    codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
                    i++;
                } else {
                    codePoint = 0xfffd;
                }
            } else {
                codePoint = 0xfffd;
            }
        } else if (codePoint >= 0xdc00 && codePoint <= 0xdfff) {
            codePoint = 0xfffd;
        }

        if (codePoint <= 0x7f) {
            bytes.push(codePoint);
        } else if (codePoint <= 0x7ff) {
            bytes.push(
                0xc0 | (codePoint >> 6),
                0x80 | (codePoint & 0x3f)
            );
        } else if (codePoint <= 0xffff) {
            bytes.push(
                0xe0 | (codePoint >> 12),
                0x80 | ((codePoint >> 6) & 0x3f),
                0x80 | (codePoint & 0x3f)
            );
        } else {
            bytes.push(
                0xf0 | (codePoint >> 18),
                0x80 | ((codePoint >> 12) & 0x3f),
                0x80 | ((codePoint >> 6) & 0x3f),
                0x80 | (codePoint & 0x3f)
            );
        }
    }

    return Uint8Array.from(bytes);
}

/**
 * 纯 TypeScript UTF-8 解码实现（不依赖宿主 `TextDecoder`）。
 * 遇到截断或非法字节序列时以 U+FFFD 安全替换，不会抛出运行时异常。
 * @param input 二进制缓冲区或视图。
 * @returns 解码后的字符串。
 */
export function decodeUtf8Pure(input: ArrayBuffer | ArrayBufferView): string {
    const view = toUint8View(input);
    const length = view.byteLength;
    if (length === 0) {
        return "";
    }

    const chunks: string[] = [];
    const codeUnits: number[] = [];
    const flushThreshold = 4096;

    const pushCodePoint = (cp: number): void => {
        if (cp <= 0xffff) {
            codeUnits.push(cp);
        } else {
            const offset = cp - 0x10000;
            codeUnits.push(0xd800 + (offset >> 10), 0xdc00 + (offset & 0x3ff));
        }

        if (codeUnits.length >= flushThreshold) {
            chunks.push(String.fromCharCode(...codeUnits));
            codeUnits.length = 0;
        }
    };

    let i = 0;
    while (i < length) {
        const b0 = view[i];
        if (b0 <= 0x7f) {
            pushCodePoint(b0);
            i += 1;
            continue;
        }

        if (b0 >= 0xc2 && b0 <= 0xdf) {
            if (i + 1 < length) {
                const b1 = view[i + 1];
                if ((b1 & 0xc0) === 0x80) {
                    pushCodePoint(((b0 & 0x1f) << 6) | (b1 & 0x3f));
                    i += 2;
                    continue;
                }
            }
            pushCodePoint(0xfffd);
            i += 1;
            continue;
        }

        if (b0 >= 0xe0 && b0 <= 0xef) {
            if (i + 2 < length) {
                const b1 = view[i + 1];
                const b2 = view[i + 2];
                const validFirstContinuation =
                    (b0 === 0xe0 ? b1 >= 0xa0 && b1 <= 0xbf
                        : b0 === 0xed ? b1 >= 0x80 && b1 <= 0x9f
                            : (b1 & 0xc0) === 0x80);
                if (validFirstContinuation && (b2 & 0xc0) === 0x80) {
                    pushCodePoint(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
                    i += 3;
                    continue;
                }
            }
            pushCodePoint(0xfffd);
            i += 1;
            continue;
        }

        if (b0 >= 0xf0 && b0 <= 0xf4) {
            if (i + 3 < length) {
                const b1 = view[i + 1];
                const b2 = view[i + 2];
                const b3 = view[i + 3];
                const validFirstContinuation =
                    (b0 === 0xf0 ? b1 >= 0x90 && b1 <= 0xbf
                        : b0 === 0xf4 ? b1 >= 0x80 && b1 <= 0x8f
                            : (b1 & 0xc0) === 0x80);
                if (validFirstContinuation && (b2 & 0xc0) === 0x80 && (b3 & 0xc0) === 0x80) {
                    pushCodePoint(
                        ((b0 & 0x07) << 18)
                        | ((b1 & 0x3f) << 12)
                        | ((b2 & 0x3f) << 6)
                        | (b3 & 0x3f)
                    );
                    i += 4;
                    continue;
                }
            }
            pushCodePoint(0xfffd);
            i += 1;
            continue;
        }

        pushCodePoint(0xfffd);
        i += 1;
    }

    if (codeUnits.length > 0) {
        chunks.push(String.fromCharCode(...codeUnits));
    }

    return chunks.join("");
}

/**
 * 跨引擎 VM 安全的 UTF-8 编码函数。
 * 惰性优先使用宿主 `TextEncoder`，在 QuickJS / GodotJS / 小游戏裁剪环境中自动回退纯 TS 实现。
 * @param input 待编码文本。
 * @param options 编解码选项。
 * @returns UTF-8 字节数组。
 */
export function encodeUtf8(input: string, options?: Utf8CodecOptions): Uint8Array {
    if (!options?.forceFallback) {
        const encoder = resolveNativeTextEncoder();
        if (encoder) {
            return encoder.encode(input);
        }
    }

    return encodeUtf8Pure(input);
}

/**
 * 跨引擎 VM 安全的 UTF-8 解码函数。
 * 惰性优先使用宿主 `TextDecoder`，在缺失 Web API 的宿主中自动回退纯 TS 实现。
 * @param input 二进制缓冲区或视图。
 * @param options 编解码选项。
 * @returns 解码后的字符串。
 */
export function decodeUtf8(input: ArrayBuffer | ArrayBufferView, options?: Utf8CodecOptions): string {
    if (!options?.forceFallback) {
        const decoder = resolveNativeTextDecoder();
        if (decoder) {
            return decoder.decode(toUint8View(input));
        }
    }

    return decodeUtf8Pure(input);
}

/**
 * 计算字符串的 UTF-8 字节长度（零分配，不依赖 `TextEncoder` 或废弃的 `unescape`）。
 * @param input 待计算文本。
 * @returns UTF-8 编码后的字节数。
 */
export function utf8ByteLength(input: string): number {
    if (!input) {
        return 0;
    }

    let bytes = 0;
    const length = input.length;
    for (let i = 0; i < length; i++) {
        const code = input.charCodeAt(i);
        if (code <= 0x7f) {
            bytes += 1;
        } else if (code <= 0x7ff) {
            bytes += 2;
        } else if (code >= 0xd800 && code <= 0xdbff) {
            if (i + 1 < length) {
                const next = input.charCodeAt(i + 1);
                if (next >= 0xdc00 && next <= 0xdfff) {
                    bytes += 4;
                    i += 1;
                    continue;
                }
            }
            bytes += 3;
        } else {
            bytes += 3;
        }
    }
    return bytes;
}

/**
 * 重置内部缓存的宿主 `TextEncoder` / `TextDecoder` 引用（供测试环境切换全局对象后刷新）。
 */
export function resetUtf8NativeCodecCache(): void {
    cachedEncoder = undefined;
    cachedDecoder = undefined;
}

function toUint8View(input: ArrayBuffer | ArrayBufferView): Uint8Array {
    if (input instanceof Uint8Array) {
        return input;
    }

    if (ArrayBuffer.isView(input)) {
        return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    }

    if (input instanceof ArrayBuffer) {
        return new Uint8Array(input);
    }

    return new Uint8Array(0);
}
