import * as protobuf from "protobufjs/light";

type AnyRecord = Record<string, any>;

type PreparedFieldMeta = {
    readonly field: protobuf.Field;
    readonly name: string;
    readonly id: number;
    readonly type: string;
    readonly wireType: number | undefined;
    readonly packedWireType: number | undefined;
    readonly isEnum: boolean;
    readonly enumType: protobuf.Enum | null;
    readonly messageType: protobuf.Type | null;
    readonly repeated: boolean;
    readonly packed: boolean;
    readonly map: boolean;
    readonly keyType: string;
    readonly mapKeyWireType: number;
    readonly delimited: boolean;
    readonly optional: boolean;
    readonly required: boolean;
    readonly long: boolean;
    readonly bytes: boolean;
    readonly typeDefault: any;
    readonly partOfName: string | null;
    readonly tagWire: number;
    readonly tagLengthDelimited: number;
    readonly tagGroupStart: number;
    readonly tagGroupEnd: number;
    readonly writeVal: ((this: protobuf.Writer, v: any) => protobuf.Writer) | undefined;
    readonly readVal: ((this: protobuf.Reader) => any) | undefined;
    readonly writeKey: (this: protobuf.Writer, v: any) => protobuf.Writer;
    readonly readKey: (this: protobuf.Reader) => any;
    readonly isLongMapKey: boolean;
    readonly keyDefault: any;
    readonly valDefault: any;
}

const REFLECTION_PATCHED_FLAG = "__flReflectionSetupInstalled";

/**
 * 为 `protobufjs/light` 安装零 `Function()` / 零 `eval()` 的纯闭包反射编解码内核。
 * 完全对齐 `protobufjs` 标准 wire 协议（标量、64 位 Long、Enum、嵌套消息、repeated packed/unpacked、map、oneof、required 校验与 wrappers），
 * 确保微信/抖音小游戏平台运行与代码安全提审 100% 通过。
 * @param pb `protobufjs` 命名空间对象。
 */
export function installProtobufReflectionRuntime(pb: typeof protobuf = protobuf): void {
    const TypeProto = pb.Type?.prototype as (protobuf.Type & { [REFLECTION_PATCHED_FLAG]?: boolean }) | undefined;
    if (!TypeProto || TypeProto[REFLECTION_PATCHED_FLAG]) {
        return;
    }

    const { Writer, Reader, Enum, types, util, wrappers } = pb as unknown as {
        Writer: typeof protobuf.Writer;
        Reader: typeof protobuf.Reader;
        Enum: typeof protobuf.Enum;
        types: typeof protobuf.types;
        util: typeof protobuf.util & {
            compareFieldsById(a: protobuf.Field, b: protobuf.Field): number;
            ProtocolError: new (message: string, properties?: Record<string, unknown>) => Error;
            LongBits: new (low: number, high: number) => {
                toNumber(unsigned?: boolean): number;
                toLong(unsigned?: boolean): any;
            };
            longToHash(value: any): string;
            isInteger(value: unknown): boolean;
            isString(value: unknown): boolean;
            isObject(value: unknown): boolean;
            key32Re: RegExp;
            key64Re: RegExp;
            key2Re: RegExp;
            emptyObject: Record<string, never>;
        };
        wrappers: Record<string, {
            fromObject?: (this: protobuf.Type, object: AnyRecord) => protobuf.Message;
            toObject?: (this: protobuf.Type, message: protobuf.Message, options?: protobuf.IConversionOptions) => AnyRecord;
        }>;
    };

    (pb.Type as unknown as {
        generateConstructor: (mtype: protobuf.Type) => {
            (): protobuf.Constructor<{}>;
            eof: () => protobuf.Constructor<{}>;
            str: () => string;
        };
    }).generateConstructor = function generateReflectionConstructor(mtype: protobuf.Type) {
        const buildCtor = (): protobuf.Constructor<{}> => {
            const mapFieldNames: string[] = [];
            const repeatedFieldNames: string[] = [];
            const fields = mtype.fieldsArray;
            for (let i = 0; i < fields.length; i++) {
                const field = fields[i];
                if (field.map) {
                    mapFieldNames.push(field.name);
                } else if (field.repeated) {
                    repeatedFieldNames.push(field.name);
                }
            }

            const hasMaps = mapFieldNames.length > 0;
            const hasRepeated = repeatedFieldNames.length > 0;
            const ReflectedMessage = (!hasMaps && !hasRepeated
                ? function (this: AnyRecord, properties?: AnyRecord): void {
                    if (properties) {
                        for (const key in properties) {
                            if (Object.prototype.hasOwnProperty.call(properties, key) && properties[key] != null) {
                                this[key] = properties[key];
                            }
                        }
                    }
                }
                : function (this: AnyRecord, properties?: AnyRecord): void {
                    if (hasMaps) {
                        for (let i = 0; i < mapFieldNames.length; i++) {
                            this[mapFieldNames[i]] = {};
                        }
                    }
                    if (hasRepeated) {
                        for (let i = 0; i < repeatedFieldNames.length; i++) {
                            this[repeatedFieldNames[i]] = [];
                        }
                    }
                    if (properties) {
                        for (const key in properties) {
                            if (Object.prototype.hasOwnProperty.call(properties, key) && properties[key] != null) {
                                this[key] = properties[key];
                            }
                        }
                    }
                }) as unknown as protobuf.Constructor<{}>;

            try {
                Object.defineProperty(ReflectedMessage, "name", { value: mtype.name, configurable: true });
            } catch {
                // Ignore environments where Function.name is non-configurable.
            }

            return ReflectedMessage;
        };

        const generator = (() => buildCtor()) as {
            (): protobuf.Constructor<{}>;
            eof: () => protobuf.Constructor<{}>;
            str: () => string;
        };
        generator.eof = buildCtor;
        generator.str = () => "";
        return generator;
    };

    TypeProto.setup = function setupReflection(this: protobuf.Type): protobuf.Type {
        const rawFields = this.fieldsArray;
        const sortedFields = rawFields.slice().sort(util.compareFieldsById);

        const writerProto = Writer.prototype as unknown as Record<string, (this: protobuf.Writer, v: any) => protobuf.Writer>;
        const readerProto = Reader.prototype as unknown as Record<string, (this: protobuf.Reader) => any>;
        const defaultsTable = types.defaults as Record<string, any>;
        const longTable = types.long as Record<string, number | undefined>;

        const prepareField = (rawField: protobuf.Field): PreparedFieldMeta => {
            const f = rawField.resolve();
            const isEnum = f.resolvedType instanceof Enum;
            const effectiveType = isEnum ? "int32" : f.type;
            const wireType = (types.basic as Record<string, number | undefined>)[effectiveType];
            const packedWireType = (types.packed as Record<string, number | undefined>)[effectiveType];
            const mapField = f as protobuf.Field & { keyType?: string };
            const keyType = mapField.keyType ?? "string";
            const mapKeyWire = (types.mapKey as Record<string, number | undefined>)[keyType] ?? 2;
            const rawKeyDefault = defaultsTable[keyType];
            const rawValDefault = defaultsTable[effectiveType];

            return {
                field: f,
                name: f.name,
                id: f.id,
                type: effectiveType,
                wireType,
                packedWireType,
                isEnum,
                enumType: isEnum ? (f.resolvedType as protobuf.Enum) : null,
                messageType: !isEnum && f.resolvedType ? (f.resolvedType as protobuf.Type) : null,
                repeated: Boolean(f.repeated),
                packed: Boolean(f.packed),
                map: Boolean(f.map),
                keyType,
                mapKeyWireType: mapKeyWire,
                delimited: Boolean((f as AnyRecord).delimited),
                optional: Boolean(f.optional),
                required: Boolean(f.required),
                long: Boolean(f.long),
                bytes: Boolean(f.bytes),
                typeDefault: f.typeDefault,
                partOfName: f.partOf ? f.partOf.name : null,
                tagWire: wireType !== undefined ? ((f.id << 3) | wireType) >>> 0 : 0,
                tagLengthDelimited: ((f.id << 3) | 2) >>> 0,
                tagGroupStart: ((f.id << 3) | 3) >>> 0,
                tagGroupEnd: ((f.id << 3) | 4) >>> 0,
                writeVal: wireType !== undefined ? writerProto[effectiveType] : undefined,
                readVal: wireType !== undefined ? readerProto[effectiveType] : undefined,
                writeKey: writerProto[keyType],
                readKey: readerProto[keyType],
                isLongMapKey: longTable[keyType] !== undefined,
                keyDefault: rawKeyDefault !== undefined ? rawKeyDefault : null,
                valDefault: rawValDefault !== undefined ? rawValDefault : null
            };
        };

        const orderedMeta = sortedFields.map(prepareField);
        const denseById: (PreparedFieldMeta | undefined)[] = new Array(257);
        const byIdMeta = new Map<number, PreparedFieldMeta>();
        const requiredMeta: PreparedFieldMeta[] = [];
        const repeatedTopMeta: PreparedFieldMeta[] = [];
        const mapTopMeta: PreparedFieldMeta[] = [];
        const normalTopMeta: PreparedFieldMeta[] = [];

        for (let i = 0; i < orderedMeta.length; i++) {
            const meta = orderedMeta[i];
            if (meta.id >= 0 && meta.id <= 256) {
                denseById[meta.id] = meta;
            } else {
                byIdMeta.set(meta.id, meta);
            }
            if (meta.required) {
                requiredMeta.push(meta);
            }
            if (!meta.partOfName) {
                if (meta.repeated) {
                    repeatedTopMeta.push(meta);
                } else if (meta.map) {
                    mapTopMeta.push(meta);
                } else {
                    normalTopMeta.push(meta);
                }
            }
        }

        const encodeNestedValue = (meta: PreparedFieldMeta, val: any, w: protobuf.Writer): void => {
            const childType = meta.messageType!;
            if (meta.delimited) {
                childType.encode(val, w.uint32(meta.tagGroupStart)).uint32(meta.tagGroupEnd);
            } else {
                childType.encode(val, w.uint32(meta.tagLengthDelimited).fork()).ldelim();
            }
        };

        this.encode = function encodeMessage(this: protobuf.Type, message: AnyRecord, writer?: protobuf.Writer): protobuf.Writer {
            const w = writer || Writer.create();
            const m = message || {};

            for (let i = 0; i < orderedMeta.length; i++) {
                const meta = orderedMeta[i];
                const val = m[meta.name];

                if (meta.map) {
                    if (val != null && Object.prototype.hasOwnProperty.call(m, meta.name)) {
                        const keys = Object.keys(val);
                        const keyTag = (8 | meta.mapKeyWireType) >>> 0;
                        const writeKeyFn = meta.writeKey;
                        const writeValFn = meta.writeVal;
                        const mapValTag = meta.wireType !== undefined ? ((16 | meta.wireType) >>> 0) : 0;
                        for (let k = 0; k < keys.length; k++) {
                            const mapKey = keys[k];
                            const mapVal = val[mapKey];
                            w.uint32(meta.tagLengthDelimited).fork().uint32(keyTag);
                            writeKeyFn.call(w, mapKey);
                            if (writeValFn === undefined) {
                                meta.messageType!.encode(mapVal, w.uint32(18).fork()).ldelim().ldelim();
                            } else {
                                w.uint32(mapValTag);
                                writeValFn.call(w, mapVal);
                                w.ldelim();
                            }
                        }
                    }
                } else if (meta.repeated) {
                    if (val != null && val.length) {
                        const writeValFn = meta.writeVal;
                        if (meta.packed && meta.packedWireType !== undefined && writeValFn !== undefined) {
                            w.uint32(meta.tagLengthDelimited).fork();
                            for (let j = 0; j < val.length; j++) {
                                writeValFn.call(w, val[j]);
                            }
                            w.ldelim();
                        } else if (writeValFn === undefined) {
                            for (let j = 0; j < val.length; j++) {
                                encodeNestedValue(meta, val[j], w);
                            }
                        } else {
                            for (let j = 0; j < val.length; j++) {
                                w.uint32(meta.tagWire);
                                writeValFn.call(w, val[j]);
                            }
                        }
                    }
                } else {
                    if (meta.optional && !(val != null && Object.prototype.hasOwnProperty.call(m, meta.name))) {
                        continue;
                    }
                    if (meta.writeVal === undefined) {
                        encodeNestedValue(meta, val, w);
                    } else {
                        w.uint32(meta.tagWire);
                        meta.writeVal.call(w, val);
                    }
                }
            }

            return w;
        };

        this.decode = function decodeMessage(
            this: protobuf.Type,
            reader: protobuf.Reader | Uint8Array,
            length?: number,
            endGroupTag?: number
        ): protobuf.Message {
            const r = reader instanceof Reader ? reader : Reader.create(reader);
            const endPos = length === undefined ? r.len : r.pos + length;
            const m = new (this.ctor as new () => AnyRecord)();

            while (r.pos < endPos) {
                const tag = r.uint32();
                if (endGroupTag !== undefined && tag === endGroupTag) {
                    break;
                }
                const fieldId = tag >>> 3;
                const wire = tag & 7;
                const meta = fieldId <= 256 ? denseById[fieldId] : byIdMeta.get(fieldId);

                if (!meta) {
                    r.skipType(wire);
                    continue;
                }

                if (meta.map) {
                    if (m[meta.name] === util.emptyObject || !m[meta.name]) {
                        m[meta.name] = {};
                    }
                    const mapEnd = r.uint32() + r.pos;
                    let mapKey: any = meta.keyDefault;
                    let mapValue: any = meta.valDefault;

                    while (r.pos < mapEnd) {
                        const tag2 = r.uint32();
                        switch (tag2 >>> 3) {
                            case 1:
                                mapKey = meta.readKey.call(r);
                                break;
                            case 2:
                                mapValue = meta.readVal === undefined
                                    ? meta.messageType!.decode(r, r.uint32())
                                    : meta.readVal.call(r);
                                break;
                            default:
                                r.skipType(tag2 & 7);
                                break;
                        }
                    }

                    const normalizedKey = meta.isLongMapKey && typeof mapKey === "object" && mapKey !== null
                        ? util.longToHash(mapKey)
                        : mapKey;
                    m[meta.name][normalizedKey] = mapValue;
                } else if (meta.repeated) {
                    let targetArr = m[meta.name] as any[];
                    if (!Array.isArray(targetArr)) {
                        targetArr = [];
                        m[meta.name] = targetArr;
                    }
                    const readValFn = meta.readVal;
                    if (meta.packedWireType !== undefined && wire === 2 && readValFn !== undefined) {
                        const packedEnd = r.uint32() + r.pos;
                        while (r.pos < packedEnd) {
                            targetArr.push(readValFn.call(r));
                        }
                    } else if (readValFn === undefined) {
                        targetArr.push(
                            meta.delimited
                                ? (meta.messageType!.decode as any)(r, undefined, meta.tagGroupEnd)
                                : meta.messageType!.decode(r, r.uint32())
                        );
                    } else {
                        targetArr.push(readValFn.call(r));
                    }
                } else if (meta.readVal === undefined) {
                    m[meta.name] = meta.delimited
                        ? (meta.messageType!.decode as any)(r, undefined, meta.tagGroupEnd)
                        : meta.messageType!.decode(r, r.uint32());
                } else {
                    m[meta.name] = meta.readVal.call(r);
                }
            }

            for (let i = 0; i < requiredMeta.length; i++) {
                const req = requiredMeta[i];
                if (!Object.prototype.hasOwnProperty.call(m, req.name)) {
                    throw new util.ProtocolError(`missing required '${req.name}'`, { instance: m });
                }
            }

            return m as protobuf.Message;
        } as protobuf.Type["decode"];

        const convertSingleFromObject = (meta: PreparedFieldMeta, rawVal: any, isArrayItem: boolean): { hasValue: boolean; value: any } => {
            if (meta.isEnum && meta.enumType) {
                const enumValues = meta.enumType.values;
                if (typeof rawVal === "string" && Object.prototype.hasOwnProperty.call(enumValues, rawVal)) {
                    return { hasValue: true, value: enumValues[rawVal] };
                }
                if (typeof rawVal === "number") {
                    return { hasValue: true, value: rawVal };
                }
                if (isArrayItem) {
                    return { hasValue: true, value: meta.typeDefault };
                }
                return { hasValue: false, value: undefined };
            }

            if (meta.messageType) {
                if (typeof rawVal !== "object" || rawVal === null) {
                    throw TypeError(`${meta.field.fullName}: object expected`);
                }
                return { hasValue: true, value: meta.messageType.fromObject(rawVal) };
            }

            const isUnsigned = meta.field.type === "uint64" || meta.field.type === "fixed64";
            switch (meta.field.type) {
                case "double":
                case "float":
                    return { hasValue: true, value: Number(rawVal) };
                case "uint32":
                case "fixed32":
                    return { hasValue: true, value: rawVal >>> 0 };
                case "int32":
                case "sint32":
                case "sfixed32":
                    return { hasValue: true, value: rawVal | 0 };
                case "uint64":
                case "int64":
                case "sint64":
                case "fixed64":
                case "sfixed64": {
                    if (util.Long) {
                        const longVal = (util.Long as any).fromValue(rawVal);
                        longVal.unsigned = isUnsigned;
                        return { hasValue: true, value: longVal };
                    }
                    if (typeof rawVal === "string") {
                        return { hasValue: true, value: parseInt(rawVal, 10) };
                    }
                    if (typeof rawVal === "number") {
                        return { hasValue: true, value: rawVal };
                    }
                    if (typeof rawVal === "object" && rawVal !== null) {
                        return { hasValue: true, value: new util.LongBits(rawVal.low >>> 0, rawVal.high >>> 0).toNumber(isUnsigned) };
                    }
                    return { hasValue: true, value: rawVal };
                }
                case "bytes": {
                    if (typeof rawVal === "string") {
                        const buf = util.newBuffer(util.base64.length(rawVal));
                        util.base64.decode(rawVal, buf, 0);
                        return { hasValue: true, value: buf };
                    }
                    if (rawVal && rawVal.length >= 0) {
                        return { hasValue: true, value: rawVal };
                    }
                    return { hasValue: false, value: undefined };
                }
                case "string":
                    return { hasValue: true, value: String(rawVal) };
                case "bool":
                    return { hasValue: true, value: Boolean(rawVal) };
                default:
                    return { hasValue: true, value: rawVal };
            }
        };

        this.fromObject = function fromPlainObject(this: protobuf.Type, object: AnyRecord): protobuf.Message {
            if (object instanceof (this.ctor as any)) {
                return object as protobuf.Message;
            }
            const m = new (this.ctor as new () => AnyRecord)();
            if (!object || orderedMeta.length === 0) {
                return m as protobuf.Message;
            }

            for (let i = 0; i < orderedMeta.length; i++) {
                const meta = orderedMeta[i];
                const rawProp = object[meta.name];

                if (meta.map) {
                    if (rawProp) {
                        if (typeof rawProp !== "object") {
                            throw TypeError(`${meta.field.fullName}: object expected`);
                        }
                        const mapOut: AnyRecord = {};
                        const keys = Object.keys(rawProp);
                        for (let k = 0; k < keys.length; k++) {
                            const key = keys[k];
                            const converted = convertSingleFromObject(meta, rawProp[key], false);
                            if (converted.hasValue) {
                                mapOut[key] = converted.value;
                            }
                        }
                        m[meta.name] = mapOut;
                    }
                } else if (meta.repeated) {
                    if (rawProp) {
                        if (!Array.isArray(rawProp)) {
                            throw TypeError(`${meta.field.fullName}: array expected`);
                        }
                        const arrOut: any[] = [];
                        for (let j = 0; j < rawProp.length; j++) {
                            const converted = convertSingleFromObject(meta, rawProp[j], true);
                            if (converted.hasValue) {
                                arrOut.push(converted.value);
                            }
                        }
                        m[meta.name] = arrOut;
                    }
                } else if (meta.isEnum || rawProp != null) {
                    const converted = convertSingleFromObject(meta, rawProp, false);
                    if (converted.hasValue) {
                        m[meta.name] = converted.value;
                    }
                }
            }

            return m as protobuf.Message;
        };

        const convertSingleToObject = (meta: PreparedFieldMeta, val: any, o: protobuf.IConversionOptions): any => {
            if (meta.isEnum && meta.enumType) {
                if (o.enums === String) {
                    const byId = meta.enumType.valuesById[val];
                    return byId === undefined ? val : byId;
                }
                return val;
            }
            if (meta.messageType) {
                return meta.messageType.toObject(val, o);
            }

            const isUnsigned = meta.field.type === "uint64" || meta.field.type === "fixed64";
            switch (meta.field.type) {
                case "double":
                case "float":
                    return o.json && !Number.isFinite(val) ? String(val) : val;
                case "uint64":
                case "int64":
                case "sint64":
                case "fixed64":
                case "sfixed64": {
                    if (typeof val === "number") {
                        return o.longs === String ? String(val) : val;
                    }
                    if (o.longs === String) {
                        return util.Long
                            ? util.Long.prototype.toString.call(val)
                            : String(new util.LongBits(val.low >>> 0, val.high >>> 0).toNumber(isUnsigned));
                    }
                    if (o.longs === Number) {
                        return new util.LongBits(val.low >>> 0, val.high >>> 0).toNumber(isUnsigned);
                    }
                    return val;
                }
                case "bytes":
                    if (o.bytes === String) {
                        return util.base64.encode(val, 0, val.length);
                    }
                    if (o.bytes === Array) {
                        return Array.prototype.slice.call(val);
                    }
                    return val;
                default:
                    return val;
            }
        };

        this.toObject = function toPlainObject(this: protobuf.Type, message: protobuf.Message, options?: protobuf.IConversionOptions): AnyRecord {
            if (orderedMeta.length === 0) {
                return {};
            }
            const o = options || {};
            const m = (message || {}) as AnyRecord;
            const d: AnyRecord = {};

            if (o.arrays || o.defaults) {
                for (let i = 0; i < repeatedTopMeta.length; i++) {
                    d[repeatedTopMeta[i].name] = [];
                }
            }

            if (o.objects || o.defaults) {
                for (let i = 0; i < mapTopMeta.length; i++) {
                    d[mapTopMeta[i].name] = {};
                }
            }

            if (o.defaults) {
                for (let i = 0; i < normalTopMeta.length; i++) {
                    const meta = normalTopMeta[i];
                    if (meta.isEnum && meta.enumType) {
                        d[meta.name] = o.enums === String ? meta.enumType.valuesById[meta.typeDefault] : meta.typeDefault;
                    } else if (meta.long) {
                        if (util.Long && meta.typeDefault && typeof meta.typeDefault === "object") {
                            const n = new util.Long(meta.typeDefault.low, meta.typeDefault.high, meta.typeDefault.unsigned) as any;
                            d[meta.name] = o.longs === String
                                ? n.toString()
                                : o.longs === Number
                                    ? (typeof n.toNumber === "function" ? n.toNumber() : new util.LongBits(n.low >>> 0, n.high >>> 0).toNumber(Boolean(n.unsigned)))
                                    : n;
                        } else if (meta.typeDefault != null) {
                            d[meta.name] = o.longs === String ? String(meta.typeDefault) : Number(meta.typeDefault);
                        } else {
                            d[meta.name] = o.longs === String ? "0" : 0;
                        }
                    } else if (meta.bytes) {
                        const rawBytes = meta.typeDefault || [];
                        if (o.bytes === String) {
                            d[meta.name] = util.base64.encode(rawBytes, 0, rawBytes.length);
                        } else {
                            const cloned = Array.prototype.slice.call(rawBytes);
                            d[meta.name] = o.bytes === Array ? cloned : util.newBuffer(cloned);
                        }
                    } else {
                        d[meta.name] = meta.typeDefault;
                    }
                }
            }

            for (let i = 0; i < orderedMeta.length; i++) {
                const meta = orderedMeta[i];
                const val = m[meta.name];

                if (meta.map) {
                    const keys = val ? Object.keys(val) : null;
                    if (keys && keys.length > 0) {
                        const mapOut: AnyRecord = {};
                        for (let k = 0; k < keys.length; k++) {
                            const key = keys[k];
                            mapOut[key] = convertSingleToObject(meta, val[key], o);
                        }
                        d[meta.name] = mapOut;
                    }
                } else if (meta.repeated) {
                    if (val && val.length > 0) {
                        const arrOut: any[] = [];
                        for (let j = 0; j < val.length; j++) {
                            arrOut.push(convertSingleToObject(meta, val[j], o));
                        }
                        d[meta.name] = arrOut;
                    }
                } else if (val != null && Object.prototype.hasOwnProperty.call(m, meta.name)) {
                    d[meta.name] = convertSingleToObject(meta, val, o);
                    if (meta.partOfName && o.oneofs) {
                        d[meta.partOfName] = meta.name;
                    }
                }
            }

            return d;
        };

        const formatInvalid = (meta: PreparedFieldMeta, expected: string): string => {
            const suffix = meta.repeated && expected !== "array"
                ? "[]"
                : meta.map && expected !== "object"
                    ? `{k:${meta.keyType}}`
                    : "";
            return `${meta.name}: ${expected}${suffix} expected`;
        };

        const verifyKey = (meta: PreparedFieldMeta, key: string): string | null => {
            switch (meta.keyType) {
                case "int32":
                case "uint32":
                case "sint32":
                case "fixed32":
                case "sfixed32":
                    return util.key32Re.test(key) ? null : formatInvalid(meta, "integer key");
                case "int64":
                case "uint64":
                case "sint64":
                case "fixed64":
                case "sfixed64":
                    return util.key64Re.test(key) ? null : formatInvalid(meta, "integer|Long key");
                case "bool":
                    return util.key2Re.test(key) ? null : formatInvalid(meta, "boolean key");
                default:
                    return null;
            }
        };

        const verifySingleValue = (meta: PreparedFieldMeta, val: any): string | null => {
            if (meta.isEnum && meta.enumType) {
                return meta.enumType.valuesById[val] !== undefined ? null : formatInvalid(meta, "enum value");
            }
            if (meta.messageType) {
                const nestedErr = meta.messageType.verify(val);
                return nestedErr ? `${meta.name}.${nestedErr}` : null;
            }

            switch (meta.field.type) {
                case "int32":
                case "uint32":
                case "sint32":
                case "fixed32":
                case "sfixed32":
                    return util.isInteger(val) ? null : formatInvalid(meta, "integer");
                case "int64":
                case "uint64":
                case "sint64":
                case "fixed64":
                case "sfixed64":
                    return util.isInteger(val) || Boolean(val && util.isInteger(val.low) && util.isInteger(val.high))
                        ? null
                        : formatInvalid(meta, "integer|Long");
                case "float":
                case "double":
                    return typeof val === "number" ? null : formatInvalid(meta, "number");
                case "bool":
                    return typeof val === "boolean" ? null : formatInvalid(meta, "boolean");
                case "string":
                    return util.isString(val) ? null : formatInvalid(meta, "string");
                case "bytes":
                    return Boolean((val && typeof val.length === "number") || util.isString(val))
                        ? null
                        : formatInvalid(meta, "buffer");
                default:
                    return null;
            }
        };

        this.verify = function verifyMessage(message: AnyRecord): string | null {
            if (typeof message !== "object" || message === null) {
                return "object expected";
            }
            const seenOneof: Record<string, number> = {};

            for (let i = 0; i < orderedMeta.length; i++) {
                const meta = orderedMeta[i];
                const val = message[meta.name];

                if (meta.optional && !(val != null && Object.prototype.hasOwnProperty.call(message, meta.name))) {
                    continue;
                }

                if (meta.map) {
                    if (!util.isObject(val)) {
                        return formatInvalid(meta, "object");
                    }
                    const keys = Object.keys(val);
                    for (let k = 0; k < keys.length; k++) {
                        const keyErr = verifyKey(meta, keys[k]);
                        if (keyErr) {
                            return keyErr;
                        }
                        const valErr = verifySingleValue(meta, val[keys[k]]);
                        if (valErr) {
                            return valErr;
                        }
                    }
                } else if (meta.repeated) {
                    if (!Array.isArray(val)) {
                        return formatInvalid(meta, "array");
                    }
                    for (let j = 0; j < val.length; j++) {
                        const itemErr = verifySingleValue(meta, val[j]);
                        if (itemErr) {
                            return itemErr;
                        }
                    }
                } else {
                    if (meta.partOfName) {
                        if (seenOneof[meta.partOfName] === 1) {
                            return `${meta.partOfName}: multiple values`;
                        }
                        seenOneof[meta.partOfName] = 1;
                    }
                    const singleErr = verifySingleValue(meta, val);
                    if (singleErr) {
                        return singleErr;
                    }
                }
            }

            return null;
        };

        const wrapper = wrappers?.[this.fullName];
        if (wrapper) {
            const originalThis = Object.create(this);
            if (wrapper.fromObject) {
                originalThis.fromObject = this.fromObject;
                this.fromObject = wrapper.fromObject.bind(originalThis);
            }
            if (wrapper.toObject) {
                originalThis.toObject = this.toObject;
                this.toObject = wrapper.toObject.bind(originalThis);
            }
        }

        return this;
    };

    TypeProto[REFLECTION_PATCHED_FLAG] = true;
}

installProtobufReflectionRuntime(protobuf);
