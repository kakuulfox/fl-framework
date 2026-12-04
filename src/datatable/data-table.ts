import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import {
    DataTableIndexKey,
    DataTablePayload,
    DataTablePrimaryKey,
    DataTableReloadEvent,
    DataTableReloadListener,
    DataTableRowEnvelope,
    DataTableSchema,
    IDataTable
} from "./datatable-types";

const EMPTY_FROZEN_ARRAY: readonly never[] = Object.freeze([]);

/**
 * 解析配置表输入载荷，统一归一化为行数组与版本号。
 * @param tableName 配置表名称（用于错误定位）。
 * @param payload 输入载荷（行数组、带版本包装或 JSON 文本）。
 * @param versionOverride 可选显式覆盖版本号。
 * @returns 归一化后的行数组与版本号。
 */
export function normalizeDataTablePayload<TRow extends object>(
    tableName: string,
    payload: DataTablePayload<TRow>,
    versionOverride?: string
): { readonly rows: readonly TRow[]; readonly version: string } {
    let parsed: readonly TRow[] | DataTableRowEnvelope<TRow>;
    if (typeof payload === "string") {
        try {
            parsed = JSON.parse(payload) as readonly TRow[] | DataTableRowEnvelope<TRow>;
        } catch (error) {
            throw new FlFrameworkException(
                `[DataTable:${tableName}] Invalid JSON payload: ${error instanceof Error ? error.message : String(error)}`
            );
        }
    } else {
        parsed = payload;
    }

    if (Array.isArray(parsed)) {
        return {
            rows: parsed,
            version: versionOverride ?? "1"
        };
    }

    if (parsed && typeof parsed === "object" && Array.isArray((parsed as DataTableRowEnvelope<TRow>).rows)) {
        const envelope = parsed as DataTableRowEnvelope<TRow>;
        return {
            rows: envelope.rows,
            version: versionOverride ?? envelope.version ?? "1"
        };
    }

    throw new FlFrameworkException(`[DataTable:${tableName}] Payload must be an array of rows, { rows, version }, or JSON text.`);
}

/**
 * 构建后的配置表内部索引快照（用于原子切换）。
 */
export interface BuiltDataTableSnapshot<TRow extends object, TKey extends DataTablePrimaryKey> {
    /** 冻结后的紧凑行数组。 */
    readonly rows: readonly TRow[];
    /** 冻结后的主键数组。 */
    readonly keys: readonly TKey[];
    /** 主键 `O(1)` 哈希表。 */
    readonly primaryMap: Map<TKey, TRow>;
    /** 唯一二级索引映射表。 */
    readonly uniqueIndexes: Map<string, Map<DataTableIndexKey, TRow>>;
    /** 分组二级索引映射表。 */
    readonly groupIndexes: Map<string, Map<DataTableIndexKey, readonly TRow[]>>;
    /** 数据版本号。 */
    readonly version: string;
}

/**
 * 根据配置表 Schema 预构建完整索引快照（在提交到现网实例前执行，异常安全）。
 * @param schema 配置表结构定义。
 * @param payload 输入数据载荷。
 * @param versionOverride 可选版本号覆盖。
 * @returns 构建完成的不可变索引快照。
 */
export function buildDataTableSnapshot<TRow extends object, TKey extends DataTablePrimaryKey>(
    schema: DataTableSchema<TRow, TKey>,
    payload: DataTablePayload<TRow>,
    versionOverride?: string
): BuiltDataTableSnapshot<TRow, TKey> {
    if (!schema || !schema.name || !schema.name.trim()) {
        throw new FlFrameworkException("[DataTable] Schema name must be a non-empty string.");
    }

    const tableName = schema.name;
    const normalized = normalizeDataTablePayload(tableName, payload, versionOverride);
    const sourceRows = normalized.rows;
    const shouldFreeze = schema.freezeRows !== false;
    const allowDuplicatePk = schema.allowDuplicatePrimaryKey === true;
    const pkSpec = schema.primaryKey;
    const extractPrimaryKey: (row: TRow) => TKey = typeof pkSpec === "function"
        ? pkSpec
        : ((row: TRow) => (row as Record<PropertyKey, unknown>)[(pkSpec ?? "id") as PropertyKey] as TKey);

    const primaryMap = new Map<TKey, TRow>();
    const finalRows: TRow[] = [];
    const finalKeys: TKey[] = [];

    for (let i = 0; i < sourceRows.length; i++) {
        const rawRow = sourceRows[i];
        if (!rawRow || typeof rawRow !== "object") {
            throw new FlFrameworkException(`[DataTable:${tableName}] Row at index ${i} is not a valid object.`);
        }
        const key = extractPrimaryKey(rawRow);
        if (key === null || key === undefined || (typeof key !== "number" && typeof key !== "string") || (typeof key === "number" && !Number.isFinite(key))) {
            throw new FlFrameworkException(`[DataTable:${tableName}] Row at index ${i} has invalid primary key: ${String(key)}.`);
        }

        const row = shouldFreeze && !Object.isFrozen(rawRow) ? Object.freeze({ ...rawRow }) : rawRow;
        if (primaryMap.has(key)) {
            if (!allowDuplicatePk) {
                throw new FlFrameworkException(`[DataTable:${tableName}] Duplicate primary key "${String(key)}" at row index ${i}.`);
            }
            // 覆盖已有位置以保持紧凑数组与主键一一对应
            const existingIdx = finalKeys.indexOf(key);
            if (existingIdx >= 0) {
                finalRows[existingIdx] = row;
            }
        } else {
            finalKeys.push(key);
            finalRows.push(row);
        }
        primaryMap.set(key, row);
    }

    const uniqueIndexes = new Map<string, Map<DataTableIndexKey, TRow>>();
    if (schema.uniqueIndexes) {
        const uniqueDefs = schema.uniqueIndexes;
        for (const indexName in uniqueDefs) {
            if (!Object.prototype.hasOwnProperty.call(uniqueDefs, indexName)) {
                continue;
            }
            const selector = uniqueDefs[indexName];
            const indexMap = new Map<DataTableIndexKey, TRow>();
            for (let i = 0; i < finalRows.length; i++) {
                const row = finalRows[i];
                const idxKey = selector(row);
                if (idxKey === null || idxKey === undefined) {
                    continue;
                }
                if (indexMap.has(idxKey)) {
                    throw new FlFrameworkException(
                        `[DataTable:${tableName}] Duplicate unique index "${indexName}" key "${String(idxKey)}" at primary key "${String(finalKeys[i])}".`
                    );
                }
                indexMap.set(idxKey, row);
            }
            uniqueIndexes.set(indexName, indexMap);
        }
    }

    const groupIndexes = new Map<string, Map<DataTableIndexKey, readonly TRow[]>>();
    if (schema.groupIndexes) {
        const groupDefs = schema.groupIndexes;
        for (const indexName in groupDefs) {
            if (!Object.prototype.hasOwnProperty.call(groupDefs, indexName)) {
                continue;
            }
            const selector = groupDefs[indexName];
            const mutableBuckets = new Map<DataTableIndexKey, TRow[]>();
            for (let i = 0; i < finalRows.length; i++) {
                const row = finalRows[i];
                const rawKeys = selector(row);
                if (rawKeys === null || rawKeys === undefined) {
                    continue;
                }
                if (Array.isArray(rawKeys)) {
                    for (let k = 0; k < rawKeys.length; k++) {
                        const singleKey = rawKeys[k] as DataTableIndexKey;
                        if (singleKey === null || singleKey === undefined) {
                            continue;
                        }
                        let bucket = mutableBuckets.get(singleKey);
                        if (!bucket) {
                            bucket = [];
                            mutableBuckets.set(singleKey, bucket);
                        }
                        bucket.push(row);
                    }
                } else {
                    const singleKey = rawKeys as DataTableIndexKey;
                    let bucket = mutableBuckets.get(singleKey);
                    if (!bucket) {
                        bucket = [];
                        mutableBuckets.set(singleKey, bucket);
                    }
                    bucket.push(row);
                }
            }
            const frozenBuckets = new Map<DataTableIndexKey, readonly TRow[]>();
            for (const [bucketKey, bucketRows] of mutableBuckets) {
                frozenBuckets.set(bucketKey, Object.freeze(bucketRows));
            }
            groupIndexes.set(indexName, frozenBuckets);
        }
    }

    return {
        rows: Object.freeze(finalRows),
        keys: Object.freeze(finalKeys),
        primaryMap,
        uniqueIndexes,
        groupIndexes,
        version: normalized.version
    };
}

/**
 * 高性能强类型只读配置表实现（主键、唯一索引与分组索引均为严格 `O(1)`，顺序遍历与空分组未命中均为 `0 B/op`）。
 */
export class DataTable<TRow extends object, TKey extends DataTablePrimaryKey = number> implements IDataTable<TRow, TKey> {
    private readonly _schema: DataTableSchema<TRow, TKey>;
    private _rows: readonly TRow[];
    private _keys: readonly TKey[];
    private _primaryMap: Map<TKey, TRow>;
    private _uniqueIndexes: Map<string, Map<DataTableIndexKey, TRow>>;
    private _groupIndexes: Map<string, Map<DataTableIndexKey, readonly TRow[]>>;
    private _version: string;
    private _revision: number;
    private readonly _reloadListeners: Set<DataTableReloadListener<TRow, TKey>>;

    /**
     * 创建并初始化只读配置表。
     * @param schema 配置表结构定义。
     * @param payload 初始数据载荷或预构建快照。
     */
    public constructor(
        schema: DataTableSchema<TRow, TKey>,
        payload: DataTablePayload<TRow> | BuiltDataTableSnapshot<TRow, TKey>
    ) {
        this._schema = schema;
        const snapshot = isBuiltSnapshot<TRow, TKey>(payload)
            ? payload
            : buildDataTableSnapshot(schema, payload);
        this._rows = snapshot.rows;
        this._keys = snapshot.keys;
        this._primaryMap = snapshot.primaryMap;
        this._uniqueIndexes = snapshot.uniqueIndexes;
        this._groupIndexes = snapshot.groupIndexes;
        this._version = snapshot.version;
        this._revision = 1;
        this._reloadListeners = new Set();
    }

    /**
     * 配置表名称。
     * @returns 表名称字符串。
     */
    public get name(): string {
        return this._schema.name;
    }

    /**
     * 当前数据版本号。
     * @returns 版本号字符串。
     */
    public get version(): string {
        return this._version;
    }

    /**
     * 当前数据修订号。
     * @returns 递增修订号。
     */
    public get revision(): number {
        return this._revision;
    }

    /**
     * 当前配置表总行数。
     * @returns 行记录数量。
     */
    public get size(): number {
        return this._rows.length;
    }

    /**
     * 只读紧凑行数组。
     * @returns 冻结的行数组。
     */
    public get rows(): readonly TRow[] {
        return this._rows;
    }

    /**
     * 配置表结构定义。
     * @returns Schema 对象。
     */
    public get schema(): DataTableSchema<TRow, TKey> {
        return this._schema;
    }

    /**
     * 判断指定主键是否存在（`O(1)`）。
     * @param key 主键值。
     * @returns 存在时返回 `true`。
     */
    public has(key: TKey): boolean {
        return this._primaryMap.has(key);
    }

    /**
     * 按主键查询单行记录（`O(1)`）。
     * @param key 主键值。
     * @returns 命中时返回只读行对象，未命中返回 `undefined`。
     */
    public get(key: TKey): TRow | undefined {
        return this._primaryMap.get(key);
    }

    /**
     * 按主键查询单行记录；未命中时抛出异常（`O(1)`）。
     * @param key 主键值。
     * @returns 命中的只读行对象。
     */
    public getOrThrow(key: TKey): TRow {
        const row = this._primaryMap.get(key);
        if (row === undefined) {
            throw new FlFrameworkException(`[DataTable:${this._schema.name}] Row with key "${String(key)}" does not exist.`);
        }
        return row;
    }

    /**
     * 获取全部主键值列表。
     * @returns 只读主键数组。
     */
    public keys(): readonly TKey[] {
        return this._keys;
    }

    /**
     * 通过预声明的唯一二级索引查询单行记录（`O(1)`）。
     * @param indexName 唯一索引名称。
     * @param indexKey 索引键值。
     * @returns 命中行对象；未命中返回 `undefined`。
     */
    public getByUniqueIndex(indexName: string, indexKey: DataTableIndexKey): TRow | undefined {
        const indexMap = this._uniqueIndexes.get(indexName);
        if (!indexMap) {
            throw new FlFrameworkException(`[DataTable:${this._schema.name}] Unique index "${indexName}" is not defined.`);
        }
        return indexMap.get(indexKey);
    }

    /**
     * 通过预声明的分组二级索引查询匹配行集合（`O(1)`，未命中返回共享空冻结数组，零分配）。
     * @param indexName 分组索引名称。
     * @param indexKey 索引键值。
     * @returns 只读匹配行数组。
     */
    public getByGroupIndex(indexName: string, indexKey: DataTableIndexKey): readonly TRow[] {
        const indexMap = this._groupIndexes.get(indexName);
        if (!indexMap) {
            throw new FlFrameworkException(`[DataTable:${this._schema.name}] Group index "${indexName}" is not defined.`);
        }
        return indexMap.get(indexKey) ?? EMPTY_FROZEN_ARRAY;
    }

    /**
     * 顺序查找第一条满足条件的行记录。
     * @param predicate 匹配断言。
     * @returns 命中的首条行记录，未找到返回 `undefined`。
     */
    public find(predicate: (row: TRow, index: number) => boolean): TRow | undefined {
        const rows = this._rows;
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (predicate(row, i)) {
                return row;
            }
        }
        return undefined;
    }

    /**
     * 筛选所有满足条件的行记录（可传入 `outResults` 复用数组实现零临时分配）。
     * @param predicate 匹配断言。
     * @param outResults 可选复用输出数组。
     * @returns 匹配行数组。
     */
    public filter(predicate: (row: TRow, index: number) => boolean, outResults?: TRow[]): TRow[] {
        const target = outResults ?? [];
        if (outResults) {
            target.length = 0;
        }
        const rows = this._rows;
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (predicate(row, i)) {
                target.push(row);
            }
        }
        return target;
    }

    /**
     * 原子替换整张表的行数据并重建全部索引。
     * @param payload 新配置表数据载荷。
     * @param versionOverride 可选覆盖版本号。
     */
    public replaceRows(payload: DataTablePayload<TRow>, versionOverride?: string): void {
        const snapshot = buildDataTableSnapshot(this._schema, payload, versionOverride);
        this.commitSnapshot(snapshot);
    }

    /**
     * 提交已预构建并校验通过的内部快照（供 `DataTableModule.applyHotPatch` 事务调用）。
     * @internal
     * @param snapshot 预构建快照。
     */
    public commitSnapshot(snapshot: BuiltDataTableSnapshot<TRow, TKey>): void {
        this._rows = snapshot.rows;
        this._keys = snapshot.keys;
        this._primaryMap = snapshot.primaryMap;
        this._uniqueIndexes = snapshot.uniqueIndexes;
        this._groupIndexes = snapshot.groupIndexes;
        this._version = snapshot.version;
        this._revision++;

        if (this._reloadListeners.size > 0) {
            const event: DataTableReloadEvent<TRow, TKey> = {
                tableName: this._schema.name,
                version: this._version,
                revision: this._revision,
                rowCount: this._rows.length,
                table: this
            };
            for (const listener of Array.from(this._reloadListeners)) {
                listener(event);
            }
        }
    }

    /**
     * 监听当前配置表的热替换事件。
     * @param listener 监听回调。
     * @returns 幂等取消监听函数。
     */
    public onReload(listener: DataTableReloadListener<TRow, TKey>): () => void {
        this._reloadListeners.add(listener);
        let disposed = false;
        return () => {
            if (disposed) {
                return;
            }
            disposed = true;
            this._reloadListeners.delete(listener);
        };
    }

    /**
     * 清空热重载监听器（模块卸载时调用）。
     * @internal
     */
    public clearListeners(): void {
        this._reloadListeners.clear();
    }
}

function isBuiltSnapshot<TRow extends object, TKey extends DataTablePrimaryKey>(
    value: DataTablePayload<TRow> | BuiltDataTableSnapshot<TRow, TKey>
): value is BuiltDataTableSnapshot<TRow, TKey> {
    return (
        typeof value === "object"
        && value !== null
        && !Array.isArray(value)
        && "primaryMap" in value
        && (value as BuiltDataTableSnapshot<TRow, TKey>).primaryMap instanceof Map
    );
}
