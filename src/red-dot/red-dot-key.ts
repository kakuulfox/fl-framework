import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";

/**
 * 红点节点对象 key。
 */
export interface RedDotKey {
    /** 运行时品牌字段，用于拒绝裸字符串和无关对象。 */
    readonly __redDotKeyBrand: "RedDotKey";

    /** 稳定调试与查找 id，格式为 namespace:path。 */
    readonly id: string;

    /** 项目或功能命名空间。 */
    readonly namespace: string;

    /** 命名空间内的点分路径。 */
    readonly path: string;

    /** 规范化后的路径分段。 */
    readonly segments: readonly string[];
}

export type RedDotTreeSchema = {
    readonly [name: string]: RedDotTreeSchema | null | true;
};

export type RedDotTree<TSchema extends RedDotTreeSchema> = RedDotKey & {
    readonly [K in keyof TSchema]: TSchema[K] extends RedDotTreeSchema ? RedDotTree<TSchema[K]> : RedDotKey;
};

const KEY_FIELDS = new Set(["__redDotKeyBrand", "id", "namespace", "path", "segments"]);

export function defineRedDotKey(namespace: string, path: string | readonly string[]): RedDotKey {
    const normalizedNamespace = normalizeRedDotPart(namespace, "RedDot namespace is invalid.");
    const segments = typeof path === "string"
        ? normalizeRedDotPath(path)
        : path.map((segment) => normalizeRedDotPart(segment, "RedDot key segment is invalid."));
    return createRedDotKey(normalizedNamespace, segments);
}

export function defineRedDotTree<TSchema extends RedDotTreeSchema>(namespace: string, schema: TSchema): RedDotTree<TSchema> {
    const normalizedNamespace = normalizeRedDotPart(namespace, "RedDot namespace is invalid.");
    return buildTreeNode(normalizedNamespace, [], schema) as RedDotTree<TSchema>;
}

export function isRedDotKey(value: unknown): value is RedDotKey {
    const probe = value as Partial<RedDotKey> | null | undefined;
    return !!probe
        && typeof probe === "object"
        && probe.__redDotKeyBrand === "RedDotKey"
        && typeof probe.id === "string"
        && typeof probe.namespace === "string"
        && typeof probe.path === "string"
        && Array.isArray(probe.segments);
}

export function collectRedDotKeys(root: RedDotKey): RedDotKey[] {
    const result: RedDotKey[] = [];
    const visited = new Set<string>();
    collectKeys(root, result, visited);
    return result;
}

export function getRedDotParentId(key: RedDotKey): string | null {
    if (key.segments.length <= 0) {
        return null;
    }
    return buildRedDotId(key.namespace, key.segments.slice(0, key.segments.length - 1));
}

export function getRedDotAncestorIds(key: RedDotKey): string[] {
    const result: string[] = [];
    for (let length = key.segments.length - 1; length >= 0; length--) {
        result.push(buildRedDotId(key.namespace, key.segments.slice(0, length)));
    }
    return result;
}

export function buildRedDotId(namespace: string, segments: readonly string[]): string {
    return segments.length > 0 ? `${namespace}:${segments.join(".")}` : namespace;
}

function buildTreeNode(namespace: string, segments: readonly string[], schema: RedDotTreeSchema): RedDotKey {
    const node = createRedDotKey(namespace, segments, false);
    for (const childName of Object.keys(schema)) {
        validateTreePropertyName(childName);
        const childValue = schema[childName];
        const childSegments = segments.concat(normalizeRedDotPart(childName, "RedDot tree key is invalid."));
        Object.defineProperty(node, childName, {
            enumerable: true,
            value: childValue && typeof childValue === "object"
                ? buildTreeNode(namespace, childSegments, childValue)
                : createRedDotKey(namespace, childSegments)
        });
    }
    return Object.freeze(node);
}

function createRedDotKey(namespace: string, segments: readonly string[], freeze = true): RedDotKey {
    const normalizedSegments = segments.map((segment) => normalizeRedDotPart(segment, "RedDot key segment is invalid."));
    const path = normalizedSegments.join(".");
    const key = {
        __redDotKeyBrand: "RedDotKey" as const,
        id: buildRedDotId(namespace, normalizedSegments),
        namespace,
        path,
        segments: Object.freeze(normalizedSegments.slice())
    };
    return freeze ? Object.freeze(key) : key;
}

function collectKeys(key: RedDotKey, result: RedDotKey[], visited: Set<string>): void {
    if (visited.has(key.id)) {
        return;
    }
    visited.add(key.id);
    result.push(key);

    for (const propertyName of Object.keys(key)) {
        if (KEY_FIELDS.has(propertyName)) {
            continue;
        }
        const child = (key as unknown as Record<string, unknown>)[propertyName];
        if (isRedDotKey(child)) {
            collectKeys(child, result, visited);
        }
    }
}

function normalizeRedDotPath(path: string): string[] {
    const trimmed = path.trim();
    if (!trimmed) {
        return [];
    }
    return trimmed.split(".").map((part) => normalizeRedDotPart(part, "RedDot key path is invalid."));
}

function normalizeRedDotPart(value: string | number, message: string): string {
    const text = String(value).trim();
    if (!text || text.includes(":") || text.includes(".")) {
        throw new FlFrameworkException(message);
    }
    return text;
}

function validateTreePropertyName(name: string): void {
    if (KEY_FIELDS.has(name)) {
        throw new FlFrameworkException(`RedDot tree property ${name} is reserved.`);
    }
}
