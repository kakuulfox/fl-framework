/**
 * 配置表主键类型。
 */
export type DataTablePrimaryKey = string | number;

/**
 * 配置表二级索引键类型。
 */
export type DataTableIndexKey = string | number | boolean;

/**
 * 组合多个字段生成无碰撞二级索引键（使用 `\u001f` 单元分隔符拼接）。
 * @param parts 参与组合的字段值列表。
 * @returns 组合后的字符串索引键。
 */
export function composeDataTableKey(...parts: readonly DataTableIndexKey[]): string {
    if (parts.length === 0) {
        return "";
    }
    if (parts.length === 1) {
        return `${typeof parts[0]}:${String(parts[0])}`;
    }
    let out = `${typeof parts[0]}:${String(parts[0])}`;
    for (let i = 1; i < parts.length; i++) {
        const part = parts[i];
        out += `\u001f${typeof part}:${String(part)}`;
    }
    return out;
}

/**
 * 配置表跨表外键约束规则。
 */
export interface DataTableForeignKeyRule<TRow> {
    /** 规则名称（用于校验报告定位，默认取 `targetTable`）。 */
    readonly name?: string;
    /** 被引用的目标配置表名称。 */
    readonly targetTable: string;
    /** 从当前行提取一个或多个外键值。 */
    readonly selector: (row: TRow) => DataTablePrimaryKey | readonly DataTablePrimaryKey[] | null | undefined;
    /** 是否忽略 `null` 或 `undefined` 值（默认 `true`）。 */
    readonly allowNull?: boolean;
    /** 是否忽略 `0` 或空字符串 `""`（常用于配表中表示“未配置关联项”，默认 `true`）。 */
    readonly ignoreZeroOrEmpty?: boolean;
}

/**
 * 配置表行级校验上下文。
 */
export interface DataTableValidationContext {
    /** 当前校验的配置表名称。 */
    readonly tableName: string;

    /**
     * 获取已加载的关联配置表。
     * @param name 目标配置表名称。
     * @returns 配置表实例；未加载时返回 `undefined`。
     */
    getTable<
        TTargetRow extends object = Record<string, unknown>,
        TTargetKey extends DataTablePrimaryKey = DataTablePrimaryKey
    >(
        name: string
    ): IDataTable<TTargetRow, TTargetKey> | undefined;

    /**
     * 判断目标配置表是否存在指定主键记录。
     * @param tableName 目标配置表名称。
     * @param key 目标主键值。
     * @returns 存在时返回 `true`。
     */
    hasRow(tableName: string, key: DataTablePrimaryKey): boolean;
}

/**
 * 单条配置表完整性校验问题明细。
 */
export interface DataTableValidationIssue {
    /** 所属配置表名称。 */
    readonly tableName: string;
    /** 问题所在行的主键值。 */
    readonly rowKey: DataTablePrimaryKey;
    /** 触发问题的规则标识。 */
    readonly rule: string;
    /** 可读错误描述。 */
    readonly message: string;
    /** 外键校验关联的目标表名称（仅外键错误存在）。 */
    readonly targetTable?: string;
    /** 外键校验缺失的目标主键值（仅外键错误存在）。 */
    readonly missingKey?: DataTablePrimaryKey;
}

/**
 * 配置表完整性校验汇总报告。
 */
export interface DataTableValidationReport {
    /** 是否全部通过校验。 */
    readonly valid: boolean;
    /** 本次参与校验的配置表数量。 */
    readonly checkedTables: number;
    /** 本次参与校验的总行数。 */
    readonly checkedRows: number;
    /** 发现的全部校验问题列表。 */
    readonly issues: readonly DataTableValidationIssue[];
}

/**
 * 配置表结构与索引定义。
 */
export interface DataTableSchema<TRow extends object, TKey extends DataTablePrimaryKey = number> {
    /** 配置表全局唯一名称（例如 `"Item"`、`"Skill"`）。 */
    readonly name: string;
    /** 主键字段名或提取函数；省略时默认读取 `row.id`。 */
    readonly primaryKey?: keyof TRow | ((row: TRow) => TKey);
    /** 唯一二级索引定义集合（`indexName -> keySelector`），查询复杂度 `O(1)`。 */
    readonly uniqueIndexes?: Readonly<Record<string, (row: TRow) => DataTableIndexKey | null | undefined>>;
    /** 分组二级索引定义集合（`indexName -> keyOrKeysSelector`），支持一对多与多标签索引，查询复杂度 `O(1)`。 */
    readonly groupIndexes?: Readonly<
        Record<string, (row: TRow) => DataTableIndexKey | readonly DataTableIndexKey[] | null | undefined>
    >;
    /** 跨表外键完整性约束列表。 */
    readonly foreignKeys?: readonly DataTableForeignKeyRule<TRow>[];
    /** 自定义单行数据合法性校验器，返回错误消息字符串或字符串数组表示校验失败。 */
    readonly validateRow?: (
        row: TRow,
        context: DataTableValidationContext
    ) => string | readonly string[] | null | undefined | void;
    /** 是否在装载时浅冻结每行对象以防止业务侧运行期误改配表（默认 `true`）。 */
    readonly freezeRows?: boolean;
    /** 是否允许重复主键覆盖前值（默认 `false`，遇到重复主键立即抛出异常）。 */
    readonly allowDuplicatePrimaryKey?: boolean;
}

/**
 * 配置表数据包装结构（带可选数据版本号）。
 */
export interface DataTableRowEnvelope<TRow> {
    /** 行记录列表。 */
    readonly rows: readonly TRow[];
    /** 数据版本号或哈希标识。 */
    readonly version?: string;
}

/**
 * 配置表原始输入载荷（支持行数组、带版本号包装对象或 JSON 文本）。
 */
export type DataTablePayload<TRow> = readonly TRow[] | DataTableRowEnvelope<TRow> | string;

/**
 * 配置表按需异步/同步加载器函数。
 */
export type DataTableLoader<TRow> = (
    tableName: string
) => DataTablePayload<TRow> | Promise<DataTablePayload<TRow>>;

/**
 * 配置表热重载通知事件。
 */
export interface DataTableReloadEvent<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = DataTablePrimaryKey> {
    /** 配置表名称。 */
    readonly tableName: string;
    /** 最新数据版本号。 */
    readonly version: string;
    /** 递增修订号（每次热替换自增 1）。 */
    readonly revision: number;
    /** 最新总行数。 */
    readonly rowCount: number;
    /** 配置表实例引用。 */
    readonly table: IDataTable<TRow, TKey>;
}

/**
 * 配置表热重载监听回调。
 */
export type DataTableReloadListener<
    TRow extends object = Record<string, unknown>,
    TKey extends DataTablePrimaryKey = DataTablePrimaryKey
> = (event: DataTableReloadEvent<TRow, TKey>) => void;

/**
 * 热补丁批量更新选项。
 */
export interface DataTableHotPatchOptions {
    /** 提交热替换前是否先执行跨表外键与自定义规则预校验（默认 `true`，校验失败自动回退不污染现网表）。 */
    readonly validateBeforeCommit?: boolean;
    /** 默认数据版本号标签。 */
    readonly version?: string;
}

/**
 * 单张只读配置表公开接口。
 */
export interface IDataTable<TRow extends object, TKey extends DataTablePrimaryKey = number> {
    /** 配置表名称。 */
    readonly name: string;
    /** 当前数据版本号。 */
    readonly version: string;
    /** 当前数据修订号（初始为 `1`，每次 `replaceRows` 递增）。 */
    readonly revision: number;
    /** 当前配置表总行数。 */
    readonly size: number;
    /** 只读紧凑行数组（零分配顺序遍历）。 */
    readonly rows: readonly TRow[];
    /** 配置表结构定义。 */
    readonly schema: DataTableSchema<TRow, TKey>;

    /**
     * 判断指定主键是否存在（`O(1)`）。
     * @param key 主键值。
     * @returns 存在时返回 `true`。
     */
    has(key: TKey): boolean;

    /**
     * 按主键查询单行记录（`O(1)`）。
     * @param key 主键值。
     * @returns 命中时返回只读行对象，未命中返回 `undefined`。
     */
    get(key: TKey): TRow | undefined;

    /**
     * 按主键查询单行记录；未命中时立即抛出明确异常（`O(1)`）。
     * @param key 主键值。
     * @returns 命中的只读行对象。
     */
    getOrThrow(key: TKey): TRow;

    /**
     * 获取全部主键值列表。
     * @returns 只读主键数组。
     */
     keys(): readonly TKey[];

    /**
     * 通过预声明的唯一二级索引查询单行记录（`O(1)`）。
     * @param indexName 唯一索引名称。
     * @param indexKey 索引键值。
     * @returns 命中行对象；未命中返回 `undefined`。
     */
    getByUniqueIndex(indexName: string, indexKey: DataTableIndexKey): TRow | undefined;

    /**
     * 通过预声明的分组二级索引查询匹配行集合（`O(1)`，未命中返回共享冻结空数组，零临时对象分配）。
     * @param indexName 分组索引名称。
     * @param indexKey 索引键值。
     * @returns 只读匹配行数组。
     */
    getByGroupIndex(indexName: string, indexKey: DataTableIndexKey): readonly TRow[];

    /**
     * 顺序查找第一条满足条件的行记录。
     * @param predicate 匹配断言。
     * @returns 命中的首条行记录，未找到返回 `undefined`。
     */
    find(predicate: (row: TRow, index: number) => boolean): TRow | undefined;

    /**
     * 筛选所有满足条件的行记录（支持传入 `outResults` 复用输出数组实现零分配）。
     * @param predicate 匹配断言。
     * @param outResults 可选复用输出数组。
     * @returns 匹配行数组。
     */
    filter(predicate: (row: TRow, index: number) => boolean, outResults?: TRow[]): TRow[];

    /**
     * 原子替换整张表的行数据并重建全部索引（若构建索引失败，原表数据保持完好）。
     * @param payload 新配置表数据载荷。
     * @param versionOverride 可选覆盖版本号。
     */
    replaceRows(payload: DataTablePayload<TRow>, versionOverride?: string): void;

    /**
     * 监听当前配置表的热替换事件。
     * @param listener 监听回调。
     * @returns 幂等取消监听函数。
     */
    onReload(listener: DataTableReloadListener<TRow, TKey>): () => void;
}

/**
 * 配置表管理模块公开接口。
 */
export interface IDataTableModule {
    /** 当前已加载就绪的配置表数量。 */
    readonly loadedTableCount: number;
    /** 当前已注册（含懒加载未就绪）的配置表总数。 */
    readonly registeredTableCount: number;

    /**
     * 同步注册并立即装载一张配置表。
     * @param schema 配置表结构与索引定义。
     * @param payload 行数据载荷（数组、带版本包装或 JSON 文本）。
     * @returns 已装载就绪的配置表实例。
     */
    registerTable<TRow extends object, TKey extends DataTablePrimaryKey = number>(
        schema: DataTableSchema<TRow, TKey>,
        payload: DataTablePayload<TRow>
    ): IDataTable<TRow, TKey>;

    /**
     * 注册配置表懒加载/异步加载器（后续通过 `loadTableAsync` 或 `preloadTablesAsync` 触发装载）。
     * @param schema 配置表结构与索引定义。
     * @param loader 数据加载函数。
     */
    registerLoader<TRow extends object, TKey extends DataTablePrimaryKey = number>(
        schema: DataTableSchema<TRow, TKey>,
        loader: DataTableLoader<TRow>
    ): void;

    /**
     * 判断指定配置表是否已注册（已装载或已注册加载器）。
     * @param name 配置表名称。
     * @returns 已注册时返回 `true`。
     */
    hasTable(name: string): boolean;

    /**
     * 判断指定配置表是否已完成数据装载。
     * @param name 配置表名称。
     * @returns 已装载就绪时返回 `true`。
     */
    isTableLoaded(name: string): boolean;

    /**
     * 获取已装载的配置表实例。
     * @param name 配置表名称。
     * @returns 配置表实例；未装载时返回 `undefined`。
     */
    getTable<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(
        name: string
    ): IDataTable<TRow, TKey> | undefined;

    /**
     * 获取已装载的配置表实例；未装载时抛出明确异常。
     * @param name 配置表名称。
     * @returns 配置表实例。
     */
    getTableOrThrow<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(
        name: string
    ): IDataTable<TRow, TKey>;

    /**
     * 跨模块快捷查询指定配置表的单行记录（`O(1)`）。
     * @param tableName 配置表名称。
     * @param key 主键值。
     * @returns 命中行记录；表未加载或主键不存在时返回 `undefined`。
     */
    getRow<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(
        tableName: string,
        key: TKey
    ): TRow | undefined;

    /**
     * 跨模块快捷查询指定配置表的单行记录；未命中时抛出异常（`O(1)`）。
     * @param tableName 配置表名称。
     * @param key 主键值。
     * @returns 命中行记录。
     */
    getRowOrThrow<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(
        tableName: string,
        key: TKey
    ): TRow;

    /**
     * 异步加载指定配置表（并发重复调用自动复用同一个进行中的 Promise）。
     * @param name 配置表名称。
     * @param forceReload 是否强制重新执行加载器刷新表数据（默认 `false`）。
     * @returns 装载完成的配置表实例。
     */
    loadTableAsync<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(
        name: string,
        forceReload?: boolean
    ): Promise<IDataTable<TRow, TKey>>;

    /**
     * 批量并发预加载多张配置表（省略 `names` 时预加载全部已注册加载器但尚未就绪的配置表）。
     * @param names 待加载的配置表名称列表。
     * @returns 已装载的配置表数组。
     */
    preloadTablesAsync(names?: readonly string[]): Promise<readonly IDataTable<Record<string, unknown>, DataTablePrimaryKey>[]>;

    /**
     * 对已装载的配置表执行跨表外键与自定义行规则校验。
     * @param names 指定校验的表名列表；省略时校验全部已装载配置表。
     * @returns 完整性校验报告。
     */
    validateAll(names?: readonly string[]): DataTableValidationReport;

    /**
     * 对已装载的配置表执行完整性校验；若存在任何错误则直接抛出包含明细的异常。
     * @param names 指定校验的表名列表；省略时校验全部已装载配置表。
     * @returns 通过校验时的完整性报告。
     */
    validateAllOrThrow(names?: readonly string[]): DataTableValidationReport;

    /**
     * 事务性批量应用热更新配置表补丁：先在影子表中完成索引构建与跨表校验，全部通过后再原子提交并通知监听者。
     * @param patches 表名到新数据载荷的映射对象或 `Map`。
     * @param options 热补丁选项。
     * @returns 本次成功热替换的配置表名称列表。
     */
    applyHotPatch(
        patches: Readonly<Record<string, DataTablePayload<Record<string, unknown>>>> | ReadonlyMap<string, DataTablePayload<Record<string, unknown>>>,
        options?: DataTableHotPatchOptions
    ): readonly string[];

    /**
     * 监听任意配置表的装载或热重载事件。
     * @param listener 监听回调。
     * @returns 幂等取消监听函数。
     */
    onTableReload(listener: DataTableReloadListener): () => void;

    /**
     * 卸载指定配置表并移除其缓存。
     * @param name 配置表名称。
     * @returns 若存在并成功移除则返回 `true`。
     */
    unloadTable(name: string): boolean;

    /**
     * 清空全部已装载配置表与注册信息。
     */
    clearAll(): void;
}
