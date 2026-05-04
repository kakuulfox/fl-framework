import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";

/**
 * 引导对象 key。
 */
export interface GuideKey {
    /** 运行时品牌字段，用于拒绝裸字符串和无关对象。 */
    readonly __guideKeyBrand: "GuideKey";

    /** 稳定调试与查找 id，格式为 namespace:path。 */
    readonly id: string;

    /** 项目或功能命名空间。 */
    readonly namespace: string;

    /** 命名空间内的点分路径。 */
    readonly path: string;

    /** 规范化后的路径分段。 */
    readonly segments: readonly string[];
}

/**
 * 引导树声明结构。
 */
export type GuideTreeSchema = {
    readonly [name: string]: GuideTreeSchema | null | true;
};

/**
 * 引导树对象。
 */
export type GuideTree<TSchema extends GuideTreeSchema> = GuideKey & {
    readonly [K in keyof TSchema]: TSchema[K] extends GuideTreeSchema ? GuideTree<TSchema[K]> : GuideKey;
};

const KEY_FIELDS = new Set(["__guideKeyBrand", "id", "namespace", "path", "segments"]);

/**
 * 创建单个引导 key。
 *
 * @param namespace 引导命名空间。
 * @param path 命名空间内路径。
 * @returns 引导 key 对象。
 */
export function defineGuideKey(namespace: string, path: string | readonly string[]): GuideKey {
    const normalizedNamespace = normalizeGuidePart(namespace, "Guide namespace is invalid.");
    const segments = typeof path === "string"
        ? normalizeGuidePath(path)
        : path.map((segment) => normalizeGuidePart(segment, "Guide key segment is invalid."));
    return createGuideKey(normalizedNamespace, segments);
}

/**
 * 创建声明式引导树。
 *
 * @param namespace 引导命名空间。
 * @param schema 引导树结构。
 * @returns 带对象 key 的引导树。
 */
export function defineGuideTree<TSchema extends GuideTreeSchema>(namespace: string, schema: TSchema): GuideTree<TSchema> {
    const normalizedNamespace = normalizeGuidePart(namespace, "Guide namespace is invalid.");
    return buildTreeNode(normalizedNamespace, [], schema) as GuideTree<TSchema>;
}

/**
 * 判断值是否为引导 key。
 *
 * @param value 待判断值。
 * @returns 是否为引导 key。
 */
export function isGuideKey(value: unknown): value is GuideKey {
    const probe = value as Partial<GuideKey> | null | undefined;
    return !!probe
        && typeof probe === "object"
        && probe.__guideKeyBrand === "GuideKey"
        && typeof probe.id === "string"
        && typeof probe.namespace === "string"
        && typeof probe.path === "string"
        && Array.isArray(probe.segments);
}

/**
 * 遍历引导树中的全部 key。
 *
 * @param root 引导树根节点。
 * @returns 引导 key 列表。
 */
export function collectGuideKeys(root: GuideKey): GuideKey[] {
    const result: GuideKey[] = [];
    const visited = new Set<string>();
    collectKeys(root, result, visited);
    return result;
}

/**
 * 构建引导 id。
 *
 * @param namespace 引导命名空间。
 * @param segments 路径分段。
 * @returns 稳定引导 id。
 */
export function buildGuideId(namespace: string, segments: readonly string[]): string {
    return segments.length > 0 ? `${namespace}:${segments.join(".")}` : namespace;
}

function buildTreeNode(namespace: string, segments: readonly string[], schema: GuideTreeSchema): GuideKey {
    const node = createGuideKey(namespace, segments, false);
    for (const childName of Object.keys(schema)) {
        validateTreePropertyName(childName);
        const childValue = schema[childName];
        const childSegments = segments.concat(normalizeGuidePart(childName, "Guide tree key is invalid."));
        Object.defineProperty(node, childName, {
            enumerable: true,
            value: childValue && typeof childValue === "object"
                ? buildTreeNode(namespace, childSegments, childValue)
                : createGuideKey(namespace, childSegments)
        });
    }
    return Object.freeze(node);
}

function createGuideKey(namespace: string, segments: readonly string[], freeze = true): GuideKey {
    const normalizedSegments = segments.map((segment) => normalizeGuidePart(segment, "Guide key segment is invalid."));
    const path = normalizedSegments.join(".");
    const key = {
        __guideKeyBrand: "GuideKey" as const,
        id: buildGuideId(namespace, normalizedSegments),
        namespace,
        path,
        segments: Object.freeze(normalizedSegments.slice())
    };
    return freeze ? Object.freeze(key) : key;
}

function collectKeys(key: GuideKey, result: GuideKey[], visited: Set<string>): void {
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
        if (isGuideKey(child)) {
            collectKeys(child, result, visited);
        }
    }
}

function normalizeGuidePath(path: string): string[] {
    const trimmed = path.trim();
    if (!trimmed) {
        return [];
    }
    return trimmed.split(".").map((part) => normalizeGuidePart(part, "Guide key path is invalid."));
}

function normalizeGuidePart(value: string | number, message: string): string {
    const text = String(value).trim();
    if (!text || text.includes(":") || text.includes(".")) {
        throw new FlFrameworkException(message);
    }
    return text;
}

function validateTreePropertyName(name: string): void {
    if (KEY_FIELDS.has(name)) {
        throw new FlFrameworkException(`Guide tree property ${name} is reserved.`);
    }
}
