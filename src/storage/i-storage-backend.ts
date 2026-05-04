/**
 * 键值存储后端接口。
 */
export interface IStorageBackend {
    /**
     * 读取字符串值。
     * @param key 完整后端键。
     * @returns 字符串值；不存在时返回 null。
     */
    getItem(key: string): string | null;

    /**
     * 写入字符串值。
     * @param key 完整后端键。
     * @param value 字符串值。
     */
    setItem(key: string, value: string): void;

    /**
     * 删除字符串值。
     * @param key 完整后端键。
     */
    removeItem(key: string): void;

    /**
     * 清空后端。仅在调用方明确需要清空整个后端时使用。
     */
    clear?(): void;

    /**
     * 枚举全部后端键。用于按命名空间或层级批量清理。
     * @returns 完整后端键列表。
     */
    getAllKeys?(): string[];
}

/**
 * 类 localStorage 存储对象。
 */
export interface StorageLike {
    /** 存储项数量。 */
    readonly length?: number;

    /**
     * 按索引读取键。
     * @param index 键索引。
     * @returns 键名；不存在时返回 null。
     */
    key?(index: number): string | null;

    /**
     * 读取字符串值。
     * @param key 完整后端键。
     * @returns 字符串值；不存在时返回 null。
     */
    getItem(key: string): string | null;

    /**
     * 写入字符串值。
     * @param key 完整后端键。
     * @param value 字符串值。
     */
    setItem(key: string, value: string): void;

    /**
     * 删除字符串值。
     * @param key 完整后端键。
     */
    removeItem(key: string): void;

    /**
     * 清空全部存储项。
     */
    clear?(): void;
}
