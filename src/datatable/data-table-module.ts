import { FLLogger } from "../base/fl-logger";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { BuiltDataTableSnapshot, buildDataTableSnapshot, DataTable } from "./data-table";
import {
    DataTableHotPatchOptions,
    DataTableLoader,
    DataTablePayload,
    DataTablePrimaryKey,
    DataTableReloadEvent,
    DataTableReloadListener,
    DataTableSchema,
    DataTableValidationContext,
    DataTableValidationIssue,
    DataTableValidationReport,
    IDataTable,
    IDataTableModule
} from "./datatable-types";

type AnyRow = Record<string, unknown>;
type AnyDataTable = DataTable<AnyRow, DataTablePrimaryKey>;

/**
 * 已注册懒加载配置表项。
 */
interface RegisteredLoaderEntry {
    /** 配置表结构定义。 */
    readonly schema: DataTableSchema<AnyRow, DataTablePrimaryKey>;
    /** 配置表加载函数。 */
    readonly loader: DataTableLoader<AnyRow>;
}

/**
 * 跨引擎静态配置表管理模块（支持 `O(1)` 主键/唯一/分组索引、并发去重懒加载、启动期跨表外键完整性校验及事务性热替换）。
 * 通过按需子路径 `fl-framework/datatable` 引入，配合 `FLFrameworkLaunch.getModule(DataTableModule)` 使用。
 */
export class DataTableModule extends FLFrameworkModule implements IDataTableModule {
    private readonly _tables: Map<string, AnyDataTable>;
    private readonly _schemas: Map<string, DataTableSchema<AnyRow, DataTablePrimaryKey>>;
    private readonly _loaders: Map<string, RegisteredLoaderEntry>;
    private readonly _inFlightLoads: Map<string, Promise<AnyDataTable>>;
    private readonly _globalReloadListeners: Set<DataTableReloadListener>;
    private readonly _tableDisposers: Map<string, () => void>;

    /**
     * 创建配置表管理模块实例。
     */
    public constructor() {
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
    public override get priority(): number {
        return 85;
    }

    /**
     * 运行时诊断模块标识。
     * @returns 诊断标识 `"datatable"`。
     */
    public override get diagnosticModuleId(): string {
        return "datatable";
    }

    /**
     * 当前已加载就绪的配置表数量。
     * @returns 已装载配置表数量。
     */
    public get loadedTableCount(): number {
        return this._tables.size;
    }

    /**
     * 当前已注册（含懒加载未就绪）的配置表总数。
     * @returns 已注册配置表总数。
     */
    public get registeredTableCount(): number {
        return this._schemas.size;
    }

    /**
     * 静态配置表模块无需每帧轮询。
     * @returns 固定返回 `false`。
     */
    public override get needsUpdate(): boolean {
        return false;
    }

    /**
     * 帧轮询（静态配置表无每帧开销，保持空操作）。
     * @param _elapseSeconds 逻辑流逝秒数。
     * @param _realElapseSeconds 真实流逝秒数。
     */
    public override update(_elapseSeconds: number, _realElapseSeconds: number): void {
        // 静态配置表模块无每帧开销
    }

    /**
     * 销毁配置表模块并释放全部缓存引用。
     */
    public override destroy(): void {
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
    public registerTable<TRow extends object, TKey extends DataTablePrimaryKey = number>(
        schema: DataTableSchema<TRow, TKey>,
        payload: DataTablePayload<TRow>
    ): IDataTable<TRow, TKey> {
        const normalizedSchema = this.validateAndStoreSchema(schema);
        const existing = this._tables.get(normalizedSchema.name);
        if (existing) {
            existing.replaceRows(payload as DataTablePayload<AnyRow>);
            return existing as unknown as IDataTable<TRow, TKey>;
        }

        const table = new DataTable<AnyRow, DataTablePrimaryKey>(
            normalizedSchema,
            payload as DataTablePayload<AnyRow>
        );
        this.attachLoadedTable(table);
        return table as unknown as IDataTable<TRow, TKey>;
    }

    /**
     * 注册配置表懒加载/异步加载器。
     * @param schema 配置表结构与索引定义。
     * @param loader 数据加载函数。
     */
    public registerLoader<TRow extends object, TKey extends DataTablePrimaryKey = number>(
        schema: DataTableSchema<TRow, TKey>,
        loader: DataTableLoader<TRow>
    ): void {
        if (typeof loader !== "function") {
            throw new FlFrameworkException(`[DataTableModule] Loader for "${schema?.name ?? ""}" must be a function.`);
        }
        const normalizedSchema = this.validateAndStoreSchema(schema);
        this._loaders.set(normalizedSchema.name, {
            schema: normalizedSchema,
            loader: loader as unknown as DataTableLoader<AnyRow>
        });
    }

    /**
     * 判断指定配置表是否已注册。
     * @param name 配置表名称。
     * @returns 已注册时返回 `true`。
     */
    public hasTable(name: string): boolean {
        return this._schemas.has(name);
    }

    /**
     * 判断指定配置表是否已完成数据装载。
     * @param name 配置表名称。
     * @returns 已装载时返回 `true`。
     */
    public isTableLoaded(name: string): boolean {
        return this._tables.has(name);
    }

    /**
     * 获取已装载的配置表实例。
     * @param name 配置表名称。
     * @returns 配置表实例；未装载时返回 `undefined`。
     */
    public getTable<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(
        name: string
    ): IDataTable<TRow, TKey> | undefined {
        return this._tables.get(name) as unknown as IDataTable<TRow, TKey> | undefined;
    }

    /**
     * 获取已装载的配置表实例；未装载时抛出明确异常。
     * @param name 配置表名称。
     * @returns 配置表实例。
     */
    public getTableOrThrow<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(
        name: string
    ): IDataTable<TRow, TKey> {
        const table = this._tables.get(name);
        if (!table) {
            throw new FlFrameworkException(`[DataTableModule] Table "${name}" is not loaded.`);
        }
        return table as unknown as IDataTable<TRow, TKey>;
    }

    /**
     * 跨模块快捷查询指定配置表的单行记录（`O(1)`）。
     * @param tableName 配置表名称。
     * @param key 主键值。
     * @returns 命中行记录；未命中返回 `undefined`。
     */
    public getRow<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(
        tableName: string,
        key: TKey
    ): TRow | undefined {
        const table = this._tables.get(tableName);
        return table ? (table.get(key) as TRow | undefined) : undefined;
    }

    /**
     * 跨模块快捷查询指定配置表的单行记录；未命中时抛出异常（`O(1)`）。
     * @param tableName 配置表名称。
     * @param key 主键值。
     * @returns 命中行记录。
     */
    public getRowOrThrow<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(
        tableName: string,
        key: TKey
    ): TRow {
        return this.getTableOrThrow<TRow, TKey>(tableName).getOrThrow(key);
    }

    /**
     * 异步加载指定配置表（并发重复请求自动合并复用同一个 Promise）。
     * @param name 配置表名称。
     * @param forceReload 是否强制重新拉取刷新（默认 `false`）。
     * @returns 装载完成的配置表实例。
     */
    public async loadTableAsync<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(
        name: string,
        forceReload = false
    ): Promise<IDataTable<TRow, TKey>> {
        if (!forceReload) {
            const loaded = this._tables.get(name);
            if (loaded) {
                return loaded as unknown as IDataTable<TRow, TKey>;
            }
        }

        const inFlight = this._inFlightLoads.get(name);
        if (inFlight) {
            return (await inFlight) as unknown as IDataTable<TRow, TKey>;
        }

        const entry = this._loaders.get(name);
        if (!entry) {
            const loaded = this._tables.get(name);
            if (loaded && !forceReload) {
                return loaded as unknown as IDataTable<TRow, TKey>;
            }
            throw new FlFrameworkException(`[DataTableModule] No loader registered for table "${name}".`);
        }

        const loadPromise = (async (): Promise<AnyDataTable> => {
            try {
                const payload = await entry.loader(name);
                const existing = this._tables.get(name);
                if (existing) {
                    existing.replaceRows(payload);
                    return existing;
                }
                const created = new DataTable<AnyRow, DataTablePrimaryKey>(entry.schema, payload);
                this.attachLoadedTable(created);
                return created;
            } finally {
                this._inFlightLoads.delete(name);
            }
        })();

        this._inFlightLoads.set(name, loadPromise);
        return (await loadPromise) as unknown as IDataTable<TRow, TKey>;
    }

    /**
     * 批量并发预加载多张配置表（省略 `names` 时加载全部已注册加载器但尚未就绪的配置表）。
     * @param names 待加载的配置表名称列表。
     * @returns 已装载的配置表数组。
     */
    public async preloadTablesAsync(
        names?: readonly string[]
    ): Promise<readonly IDataTable<AnyRow, DataTablePrimaryKey>[]> {
        const targetNames = names ?? Array.from(this._loaders.keys());
        const tasks: Promise<IDataTable<AnyRow, DataTablePrimaryKey>>[] = [];
        for (let i = 0; i < targetNames.length; i++) {
            tasks.push(this.loadTableAsync<AnyRow, DataTablePrimaryKey>(targetNames[i], false));
        }
        return Promise.all(tasks);
    }

    /**
     * 对已装载的配置表执行跨表外键与自定义行规则校验。
     * @param names 指定校验的表名列表；省略时校验全部已装载配置表。
     * @returns 完整性校验报告。
     */
    public validateAll(names?: readonly string[]): DataTableValidationReport {
        return this.runValidationAgainstMap(this._tables, names);
    }

    /**
     * 对已装载的配置表执行完整性校验；若存在任何错误则直接抛出异常。
     * @param names 指定校验的表名列表；省略时校验全部已装载配置表。
     * @returns 通过校验时的完整性报告。
     */
    public validateAllOrThrow(names?: readonly string[]): DataTableValidationReport {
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
    public applyHotPatch(
        patches: Readonly<Record<string, DataTablePayload<AnyRow>>> | ReadonlyMap<string, DataTablePayload<AnyRow>>,
        options: DataTableHotPatchOptions = {}
    ): readonly string[] {
        const entries: Array<[string, DataTablePayload<AnyRow>]> = patches instanceof Map
            ? Array.from(patches.entries())
            : Object.entries(patches as Record<string, DataTablePayload<AnyRow>>);

        if (entries.length === 0) {
            return [];
        }

        const candidateSnapshots = new Map<string, BuiltDataTableSnapshot<AnyRow, DataTablePrimaryKey>>();
        const shadowTableMap = new Map<string, AnyDataTable>(this._tables);

        for (let i = 0; i < entries.length; i++) {
            const [tableName, payload] = entries[i];
            const schema = this._schemas.get(tableName);
            if (!schema) {
                throw new FlFrameworkException(
                    `[DataTableModule] Cannot apply hot patch to unregistered table "${tableName}".`
                );
            }
            const snapshot = buildDataTableSnapshot(schema, payload, options.version);
            candidateSnapshots.set(tableName, snapshot);
            shadowTableMap.set(tableName, new DataTable<AnyRow, DataTablePrimaryKey>(schema, snapshot));
        }

        if (options.validateBeforeCommit !== false) {
            const report = this.runValidationAgainstMap(shadowTableMap);
            if (!report.valid) {
                throw new FlFrameworkException(formatValidationFailureMessage(report));
            }
        }

        const updatedNames: string[] = [];
        for (const [tableName, snapshot] of candidateSnapshots) {
            const existing = this._tables.get(tableName);
            if (existing) {
                existing.commitSnapshot(snapshot);
            } else {
                const schema = this._schemas.get(tableName)!;
                const created = new DataTable<AnyRow, DataTablePrimaryKey>(schema, snapshot);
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
    public onTableReload(listener: DataTableReloadListener): () => void {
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
    public unloadTable(name: string): boolean {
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
    public clearAll(): void {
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

    private validateAndStoreSchema<TRow extends object, TKey extends DataTablePrimaryKey>(
        schema: DataTableSchema<TRow, TKey>
    ): DataTableSchema<AnyRow, DataTablePrimaryKey> {
        if (!schema || !schema.name || !schema.name.trim()) {
            throw new FlFrameworkException("[DataTableModule] Schema name must be a non-empty string.");
        }
        const castSchema = schema as unknown as DataTableSchema<AnyRow, DataTablePrimaryKey>;
        this._schemas.set(schema.name, castSchema);
        return castSchema;
    }

    private attachLoadedTable(table: AnyDataTable): void {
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

    private emitGlobalReload(event: DataTableReloadEvent): void {
        if (this._globalReloadListeners.size === 0) {
            return;
        }
        for (const listener of Array.from(this._globalReloadListeners)) {
            listener(event);
        }
    }

    private runValidationAgainstMap(
        tableMap: ReadonlyMap<string, AnyDataTable>,
        names?: readonly string[]
    ): DataTableValidationReport {
        const targetNames = names ?? Array.from(tableMap.keys());
        const issues: DataTableValidationIssue[] = [];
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

            const context: DataTableValidationContext = {
                tableName,
                getTable: <
                    TTargetRow extends object = AnyRow,
                    TTargetKey extends DataTablePrimaryKey = DataTablePrimaryKey
                >(
                    targetName: string
                ) => tableMap.get(targetName) as unknown as IDataTable<TTargetRow, TTargetKey> | undefined,
                hasRow: (targetName: string, targetKey: DataTablePrimaryKey) => {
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
                                const refItem = rawRef[r] as DataTablePrimaryKey;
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
                        } else {
                            const refSingle = rawRef as DataTablePrimaryKey;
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
                    } else if (Array.isArray(customResult)) {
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
            issues: Object.freeze(issues)
        };
    }
}

function formatValidationFailureMessage(report: DataTableValidationReport): string {
    const preview = report.issues
        .slice(0, 5)
        .map((issue) => `[${issue.tableName}#${String(issue.rowKey)} ${issue.rule}] ${issue.message}`)
        .join("; ");
    const more = report.issues.length > 5 ? ` (+${report.issues.length - 5} more)` : "";
    return `[DataTableModule] Validation failed with ${report.issues.length} issue(s): ${preview}${more}`;
}
