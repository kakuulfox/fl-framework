import { FLLogger } from "../base/fl-logger";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { encodeUtf8 } from "../util/utf8-codec";
import { IStorageBackend } from "./i-storage-backend";

const DEFAULT_BACKUP_SUFFIX = ".__fl_bak";
const ENVELOPE_VERSION = 1;
const ENVELOPE_PREFIX = "{\"__fls\":1,";

const SHA256_K = /*#__PURE__*/ new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

const SHA256_W = /*#__PURE__*/ new Uint32Array(64);

function sha256Raw(bytes: Uint8Array): Uint8Array {
    const bitLenHi = Math.floor(bytes.byteLength / 0x20000000) >>> 0;
    const bitLenLo = (bytes.byteLength << 3) >>> 0;
    const paddedLength = (((bytes.byteLength + 8) >>> 6) + 1) << 6;
    const padded = new Uint8Array(paddedLength);
    padded.set(bytes);
    padded[bytes.byteLength] = 0x80;

    const lenPos = paddedLength - 8;
    padded[lenPos] = (bitLenHi >>> 24) & 0xff;
    padded[lenPos + 1] = (bitLenHi >>> 16) & 0xff;
    padded[lenPos + 2] = (bitLenHi >>> 8) & 0xff;
    padded[lenPos + 3] = bitLenHi & 0xff;
    padded[lenPos + 4] = (bitLenLo >>> 24) & 0xff;
    padded[lenPos + 5] = (bitLenLo >>> 16) & 0xff;
    padded[lenPos + 6] = (bitLenLo >>> 8) & 0xff;
    padded[lenPos + 7] = bitLenLo & 0xff;

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;

    for (let offset = 0; offset < paddedLength; offset += 64) {
        for (let i = 0; i < 16; i++) {
            const p = offset + (i << 2);
            SHA256_W[i] = (
                (padded[p] << 24)
                | (padded[p + 1] << 16)
                | (padded[p + 2] << 8)
                | padded[p + 3]
            ) >>> 0;
        }
        for (let i = 16; i < 64; i++) {
            const w15 = SHA256_W[i - 15];
            const w2 = SHA256_W[i - 2];
            const s0 = (((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3)) >>> 0;
            const s1 = (((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10)) >>> 0;
            SHA256_W[i] = (SHA256_W[i - 16] + s0 + SHA256_W[i - 7] + s1) >>> 0;
        }

        let a = h0;
        let b = h1;
        let c = h2;
        let d = h3;
        let e = h4;
        let f = h5;
        let g = h6;
        let h = h7;

        for (let i = 0; i < 64; i++) {
            const S1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
            const ch = ((e & f) ^ (~e & g)) >>> 0;
            const temp1 = (h + S1 + ch + SHA256_K[i] + SHA256_W[i]) >>> 0;
            const S0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
            const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
            const temp2 = (S0 + maj) >>> 0;

            h = g;
            g = f;
            f = e;
            e = (d + temp1) >>> 0;
            d = c;
            c = b;
            b = a;
            a = (temp1 + temp2) >>> 0;
        }

        h0 = (h0 + a) >>> 0;
        h1 = (h1 + b) >>> 0;
        h2 = (h2 + c) >>> 0;
        h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0;
        h5 = (h5 + f) >>> 0;
        h6 = (h6 + g) >>> 0;
        h7 = (h7 + h) >>> 0;
    }

    const digest = new Uint8Array(32);
    const words = [h0, h1, h2, h3, h4, h5, h6, h7];
    for (let i = 0; i < 8; i++) {
        const w = words[i];
        const pos = i << 2;
        digest[pos] = (w >>> 24) & 0xff;
        digest[pos + 1] = (w >>> 16) & 0xff;
        digest[pos + 2] = (w >>> 8) & 0xff;
        digest[pos + 3] = w & 0xff;
    }
    return digest;
}

function bytesToHex(bytes: Uint8Array): string {
    let out = "";
    for (let i = 0; i < bytes.byteLength; i++) {
        const b = bytes[i];
        out += b < 16 ? `0${b.toString(16)}` : b.toString(16);
    }
    return out;
}

function timingSafeHexEqual(left: string, right: string): boolean {
    if (left.length !== right.length) {
        return false;
    }
    let diff = 0;
    for (let i = 0; i < left.length; i++) {
        diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
    }
    return diff === 0;
}

/**
 * 计算 UTF-8 文本或字节的纯 TypeScript SHA-256 十六进制摘要（跨全端零原生依赖）。
 * @param input 待计算摘要的字符串或字节数组。
 * @returns 64 位小写十六进制 SHA-256 摘要字符串。
 */
export function computeStorageSha256Hex(input: string | Uint8Array): string {
    const bytes = typeof input === "string" ? encodeUtf8(input) : input;
    return bytesToHex(sha256Raw(bytes));
}

/**
 * 计算基于 RFC 2104 的纯 TypeScript HMAC-SHA256 十六进制签名。
 * @param secret 签名密钥文本或字节数组。
 * @param message 待签名消息文本或字节数组。
 * @returns 64 位小写十六进制 HMAC-SHA256 签名字符串。
 */
export function computeStorageHmacSha256Hex(secret: string | Uint8Array, message: string | Uint8Array): string {
    const rawKey = typeof secret === "string" ? encodeUtf8(secret) : secret;
    const msgBytes = typeof message === "string" ? encodeUtf8(message) : message;
    const keyBlock = new Uint8Array(64);
    if (rawKey.byteLength > 64) {
        keyBlock.set(sha256Raw(rawKey));
    } else {
        keyBlock.set(rawKey);
    }

    const inner = new Uint8Array(64 + msgBytes.byteLength);
    const outer = new Uint8Array(64 + 32);
    for (let i = 0; i < 64; i++) {
        inner[i] = keyBlock[i] ^ 0x36;
        outer[i] = keyBlock[i] ^ 0x5c;
    }
    inner.set(msgBytes, 64);
    const innerDigest = sha256Raw(inner);
    outer.set(innerDigest, 64);
    return bytesToHex(sha256Raw(outer));
}

/**
 * 存档完整性校验失败原因类型。
 */
export type StorageIntegrityFailureReason =
    | "corrupted_envelope"
    | "signature_mismatch"
    | "primary_missing_recovered_backup";

/**
 * 存档损坏或篡改告警事件信息。
 */
export interface StorageIntegrityFailureEvent {
    /** 发生异常的完整存储键。 */
    readonly key: string;
    /** 异常发生的槽位（主槽或备槽）。 */
    readonly slot: "primary" | "backup";
    /** 失败原因分类。 */
    readonly reason: StorageIntegrityFailureReason;
    /** 是否已成功从另一健康备份槽自动恢复。 */
    readonly recoveredFromBackup: boolean;
}

/**
 * 防坏档双槽备份与防篡改签名存储后端配置。
 */
export interface ResilientStorageBackendOptions {
    /** 可选 HMAC-SHA256 签名密钥（不传时退化为纯 SHA-256 完整性摘要，仅防断电写坏不防手改）。 */
    readonly secret?: string;
    /** 是否开启 A/B 双槽原子轮换备份（默认 `true`，每次覆盖写前自动将已验证旧主槽提升为备槽）。 */
    readonly enableDualSlotBackup?: boolean;
    /** 备份槽键名后缀（默认 `".__fl_bak"`）。 */
    readonly backupKeySuffix?: string;
    /** 读取到未包装的历史明文存档时是否自动平滑迁移为签名信封（默认 `false`；老项目升级期可设为 `true`）。 */
    readonly allowLegacyPlaintext?: boolean;
    /** 当主备双槽均校验失败且无法恢复时是否直接抛出异常（默认 `false`，安全返回 `null`）。 */
    readonly throwOnUnrecoverableTamper?: boolean;
    /** 检测到存档损坏或签名不匹配时的监控回调。 */
    readonly onIntegrityFailure?: (event: StorageIntegrityFailureEvent) => void;
    /** 自定义时间戳提供函数（主要用于测试）。 */
    readonly now?: () => number;
}

/**
 * 持久化签名信封内部 JSON 结构。
 */
interface SignedStorageEnvelope {
    /** 信封协议版本号（固定为 `1`）。 */
    readonly __fls: number;
    /** 单键递增写入序号。 */
    readonly seq: number;
    /** 写入毫秒时间戳。 */
    readonly ts: number;
    /** 绑定了存储键名、序号、时间戳与载荷的 SHA-256 / HMAC-SHA256 签名。 */
    readonly sig: string;
    /** 原始业务字符串载荷。 */
    readonly val: string;
}

/**
 * 单槽信封解析结果。
 */
interface VerifiedEnvelopeResult {
    /** 是否校验通过。 */
    readonly ok: boolean;
    /** 解析通过时的信封对象。 */
    readonly envelope?: SignedStorageEnvelope;
    /** 失败时的原因分类。 */
    readonly failureReason?: "corrupted_envelope" | "signature_mismatch";
    /** 是否属于未包装的历史明文。 */
    readonly isPlaintext?: boolean;
}

/**
 * 具备 A/B 双槽防坏档自动自愈与键值绑定 HMAC-SHA256 防篡改能力的装饰器存储后端。
 * 可直接包装任意 `IStorageBackend`（如 Cocos、Godot、Unity、小游戏或浏览器后端）传入 `StorageModule.setBackend(...)`。
 */
export class ResilientStorageBackend implements IStorageBackend {
    private readonly _inner: IStorageBackend;
    private readonly _secretBytes: Uint8Array | null;
    private readonly _enableBackup: boolean;
    private readonly _backupSuffix: string;
    private readonly _allowPlaintext: boolean;
    private readonly _throwOnUnrecoverable: boolean;
    private readonly _onIntegrityFailure?: (event: StorageIntegrityFailureEvent) => void;
    private readonly _now: () => number;

    /**
     * 创建高可靠防篡改存储后端包装器。
     * @param inner 底层真实键值存储后端。
     * @param options 双槽备份与签名校验配置。
     */
    public constructor(inner: IStorageBackend, options: ResilientStorageBackendOptions = {}) {
        if (!inner) {
            throw new FlFrameworkException("[ResilientStorageBackend] Inner storage backend is required.");
        }
        const suffix = options.backupKeySuffix ?? DEFAULT_BACKUP_SUFFIX;
        if (!suffix) {
            throw new FlFrameworkException("[ResilientStorageBackend] backupKeySuffix must be non-empty.");
        }
        this._inner = inner;
        this._secretBytes = options.secret ? encodeUtf8(options.secret) : null;
        this._enableBackup = options.enableDualSlotBackup !== false;
        this._backupSuffix = suffix;
        this._allowPlaintext = options.allowLegacyPlaintext === true;
        this._throwOnUnrecoverable = options.throwOnUnrecoverableTamper === true;
        this._onIntegrityFailure = options.onIntegrityFailure;
        this._now = options.now ?? (() => Date.now());
    }

    /**
     * 获取被包装的底层存储后端。
     * @returns 底层 `IStorageBackend` 实例。
     */
    public get innerBackend(): IStorageBackend {
        return this._inner;
    }

    /**
     * 读取并校验指定键的值；若主槽损坏或被篡改，自动尝试从健康备份槽自愈恢复。
     * @param key 完整后端键。
     * @returns 校验通过的业务字符串值；不存在或无法恢复时返回 `null`。
     */
    public getItem(key: string): string | null {
        const primaryRaw = this._inner.getItem(key);
        const backupKey = `${key}${this._backupSuffix}`;

        if (primaryRaw === null) {
            if (!this._enableBackup) {
                return null;
            }
            const backupRaw = this._inner.getItem(backupKey);
            if (backupRaw === null) {
                return null;
            }
            const backupCheck = this.verifyRawEnvelope(key, backupRaw);
            if (backupCheck.ok && backupCheck.envelope) {
                this._inner.setItem(key, backupRaw);
                this.reportFailure({
                    key,
                    slot: "primary",
                    reason: "primary_missing_recovered_backup",
                    recoveredFromBackup: true
                });
                return backupCheck.envelope.val;
            }
            return null;
        }

        const primaryCheck = this.verifyRawEnvelope(key, primaryRaw);
        if (primaryCheck.ok && primaryCheck.envelope) {
            return primaryCheck.envelope.val;
        }

        if (primaryCheck.isPlaintext && this._allowPlaintext) {
            // 平滑升级迁移：首次读到旧版明文时立即就地封装签名信封
            const migrated = this.packEnvelope(key, primaryRaw, 1);
            this._inner.setItem(key, migrated);
            if (this._enableBackup) {
                this._inner.setItem(backupKey, migrated);
            }
            return primaryRaw;
        }

        const reason = primaryCheck.failureReason ?? "corrupted_envelope";
        if (this._enableBackup) {
            const backupRaw = this._inner.getItem(backupKey);
            if (backupRaw !== null) {
                const backupCheck = this.verifyRawEnvelope(key, backupRaw);
                if (backupCheck.ok && backupCheck.envelope) {
                    // 用通过验签的健康备槽自动修复被破坏的主槽
                    this._inner.setItem(key, backupRaw);
                    this.reportFailure({
                        key,
                        slot: "primary",
                        reason,
                        recoveredFromBackup: true
                    });
                    return backupCheck.envelope.val;
                }
                this.reportFailure({
                    key,
                    slot: "backup",
                    reason: backupCheck.failureReason ?? "corrupted_envelope",
                    recoveredFromBackup: false
                });
            }
        }

        this.reportFailure({
            key,
            slot: "primary",
            reason,
            recoveredFromBackup: false
        });

        if (this._throwOnUnrecoverable) {
            throw new FlFrameworkException(
                `[ResilientStorageBackend] Unrecoverable storage integrity failure (${reason}) on key "${key}".`
            );
        }
        return null;
    }

    /**
     * 将值封装为绑定键名的签名信封写入主槽，并在覆盖前把已验证通过的旧主槽自动轮换至备份槽。
     * @param key 完整后端键。
     * @param value 待保存业务字符串值。
     */
    public setItem(key: string, value: string): void {
        const backupKey = `${key}${this._backupSuffix}`;
        let nextSeq = 1;

        const existingPrimary = this._inner.getItem(key);
        if (existingPrimary !== null) {
            const verified = this.verifyRawEnvelope(key, existingPrimary);
            if (verified.ok && verified.envelope) {
                nextSeq = verified.envelope.seq + 1;
                if (this._enableBackup) {
                    this._inner.setItem(backupKey, existingPrimary);
                }
            }
        }

        const packed = this.packEnvelope(key, String(value), nextSeq);
        this._inner.setItem(key, packed);
        // 首次写入无历史主槽时，同步初始化备份槽以抵御首次运行后的主槽丢失
        if (this._enableBackup && nextSeq === 1 && this._inner.getItem(backupKey) === null) {
            this._inner.setItem(backupKey, packed);
        }
    }

    /**
     * 同时删除主槽与关联的备份槽。
     * @param key 完整后端键。
     */
    public removeItem(key: string): void {
        this._inner.removeItem(key);
        if (this._enableBackup) {
            this._inner.removeItem(`${key}${this._backupSuffix}`);
        }
    }

    /**
     * 清空底层存储后端。
     */
    public clear(): void {
        this._inner.clear?.();
    }

    /**
     * 枚举全部逻辑存储键（自动过滤并归并备份槽后缀，确保 `StorageModule.clearScope` 完整清理主备双槽）。
     * @returns 去重后的逻辑键名数组。
     */
    public getAllKeys(): string[] {
        if (!this._inner.getAllKeys) {
            return [];
        }
        const rawKeys = this._inner.getAllKeys();
        const logicalSet = new Set<string>();
        for (let i = 0; i < rawKeys.length; i++) {
            const rawKey = rawKeys[i];
            if (this._enableBackup && rawKey.endsWith(this._backupSuffix)) {
                const baseKey = rawKey.slice(0, -this._backupSuffix.length);
                if (baseKey) {
                    logicalSet.add(baseKey);
                }
            } else {
                logicalSet.add(rawKey);
            }
        }
        return Array.from(logicalSet);
    }

    private packEnvelope(key: string, val: string, seq: number): string {
        const ts = this._now();
        const sig = this.computeSignature(key, seq, ts, val);
        const envelope: SignedStorageEnvelope = {
            __fls: ENVELOPE_VERSION,
            seq,
            ts,
            sig,
            val
        };
        return JSON.stringify(envelope);
    }

    private verifyRawEnvelope(key: string, raw: string): VerifiedEnvelopeResult {
        if (!raw.startsWith(ENVELOPE_PREFIX)) {
            return {
                ok: false,
                failureReason: "corrupted_envelope",
                isPlaintext: true
            };
        }

        let parsed: SignedStorageEnvelope;
        try {
            parsed = JSON.parse(raw) as SignedStorageEnvelope;
        } catch {
            return {
                ok: false,
                failureReason: "corrupted_envelope"
            };
        }

        if (
            !parsed
            || parsed.__fls !== ENVELOPE_VERSION
            || typeof parsed.seq !== "number"
            || typeof parsed.ts !== "number"
            || typeof parsed.sig !== "string"
            || typeof parsed.val !== "string"
        ) {
            return {
                ok: false,
                failureReason: "corrupted_envelope"
            };
        }

        const expectedSig = this.computeSignature(key, parsed.seq, parsed.ts, parsed.val);
        if (!timingSafeHexEqual(parsed.sig, expectedSig)) {
            return {
                ok: false,
                failureReason: "signature_mismatch"
            };
        }

        return {
            ok: true,
            envelope: parsed
        };
    }

    private computeSignature(key: string, seq: number, ts: number, val: string): string {
        const message = `${key}\u0000${seq}\u0000${ts}\u0000${val}`;
        if (this._secretBytes) {
            return computeStorageHmacSha256Hex(this._secretBytes, message);
        }
        return computeStorageSha256Hex(message);
    }

    private reportFailure(event: StorageIntegrityFailureEvent): void {
        FLLogger.warn(
            `[framework][storage] Integrity failure on "${event.key}" (slot=${event.slot}, reason=${event.reason}, recovered=${event.recoveredFromBackup}).`
        );
        this._onIntegrityFailure?.(event);
    }
}
