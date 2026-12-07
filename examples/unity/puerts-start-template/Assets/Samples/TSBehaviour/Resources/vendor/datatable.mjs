import './text-encoding-shim';
import { FlFrameworkException, FLFrameworkModule, FLLogger } from './fl-framework.mjs';

/**
 * 组合多个字段生成无碰撞二级索引键（使用 `\u001f` 单元分隔符拼接）。
 * @param parts 参与组合的字段值列表。
 * @returns 组合后的字符串索引键。
 */
function composeDataTableKey(...parts) {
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

const EMPTY_FROZEN_ARRAY = /*#__PURE__*/ Object.freeze([]);
/**
 * 解析配置表输入载荷，统一归一化为行数组与版本号。
 * @param tableName 配置表名称（用于错误定位）。
 * @param payload 输入载荷（行数组、带版本包装或 JSON 文本）。
 * @param versionOverride 可选显式覆盖版本号。
 * @returns 归一化后的行数组与版本号。
 */
function normalizeDataTablePayload(tableName, payload, versionOverride) {
    let parsed;
    if (typeof payload === "string") {
        try {
            parsed = JSON.parse(payload);
        }
        catch (error) {
            throw new FlFrameworkException(`[DataTable:${tableName}] Invalid JSON payload: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    else {
        parsed = payload;
    }
    if (Array.isArray(parsed)) {
        return {
            rows: parsed,
            version: versionOverride ?? "1"
        };
    }
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.rows)) {
        const envelope = parsed;
        return {
            rows: envelope.rows,
            version: versionOverride ?? envelope.version ?? "1"
        };
    }
    throw new FlFrameworkException(`[DataTable:${tableName}] Payload must be an array of rows, { rows, version }, or JSON text.`);
}
/**
 * 根据配置表 Schema 预构建完整索引快照（在提交到现网实例前执行，异常安全）。
 * @param schema 配置表结构定义。
 * @param payload 输入数据载荷。
 * @param versionOverride 可选版本号覆盖。
 * @returns 构建完成的不可变索引快照。
 */
function buildDataTableSnapshot(schema, payload, versionOverride) {
    if (!schema || !schema.name || !schema.name.trim()) {
        throw new FlFrameworkException("[DataTable] Schema name must be a non-empty string.");
    }
    const tableName = schema.name;
    const normalized = normalizeDataTablePayload(tableName, payload, versionOverride);
    const sourceRows = normalized.rows;
    const shouldFreeze = schema.freezeRows !== false;
    const allowDuplicatePk = schema.allowDuplicatePrimaryKey === true;
    const pkSpec = schema.primaryKey;
    const extractPrimaryKey = typeof pkSpec === "function"
        ? pkSpec
        : ((row) => row[(pkSpec ?? "id")]);
    const primaryMap = new Map();
    const finalRows = [];
    const finalKeys = [];
    for (let i = 0; i < sourceRows.length; i++) {
        const rawRow = sourceRows[i];
        if (!rawRow || typeof rawRow !== "object") {
            throw new FlFrameworkException(`[DataTable:${tableName}] Row at index ${i} is not a valid object.`);
        }
        const key = extractPrimaryKey(rawRow);
        if (key === null || key === undefined || (typeof key !== "number" && typeof key !== "string") || (typeof key === "number" && !Number.isFinite(key))) {
            throw new FlFrameworkException(`[DataTable:${tableName}] Row at index ${i} has invalid primary key: ${String(key)}.`);
        }
        const row = shouldFreeze && !Object.isFrozen(rawRow) ? /*#__PURE__*/ Object.freeze({ ...rawRow }) : rawRow;
        if (primaryMap.has(key)) {
            if (!allowDuplicatePk) {
                throw new FlFrameworkException(`[DataTable:${tableName}] Duplicate primary key "${String(key)}" at row index ${i}.`);
            }
            // 覆盖已有位置以保持紧凑数组与主键一一对应
            const existingIdx = finalKeys.indexOf(key);
            if (existingIdx >= 0) {
                finalRows[existingIdx] = row;
            }
        }
        else {
            finalKeys.push(key);
            finalRows.push(row);
        }
        primaryMap.set(key, row);
    }
    const uniqueIndexes = new Map();
    if (schema.uniqueIndexes) {
        const uniqueDefs = schema.uniqueIndexes;
        for (const indexName in uniqueDefs) {
            if (!Object.prototype.hasOwnProperty.call(uniqueDefs, indexName)) {
                continue;
            }
            const selector = uniqueDefs[indexName];
            const indexMap = new Map();
            for (let i = 0; i < finalRows.length; i++) {
                const row = finalRows[i];
                const idxKey = selector(row);
                if (idxKey === null || idxKey === undefined) {
                    continue;
                }
                if (indexMap.has(idxKey)) {
                    throw new FlFrameworkException(`[DataTable:${tableName}] Duplicate unique index "${indexName}" key "${String(idxKey)}" at primary key "${String(finalKeys[i])}".`);
                }
                indexMap.set(idxKey, row);
            }
            uniqueIndexes.set(indexName, indexMap);
        }
    }
    const groupIndexes = new Map();
    if (schema.groupIndexes) {
        const groupDefs = schema.groupIndexes;
        for (const indexName in groupDefs) {
            if (!Object.prototype.hasOwnProperty.call(groupDefs, indexName)) {
                continue;
            }
            const selector = groupDefs[indexName];
            const mutableBuckets = new Map();
            for (let i = 0; i < finalRows.length; i++) {
                const row = finalRows[i];
                const rawKeys = selector(row);
                if (rawKeys === null || rawKeys === undefined) {
                    continue;
                }
                if (Array.isArray(rawKeys)) {
                    for (let k = 0; k < rawKeys.length; k++) {
                        const singleKey = rawKeys[k];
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
                }
                else {
                    const singleKey = rawKeys;
                    let bucket = mutableBuckets.get(singleKey);
                    if (!bucket) {
                        bucket = [];
                        mutableBuckets.set(singleKey, bucket);
                    }
                    bucket.push(row);
                }
            }
            const frozenBuckets = new Map();
            for (const [bucketKey, bucketRows] of mutableBuckets) {
                frozenBuckets.set(bucketKey, /*#__PURE__*/ Object.freeze(bucketRows));
            }
            groupIndexes.set(indexName, frozenBuckets);
        }
    }
    return {
        rows: /*#__PURE__*/ Object.freeze(finalRows),
        keys: /*#__PURE__*/ Object.freeze(finalKeys),
        primaryMap,
        uniqueIndexes,
        groupIndexes,
        version: normalized.version
    };
}
/**
 * 高性能强类型只读配置表实现（主键、唯一索引与分组索引均为严格 `O(1)`，顺序遍历与空分组未命中均为 `0 B/op`）。
 */
class DataTable {
    _schema;
    _rows;
    _keys;
    _primaryMap;
    _uniqueIndexes;
    _groupIndexes;
    _version;
    _revision;
    _reloadListeners;
    /**
     * 创建并初始化只读配置表。
     * @param schema 配置表结构定义。
     * @param payload 初始数据载荷或预构建快照。
     */
    constructor(schema, payload) {
        this._schema = schema;
        const snapshot = isBuiltSnapshot(payload)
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
    get name() {
        return this._schema.name;
    }
    /**
     * 当前数据版本号。
     * @returns 版本号字符串。
     */
    get version() {
        return this._version;
    }
    /**
     * 当前数据修订号。
     * @returns 递增修订号。
     */
    get revision() {
        return this._revision;
    }
    /**
     * 当前配置表总行数。
     * @returns 行记录数量。
     */
    get size() {
        return this._rows.length;
    }
    /**
     * 只读紧凑行数组。
     * @returns 冻结的行数组。
     */
    get rows() {
        return this._rows;
    }
    /**
     * 配置表结构定义。
     * @returns Schema 对象。
     */
    get schema() {
        return this._schema;
    }
    /**
     * 判断指定主键是否存在（`O(1)`）。
     * @param key 主键值。
     * @returns 存在时返回 `true`。
     */
    has(key) {
        return this._primaryMap.has(key);
    }
    /**
     * 按主键查询单行记录（`O(1)`）。
     * @param key 主键值。
     * @returns 命中时返回只读行对象，未命中返回 `undefined`。
     */
    get(key) {
        return this._primaryMap.get(key);
    }
    /**
     * 按主键查询单行记录；未命中时抛出异常（`O(1)`）。
     * @param key 主键值。
     * @returns 命中的只读行对象。
     */
    getOrThrow(key) {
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
    keys() {
        return this._keys;
    }
    /**
     * 通过预声明的唯一二级索引查询单行记录（`O(1)`）。
     * @param indexName 唯一索引名称。
     * @param indexKey 索引键值。
     * @returns 命中行对象；未命中返回 `undefined`。
     */
    getByUniqueIndex(indexName, indexKey) {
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
    getByGroupIndex(indexName, indexKey) {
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
    find(predicate) {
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
    filter(predicate, outResults) {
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
    replaceRows(payload, versionOverride) {
        const snapshot = buildDataTableSnapshot(this._schema, payload, versionOverride);
        this.commitSnapshot(snapshot);
    }
    /**
     * 提交已预构建并校验通过的内部快照（供 `DataTableModule.applyHotPatch` 事务调用）。
     * @internal
     * @param snapshot 预构建快照。
     */
    commitSnapshot(snapshot) {
        this._rows = snapshot.rows;
        this._keys = snapshot.keys;
        this._primaryMap = snapshot.primaryMap;
        this._uniqueIndexes = snapshot.uniqueIndexes;
        this._groupIndexes = snapshot.groupIndexes;
        this._version = snapshot.version;
        this._revision++;
        if (this._reloadListeners.size > 0) {
            const event = {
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
    onReload(listener) {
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
    clearListeners() {
        this._reloadListeners.clear();
    }
}
function isBuiltSnapshot(value) {
    return (typeof value === "object"
        && value !== null
        && !Array.isArray(value)
        && "primaryMap" in value
        && value.primaryMap instanceof Map);
}

/**
 * 跨引擎静态配置表管理模块（支持 `O(1)` 主键/唯一/分组索引、并发去重懒加载、启动期跨表外键完整性校验及事务性热替换）。
 * 通过按需子路径 `fl-framework/datatable` 引入，配合 `FLFrameworkLaunch.getModule(DataTableModule)` 使用。
 */
class DataTableModule extends FLFrameworkModule {
    _tables;
    _schemas;
    _loaders;
    _inFlightLoads;
    _globalReloadListeners;
    _tableDisposers;
    /**
     * 创建配置表管理模块实例。
     */
    constructor() {
        super();
        this._tables = new Map();
        this._schemas = new Map();
        this._loaders = new Map();
        this._inFlightLoads = new Map();
        this._globalReloadListeners = new Set();
        this._tableDisposers = new Map();
    }
    /**
     * 模块轮询与销毁优先级（高于业务实体与 UI，确保配表晚于业务层销毁）。
     * @returns 模块优先级数值。
     */
    get priority() {
        return 85;
    }
    /**
     * 运行时诊断模块标识。
     * @returns 诊断标识 `"datatable"`。
     */
    get diagnosticModuleId() {
        return "datatable";
    }
    /**
     * 当前已加载就绪的配置表数量。
     * @returns 已装载配置表数量。
     */
    get loadedTableCount() {
        return this._tables.size;
    }
    /**
     * 当前已注册（含懒加载未就绪）的配置表总数。
     * @returns 已注册配置表总数。
     */
    get registeredTableCount() {
        return this._schemas.size;
    }
    /**
     * 静态配置表模块无需每帧轮询。
     * @returns 固定返回 `false`。
     */
    get needsUpdate() {
        return false;
    }
    /**
     * 帧轮询（静态配置表无每帧开销，保持空操作）。
     * @param _elapseSeconds 逻辑流逝秒数。
     * @param _realElapseSeconds 真实流逝秒数。
     */
    update(_elapseSeconds, _realElapseSeconds) {
        // 静态配置表模块无每帧开销
    }
    /**
     * 销毁配置表模块并释放全部缓存引用。
     */
    destroy() {
        super.destroy();
        this.clearAll();
        this._globalReloadListeners.clear();
    }
    /**
     * 同步注册并立即装载一张配置表（若同名表已装载，则以新载荷原子更新其行与索引）。
     * @param schema 配置表结构与索引定义。
     * @param payload 行数据载荷。
     * @returns 已装载就绪的配置表实例。
     */
    registerTable(schema, payload) {
        const normalizedSchema = this.validateAndStoreSchema(schema);
        const existing = this._tables.get(normalizedSchema.name);
        if (existing) {
            existing.replaceRows(payload);
            return existing;
        }
        const table = new DataTable(normalizedSchema, payload);
        this.attachLoadedTable(table);
        return table;
    }
    /**
     * 注册配置表懒加载/异步加载器。
     * @param schema 配置表结构与索引定义。
     * @param loader 数据加载函数。
     */
    registerLoader(schema, loader) {
        if (typeof loader !== "function") {
            throw new FlFrameworkException(`[DataTableModule] Loader for "${schema?.name ?? ""}" must be a function.`);
        }
        const normalizedSchema = this.validateAndStoreSchema(schema);
        this._loaders.set(normalizedSchema.name, {
            schema: normalizedSchema,
            loader: loader
        });
    }
    /**
     * 判断指定配置表是否已注册。
     * @param name 配置表名称。
     * @returns 已注册时返回 `true`。
     */
    hasTable(name) {
        return this._schemas.has(name);
    }
    /**
     * 判断指定配置表是否已完成数据装载。
     * @param name 配置表名称。
     * @returns 已装载时返回 `true`。
     */
    isTableLoaded(name) {
        return this._tables.has(name);
    }
    /**
     * 获取已装载的配置表实例。
     * @param name 配置表名称。
     * @returns 配置表实例；未装载时返回 `undefined`。
     */
    getTable(name) {
        return this._tables.get(name);
    }
    /**
     * 获取已装载的配置表实例；未装载时抛出明确异常。
     * @param name 配置表名称。
     * @returns 配置表实例。
     */
    getTableOrThrow(name) {
        const table = this._tables.get(name);
        if (!table) {
            throw new FlFrameworkException(`[DataTableModule] Table "${name}" is not loaded.`);
        }
        return table;
    }
    /**
     * 跨模块快捷查询指定配置表的单行记录（`O(1)`）。
     * @param tableName 配置表名称。
     * @param key 主键值。
     * @returns 命中行记录；未命中返回 `undefined`。
     */
    getRow(tableName, key) {
        const table = this._tables.get(tableName);
        return table ? table.get(key) : undefined;
    }
    /**
     * 跨模块快捷查询指定配置表的单行记录；未命中时抛出异常（`O(1)`）。
     * @param tableName 配置表名称。
     * @param key 主键值。
     * @returns 命中行记录。
     */
    getRowOrThrow(tableName, key) {
        return this.getTableOrThrow(tableName).getOrThrow(key);
    }
    /**
     * 异步加载指定配置表（并发重复请求自动合并复用同一个 Promise）。
     * @param name 配置表名称。
     * @param forceReload 是否强制重新拉取刷新（默认 `false`）。
     * @returns 装载完成的配置表实例。
     */
    async loadTableAsync(name, forceReload = false) {
        if (!forceReload) {
            const loaded = this._tables.get(name);
            if (loaded) {
                return loaded;
            }
        }
        const inFlight = this._inFlightLoads.get(name);
        if (inFlight) {
            return (await inFlight);
        }
        const entry = this._loaders.get(name);
        if (!entry) {
            const loaded = this._tables.get(name);
            if (loaded && !forceReload) {
                return loaded;
            }
            throw new FlFrameworkException(`[DataTableModule] No loader registered for table "${name}".`);
        }
        const loadPromise = (async () => {
            try {
                const payload = await entry.loader(name);
                const existing = this._tables.get(name);
                if (existing) {
                    existing.replaceRows(payload);
                    return existing;
                }
                const created = new DataTable(entry.schema, payload);
                this.attachLoadedTable(created);
                return created;
            }
            finally {
                this._inFlightLoads.delete(name);
            }
        })();
        this._inFlightLoads.set(name, loadPromise);
        return (await loadPromise);
    }
    /**
     * 批量并发预加载多张配置表（省略 `names` 时加载全部已注册加载器但尚未就绪的配置表）。
     * @param names 待加载的配置表名称列表。
     * @returns 已装载的配置表数组。
     */
    async preloadTablesAsync(names) {
        const targetNames = names ?? Array.from(this._loaders.keys());
        const tasks = [];
        for (let i = 0; i < targetNames.length; i++) {
            tasks.push(this.loadTableAsync(targetNames[i], false));
        }
        return Promise.all(tasks);
    }
    /**
     * 对已装载的配置表执行跨表外键与自定义行规则校验。
     * @param names 指定校验的表名列表；省略时校验全部已装载配置表。
     * @returns 完整性校验报告。
     */
    validateAll(names) {
        return this.runValidationAgainstMap(this._tables, names);
    }
    /**
     * 对已装载的配置表执行完整性校验；若存在任何错误则直接抛出异常。
     * @param names 指定校验的表名列表；省略时校验全部已装载配置表。
     * @returns 通过校验时的完整性报告。
     */
    validateAllOrThrow(names) {
        const report = this.validateAll(names);
        if (!report.valid) {
            throw new FlFrameworkException(formatValidationFailureMessage(report));
        }
        return report;
    }
    /**
     * 事务性批量应用热更新配置表补丁：先构建影子表并执行跨表校验，全部合法后再一次性原子提交。
     * @param patches 表名到新数据载荷的映射对象或 `Map`。
     * @param options 热补丁选项。
     * @returns 本次成功热替换的配置表名称列表。
     */
    applyHotPatch(patches, options = {}) {
        const entries = patches instanceof Map
            ? Array.from(patches.entries())
            : Object.entries(patches);
        if (entries.length === 0) {
            return [];
        }
        const candidateSnapshots = new Map();
        const shadowTableMap = new Map(this._tables);
        for (let i = 0; i < entries.length; i++) {
            const [tableName, payload] = entries[i];
            const schema = this._schemas.get(tableName);
            if (!schema) {
                throw new FlFrameworkException(`[DataTableModule] Cannot apply hot patch to unregistered table "${tableName}".`);
            }
            const snapshot = buildDataTableSnapshot(schema, payload, options.version);
            candidateSnapshots.set(tableName, snapshot);
            shadowTableMap.set(tableName, new DataTable(schema, snapshot));
        }
        if (options.validateBeforeCommit !== false) {
            const report = this.runValidationAgainstMap(shadowTableMap);
            if (!report.valid) {
                throw new FlFrameworkException(formatValidationFailureMessage(report));
            }
        }
        const updatedNames = [];
        for (const [tableName, snapshot] of candidateSnapshots) {
            const existing = this._tables.get(tableName);
            if (existing) {
                existing.commitSnapshot(snapshot);
            }
            else {
                const schema = this._schemas.get(tableName);
                const created = new DataTable(schema, snapshot);
                this.attachLoadedTable(created);
                this.emitGlobalReload({
                    tableName,
                    version: created.version,
                    revision: created.revision,
                    rowCount: created.size,
                    table: created
                });
            }
            updatedNames.push(tableName);
        }
        FLLogger.info(`[framework][datatable] applied hot patch for ${updatedNames.length} table(s): ${updatedNames.join(", ")}`);
        return updatedNames;
    }
    /**
     * 监听任意配置表的热重载事件。
     * @param listener 监听回调。
     * @returns 幂等取消监听函数。
     */
    onTableReload(listener) {
        this._globalReloadListeners.add(listener);
        let disposed = false;
        return () => {
            if (disposed) {
                return;
            }
            disposed = true;
            this._globalReloadListeners.delete(listener);
        };
    }
    /**
     * 卸载指定配置表并清理其监听引用。
     * @param name 配置表名称。
     * @returns 若曾装载并成功卸载则返回 `true`。
     */
    unloadTable(name) {
        const disposer = this._tableDisposers.get(name);
        if (disposer) {
            disposer();
            this._tableDisposers.delete(name);
        }
        const table = this._tables.get(name);
        if (!table) {
            return false;
        }
        table.clearListeners();
        this._tables.delete(name);
        return true;
    }
    /**
     * 清空全部已装载配置表与注册信息。
     */
    clearAll() {
        for (const disposer of this._tableDisposers.values()) {
            disposer();
        }
        this._tableDisposers.clear();
        for (const table of this._tables.values()) {
            table.clearListeners();
        }
        this._tables.clear();
        this._schemas.clear();
        this._loaders.clear();
        this._inFlightLoads.clear();
    }
    validateAndStoreSchema(schema) {
        if (!schema || !schema.name || !schema.name.trim()) {
            throw new FlFrameworkException("[DataTableModule] Schema name must be a non-empty string.");
        }
        const castSchema = schema;
        this._schemas.set(schema.name, castSchema);
        return castSchema;
    }
    attachLoadedTable(table) {
        const prevDisposer = this._tableDisposers.get(table.name);
        if (prevDisposer) {
            prevDisposer();
        }
        this._tables.set(table.name, table);
        const disposer = table.onReload((event) => {
            this.emitGlobalReload(event);
        });
        this._tableDisposers.set(table.name, disposer);
    }
    emitGlobalReload(event) {
        if (this._globalReloadListeners.size === 0) {
            return;
        }
        for (const listener of Array.from(this._globalReloadListeners)) {
            listener(event);
        }
    }
    runValidationAgainstMap(tableMap, names) {
        const targetNames = names ?? Array.from(tableMap.keys());
        const issues = [];
        let checkedTables = 0;
        let checkedRows = 0;
        for (let t = 0; t < targetNames.length; t++) {
            const tableName = targetNames[t];
            const table = tableMap.get(tableName);
            if (!table) {
                issues.push({
                    tableName,
                    rowKey: "<table-missing>",
                    rule: "table_loaded",
                    message: `Table "${tableName}" is not loaded.`
                });
                continue;
            }
            checkedTables++;
            const rows = table.rows;
            const keys = table.keys();
            checkedRows += rows.length;
            const foreignKeys = table.schema.foreignKeys;
            const validateRow = table.schema.validateRow;
            if ((!foreignKeys || foreignKeys.length === 0) && !validateRow) {
                continue;
            }
            const context = {
                tableName,
                getTable: (targetName) => tableMap.get(targetName),
                hasRow: (targetName, targetKey) => {
                    const targetTable = tableMap.get(targetName);
                    return targetTable ? targetTable.has(targetKey) : false;
                }
            };
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const rowKey = keys[i];
                if (foreignKeys) {
                    for (let f = 0; f < foreignKeys.length; f++) {
                        const fk = foreignKeys[f];
                        const ruleName = fk.name ?? `fk:${fk.targetTable}`;
                        const targetTable = tableMap.get(fk.targetTable);
                        if (!targetTable) {
                            issues.push({
                                tableName,
                                rowKey,
                                rule: ruleName,
                                targetTable: fk.targetTable,
                                message: `Target foreign key table "${fk.targetTable}" is not loaded.`
                            });
                            continue;
                        }
                        const rawRef = fk.selector(row);
                        if (rawRef === null || rawRef === undefined) {
                            if (fk.allowNull === false) {
                                issues.push({
                                    tableName,
                                    rowKey,
                                    rule: ruleName,
                                    targetTable: fk.targetTable,
                                    message: `Foreign key "${ruleName}" on row "${String(rowKey)}" cannot be null or undefined.`
                                });
                            }
                            continue;
                        }
                        const ignoreEmpty = fk.ignoreZeroOrEmpty !== false;
                        if (Array.isArray(rawRef)) {
                            for (let r = 0; r < rawRef.length; r++) {
                                const refItem = rawRef[r];
                                if (ignoreEmpty && (refItem === 0 || refItem === "")) {
                                    continue;
                                }
                                if (!targetTable.has(refItem)) {
                                    issues.push({
                                        tableName,
                                        rowKey,
                                        rule: ruleName,
                                        targetTable: fk.targetTable,
                                        missingKey: refItem,
                                        message: `Row "${String(rowKey)}" in "${tableName}" references missing "${fk.targetTable}" key "${String(refItem)}".`
                                    });
                                }
                            }
                        }
                        else {
                            const refSingle = rawRef;
                            if (ignoreEmpty && (refSingle === 0 || refSingle === "")) {
                                continue;
                            }
                            if (!targetTable.has(refSingle)) {
                                issues.push({
                                    tableName,
                                    rowKey,
                                    rule: ruleName,
                                    targetTable: fk.targetTable,
                                    missingKey: refSingle,
                                    message: `Row "${String(rowKey)}" in "${tableName}" references missing "${fk.targetTable}" key "${String(refSingle)}".`
                                });
                            }
                        }
                    }
                }
                if (validateRow) {
                    const customResult = validateRow(row, context);
                    if (typeof customResult === "string" && customResult.length > 0) {
                        issues.push({
                            tableName,
                            rowKey,
                            rule: "validateRow",
                            message: customResult
                        });
                    }
                    else if (Array.isArray(customResult)) {
                        for (let m = 0; m < customResult.length; m++) {
                            const msg = customResult[m];
                            if (typeof msg === "string" && msg.length > 0) {
                                issues.push({
                                    tableName,
                                    rowKey,
                                    rule: "validateRow",
                                    message: msg
                                });
                            }
                        }
                    }
                }
            }
        }
        return {
            valid: issues.length === 0,
            checkedTables,
            checkedRows,
            issues: /*#__PURE__*/ Object.freeze(issues)
        };
    }
}
function formatValidationFailureMessage(report) {
    const preview = report.issues
        .slice(0, 5)
        .map((issue) => `[${issue.tableName}#${String(issue.rowKey)} ${issue.rule}] ${issue.message}`)
        .join("; ");
    const more = report.issues.length > 5 ? ` (+${report.issues.length - 5} more)` : "";
    return `[DataTableModule] Validation failed with ${report.issues.length} issue(s): ${preview}${more}`;
}

var index = /*#__PURE__*/Object.freeze({
    __proto__: null,
    DataTable: DataTable,
    DataTableModule: DataTableModule,
    buildDataTableSnapshot: buildDataTableSnapshot,
    composeDataTableKey: composeDataTableKey,
    normalizeDataTablePayload: normalizeDataTablePayload
});

export { DataTable, DataTableModule, buildDataTableSnapshot, composeDataTableKey, index as datatable, normalizeDataTablePayload };
