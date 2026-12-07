declare module "src/base/data-struct/type" {
    export type Constructor<T = unknown> = new (...args: any[]) => T;
    export type FLEventHandler<TEventArgs> = (sender: Object, e: TEventArgs) => void;
    export type Predicate<T> = (value: T) => boolean;
    export type EventKey = symbol | Symbol;
    export type FLEventHandlerType<TEventArgs> = {
        add: (handler: (sender: Object, eventArgs: TEventArgs) => void) => (() => void) | void;
        remove: (handler: (sender: Object, eventArgs: TEventArgs) => void) => void;
    };
    export class FCEventHandler<TEventArgs> {
        private readonly handlers;
        subscribe(handler: (sender: Object, args: TEventArgs) => void): () => void;
        unsubscribe(handler: (sender: Object, args: TEventArgs) => void): void;
        clear(): void;
        fire(sender: Object, args: TEventArgs): void;
        get isEmpty(): boolean;
        get length(): number;
    }
}
declare module "src/base/data-struct/identifiable" {
    /**
     * 唯一类型标识基类（替代 C# `Type` 哈希标识）。
     */
    export abstract class Identifiable {
        private static _typeSymbolsCache;
        private static get _typeSymbols();
        /** 获取当前构造函数对应的唯一类型 `symbol`。 */
        static get typeId(): symbol;
        /** 实例访问所属类的唯一类型 `symbol`。 */
        get typeId(): symbol;
    }
}
declare module "src/base/data-struct/i-equatable" {
    /**
     * equatable接口。
     */
    export interface IEquatable<T> {
        /**
* 执行equals。
* @param other other。
* @returns 布尔结果。
*/
        equals(other: T): boolean;
    }
}
declare module "src/base/reference-pool/i-reference" {
    /**
     * reference接口。
     */
    export interface IReference {
        /**
* 清空操作。
*/
        clear(): void;
        /**
* 执行reuse。
*/
        reuse?(): void;
    }
}
declare module "src/base/framework/core/fl-framework-exception" {
    export class FlFrameworkException extends Error {
    }
}
declare module "src/base/reference-pool/reference-collection" {
    import { Constructor } from "src/base/data-struct/type";
    import { IReference } from "src/base/reference-pool/i-reference";
    export class ReferenceCollection<T extends Constructor<IReference>> {
        private readonly _freeStack;
        private _nonExtensiblePooledSet;
        private readonly _referenceType;
        private _usingReferenceCount;
        private _acquireReferenceCount;
        private _releaseReferenceCount;
        private _addReferenceCount;
        private _removeReferenceCount;
        constructor(referenceType: T);
        get usingReferenceCount(): number;
        get acquireReferenceCount(): number;
        get releaseReferenceCount(): number;
        get addReferenceCount(): number;
        get removeReferenceCount(): number;
        get size(): number;
        get referenceType(): T;
        acquire(type?: T): InstanceType<T>;
        release(reference: IReference, enableStrictCheck?: boolean): void;
        add(count: number, type?: T): void;
        remove(count: number): void;
        removeAll(): void;
    }
}
declare module "src/base/reference-pool/reference-pool-info" {
    import { Constructor } from "src/base/data-struct/type";
    import { IReference } from "src/base/reference-pool/i-reference";
    export class ReferencePoolInfo {
        /**引用池类类型 */
        readonly referenceType: Constructor<IReference>;
        /**未使用的引用数量 */
        readonly unusedReferenceCount: number;
        /**正在使用的引用数量 */
        readonly usingReferenceCount: number;
        /**获取引用数量 */
        readonly acquireReferenceCount: number;
        /**释放引用数量 */
        readonly releaseReferenceCount: number;
        /**添加引用数量 */
        readonly addReferenceCount: number;
        /**移除引用数量 */
        readonly removeReferenceCount: number;
        /**
         *
         * @param referenceType 引用池类类型
         * @param unusedReferenceCount 未使用的引用数量
         * @param usingReferenceCount 正在使用的引用数量
         * @param acquireReferenceCount 获取引用数量
         * @param releaseReferenceCount 释放引用数量
         * @param addReferenceCount 添加引用数量
         * @param removeReferenceCount 移除引用数量
         */
        constructor(referenceType: Constructor<IReference>, unusedReferenceCount: number, usingReferenceCount: number, acquireReferenceCount: number, releaseReferenceCount: number, addReferenceCount: number, removeReferenceCount: number);
    }
}
declare module "src/base/reference-pool/reference-pool" {
    import { ReferenceCollection } from "src/base/reference-pool/reference-collection";
    import { IReference } from "src/base/reference-pool/i-reference";
    import { ReferencePoolInfo } from "src/base/reference-pool/reference-pool-info";
    import { Constructor } from "src/base/data-struct/type";
    export class ReferencePool {
        private static _referenceMapCache;
        /** 开启严格检测，重复回收引用将会抛出异常 */
        private static _enableStrictCheck;
        private static get _referenceMap();
        static get enableStrictCheck(): boolean;
        static set enableStrictCheck(value: boolean);
        /** 获取引用池的数量 */
        static get size(): number;
        /** 获取所有引用池的信息 */
        static getAllReferencePoolInfos(results?: ReferencePoolInfo[]): ReferencePoolInfo[];
        /** 清空所有引用池 */
        static clearAll(): void;
        /**
         * 从引用池获取引用。
         * @param type 引用类型
         */
        static acquire<T extends Constructor<IReference>>(type: T): InstanceType<T>;
        /**
         * 释放引用。
         * @param reference 引用
         */
        static release(reference: IReference): void;
        /**
         * 添加引用。
         * @param type 引用类型
         * @param count 添加数量
         */
        static add<T extends Constructor<IReference>>(type: T, count: number): void;
        /**
         * 移除引用。
         * @param type 引用类型
         * @param count 移除数量
         */
        static remove<T extends Constructor<IReference>>(type: T, count: number): void;
        /**
         * 移除所有引用。
         * @param type 引用类型
         */
        static removeAll<T extends Constructor<IReference>>(type: T): void;
        /**
         * 检查引用类型。
         * @param type 引用类型
         */
        static internalCheckReferenceType(type: Constructor<IReference>): void;
        /**
         * 获取引用池集合。
         * @param type 引用类型
         */
        static getReferenceCollection<T extends IReference>(type: Constructor<T>): ReferenceCollection<Constructor<T>>;
    }
}
declare module "src/util/linked-list" {
    /**
     * 链表节点类（类似 C# 的 LinkedListNode<T>）
     */
    export class LinkedListNode<T> {
        value: T;
        list: LinkedList<T> | null;
        next: LinkedListNode<T> | null;
        prev: LinkedListNode<T> | null;
        constructor(value: T);
    }
    /**
     * 链表实现（类似 C# 的 LinkedList<T>）
     */
    export class LinkedList<T> implements Iterable<T> {
        private _head;
        private _tail;
        private _count;
        get first(): LinkedListNode<T> | null;
        get last(): LinkedListNode<T> | null;
        get count(): number;
        /**
         * 在链表头部添加节点 O(1)
         */
        addFirst(value: LinkedListNode<T> | T): LinkedListNode<T>;
        /**
         * 在链表尾部添加节点 O(1)
         */
        addLast(value: LinkedListNode<T> | T): LinkedListNode<T>;
        /**
         * 在指定节点前添加新节点 O(1)
         */
        addBefore(node: LinkedListNode<T>, value: LinkedListNode<T> | T): LinkedListNode<T>;
        /**
         * 在指定节点后添加新节点 O(1)
         */
        addAfter(node: LinkedListNode<T>, value: LinkedListNode<T> | T): LinkedListNode<T>;
        /**
         * 查找指定值节点 O(n)
         */
        find(value: T): LinkedListNode<T> | null;
        /**
         * 删除指定节点 O(1)
         */
        remove(node: LinkedListNode<T>): boolean;
        /**
         * 删除第一个匹配值 O(n)
         */
        removeValue(value: T): boolean;
        /**
         * 清空链表 O(1)
         */
        clear(): void;
        /**
         * 实现迭代器
         */
        [Symbol.iterator](): Iterator<T>;
        /**
         * 节点遍历（类似 C# 的 EnumerateNodes）
         */
        nodes(): IterableIterator<LinkedListNode<T>>;
        /**
       * 类似 C# 的 foreach 遍历（新增方法）
       * @param callback 接收三个参数：当前值、当前节点、链表实例
       */
        forEach(callback: (value: T, node: LinkedListNode<T>, list: LinkedList<T>) => void): void;
        private insertNodeBefore;
        private insertNodeAfter;
        private _addValueBefore;
        private _addValueAfter;
        private _validateNode;
        /**
      * 判断是否包含指定值（类似 C# 的 Contains）
      * 时间复杂度 O(n)
      */
        contains(value: T): boolean;
        /**
        * 查找所有匹配值的节点（类似 LINQ 的 Where）
        * 时间复杂度 O(n)
        */
        findAll(predicate: (value: T) => boolean): LinkedListNode<T>[];
        /**
         * 将链表转为数组（类似 LINQ 的 ToArray）
         * 时间复杂度 O(n)
         */
        toArray(): T[];
        /**
         * 查找最后一个匹配项（类似 C# 的 FindLast）
         * 时间复杂度 O(n)
         */
        findLast(value: T): LinkedListNode<T> | null;
        /**
       * 类似 C# 的 CopyTo 方法
       * @param array 目标数组
       * @param arrayIndex 起始索引
       * @throws {Error} 当遇到以下情况时抛出异常：
       * - 目标数组为 null
       * - 起始索引小于 0
       * - 目标数组剩余空间不足
       */
        copyTo(array: T[], arrayIndex: number): void;
        /**
         * 增强版 CopyTo（支持自定义转换）
         * @param converter 元素转换函数
         */
        copyToWith<U>(array: U[], arrayIndex: number, converter: (value: T) => U): void;
    }
}
declare module "src/base/framework/core/fl-framework-linkedlist" {
    import { LinkedListNode } from "src/util/linked-list";
    export class FLFrameworkLinkedList<T> implements Iterable<T> {
        private readonly _linkedList;
        private readonly _cachedNodes;
        constructor();
        /**
         * 链表长度。
         */
        get count(): number;
        /**
         * 缓存的节点数量。
         */
        get cacheNodeCount(): number;
        /**
         * 获取链表第一个节点。
         */
        get first(): LinkedListNode<T> | null;
        /**
         * 获取链表最后一个节点。
         */
        get last(): LinkedListNode<T> | null;
        /**
         * 链表是否只读。
         */
        get isReadOnly(): boolean;
        /**
         * 添加节点到链表末尾。
         * @param value 节点值。
         */
        addAfter(node: LinkedListNode<T>, value: T | LinkedListNode<T>): LinkedListNode<T>;
        /**
         * 添加节点到链表头部。
         * @param value 节点值。
         */
        addBefore(node: LinkedListNode<T>, value: T | LinkedListNode<T>): LinkedListNode<T>;
        addFirst(value: T | LinkedListNode<T>): LinkedListNode<T>;
        addLast(value: T | LinkedListNode<T>): LinkedListNode<T>;
        clear(): void;
        clearCacheNodes(): void;
        contains(value: T): boolean;
        copyTo(array: T[], index: number): void;
        find(value: T): LinkedListNode<T> | null;
        findLast(value: T): LinkedListNode<T> | null;
        remove(node: T | LinkedListNode<T>): boolean;
        removeFirst(): void;
        removeLast(): void;
        getEnumerator(): Iterator<T, any, any>;
        acquireNode(value: T): LinkedListNode<T>;
        releaseNode(node: LinkedListNode<T>): void;
        add(value: T | LinkedListNode<T>): void;
        [Symbol.iterator](): Iterator<T, any, any>;
    }
}
declare module "src/base/fl-logger" {
    export type FLLogLevel = "debug" | "info" | "warn" | "error" | "group" | "groupEnd";
    export type FLMinLogLevel = "debug" | "info" | "warn" | "error" | "silent";
    /**
     * 框架日志分发给运行时工具的标准条目。
     */
    export interface FLLogEntry {
        /** 日志序号，按进程内输出顺序递增。 */
        readonly sequence: number;
        /** 日志产生时间戳，单位毫秒。 */
        readonly timestamp: number;
        /** 日志等级。 */
        readonly level: FLLogLevel;
        /** 原始主消息。 */
        readonly message?: any;
        /** 原始附加参数。 */
        readonly optionalParams: readonly any[];
        /** 已格式化文本，便于移动端调试面板直接展示或搜索。 */
        readonly text: string;
    }
    /**
     * 日志旁路接收器。
     * 用于 Profiler、移动端日志窗口或远程采样，不替换业务自定义 logger。
     */
    export interface IFLLogSink {
        /**
         * 接收一条日志。
         * @param entry 日志条目。
         */
        log(entry: FLLogEntry): void;
    }
    /**
     * 框架日志接口。
     * 可由业务层注入自定义实现，以适配不同引擎或运行环境的日志系统。
     */
    export interface IFLLogger {
        /**
         * 输出调试日志。
         * @param message 日志主消息。
         * @param optionalParams 附加参数。
         */
        debug(message?: any, ...optionalParams: any[]): void;
        /**
         * 输出信息日志。
         * @param message 日志主消息。
         * @param optionalParams 附加参数。
         */
        info(message?: any, ...optionalParams: any[]): void;
        /**
         * 输出警告日志。
         * @param message 日志主消息。
         * @param optionalParams 附加参数。
         */
        warn(message?: any, ...optionalParams: any[]): void;
        /**
         * 输出错误日志。
         * @param message 日志主消息。
         * @param optionalParams 附加参数。
         */
        error(message?: any, ...optionalParams: any[]): void;
        /**
         * 开始一个日志分组。
         * @param label 分组标题。
         * @param optionalParams 附加参数。
         */
        group(label?: string, ...optionalParams: any[]): void;
        /**
         * 结束当前日志分组。
         */
        groupEnd(): void;
    }
    /**
     * 框架日志门面。
     * 默认使用控制台输出，可在启动阶段替换为业务侧实现。
     */
    export class FLLogger {
        private static _loggerInstance;
        private static _logSinksCache;
        private static _logSequence;
        private static _minLevel;
        private static _minLevelPriority;
        private static get _logger();
        private static set _logger(value);
        private static get _logSinks();
        /**
         * 获取当前最低输出日志级别。
         */
        static get minLevel(): FLMinLogLevel;
        /**
         * 设置最低输出日志级别（低于该级别的日志在进入格式化与控制台前直接短路，零分配）。
         * @param level 最低输出级别，默认 `"debug"`。
         */
        static setMinLevel(level: FLMinLogLevel): void;
        /**
         * 获取当前日志实现。
         */
        static get logger(): IFLLogger;
        /**
         * 设置日志实现。传入空值时回退到默认控制台实现。
         * @param logger 日志实现实例。
         */
        static setLogger(logger?: IFLLogger | null): void;
        /**
         * 注册日志旁路接收器。
         * @param sink 日志接收器。
         * @returns 是否新增成功；重复注册返回 false。
         */
        static addLogSink(sink: IFLLogSink): boolean;
        /**
         * 注销日志旁路接收器。
         * @param sink 日志接收器。
         * @returns 是否移除成功。
         */
        static removeLogSink(sink: IFLLogSink): boolean;
        /**
         * 清空所有日志旁路接收器。
         */
        static clearLogSinks(): void;
        /**
         * 获取当前日志旁路接收器数量。
         */
        static getLogSinkCount(): number;
        /**
         * 输出调试日志。
         * @param message 日志主消息。
         * @param optionalParams 附加参数。
         */
        static debug(message?: any, ...optionalParams: any[]): void;
        /**
         * 输出信息日志。
         * @param message 日志主消息。
         * @param optionalParams 附加参数。
         */
        static info(message?: any, ...optionalParams: any[]): void;
        /**
         * 输出警告日志。
         * @param message 日志主消息。
         * @param optionalParams 附加参数。
         */
        static warn(message?: any, ...optionalParams: any[]): void;
        /**
         * 输出错误日志。
         * @param message 日志主消息。
         * @param optionalParams 附加参数。
         */
        static error(message?: any, ...optionalParams: any[]): void;
        /**
         * 开始一个日志分组。
         * @param label 分组标题。
         * @param optionalParams 附加参数。
         */
        static group(label?: string, ...optionalParams: any[]): void;
        /**
         * 结束当前日志分组。
         */
        static groupEnd(): void;
        private static notifyLogSinks;
        private static formatLogEntryText;
        private static formatLogValue;
    }
}
declare module "src/base/framework/core/fl-error-collector" {
    /**
     * 错误收集器。
     * 用于在批量清理、销毁、回滚等流程中继续执行后续步骤，
     * 并在最后统一抛出首个错误。
     */
    export class FLErrorCollector {
        private _error;
        /**
         * 获取当前已捕获的首个错误。
         * @returns 已捕获的错误；若不存在则返回空。
         */
        get error(): unknown;
        /**
         * 捕获错误。
         * 仅记录第一个错误。
         * @param error 待捕获的错误。
         */
        capture(error: unknown): void;
        /**
         * 安全执行指定操作。
         * @param action 待执行操作。
         */
        run(action: () => void): void;
        /**
         * 在存在错误时统一抛出。
         */
        throwIfAny(): void;
    }
}
declare module "src/base/framework/fl-framework-module" {
    /**
     * 框架全局低内存告警级别。
     */
    export type FLLowMemoryLevel = "warning" | "critical";
    export abstract class FLFrameworkModule {
        /**
         * 模块优先级。
         */
        private _priority;
        get priority(): number;
        set priority(value: number);
        /**
         * 当前模块是否需要参与 `FLFrameworkLaunch.update` 每帧轮询。
         * 默认返回 `true`；纯事件驱动或按需查询模块可重写为 `false` 以免除每帧空遍历开销。
         */
        get needsUpdate(): boolean;
        /**
         * 可选模块诊断标识，供运行时诊断采集器按标识做无静态耦合查找。
         */
        get diagnosticModuleId(): string | null;
        /**
         * 模块初始化。
         */
        init(): void;
        /**
         * 模块销毁。
         */
        destroy(): void;
        /**
         * 可选低内存回收回调，由 `FLFrameworkLaunch.notifyLowMemory` 统一触发。
         * @param level 低内存告警级别。
         */
        onLowMemory?(level: FLLowMemoryLevel): void;
        /**
         * 模块每帧更新。
         * @param elapseSeconds 逻辑流逝时间。
         * @param realElapseSec 真实流逝时间。
         */
        abstract update(elapseSeconds: number, realElapseSec: number): void;
    }
}
declare module "src/base/singleton/fl-singleton" {
    import { Constructor } from "src/base/data-struct/type";
    export class FLSingleton<T> {
        private static _instance;
        private static _instanceMapCache;
        private static get _instanceMap();
        static Instance<T>(c: Constructor<T>, ...data: any[]): T;
        static getInstance<T>(c?: Constructor<T>): T;
        /**
         * 清空全部已缓存的单例实例（在框架 `shutdown()` 时自动调用以保证状态隔离）。
         */
        static clearAll(): void;
    }
}
declare module "src/base/fl-framework-launch" {
    import { Constructor } from "src/base/data-struct/type";
    import { FLFrameworkModule, FLLowMemoryLevel } from "src/base/framework/fl-framework-module";
    /**
     * 框架模块诊断信息。
     */
    export interface FLFrameworkModuleDiagnosticsInfo {
        /**
         * 模块类名。
         */
        readonly name: string;
        /**
         * 模块在当前模块链中的顺序。
         */
        readonly order: number;
        /**
         * 模块优先级。
         */
        readonly priority: number;
        /**
         * 模块是否参与每帧 `update` 轮询。
         */
        readonly updatable: boolean;
    }
    /**
     * 框架模块链诊断快照。
     */
    export interface FLFrameworkDiagnosticsSnapshot {
        /**
         * 当前已创建模块总数量。
         */
        readonly moduleCount: number;
        /**
         * 当前参与每帧轮询的模块数量。
         */
        readonly updatableModuleCount: number;
        /**
         * 当前框架会话代数（每次 `shutdown` 自增 1）。
         */
        readonly sessionVersion: number;
        /**
         * 当前已创建模块列表。
         */
        readonly modules: FLFrameworkModuleDiagnosticsInfo[];
    }
    /**
     * 全局低内存广播执行汇总结果。
     */
    export interface FLLowMemoryBroadcastResult {
        /**
         * 本次低内存通知级别。
         */
        readonly level: FLLowMemoryLevel;
        /**
         * 响应了本次低内存回调的模块类名列表。
         */
        readonly handledModules: readonly string[];
        /**
         * 执行模块回调期间捕获到的异常数量。
         */
        readonly errorCount: number;
    }
    export class FLFrameworkLaunch {
        private static _frameworkModuleListCache;
        private static _updatableModuleListCache;
        private static _moduleByTypeCache;
        private static _moduleByDiagnosticIdCache;
        private static _isUpdating;
        private static _sessionVersion;
        private static get _frameworkModuleList();
        private static get _updatableModuleList();
        private static get _moduleByTypeMap();
        private static get _moduleByDiagnosticIdMap();
        /**
         * 当前是否正处于 `FLFrameworkLaunch.update` 统一帧轮询过程中。
         */
        static get isUpdating(): boolean;
        /**
         * 当前模块会话代数。每次 `shutdown()` 清空模块实例后自增 1，供外部缓存判断会话是否已重建。
         */
        static get sessionVersion(): number;
        /**
         * 轮询所有需每帧更新的框架模块（`needsUpdate === false` 的模块不进入轮询链）。
         * @param elapseSeconds 逻辑流逝时间，单位秒。
         * @param realElapseSeconds 真实流逝时间，单位秒。
         */
        static update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 向所有实现了 `onLowMemory` 的已创建模块广播低内存回收通知（按逆序从上层业务向下层基础池依次释放）。
         * @param level 低内存级别，默认 `"warning"`。
         * @returns 本次响应的模块与错误统计。
         */
        static notifyLowMemory(level?: FLLowMemoryLevel): FLLowMemoryBroadcastResult;
        /**
         * 关闭框架并销毁全部已创建模块。
         */
        static shutdown(): void;
        /**
         * 获取指定类型的框架模块。
         * 若尚未创建，则会自动创建并初始化。
         * @param type 模块构造函数。
         * @returns 对应模块实例。
         */
        static getModule<T extends FLFrameworkModule>(type: Constructor<T>): T;
        /**
         * 尝试获取指定类型模块，不存在时不会创建新模块。
         * 诊断面板和调试工具应优先使用该接口，避免“探测状态”改变运行时状态。
         * @param type 模块构造函数。
         * @returns 已创建模块实例，不存在时返回 `null`。
         */
        static tryGetModule<T extends FLFrameworkModule>(type: Constructor<T>): T | null;
        /**
         * 按诊断标识尝试获取已创建模块，不引入具体模块构造函数的静态引用，便于打包摇树优化。
         * @param diagnosticId 模块诊断标识。
         * @returns 已创建模块实例，不存在时返回 `null`。
         */
        static tryGetModuleByDiagnosticId<T extends FLFrameworkModule = FLFrameworkModule>(diagnosticId: string): T | null;
        /**
         * 检查指定类型模块是否已经创建，不存在时不会创建新模块。
         * @param type 模块构造函数。
         * @returns 模块已创建时返回 `true`。
         */
        static hasModule<T extends FLFrameworkModule>(type: Constructor<T>): boolean;
        /**
         * 导出当前框架模块链诊断快照。
         * @returns 当前框架模块链的只读诊断数据。
         */
        static dumpModuleDiagnosticsSnapshot(): FLFrameworkDiagnosticsSnapshot;
        private static insertSortedByPriority;
        /**
         * 创建并初始化指定类型的框架模块。
         * 初始化失败时会回滚已插入的模块节点，避免残留半初始化状态。
         * @param type 模块构造函数。
         * @returns 已成功初始化的模块实例。
         */
        static createModule<T extends FLFrameworkModule>(type: Constructor<T>): T;
    }
}
declare module "src/diagnostics/runtime-diagnostics-types" {
    import { FLFrameworkDiagnosticsSnapshot } from "src/base/fl-framework-launch";
    /**
     * 运行时诊断问题级别。
     */
    export type RuntimeDiagnosticsSeverity = "info" | "warning" | "error";
    /**
     * 运行时诊断指标。
     */
    export interface RuntimeDiagnosticsMetric {
        /**
         * 指标名称。
         */
        readonly name: string;
        /**
         * 指标展示名称。
         */
        readonly label?: string;
        /**
         * 指标值。
         */
        readonly value: number | string | boolean | null;
        /**
         * 指标单位。
         */
        readonly unit?: string;
        /**
         * 指标标签。
         */
        readonly tags?: Readonly<Record<string, string>>;
    }
    /**
     * 运行时诊断问题。
     */
    export interface RuntimeDiagnosticsIssue {
        /**
         * 问题编号。
         */
        readonly id: string;
        /**
         * 问题来源。
         */
        readonly source: string;
        /**
         * 问题级别。
         */
        readonly severity: RuntimeDiagnosticsSeverity;
        /**
         * 问题描述。
         */
        readonly message: string;
        /**
         * 捕获时间戳。
         */
        readonly timestamp: number;
        /**
         * 问题附加数据。
         */
        readonly details?: unknown;
    }
    /**
     * 运行时诊断区块。
     */
    export interface RuntimeDiagnosticsSection<TData = unknown> {
        /**
         * 区块编号。
         */
        readonly id: string;
        /**
         * 区块标题。
         */
        readonly title: string;
        /**
         * 捕获时间戳。
         */
        readonly capturedAt: number;
        /**
         * 区块指标列表。
         */
        readonly metrics?: RuntimeDiagnosticsMetric[];
        /**
         * 区块详细数据。
         */
        readonly data?: TData;
        /**
         * 区块问题列表。
         */
        readonly issues?: RuntimeDiagnosticsIssue[];
    }
    /**
     * 运行时内存诊断快照。
     */
    export interface RuntimeMemorySnapshot {
        /**
         * 当前运行时是否支持内存采样。
         */
        readonly supported: boolean;
        /**
         * 内存数据来源。
         */
        readonly source: "performance.memory" | "process.memoryUsage" | "unsupported" | string;
        /**
         * 已使用 JavaScript 堆内存字节数。
         */
        readonly usedJSHeapSize?: number;
        /**
         * JavaScript 堆总字节数。
         */
        readonly totalJSHeapSize?: number;
        /**
         * JavaScript 堆上限字节数。
         */
        readonly jsHeapSizeLimit?: number;
        /**
         * Node 进程 RSS 字节数。
         */
        readonly rss?: number;
        /**
         * Node 堆总字节数。
         */
        readonly heapTotal?: number;
        /**
         * Node 堆已使用字节数。
         */
        readonly heapUsed?: number;
        /**
         * Node external 字节数。
         */
        readonly external?: number;
        /**
         * Node ArrayBuffer 字节数。
         */
        readonly arrayBuffers?: number;
        /**
         * 宿主环境总内存字节数。
         */
        readonly totalMemoryBytes?: number;
        /**
         * 宿主环境已用内存字节数。
         */
        readonly usedMemoryBytes?: number;
        /**
         * 宿主环境可用内存字节数。
         */
        readonly freeMemoryBytes?: number;
        /**
         * 原生侧内存字节数，例如引擎或平台 native heap。
         */
        readonly nativeMemoryBytes?: number;
        /**
         * 托管运行时内存字节数，例如 Unity managed heap 或脚本 VM heap。
         */
        readonly managedMemoryBytes?: number;
        /**
         * GPU 或渲染资源内存字节数。
         */
        readonly gpuMemoryBytes?: number;
        /**
         * 贴图内存字节数。
         */
        readonly textureMemoryBytes?: number;
        /**
         * Buffer 内存字节数。
         */
        readonly bufferMemoryBytes?: number;
        /**
         * 音频资源内存字节数。
         */
        readonly audioMemoryBytes?: number;
        /**
         * 宿主或适配器补充的内存指标。
         */
        readonly metrics?: readonly RuntimeDiagnosticsMetric[];
        /**
         * 内存采样备注。
         */
        readonly notes?: readonly string[];
    }
    /**
     * 运行时诊断采集选项。
     */
    export interface RuntimeDiagnosticsCaptureOptions {
        /**
         * 资源区块是否只采集当前活跃记录。
         */
        readonly activeAssetsOnly?: boolean;
        /**
         * 资源区块是否包含已释放历史记录。
         */
        readonly includeAssetHistory?: boolean;
    }
    /**
     * 运行时诊断采集上下文。
     */
    export interface RuntimeDiagnosticsCaptureContext {
        /**
         * 当前快照序号。
         */
        readonly sequence: number;
        /**
         * 当前捕获时间戳。
         */
        readonly capturedAt: number;
        /**
         * 诊断模块运行时长，单位毫秒。
         */
        readonly uptimeMs: number;
        /**
         * 归一化后的采集选项。
         */
        readonly options: Required<RuntimeDiagnosticsCaptureOptions>;
    }
    /**
     * 运行时诊断总快照。
     */
    export interface RuntimeDiagnosticsSnapshot {
        /**
         * 当前快照序号。
         */
        readonly sequence: number;
        /**
         * 捕获时间戳。
         */
        readonly capturedAt: number;
        /**
         * 诊断模块运行时长，单位毫秒。
         */
        readonly uptimeMs: number;
        /**
         * 框架模块链快照。
         */
        readonly framework: FLFrameworkDiagnosticsSnapshot;
        /**
         * 内存诊断快照。
         */
        readonly memory: RuntimeMemorySnapshot;
        /**
         * 各 provider 输出的诊断区块。
         */
        readonly sections: RuntimeDiagnosticsSection[];
        /**
         * 全局问题列表。
         */
        readonly issues: RuntimeDiagnosticsIssue[];
    }
}
declare module "src/diagnostics/runtime-profiler-types" {
    import { FLLogEntry, FLLogLevel } from "src/base/fl-logger";
    import { RuntimeDiagnosticsCaptureOptions, RuntimeDiagnosticsSnapshot, RuntimeMemorySnapshot } from "src/diagnostics/runtime-diagnostics-types";
    /**
     * Runtime Profiler 计数器。
     * 用于承载宿主引擎 Profiler 暴露的扩展指标，例如 Cocos 的 logic/render/physics/frame 耗时或内存计数。
     */
    export interface RuntimeProfilerCounter {
        /** 计数器稳定名称。 */
        readonly name: string;
        /** 计数器展示名称。 */
        readonly label?: string;
        /** 当前计数器值。 */
        readonly value: number | string | boolean | null;
        /** 计数器单位。 */
        readonly unit?: string;
        /** 计数器数据来源。 */
        readonly source?: string;
    }
    /**
     * Runtime Profiler 计数器索引。
     */
    export interface RuntimeProfilerCounterMap {
        /** 按计数器稳定名称索引的计数器。 */
        readonly [name: string]: RuntimeProfilerCounter;
    }
    /**
     * Runtime Profiler 可配置项。
     */
    export interface RuntimeProfilerOptions {
        /** 最大帧采样数量。 */
        readonly maxFrameSamples?: number;
        /** 最大趋势采样数量。 */
        readonly maxTrendSamples?: number;
        /** 最大日志缓存数量。 */
        readonly maxLogEntries?: number;
        /** 最大时间线事件缓存数量。 */
        readonly maxTimelineEvents?: number;
        /** 最大资源归因记录数量。 */
        readonly maxResourceAttributions?: number;
        /** 慢帧阈值，单位毫秒。 */
        readonly slowFrameThresholdMs?: number;
        /** 健康告警阈值。 */
        readonly healthThresholds?: RuntimeProfilerHealthThresholdOptions;
        /** 专业 profiler 监控配置。 */
        readonly monitor?: RuntimeProfilerMonitorOptions;
    }
    /**
     * Runtime Profiler 当前生效配置。
     */
    export interface RuntimeProfilerSettings {
        /** 最大帧采样数量。 */
        readonly maxFrameSamples: number;
        /** 最大趋势采样数量。 */
        readonly maxTrendSamples: number;
        /** 最大日志缓存数量。 */
        readonly maxLogEntries: number;
        /** 最大时间线事件缓存数量。 */
        readonly maxTimelineEvents: number;
        /** 最大资源归因记录数量。 */
        readonly maxResourceAttributions: number;
        /** 慢帧阈值，单位毫秒。 */
        readonly slowFrameThresholdMs: number;
        /** 健康告警阈值。 */
        readonly healthThresholds: RuntimeProfilerHealthThresholds;
        /** 专业 profiler 监控配置。 */
        readonly monitor: RuntimeProfilerMonitorSettings;
    }
    /**
     * 引擎渲染性能统计。
     */
    export interface RuntimeProfilerRenderStats {
        /** 当前运行环境是否提供渲染统计。 */
        readonly supported: boolean;
        /** 数据来源，例如 `cocos-gfx-device`、`unity-profiler`。 */
        readonly source: string;
        /** Draw Call 数量。 */
        readonly drawCalls?: number;
        /** Instance 数量。 */
        readonly instances?: number;
        /** Batch 数量；只有宿主 profiler 暴露时才有值。 */
        readonly batches?: number;
        /** 三角形数量。 */
        readonly triangles?: number;
        /** 顶点数量；如果引擎不直接暴露，可由适配器估算。 */
        readonly vertices?: number;
        /** 当前场景节点数量；由 adapter 统计，可能是估算值。 */
        readonly nodeCount?: number;
        /** 材质数量；只有宿主 profiler 或 adapter 暴露时才有值。 */
        readonly materialCount?: number;
        /** Shader 数量；只有宿主 profiler 或 adapter 暴露时才有值。 */
        readonly shaderCount?: number;
        /** CPU frame breakdown，单位毫秒；只有宿主 profiler 暴露时才有值。 */
        readonly cpuFrameMs?: number;
        /** GPU frame breakdown，单位毫秒；只有宿主 profiler 暴露时才有值。 */
        readonly gpuFrameMs?: number;
        /** 纹理显存/纹理内存，单位字节。 */
        readonly textureMemoryBytes?: number;
        /** Buffer 显存/缓冲内存，单位字节。 */
        readonly bufferMemoryBytes?: number;
        /** 渲染器名称。 */
        readonly renderer?: string;
        /** GPU/驱动厂商。 */
        readonly vendor?: string;
        /** 图形 API。 */
        readonly gfxAPI?: string | number;
        /** 宿主引擎 Profiler 原始计数器。 */
        readonly counters?: readonly RuntimeProfilerCounter[];
        /** 宿主引擎 Profiler 原始计数器索引，便于按名称读取。 */
        readonly counterMap?: RuntimeProfilerCounterMap;
        /** 采样备注，例如“顶点由三角面估算”。 */
        readonly notes?: readonly string[];
    }
    /**
     * Runtime Profiler 渲染采样器。
     * 由 Cocos / Unity / Godot 等引擎适配层提供，核心模块只消费统一快照协议。
     */
    export interface IRuntimeProfilerRenderSampler {
        /**
         * 采集当前引擎渲染统计快照。
         * @returns 渲染统计快照。
         */
        captureRenderStats(): RuntimeProfilerRenderStats;
    }
    /**
     * Runtime Profiler 内存采样上下文。
     * 由核心模块在采集快照时传给引擎适配器，用于合并默认内存和渲染内存信息。
     */
    export interface RuntimeProfilerMemorySamplerContext {
        /** 当前采样时间戳，单位毫秒。*/
        readonly capturedAt: number;
        /** 默认 JS/Node 内存快照。*/
        readonly baseMemory: RuntimeMemorySnapshot;
        /** 当前渲染采样结果。*/
        readonly render: RuntimeProfilerRenderStats;
    }
    /**
     * Runtime Profiler 内存采样器。
     * 由 Cocos / Unity / Godot 等引擎适配层提供，用于补充宿主总内存、显存、贴图和 buffer 等指标。
     */
    export interface IRuntimeProfilerMemorySampler {
        /**
         * 采集当前宿主内存统计快照。
         * @param context 内存采样上下文。
         * @returns 内存统计快照。
         */
        captureMemoryStats(context: RuntimeProfilerMemorySamplerContext): RuntimeMemorySnapshot;
    }
    /** Runtime Profiler 元数据值。 */
    export type RuntimeProfilerMetadataValue = string | number | boolean | null;
    /**
     * Runtime Profiler 宿主环境信息。
     * 由 Cocos / Unity / Godot adapter 或业务项目补充，用于诊断包定位运行环境。
     */
    export interface RuntimeProfilerEnvironmentInfo {
        /** 宿主引擎名称，例如 `cocos`、`godot`、`unity`。 */
        readonly engine?: string;
        /** 宿主引擎版本。 */
        readonly engineVersion?: string;
        /** 运行时名称，例如 `browser`、`native`、`node`。 */
        readonly runtime?: string;
        /** 平台标识，例如 `web-desktop`、`android`、`ios`。 */
        readonly platform?: string | number;
        /** 操作系统标识。 */
        readonly os?: string;
        /** 语言环境。 */
        readonly language?: string;
        /** 渲染器名称。 */
        readonly renderer?: string;
        /** GPU/驱动厂商。 */
        readonly vendor?: string;
        /** 图形 API。 */
        readonly gfxAPI?: string | number;
        /** 浏览器 userAgent；原生平台可为空。 */
        readonly userAgent?: string;
        /** 应用版本或业务版本。 */
        readonly appVersion?: string;
        /** 构建类型，例如 `development`、`release`。 */
        readonly buildType?: string;
        /** 宿主环境采样备注。 */
        readonly notes?: readonly string[];
        /** 项目自定义环境元数据。 */
        readonly metadata?: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
    }
    /**
     * Runtime Profiler 宿主动作执行请求。
     * 由运行时 UI、远程调试面板或测试代码发起，核心模块和宿主 adapter 共同消费。
     */
    export interface RuntimeProfilerActionExecutionRequest {
        /** 动作稳定 id。 */
        readonly actionId: string;
        /** 目标面板 id；没有时可由 actionId 反推。 */
        readonly panelId?: string;
        /** 目标控制项 key。 */
        readonly controlKey?: string;
        /** 动作输入值。 */
        readonly value?: RuntimeProfilerControlValue;
        /** 导出 / copy inspector 时可复用的 inspector 采集配置。 */
        readonly inspectorOptions?: RuntimeProfilerInspectorOptions;
        /** 导出 runtime report 时可复用的报告配置。 */
        readonly reportOptions?: RuntimeProfilerReportOptions;
        /** 导出诊断包时可复用的诊断包配置。 */
        readonly bundleOptions?: RuntimeProfilerDiagnosticBundleOptions;
        /** 分发诊断包时可复用的分发配置。 */
        readonly dispatchOptions?: RuntimeProfilerDiagnosticBundleDispatchOptions;
    }
    /**
     * Runtime Profiler 宿主动作执行上下文。
     * 核心模块会把当前 controls / inspector / settings 快照统一传给宿主 adapter。
     */
    export interface RuntimeProfilerActionExecutionContext {
        /** 原始请求。 */
        readonly request: RuntimeProfilerActionExecutionRequest;
        /** 匹配到的动作声明。 */
        readonly action: RuntimeProfilerInspectorAction | null;
        /** 当前 controls 快照。 */
        readonly controls: RuntimeProfilerControlSnapshot;
        /** 当前 inspector 快照。 */
        readonly inspector: RuntimeProfilerInspectorSnapshot;
        /** 当前 profiler 配置。 */
        readonly settings: RuntimeProfilerSettings;
    }
    /** Runtime Profiler 动作执行结果。 */
    export interface RuntimeProfilerActionExecutionResult {
        /** 动作稳定 id。 */
        readonly actionId: string;
        /** 是否已被核心模块或宿主 adapter 接管。 */
        readonly handled: boolean;
        /** 是否执行成功。 */
        readonly success: boolean;
        /** 动作类型。 */
        readonly kind?: RuntimeProfilerInspectorActionKind;
        /** 目标控制项 key。 */
        readonly controlKey?: string;
        /** 动作执行后返回的值。 */
        readonly value?: RuntimeProfilerControlValue;
        /** 动作返回的文本，例如 copy report。 */
        readonly text?: string;
        /** 动作执行消息。 */
        readonly message?: string;
        /** 执行后配置快照。 */
        readonly settings?: RuntimeProfilerSettings;
        /** 执行后 controls 快照。 */
        readonly controls?: RuntimeProfilerControlSnapshot;
        /** 执行后 inspector 快照。 */
        readonly inspector?: RuntimeProfilerInspectorSnapshot;
        /** 执行后生成的诊断包。 */
        readonly bundle?: RuntimeProfilerDiagnosticBundle;
        /** 执行后生成的诊断包分发摘要。 */
        readonly dispatch?: RuntimeProfilerDiagnosticBundleDispatchSummary;
    }
    /**
     * Runtime Profiler 跨引擎宿主 adapter。
     * 用一套协议承接 render / memory sampling 以及宿主特有 profiler 动作。
     */
    export interface IRuntimeProfilerHostAdapter {
        /**
         * 采集宿主环境信息。
         * @returns 运行环境信息；取不到的字段应保持为空，不伪造数据。
         */
        captureEnvironmentInfo?(): RuntimeProfilerEnvironmentInfo;
        /**
         * 采集当前引擎渲染统计快照。
         * @returns 渲染统计快照。
         */
        captureRenderStats?(): RuntimeProfilerRenderStats;
        /**
         * 采集当前宿主内存统计快照。
         * @param context 内存采样上下文。
         * @returns 内存统计快照。
         */
        captureMemoryStats?(context: RuntimeProfilerMemorySamplerContext): RuntimeMemorySnapshot;
        /**
         * 执行宿主特有 profiler 动作。
         * @param request 动作执行请求。
         * @param context 动作执行上下文。
         * @returns 宿主动作执行结果；返回 null / undefined 表示未处理。
         */
        executeProfilerAction?(request: RuntimeProfilerActionExecutionRequest, context: RuntimeProfilerActionExecutionContext): RuntimeProfilerActionExecutionResult | null | undefined;
    }
    /**
     * 单帧性能采样。
     */
    export interface RuntimeProfilerFrameSample {
        /** 采样时间戳，单位毫秒。 */
        readonly timestamp: number;
        /** 当前帧耗时，单位毫秒。 */
        readonly deltaMs: number;
        /** 当前帧换算 FPS。 */
        readonly fps: number;
    }
    /**
     * 帧性能统计摘要。
     */
    export interface RuntimeProfilerFrameStats {
        /** 有效帧采样数量。 */
        readonly sampleCount: number;
        /** 最新 FPS。 */
        readonly currentFps: number;
        /** 平均 FPS。 */
        readonly averageFps: number;
        /** 最低 FPS。 */
        readonly minFps: number;
        /** 最高 FPS。 */
        readonly maxFps: number;
        /** 最新帧耗时，单位毫秒。 */
        readonly currentFrameMs: number;
        /** 平均帧耗时，单位毫秒。 */
        readonly averageFrameMs: number;
        /** 最小帧耗时，单位毫秒。 */
        readonly minFrameMs: number;
        /** 最大帧耗时，单位毫秒。 */
        readonly maxFrameMs: number;
        /** 慢帧数量。 */
        readonly slowFrameCount: number;
        /** 慢帧占比。 */
        readonly slowFrameRatio: number;
        /** 原始帧采样。 */
        readonly samples: readonly RuntimeProfilerFrameSample[];
    }
    /**
     * Runtime Profiler 日志查询条件。
     */
    export interface RuntimeProfilerLogQueryOptions {
        /** 精确匹配日志等级。 */
        readonly levels?: readonly FLLogLevel[];
        /** 最低日志等级。 */
        readonly minLevel?: FLLogLevel;
        /** 文本搜索条件。 */
        readonly searchText?: string;
        /** 仅返回大于该序号的日志。 */
        readonly sinceSequence?: number;
        /** 返回数量上限。 */
        readonly limit?: number;
        /** 是否按新日志在前返回。 */
        readonly reverse?: boolean;
    }
    /**
     * Runtime Profiler 日志统计摘要。
     */
    export interface RuntimeProfilerLogSummary {
        /** 当前缓冲中的日志总数。 */
        readonly totalCount: number;
        /** 本次查询可见日志数。 */
        readonly visibleCount: number;
        /** debug 数量。 */
        readonly debugCount: number;
        /** info 数量。 */
        readonly infoCount: number;
        /** warn 数量。 */
        readonly warnCount: number;
        /** error 数量。 */
        readonly errorCount: number;
        /** group 数量。 */
        readonly groupCount: number;
        /** groupEnd 数量。 */
        readonly groupEndCount: number;
    }
    /** Runtime Profiler 时间线事件级别。 */
    export type RuntimeProfilerTimelineSeverity = "info" | "warning" | "error";
    /** Runtime Profiler 时间线事件分类。 */
    export type RuntimeProfilerTimelineCategory = "framework" | "ui" | "asset" | "network" | "procedure" | "entity" | "objectPool" | "render" | "memory" | "log" | "custom";
    /** Runtime Profiler 时间线事件输入。 */
    export interface RuntimeProfilerTimelineEventInput {
        /** 稳定事件分类；允许 adapter 使用自定义分类保持向前兼容。 */
        readonly category: RuntimeProfilerTimelineCategory | string;
        /** 事件名称。 */
        readonly name: string;
        /** 事件来源，例如模块、adapter 或系统名。 */
        readonly source?: string;
        /** 事件级别，默认 `info`。 */
        readonly severity?: RuntimeProfilerTimelineSeverity;
        /** 事件时间戳，单位毫秒，默认 `Date.now()`。 */
        readonly timestamp?: number;
        /** 事件持续时间，单位毫秒。 */
        readonly durationMs?: number;
        /** 归属对象类型，例如 `ui`、`entity`、`asset` 或 `network`。 */
        readonly ownerType?: string;
        /** 归属对象 id。 */
        readonly ownerId?: string;
        /** 关联 id，用于把一组事件串成同一条链路。 */
        readonly correlationId?: string;
        /** 过滤和聚合标签。 */
        readonly tags?: readonly string[];
        /** 结构化附加数据。移动端运行时应保持小对象。 */
        readonly data?: Readonly<Record<string, unknown>>;
    }
    /** RuntimeProfilerModule 缓存的时间线事件。 */
    export interface RuntimeProfilerTimelineEvent extends RuntimeProfilerTimelineEventInput {
        /** Profiler 内单调递增事件序号。 */
        readonly sequence: number;
        /** 事件时间戳，单位毫秒。 */
        readonly timestamp: number;
        /** 事件级别。 */
        readonly severity: RuntimeProfilerTimelineSeverity;
    }
    /** Runtime Profiler 时间线查询参数。 */
    export interface RuntimeProfilerTimelineQueryOptions {
        /** 按分类过滤。 */
        readonly categories?: readonly string[];
        /** 按级别过滤。 */
        readonly severities?: readonly RuntimeProfilerTimelineSeverity[];
        /** 按来源过滤。 */
        readonly sources?: readonly string[];
        /** 对分类、名称、来源、归属和标签做文本搜索。 */
        readonly searchText?: string;
        /** 仅返回序号大于该值的事件。 */
        readonly sinceSequence?: number;
        /** 返回数量上限。 */
        readonly limit?: number;
        /** 是否按新事件在前返回。 */
        readonly reverse?: boolean;
    }
    /** 时间线分类摘要。 */
    export interface RuntimeProfilerTimelineCategorySummary {
        /** 时间线分类。 */
        readonly category: string;
        /** 该分类事件数量。 */
        readonly count: number;
        /** 该分类 warning 事件数量。 */
        readonly warningCount: number;
        /** 该分类 error 事件数量。 */
        readonly errorCount: number;
    }
    /** 时间线摘要。 */
    export interface RuntimeProfilerTimelineSummary {
        /** 当前缓冲中的时间线事件总数。 */
        readonly totalCount: number;
        /** 本次查询可见时间线事件数。 */
        readonly visibleCount: number;
        /** 当前缓冲中的 warning 事件数量。 */
        readonly warningCount: number;
        /** 当前缓冲中的 error 事件数量。 */
        readonly errorCount: number;
        /** 按分类聚合的摘要。 */
        readonly categories: readonly RuntimeProfilerTimelineCategorySummary[];
    }
    /** Runtime Profiler 资源类型。 */
    export type RuntimeProfilerResourceKind = "bundle" | "asset" | "prefab" | "texture" | "buffer" | "material" | "audio" | "scene" | "script" | "custom";
    /** Runtime Profiler 资源归因输入。 */
    export interface RuntimeProfilerResourceAttributionInput {
        /** 稳定归因 id，建议带模块前缀避免冲突。 */
        readonly id: string;
        /** 资源类型；允许 adapter 使用自定义类型保持向前兼容。 */
        readonly kind: RuntimeProfilerResourceKind | string;
        /** 资源 key、路径、url、bundle key 或引擎原生 id。 */
        readonly key: string;
        /** 来源，例如 `FLAssetModule`、`cocos` 或 `unity`。 */
        readonly source?: string;
        /** 所有者类型，例如 `ui`、`entity`、`procedure` 或 `system`。 */
        readonly ownerType?: string;
        /** 所有者 id。 */
        readonly ownerId?: string;
        /** 所有者展示名。 */
        readonly ownerName?: string;
        /** 引用计数。 */
        readonly refCount?: number;
        /** 估算 CPU/运行时内存，单位字节。 */
        readonly sizeBytes?: number;
        /** 估算 GPU 内存，单位字节。 */
        readonly gpuMemoryBytes?: number;
        /** 资源依赖 id 或 key。 */
        readonly dependencies?: readonly string[];
        /** 过滤和聚合标签。 */
        readonly tags?: readonly string[];
        /** 结构化附加数据。移动端运行时应保持小对象。 */
        readonly data?: Readonly<Record<string, unknown>>;
    }
    /** RuntimeProfilerModule 缓存的资源归因记录。 */
    export interface RuntimeProfilerResourceAttribution extends RuntimeProfilerResourceAttributionInput {
        /** 最后更新时间戳，单位毫秒。 */
        readonly lastUpdated: number;
    }
    /** Runtime Profiler 资源归因查询参数。 */
    export interface RuntimeProfilerResourceQueryOptions {
        /** 按资源类型过滤。 */
        readonly kinds?: readonly string[];
        /** 按所有者类型过滤。 */
        readonly ownerTypes?: readonly string[];
        /** 按来源过滤。 */
        readonly sources?: readonly string[];
        /** 对 id、类型、key、所有者、来源、依赖和标签做文本搜索。 */
        readonly searchText?: string;
        /** 返回数量上限。 */
        readonly limit?: number;
        /** 是否按最近更新在前返回。 */
        readonly reverse?: boolean;
    }
    /** 资源归因分组摘要。 */
    export interface RuntimeProfilerResourceGroupSummary {
        /** 分组 key。 */
        readonly key: string;
        /** 分组记录数量。 */
        readonly count: number;
        /** 分组 CPU/运行时内存估算，单位字节。 */
        readonly sizeBytes: number;
        /** 分组 GPU 内存估算，单位字节。 */
        readonly gpuMemoryBytes: number;
    }
    /** 资源归因摘要。 */
    export interface RuntimeProfilerResourceSummary {
        /** 当前缓冲中的资源归因记录总数。 */
        readonly totalCount: number;
        /** 本次查询可见资源归因记录数。 */
        readonly visibleCount: number;
        /** 可见资源 CPU/运行时内存估算总量，单位字节。 */
        readonly totalSizeBytes: number;
        /** 可见资源 GPU 内存估算总量，单位字节。 */
        readonly totalGpuMemoryBytes: number;
        /** 可见资源依赖数量。 */
        readonly dependencyCount: number;
        /** 按资源类型聚合的摘要。 */
        readonly byKind: readonly RuntimeProfilerResourceGroupSummary[];
        /** 按所有者类型聚合的摘要。 */
        readonly byOwnerType: readonly RuntimeProfilerResourceGroupSummary[];
    }
    /** Runtime Profiler 健康状态。 */
    export type RuntimeProfilerHealthSeverity = "ok" | "warning" | "error";
    /** Runtime Profiler 健康告警。 */
    export interface RuntimeProfilerHealthAlert {
        /** 告警级别。 */
        readonly severity: Exclude<RuntimeProfilerHealthSeverity, "ok">;
        /** 告警来源。 */
        readonly source: string;
        /** 告警说明。 */
        readonly message: string;
    }
    /** Runtime Profiler 健康摘要。 */
    export interface RuntimeProfilerHealthSummary {
        /** 当前最严重的健康状态。 */
        readonly severity: RuntimeProfilerHealthSeverity;
        /** 错误数量。 */
        readonly errorCount: number;
        /** 警告数量。 */
        readonly warningCount: number;
        /** 告警列表。 */
        readonly alerts: readonly RuntimeProfilerHealthAlert[];
    }
    /** Runtime Profiler 健康阈值配置。 */
    export interface RuntimeProfilerHealthThresholdOptions {
        /** 平均 FPS 低于该值时产生 warning。 */
        readonly warnAverageFps?: number;
        /** 平均 FPS 低于该值时产生 error。 */
        readonly errorAverageFps?: number;
        /** 慢帧比例达到该值时产生 warning。 */
        readonly warnSlowFrameRatio?: number;
        /** 慢帧比例达到该值时产生 error。 */
        readonly errorSlowFrameRatio?: number;
        /** Draw Call 达到该值时产生 warning。 */
        readonly warnDrawCalls?: number;
        /** 三角形数量达到该值时产生 warning。 */
        readonly warnTriangles?: number;
        /** GPU/渲染资源内存达到该字节数时产生 warning。 */
        readonly warnGpuMemoryBytes?: number;
        /** GPU/渲染资源内存达到该字节数时产生 error。 */
        readonly errorGpuMemoryBytes?: number;
        /** 趋势窗口内内存上涨达到该字节数时产生 warning。 */
        readonly warnMemoryGrowthBytes?: number;
        /** 趋势窗口内内存上涨达到该字节数时产生 error。 */
        readonly errorMemoryGrowthBytes?: number;
    }
    /** Runtime Profiler 生效健康阈值。 */
    export interface RuntimeProfilerHealthThresholds {
        /** 平均 FPS 低于该值时产生 warning。 */
        readonly warnAverageFps: number;
        /** 平均 FPS 低于该值时产生 error。 */
        readonly errorAverageFps: number;
        /** 慢帧比例达到该值时产生 warning。 */
        readonly warnSlowFrameRatio: number;
        /** 慢帧比例达到该值时产生 error。 */
        readonly errorSlowFrameRatio: number;
        /** Draw Call 达到该值时产生 warning。 */
        readonly warnDrawCalls: number;
        /** 三角形数量达到该值时产生 warning。 */
        readonly warnTriangles: number;
        /** GPU/渲染资源内存达到该字节数时产生 warning。 */
        readonly warnGpuMemoryBytes: number;
        /** GPU/渲染资源内存达到该字节数时产生 error。 */
        readonly errorGpuMemoryBytes: number;
        /** 趋势窗口内内存上涨达到该字节数时产生 warning。 */
        readonly warnMemoryGrowthBytes: number;
        /** 趋势窗口内内存上涨达到该字节数时产生 error。 */
        readonly errorMemoryGrowthBytes: number;
    }
    /** Runtime Profiler 规则检测范围。 */
    export type RuntimeProfilerRuleScope = "performance" | "memory" | "resources" | "logs" | "framework" | "ui" | "entity" | "network" | "objectPool" | "diagnostics";
    /** Runtime Profiler 规则阈值配置。 */
    export interface RuntimeProfilerRuleThresholdOptions {
        /** warning 级日志数量阈值。 */
        readonly warnLogCount?: number;
        /** error 级日志数量阈值。 */
        readonly errorLogCount?: number;
        /** warning 级资源记录数量阈值。 */
        readonly warnResourceCount?: number;
        /** error 级资源记录数量阈值。 */
        readonly errorResourceCount?: number;
        /** warning 级资源 CPU 内存阈值，单位字节。 */
        readonly warnResourceMemoryBytes?: number;
        /** error 级资源 CPU 内存阈值，单位字节。 */
        readonly errorResourceMemoryBytes?: number;
        /** warning 级资源 GPU 内存阈值，单位字节。 */
        readonly warnResourceGpuMemoryBytes?: number;
        /** error 级资源 GPU 内存阈值，单位字节。 */
        readonly errorResourceGpuMemoryBytes?: number;
        /** warning 级 UI 活跃数量阈值。 */
        readonly warnActiveUiCount?: number;
        /** warning 级 UI 活跃数量单次增长阈值。 */
        readonly warnActiveUiGrowthCount?: number;
        /** error 级 UI 活跃数量单次增长阈值。 */
        readonly errorActiveUiGrowthCount?: number;
        /** warning 级实体活跃数量阈值。 */
        readonly warnActiveEntityCount?: number;
        /** warning 级实体活跃数量单次增长阈值。 */
        readonly warnActiveEntityGrowthCount?: number;
        /** error 级实体活跃数量单次增长阈值。 */
        readonly errorActiveEntityGrowthCount?: number;
        /** warning 级对象池活跃数量阈值。 */
        readonly warnActiveObjectPoolCount?: number;
        /** warning 级对象池活跃数量单次增长阈值。 */
        readonly warnActiveObjectPoolGrowthCount?: number;
        /** error 级对象池活跃数量单次增长阈值。 */
        readonly errorActiveObjectPoolGrowthCount?: number;
        /** warning 级资源记录数量单次增长阈值。 */
        readonly warnResourceGrowthCount?: number;
        /** error 级资源记录数量单次增长阈值。 */
        readonly errorResourceGrowthCount?: number;
        /** warning 级内存持续增长阈值，单位字节。 */
        readonly warnSustainedMemoryGrowthBytes?: number;
        /** error 级内存持续增长阈值，单位字节。 */
        readonly errorSustainedMemoryGrowthBytes?: number;
        /** warning 级资源数量持续增长阈值。 */
        readonly warnSustainedResourceGrowthCount?: number;
        /** error 级资源数量持续增长阈值。 */
        readonly errorSustainedResourceGrowthCount?: number;
        /** warning 级资源 CPU 内存持续增长阈值，单位字节。 */
        readonly warnSustainedResourceMemoryGrowthBytes?: number;
        /** error 级资源 CPU 内存持续增长阈值，单位字节。 */
        readonly errorSustainedResourceMemoryGrowthBytes?: number;
        /** warning 级资源 GPU 内存持续增长阈值，单位字节。 */
        readonly warnSustainedResourceGpuMemoryGrowthBytes?: number;
        /** error 级资源 GPU 内存持续增长阈值，单位字节。 */
        readonly errorSustainedResourceGpuMemoryGrowthBytes?: number;
        /** warning 级 UI 活跃数量持续增长阈值。 */
        readonly warnSustainedActiveUiGrowthCount?: number;
        /** error 级 UI 活跃数量持续增长阈值。 */
        readonly errorSustainedActiveUiGrowthCount?: number;
        /** warning 级实体活跃数量持续增长阈值。 */
        readonly warnSustainedActiveEntityGrowthCount?: number;
        /** error 级实体活跃数量持续增长阈值。 */
        readonly errorSustainedActiveEntityGrowthCount?: number;
        /** warning 级对象池活跃数量持续增长阈值。 */
        readonly warnSustainedActiveObjectPoolGrowthCount?: number;
        /** error 级对象池活跃数量持续增长阈值。 */
        readonly errorSustainedActiveObjectPoolGrowthCount?: number;
        /** warning 级网络问题数量阈值。 */
        readonly warnNetworkIssueCount?: number;
        /** warning 级诊断问题数量阈值。 */
        readonly warnDiagnosticsIssueCount?: number;
        /** error 级诊断问题数量阈值。 */
        readonly errorDiagnosticsIssueCount?: number;
    }
    /** Runtime Profiler 生效规则阈值。 */
    export interface RuntimeProfilerRuleThresholds {
        /** warning 级日志数量阈值。 */
        readonly warnLogCount: number;
        /** error 级日志数量阈值。 */
        readonly errorLogCount: number;
        /** warning 级资源记录数量阈值。 */
        readonly warnResourceCount: number;
        /** error 级资源记录数量阈值。 */
        readonly errorResourceCount: number;
        /** warning 级资源 CPU 内存阈值，单位字节。 */
        readonly warnResourceMemoryBytes: number;
        /** error 级资源 CPU 内存阈值，单位字节。 */
        readonly errorResourceMemoryBytes: number;
        /** warning 级资源 GPU 内存阈值，单位字节。 */
        readonly warnResourceGpuMemoryBytes: number;
        /** error 级资源 GPU 内存阈值，单位字节。 */
        readonly errorResourceGpuMemoryBytes: number;
        /** warning 级 UI 活跃数量阈值。 */
        readonly warnActiveUiCount: number;
        /** warning 级 UI 活跃数量单次增长阈值。 */
        readonly warnActiveUiGrowthCount: number;
        /** error 级 UI 活跃数量单次增长阈值。 */
        readonly errorActiveUiGrowthCount: number;
        /** warning 级实体活跃数量阈值。 */
        readonly warnActiveEntityCount: number;
        /** warning 级实体活跃数量单次增长阈值。 */
        readonly warnActiveEntityGrowthCount: number;
        /** error 级实体活跃数量单次增长阈值。 */
        readonly errorActiveEntityGrowthCount: number;
        /** warning 级对象池活跃数量阈值。 */
        readonly warnActiveObjectPoolCount: number;
        /** warning 级对象池活跃数量单次增长阈值。 */
        readonly warnActiveObjectPoolGrowthCount: number;
        /** error 级对象池活跃数量单次增长阈值。 */
        readonly errorActiveObjectPoolGrowthCount: number;
        /** warning 级资源记录数量单次增长阈值。 */
        readonly warnResourceGrowthCount: number;
        /** error 级资源记录数量单次增长阈值。 */
        readonly errorResourceGrowthCount: number;
        /** warning 级内存持续增长阈值，单位字节。 */
        readonly warnSustainedMemoryGrowthBytes: number;
        /** error 级内存持续增长阈值，单位字节。 */
        readonly errorSustainedMemoryGrowthBytes: number;
        /** warning 级资源数量持续增长阈值。 */
        readonly warnSustainedResourceGrowthCount: number;
        /** error 级资源数量持续增长阈值。 */
        readonly errorSustainedResourceGrowthCount: number;
        /** warning 级资源 CPU 内存持续增长阈值，单位字节。 */
        readonly warnSustainedResourceMemoryGrowthBytes: number;
        /** error 级资源 CPU 内存持续增长阈值，单位字节。 */
        readonly errorSustainedResourceMemoryGrowthBytes: number;
        /** warning 级资源 GPU 内存持续增长阈值，单位字节。 */
        readonly warnSustainedResourceGpuMemoryGrowthBytes: number;
        /** error 级资源 GPU 内存持续增长阈值，单位字节。 */
        readonly errorSustainedResourceGpuMemoryGrowthBytes: number;
        /** warning 级 UI 活跃数量持续增长阈值。 */
        readonly warnSustainedActiveUiGrowthCount: number;
        /** error 级 UI 活跃数量持续增长阈值。 */
        readonly errorSustainedActiveUiGrowthCount: number;
        /** warning 级实体活跃数量持续增长阈值。 */
        readonly warnSustainedActiveEntityGrowthCount: number;
        /** error 级实体活跃数量持续增长阈值。 */
        readonly errorSustainedActiveEntityGrowthCount: number;
        /** warning 级对象池活跃数量持续增长阈值。 */
        readonly warnSustainedActiveObjectPoolGrowthCount: number;
        /** error 级对象池活跃数量持续增长阈值。 */
        readonly errorSustainedActiveObjectPoolGrowthCount: number;
        /** warning 级网络问题数量阈值。 */
        readonly warnNetworkIssueCount: number;
        /** warning 级诊断问题数量阈值。 */
        readonly warnDiagnosticsIssueCount: number;
        /** error 级诊断问题数量阈值。 */
        readonly errorDiagnosticsIssueCount: number;
    }
    /** Runtime Profiler 专业监控配置。 */
    export interface RuntimeProfilerMonitorOptions {
        /** 是否启用 profiler 监控。 */
        readonly enabled?: boolean;
        /** release 构建是否允许 profiler。 */
        readonly allowInRelease?: boolean;
        /** 当前构建类型；传入 `release`/`production` 时会触发 release 保护。 */
        readonly buildType?: string;
        /** 建议采样间隔，单位毫秒。 */
        readonly samplingIntervalMs?: number;
        /** 建议面板刷新间隔，单位毫秒。 */
        readonly panelRefreshIntervalMs?: number;
        /** 持续趋势规则最小观察窗口，单位毫秒；用于避免冷启动阶段误判为泄漏。 */
        readonly minSustainedTrendWindowMs?: number;
        /** 是否允许远程上报。 */
        readonly remoteUploadEnabled?: boolean;
        /** 面板详情最大行数。 */
        readonly maxPanelLines?: number;
        /** 日志面板最大行数。 */
        readonly maxLogLines?: number;
        /** 是否保留原始日志 message/optionalParams；默认关闭，只保留脱敏文本。 */
        readonly captureLogPayloads?: boolean;
        /** 是否对 profiler 缓冲和导出的日志文本做脱敏；默认开启。 */
        readonly redactLogText?: boolean;
        /** 自定义日志脱敏正则字符串；匹配片段会替换为 `[redacted]`。 */
        readonly logRedactionPatterns?: readonly string[];
        /** 内置规则阈值。 */
        readonly rules?: RuntimeProfilerRuleThresholdOptions;
    }
    /** Runtime Profiler 生效专业监控配置。 */
    export interface RuntimeProfilerMonitorSettings {
        /** 是否启用 profiler 监控。 */
        readonly enabled: boolean;
        /** release 构建是否允许 profiler。 */
        readonly allowInRelease: boolean;
        /** 当前构建类型；未显式配置时由宿主环境采样。 */
        readonly buildType?: string;
        /** 建议采样间隔，单位毫秒。 */
        readonly samplingIntervalMs: number;
        /** 建议面板刷新间隔，单位毫秒。 */
        readonly panelRefreshIntervalMs: number;
        /** 持续趋势规则最小观察窗口，单位毫秒；用于避免冷启动阶段误判为泄漏。 */
        readonly minSustainedTrendWindowMs: number;
        /** 是否允许远程上报。 */
        readonly remoteUploadEnabled: boolean;
        /** 面板详情最大行数。 */
        readonly maxPanelLines: number;
        /** 日志面板最大行数。 */
        readonly maxLogLines: number;
        /** 是否保留原始日志 message/optionalParams；默认关闭，只保留脱敏文本。 */
        readonly captureLogPayloads: boolean;
        /** 是否对 profiler 缓冲和导出的日志文本做脱敏；默认开启。 */
        readonly redactLogText: boolean;
        /** 自定义日志脱敏正则字符串；匹配片段会替换为 `[redacted]`。 */
        readonly logRedactionPatterns: readonly string[];
        /** 内置规则阈值。 */
        readonly rules: RuntimeProfilerRuleThresholds;
    }
    /** Runtime Profiler 控制项值。 */
    export type RuntimeProfilerControlValue = string | number | boolean | null;
    /** Runtime Profiler 控制项类型。 */
    export type RuntimeProfilerControlItemType = "boolean" | "number" | "text" | "readonly";
    /** Runtime Profiler 控制项。 */
    export interface RuntimeProfilerControlItem {
        /** 控制项稳定 key。 */
        readonly key: string;
        /** 控制项展示名称。 */
        readonly label: string;
        /** 控制项分类。 */
        readonly category?: string;
        /** 当前值。 */
        readonly value: RuntimeProfilerControlValue;
        /** 默认值或建议值。 */
        readonly defaultValue?: RuntimeProfilerControlValue;
        /** 控制项类型。 */
        readonly type: RuntimeProfilerControlItemType;
        /** 数值单位。 */
        readonly unit?: string;
        /** UI 是否允许直接编辑。 */
        readonly editable: boolean;
        /** 控制项说明。 */
        readonly description?: string;
    }
    /** Runtime Profiler 控制面板快照。 */
    export interface RuntimeProfilerControlSnapshot {
        /** 采集时间戳，单位毫秒。 */
        readonly capturedAt: number;
        /** 当前 profiler 设置快照。 */
        readonly settings: RuntimeProfilerSettings;
        /** 控制项列表。 */
        readonly items: readonly RuntimeProfilerControlItem[];
        /** 控制面板可用动作。 */
        readonly actions: readonly RuntimeProfilerInspectorAction[];
        /** 当前生效规则阈值。 */
        readonly ruleThresholds: RuntimeProfilerRuleThresholds;
    }
    /** Runtime Profiler 规则趋势证据。 */
    export interface RuntimeProfilerRuleTrendEvidence {
        /** 趋势窗口首个有效值。 */
        readonly baseline: number;
        /** 趋势窗口最新值。 */
        readonly current: number;
        /** 首尾差值，负数会被规则视为 0 增长。 */
        readonly delta: number;
        /** 趋势窗口有效采样数。 */
        readonly sampleCount: number;
        /** 趋势窗口跨度，单位毫秒。 */
        readonly windowMs: number;
        /** 数值单位。 */
        readonly unit?: string;
    }
    /** Runtime Profiler 规则检测结果。 */
    export interface RuntimeProfilerRuleResult {
        /** 规则稳定编号。 */
        readonly id: string;
        /** 规则检测范围。 */
        readonly scope: RuntimeProfilerRuleScope;
        /** 规则显示名称。 */
        readonly label: string;
        /** 规则状态级别。 */
        readonly severity: RuntimeProfilerHealthSeverity;
        /** 规则说明。 */
        readonly message: string;
        /** 当前观测值。 */
        readonly value?: number | string | boolean | null;
        /** 命中的阈值。 */
        readonly threshold?: number | string | boolean | null;
        /** 数值单位。 */
        readonly unit?: string;
        /** 规则补充信息。 */
        readonly detail?: string;
        /** 规则趋势证据。 */
        readonly trend?: RuntimeProfilerRuleTrendEvidence;
    }
    /** Runtime Profiler 诊断归因类型。 */
    export type RuntimeProfilerIncidentKind = "performance" | "memory" | "resources" | "logs" | "framework" | "ui" | "entity" | "procedure" | "network" | "objectPool" | "diagnostics" | "unknown";
    export type RuntimeProfilerIncidentStatus = "new" | "acknowledged" | "muted" | "resolved" | "exported";
    /**
     * Runtime Profiler 诊断事件生命周期状态。
     */
    export interface RuntimeProfilerIncidentLifecycleState {
        /**
         * 诊断事件稳定编号。
         */
        readonly id: string;
        /**
         * 当前生命周期状态。
         */
        readonly status: RuntimeProfilerIncidentStatus;
        /**
         * 首次出现时间戳，单位毫秒。
         */
        readonly firstSeenAt: number;
        /**
         * 最近一次出现时间戳，单位毫秒。
         */
        readonly lastSeenAt: number;
        /**
         * 最近一次状态更新时间戳，单位毫秒。
         */
        readonly updatedAt: number;
        /**
         * 人工确认、静默或解决时记录的备注。
         */
        readonly note?: string;
        /**
         * 最近一次导出时间戳，单位毫秒。
         */
        readonly exportedAt?: number;
        /**
         * 已包含该事件的诊断包编号列表。
         */
        readonly exportedBundleIds?: readonly string[];
    }
    /** Runtime Profiler 诊断归因。 */
    export interface RuntimeProfilerIncident {
        /** 归因稳定编号。 */
        readonly id: string;
        /** 归因类型。 */
        readonly kind: RuntimeProfilerIncidentKind;
        /** 归因级别。 */
        readonly severity: Exclude<RuntimeProfilerHealthSeverity, "ok">;
        /** 面向 UI 展示的标题。 */
        readonly title: string;
        /** 问题摘要。 */
        readonly summary: string;
        /** 归因来源。 */
        readonly source: string;
        /** 证据链，通常包含规则值、阈值、趋势和诊断来源。 */
        readonly evidence: readonly string[];
        /** 建议处理动作。 */
        readonly recommendedActions: readonly string[];
        /** 建议跳转查看的 profiler panel id。 */
        readonly panelIds: readonly string[];
        /** 归因生成时间戳，单位毫秒。 */
        readonly timestamp: number;
        /** 当前生命周期状态。 */
        readonly status: RuntimeProfilerIncidentStatus;
        /** 首次出现时间戳，单位毫秒。 */
        readonly firstSeenAt: number;
        /** 最近一次出现时间戳，单位毫秒。 */
        readonly lastSeenAt: number;
        /** 最近一次状态更新时间戳，单位毫秒。 */
        readonly updatedAt: number;
        /** 人工处理备注。 */
        readonly note?: string;
        /** 最近一次导出时间戳，单位毫秒。 */
        readonly exportedAt?: number;
        /** 已包含该事件的诊断包编号列表。 */
        readonly exportedBundleIds?: readonly string[];
    }
    /** Runtime Profiler Inspector 可视化类型。 */
    export type RuntimeProfilerInspectorVisualKind = "sparkline" | "barChart" | "resourceGraph" | "logList" | "table";
    /** Runtime Profiler Inspector 图表点。 */
    export interface RuntimeProfilerInspectorChartPoint {
        /** 点位标签。 */
        readonly label?: string;
        /** 点位时间戳，单位毫秒。 */
        readonly timestamp?: number;
        /** 点位数值。 */
        readonly value: number;
        /** 点位状态。 */
        readonly severity?: RuntimeProfilerHealthSeverity;
    }
    /** Runtime Profiler Inspector 图表序列。 */
    export interface RuntimeProfilerInspectorChartSeries {
        /** 序列稳定名称。 */
        readonly name: string;
        /** 序列显示名。 */
        readonly label: string;
        /** 数值单位。 */
        readonly unit?: string;
        /** 序列点。 */
        readonly points: readonly RuntimeProfilerInspectorChartPoint[];
        /** 显示最小值。 */
        readonly minValue?: number;
        /** 显示最大值。 */
        readonly maxValue?: number;
        /** 目标值。 */
        readonly targetValue?: number;
        /** warning 阈值。 */
        readonly warningValue?: number;
        /** error 阈值。 */
        readonly errorValue?: number;
    }
    /** Runtime Profiler Inspector 资源/依赖图节点。 */
    export interface RuntimeProfilerInspectorGraphNode {
        /** 节点稳定 id。 */
        readonly id: string;
        /** 节点显示名。 */
        readonly label: string;
        /** 节点类型，例如 owner、asset、texture、dependency。 */
        readonly kind?: string;
        /** 所有者类型。 */
        readonly ownerType?: string;
        /** 所有者 id。 */
        readonly ownerId?: string;
        /** CPU/运行时内存估算，单位字节。 */
        readonly sizeBytes?: number;
        /** GPU 内存估算，单位字节。 */
        readonly gpuMemoryBytes?: number;
        /** 节点状态。 */
        readonly severity?: RuntimeProfilerHealthSeverity;
    }
    /** Runtime Profiler Inspector 资源/依赖图边。 */
    export interface RuntimeProfilerInspectorGraphEdge {
        /** 起点节点 id。 */
        readonly from: string;
        /** 终点节点 id。 */
        readonly to: string;
        /** 边类型，例如 owns、dependsOn。 */
        readonly kind?: string;
        /** 边显示名。 */
        readonly label?: string;
    }
    /** Runtime Profiler Inspector 可视化图例项。 */
    export interface RuntimeProfilerInspectorVisualLegendItem {
        /** 图例稳定名称。 */
        readonly name: string;
        /** 图例显示名。 */
        readonly label: string;
        /** 推荐展示颜色，使用十六进制 RGB，例如 `#66e793`。 */
        readonly color?: string;
        /** 图例说明。 */
        readonly description?: string;
    }
    /** Runtime Profiler Inspector 动作类型。 */
    export type RuntimeProfilerInspectorActionKind = "filter" | "search" | "page" | "copyReport" | "copyBundle" | "dispatchBundle" | "clearLogs" | "toggle" | "configure" | "remoteUpload" | "command";
    /** Runtime Profiler Inspector UI 可选动作。 */
    export interface RuntimeProfilerInspectorAction {
        /** 动作稳定 id。 */
        readonly id: string;
        /** 动作显示名。 */
        readonly label: string;
        /** 动作类型。 */
        readonly kind: RuntimeProfilerInspectorActionKind;
        /** 当前动作值或提示。 */
        readonly value?: string | number | boolean | null;
        /** 当前动作是否可用。 */
        readonly enabled?: boolean;
        /** 动作关联的控制项 key。 */
        readonly targetKey?: string;
        /** 动作是否需要外部提供 value。 */
        readonly requiresValue?: boolean;
        /** 动作补充说明。 */
        readonly description?: string;
    }
    /** Runtime Profiler Inspector 可视化数据。 */
    export interface RuntimeProfilerInspectorVisual {
        /** 可视化稳定 id。 */
        readonly id: string;
        /** 可视化类型。 */
        readonly kind: RuntimeProfilerInspectorVisualKind;
        /** 可视化标题。 */
        readonly title?: string;
        /** 一行摘要。 */
        readonly summary?: string;
        /** 可视化说明，用于移动端或窄屏 UI 解释曲线、节点和颜色含义。 */
        readonly description?: string;
        /** 可视化图例；UI 应优先展示该字段，避免用户误读曲线和节点颜色。 */
        readonly legend?: readonly RuntimeProfilerInspectorVisualLegendItem[];
        /** 图表序列。 */
        readonly series?: readonly RuntimeProfilerInspectorChartSeries[];
        /** 图节点。 */
        readonly nodes?: readonly RuntimeProfilerInspectorGraphNode[];
        /** 图边。 */
        readonly edges?: readonly RuntimeProfilerInspectorGraphEdge[];
        /** 表格/日志列名。 */
        readonly columns?: readonly string[];
        /** 表格/日志行。 */
        readonly rows?: readonly (readonly (string | number | boolean | null)[])[];
    }
    /** Runtime Profiler 趋势采样。 */
    export interface RuntimeProfilerTrendSample {
        /** 采样时间戳，单位毫秒。 */
        readonly timestamp: number;
        /** 总已用内存采样，单位字节。 */
        readonly usedMemoryBytes?: number;
        /** JavaScript/进程内存采样，单位字节。 */
        readonly jsMemoryBytes?: number;
        /** GPU/渲染资源内存估算，单位字节。 */
        readonly gpuMemoryBytes?: number;
        /** 贴图内存采样，单位字节。 */
        readonly textureMemoryBytes?: number;
        /** Buffer 内存采样，单位字节。 */
        readonly bufferMemoryBytes?: number;
        /** 当前资源归因记录数量。 */
        readonly resourceCount?: number;
        /** 当前资源 CPU/运行时内存估算，单位字节。 */
        readonly resourceSizeBytes?: number;
        /** 当前资源 GPU 内存估算，单位字节。 */
        readonly resourceGpuMemoryBytes?: number;
        /** 当前活跃 UI 数量。 */
        readonly activeUiCount?: number;
        /** 当前活跃实体数量。 */
        readonly activeEntityCount?: number;
        /** 当前对象池活跃对象数量。 */
        readonly activeObjectPoolCount?: number;
        /** 当前网络诊断问题数量。 */
        readonly networkIssueCount?: number;
        /** 当前诊断问题数量。 */
        readonly diagnosticsIssueCount?: number;
        /** 当前 warning 日志数量。 */
        readonly warnLogCount?: number;
        /** 当前 error 日志数量。 */
        readonly errorLogCount?: number;
    }
    /**
     * Runtime Profiler 快照采集选项。
     */
    export interface RuntimeProfilerCaptureOptions {
        /** 是否同时采集 RuntimeDiagnosticsModule 快照。 */
        readonly includeDiagnostics?: boolean;
        /** RuntimeDiagnosticsModule 快照参数。 */
        readonly diagnosticsOptions?: RuntimeDiagnosticsCaptureOptions;
        /** 日志查询参数。 */
        readonly logOptions?: RuntimeProfilerLogQueryOptions;
        /** 时间线查询参数。 */
        readonly timelineOptions?: RuntimeProfilerTimelineQueryOptions;
        /** 资源归因查询参数。 */
        readonly resourceOptions?: RuntimeProfilerResourceQueryOptions;
    }
    /**
     * Runtime Profiler 报告导出选项。
     */
    export interface RuntimeProfilerReportOptions extends RuntimeProfilerCaptureOptions {
        /** 报告标题。*/
        readonly title?: string;
        /** 最近日志输出行数。*/
        readonly maxLogLines?: number;
        /** 资源摘要输出行数。*/
        readonly maxResourceLines?: number;
        /** Timeline 分类摘要输出行数。*/
        readonly maxTimelineCategoryLines?: number;
    }
    /**
     * Runtime Profiler 可导出报告。
     */
    export interface RuntimeProfilerReport {
        /** 报告标题。*/
        readonly title: string;
        /** 报告生成时间戳，单位毫秒。*/
        readonly generatedAt: number;
        /** 报告基于的 profiler 快照。*/
        readonly snapshot: RuntimeProfilerSnapshot;
        /** 结构化摘要行。*/
        readonly summaryLines: readonly string[];
        /** 可复制或上传的纯文本报告。*/
        readonly text: string;
    }
    /**
     * Runtime Profiler Inspector 条目。
     */
    export interface RuntimeProfilerInspectorEntry {
        /** 条目稳定名称。*/
        readonly name: string;
        /** 条目显示名称。*/
        readonly label: string;
        /** 条目值。*/
        readonly value: number | string | boolean | null;
        /** 条目单位。*/
        readonly unit?: string;
        /** 条目状态级别。*/
        readonly severity?: RuntimeProfilerHealthSeverity;
        /** 条目补充说明。*/
        readonly detail?: string;
    }
    /**
     * Runtime Profiler Inspector 面板。
     */
    export interface RuntimeProfilerInspectorPanel {
        /** 面板稳定编号。*/
        readonly id: string;
        /** 面板标题。*/
        readonly title: string;
        /** 面板数据来源。*/
        readonly source: string;
        /** 面板状态级别。*/
        readonly severity: RuntimeProfilerHealthSeverity;
        /** 面板一行摘要。*/
        readonly summary: string;
        /** 面板关键指标。*/
        readonly entries: readonly RuntimeProfilerInspectorEntry[];
        /** 面板详情文本行。*/
        readonly lines: readonly string[];
        /** 面板可视化数据，供 Cocos/Godot/Unity UI 直接绘制。 */
        readonly visuals?: readonly RuntimeProfilerInspectorVisual[];
        /** 面板可选交互动作。 */
        readonly actions?: readonly RuntimeProfilerInspectorAction[];
        /** UI 可提供的过滤提示。 */
        readonly filterHints?: readonly string[];
        /** UI 可提供的搜索提示。 */
        readonly searchHints?: readonly string[];
        /** 面板关联告警数量。*/
        readonly alertCount: number;
        /** 面板关联诊断问题数量。*/
        readonly issueCount: number;
    }
    /**
     * Runtime Profiler Inspector 采集选项。
     */
    export interface RuntimeProfilerInspectorOptions extends RuntimeProfilerCaptureOptions {
        /** Inspector 标题。*/
        readonly title?: string;
        /** 每个面板最多输出详情行数。*/
        readonly maxPanelLines?: number;
        /** 资源面板最多输出记录数。*/
        readonly maxResourceLines?: number;
        /** 日志面板最多输出记录数。*/
        readonly maxLogLines?: number;
        /** Timeline 面板最多输出事件数。*/
        readonly maxTimelineLines?: number;
    }
    /**
     * Runtime Profiler Inspector 快照。
     */
    export interface RuntimeProfilerInspectorSnapshot {
        /** Inspector 标题。*/
        readonly title: string;
        /** Inspector 快照序号。*/
        readonly sequence: number;
        /** 采集时间戳，单位毫秒。*/
        readonly capturedAt: number;
        /** Inspector 数据来源 profiler 快照。*/
        readonly snapshot: RuntimeProfilerSnapshot;
        /** 面板列表。*/
        readonly panels: readonly RuntimeProfilerInspectorPanel[];
        /** 诊断归因列表。*/
        readonly incidents: readonly RuntimeProfilerIncident[];
        /** 规则检测结果。*/
        readonly ruleResults: readonly RuntimeProfilerRuleResult[];
        /** 面板数量。*/
        readonly panelCount: number;
        /** Inspector 总体状态。*/
        readonly severity: RuntimeProfilerHealthSeverity;
        /** 关联告警总数。*/
        readonly alertCount: number;
        /** 关联诊断问题总数。*/
        readonly issueCount: number;
        /** 可复制或上传的纯文本 Inspector 报告。*/
        readonly text: string;
    }
    /** Runtime Profiler 自身开销与采样策略统计。 */
    export interface RuntimeProfilerSelfMetrics {
        /** 统计采集时间戳，单位毫秒。 */
        readonly capturedAt: number;
        /** 已生成 profiler 快照次数。 */
        readonly snapshotCaptureCount: number;
        /** 上一次快照采集耗时，单位毫秒。 */
        readonly lastSnapshotCaptureMs: number;
        /** 平均快照采集耗时，单位毫秒。 */
        readonly averageSnapshotCaptureMs: number;
        /** 最大快照采集耗时，单位毫秒。 */
        readonly maxSnapshotCaptureMs: number;
        /** 已生成诊断包次数。 */
        readonly bundleBuildCount: number;
        /** 上一次诊断包生成耗时，单位毫秒。 */
        readonly lastBundleBuildMs: number;
        /** 平均诊断包生成耗时，单位毫秒。 */
        readonly averageBundleBuildMs: number;
        /** 最大诊断包生成耗时，单位毫秒。 */
        readonly maxBundleBuildMs: number;
        /** 已触发诊断包分发次数。 */
        readonly bundleDispatchCount: number;
        /** 上一次诊断包分发耗时，单位毫秒。 */
        readonly lastBundleDispatchMs: number;
        /** 平均诊断包分发耗时，单位毫秒。 */
        readonly averageBundleDispatchMs: number;
        /** 最大诊断包分发耗时，单位毫秒。 */
        readonly maxBundleDispatchMs: number;
        /** 实际写入的帧采样数。 */
        readonly frameSamplesRecorded: number;
        /** 被监控策略阻断的帧采样数。 */
        readonly frameSamplesSkipped: number;
        /** 被采样间隔节流的帧采样数。 */
        readonly frameSamplesThrottled: number;
        /** 被监控策略阻断的日志条目数。 */
        readonly logEntriesSkipped: number;
        /** 被监控策略阻断的 timeline 事件数。 */
        readonly timelineEventsSkipped: number;
        /** 被监控策略阻断的资源归因记录数。 */
        readonly resourceAttributionsSkipped: number;
        /** 被策略阻断的诊断包分发次数。 */
        readonly dispatchesBlocked: number;
        /** 最近一次策略阻断原因。 */
        readonly lastPolicyReason?: string;
    }
    /** Runtime Profiler 诊断包导出模式。 */
    export type RuntimeProfilerDiagnosticBundleExportMode = "safe" | "full";
    /**
     * Runtime Profiler 诊断包导出选项。
     * 诊断包用于玩家反馈、QA 附件、远程上报和自动化压测留档。
     */
    export interface RuntimeProfilerDiagnosticBundleOptions extends RuntimeProfilerInspectorOptions {
        /** 导出模式；`safe` 会脱敏路径、URL、账号、token、资源 key 等高风险字段，默认 `safe`。 */
        readonly exportMode?: RuntimeProfilerDiagnosticBundleExportMode;
        /** 诊断包稳定 id；未传入时由核心生成。 */
        readonly bundleId?: string;
        /** 会话 id，例如一次启动或一次压测 run。 */
        readonly sessionId?: string;
        /** 构建 id 或 CI 产物 id。 */
        readonly buildId?: string;
        /** 业务侧运行时 id，可用于关联服务器会话或匿名玩家反馈。 */
        readonly runtimeId?: string;
        /** 标签，例如 `qa`、`mobile`、`boss-fight`。 */
        readonly tags?: readonly string[];
        /** 业务自定义元数据；不要放明文账号、token 或隐私信息。 */
        readonly metadata?: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
    }
    /** Runtime Profiler 诊断包。 */
    export interface RuntimeProfilerDiagnosticBundle {
        /** 诊断包协议版本。 */
        readonly schemaVersion: "fl.profiler.bundle.v1";
        /** 诊断包导出模式。 */
        readonly exportMode: RuntimeProfilerDiagnosticBundleExportMode;
        /** 诊断包稳定 id。 */
        readonly bundleId: string;
        /** 诊断包标题。 */
        readonly title: string;
        /** 生成时间戳，单位毫秒。 */
        readonly generatedAt: number;
        /** 可选会话 id。 */
        readonly sessionId?: string;
        /** 可选构建 id。 */
        readonly buildId?: string;
        /** 可选运行时 id。 */
        readonly runtimeId?: string;
        /** 标签。 */
        readonly tags: readonly string[];
        /** 业务自定义元数据。 */
        readonly metadata: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
        /** 宿主环境信息。 */
        readonly environment: RuntimeProfilerEnvironmentInfo;
        /** 控制面板快照。 */
        readonly controls: RuntimeProfilerControlSnapshot;
        /** Inspector 快照。 */
        readonly inspector: RuntimeProfilerInspectorSnapshot;
        /** Profiler 自身开销与采样策略统计。 */
        readonly self: RuntimeProfilerSelfMetrics;
        /** 文本报告和结构化报告。 */
        readonly report: RuntimeProfilerReport;
        /** 诊断包摘要行。 */
        readonly summaryLines: readonly string[];
        /** 适合复制、粘贴或附件预览的文本摘要。 */
        readonly text: string;
    }
    /** Runtime Profiler 诊断包分发目标类型。 */
    export type RuntimeProfilerDiagnosticBundleSinkKind = "memory" | "file" | "remote" | "custom";
    /** Runtime Profiler 诊断包分发结果。 */
    export interface RuntimeProfilerDiagnosticBundleDispatchResult {
        /** 接收诊断包的 sink id。 */
        readonly sinkId: string;
        /** sink 类型。 */
        readonly kind?: RuntimeProfilerDiagnosticBundleSinkKind | string;
        /** sink 是否接管了本次分发。 */
        readonly handled: boolean;
        /** sink 是否成功完成或成功入队。 */
        readonly success: boolean;
        /** 分发消息。 */
        readonly message?: string;
        /** 远程上报地址。 */
        readonly url?: string;
        /** 本地或沙盒落盘路径。 */
        readonly path?: string;
        /** 适合 UI 展示或复制的返回文本。 */
        readonly text?: string;
        /** sink 返回的结构化元数据。 */
        readonly metadata?: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
    }
    /**
     * Runtime Profiler 诊断包 sink。
     * 远程上传如果需要异步重试，建议在 sink 内部入队并同步返回 queued 结果。
     */
    export interface IRuntimeProfilerDiagnosticBundleSink {
        /** 稳定 sink id。 */
        readonly id: string;
        /** sink 类型。 */
        readonly kind?: RuntimeProfilerDiagnosticBundleSinkKind | string;
        /** 是否启用；显式 false 时不会被默认分发选中。 */
        readonly enabled?: boolean;
        /**
         * 分发诊断包。
         * @param bundle 已生成的诊断包。
         * @returns 分发结果；返回 null / undefined 表示未处理。
         */
        dispatchDiagnosticBundle(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleDispatchResult | null | undefined;
    }
    /** Runtime Profiler 诊断包分发配置。 */
    export interface RuntimeProfilerDiagnosticBundleDispatchOptions extends RuntimeProfilerDiagnosticBundleOptions {
        /** 指定 sink id；为空时分发到全部启用 sink。 */
        readonly sinkIds?: readonly string[];
        /** 是否要求至少一个 sink 成功；默认 true。 */
        readonly requireSuccess?: boolean;
    }
    /** Runtime Profiler 诊断包分发摘要。 */
    export interface RuntimeProfilerDiagnosticBundleDispatchSummary {
        /** 本次生成并分发的诊断包。 */
        readonly bundle: RuntimeProfilerDiagnosticBundle;
        /** 每个 sink 的分发结果。 */
        readonly results: readonly RuntimeProfilerDiagnosticBundleDispatchResult[];
        /** 接管本次分发的 sink 数量。 */
        readonly handledCount: number;
        /** 成功完成或成功入队的 sink 数量。 */
        readonly successCount: number;
        /** 失败或未处理的 sink 数量。 */
        readonly failureCount: number;
        /** 适合复制、日志或 UI 展示的分发摘要。 */
        readonly text: string;
    }
    /**
     * Runtime Profiler 快照。
     */
    export interface RuntimeProfilerSnapshot {
        /** Profiler 快照序号。 */
        readonly sequence: number;
        /** 采集时间戳，单位毫秒。 */
        readonly capturedAt: number;
        /** Profiler 已运行时长，单位毫秒。 */
        readonly uptimeMs: number;
        /** 当前 Profiler 配置。 */
        readonly settings: RuntimeProfilerSettings;
        /** 帧采样统计。 */
        readonly frame: RuntimeProfilerFrameStats;
        /** 引擎渲染统计。 */
        readonly render: RuntimeProfilerRenderStats;
        /** 内存摘要。 */
        readonly memory: RuntimeMemorySnapshot;
        /** 可选的结构化诊断快照。 */
        readonly diagnostics: RuntimeDiagnosticsSnapshot | null;
        /** 查询到的日志。 */
        readonly logs: readonly FLLogEntry[];
        /** 日志摘要。 */
        readonly logSummary: RuntimeProfilerLogSummary;
        /** 查询到的时间线事件。 */
        readonly timeline: readonly RuntimeProfilerTimelineEvent[];
        /** 时间线摘要。 */
        readonly timelineSummary: RuntimeProfilerTimelineSummary;
        /** 查询到的资源归因记录。 */
        readonly resources: readonly RuntimeProfilerResourceAttribution[];
        /** 资源归因摘要。 */
        readonly resourceSummary: RuntimeProfilerResourceSummary;
        /** 趋势采样。 */
        readonly trends: readonly RuntimeProfilerTrendSample[];
        /** 健康摘要。 */
        readonly health: RuntimeProfilerHealthSummary;
        /** Profiler 自身开销与采样策略统计。 */
        readonly self: RuntimeProfilerSelfMetrics;
    }
}
declare module "src/base/fl-runtime-profiler-trace" {
    import type { IRuntimeProfilerHostAdapter, RuntimeProfilerResourceAttributionInput, RuntimeProfilerTimelineEventInput } from "src/diagnostics/runtime-profiler-types";
    /**
     * Runtime Profiler 运行时采集接收器。
     * 放在 base 层，避免业务模块反向依赖重型 diagnostics/profiler 实现。
     */
    export interface RuntimeProfilerTraceSink {
        /**
         * 记录一条运行时 Timeline 事件。
         * @param input Timeline 事件输入。
         * @returns 接收器自定义返回值。
         */
        recordTimelineEvent(input: RuntimeProfilerTimelineEventInput): unknown;
        /**
         * 写入或更新一条资源归因记录。
         * @param input 资源归因输入。
         * @returns 接收器自定义返回值。
         */
        upsertResourceAttribution(input: RuntimeProfilerResourceAttributionInput): unknown;
        /**
         * 删除一条资源归因记录。
         * @param id 资源归因记录 id。
         * @returns 接收器自定义返回值。
         */
        removeResourceAttribution?(id: string): unknown;
    }
    /**
     * 供精简版引擎 bootstrap 按需挂载的轻量级 Runtime Profiler 接口。
     */
    export interface IBootstrappedRuntimeProfiler {
        /**
         * 设置宿主侧渲染/内存/环境采样适配器。
         * @param adapter 宿主采样适配器。
         */
        setHostAdapter(adapter: IRuntimeProfilerHostAdapter | null): void;
    }
    /**
     * 默认 Runtime Profiler 启动解析器签名。
     */
    export type RuntimeProfilerBootstrapResolver = () => IBootstrappedRuntimeProfiler | null;
    /**
     * 注册默认 Runtime Profiler 启动解析器（由 `fl-framework/profiler` 或全量入口按需安装）。
     * @param resolver 解析器函数，传 `null` 可清除。
     */
    export function setDefaultRuntimeProfilerBootstrapResolver(resolver: RuntimeProfilerBootstrapResolver | null): void;
    /**
     * 获取当前已注册的默认 Runtime Profiler 启动解析器。
     * @returns 解析器或 `null`。
     */
    export function getDefaultRuntimeProfilerBootstrapResolver(): RuntimeProfilerBootstrapResolver | null;
    /**
     * 在引擎 bootstrap 阶段解析可选的 Runtime Profiler 实例。
     * - 若显式传入 `null` 或 `false`，强制跳过创建（零开销）；
     * - 若传入函数或实例，直接使用；
     * - 若未传入，则尝试调用已安装的默认解析器（未加载 `fl-framework/profiler` 时返回 `null`）。
     * @param explicit 显式传入的实例、工厂或开关。
     * @returns 解析出的 Profiler 实例或 `null`。
     */
    export function resolveBootstrappedRuntimeProfiler<T extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler>(explicit?: T | (() => T | null) | false | null): T | null;
    export function hasRuntimeProfilerTraceSinks(): boolean;
    export function addRuntimeProfilerTraceSink(sink: RuntimeProfilerTraceSink): void;
    export function removeRuntimeProfilerTraceSink(sink: RuntimeProfilerTraceSink): void;
    export function recordRuntimeProfilerTimelineEvent(input: RuntimeProfilerTimelineEventInput): void;
    export function upsertRuntimeProfilerResourceAttribution(input: RuntimeProfilerResourceAttributionInput): void;
    export function removeRuntimeProfilerResourceAttribution(id: string): void;
}
declare module "src/base/fl-async-task-queue/fl-async-task-base" {
    import { IReference } from "src/base/reference-pool/i-reference";
    import { FLAsyncTaskData, FLAsyncTaskProgressor } from "src/base/fl-async-task-queue/fl-async-task-queue";
    /**
     * 异步任务基类。
     * 子类通过实现 `execute` 定义任务逻辑；若任务完成依赖外部异步回调，
     * 也可以在回调中调用 `finishTask` 主动结束任务。
     */
    export abstract class FLAsyncTaskBase implements IReference {
        /** 任务名称。 */
        protected _name: string;
        /** 任务权重，用于进度计算。 */
        protected _weight: number;
        /** 任务配置，由业务层按需定义。 */
        protected _config: any;
        /** 当前执行时绑定的任务数据。 */
        private _taskData;
        /** 任务是否已经结束。 */
        private _isCompleted;
        /** 任务结束时是否成功。 */
        private _isSuccess;
        /** 内部完成回调，用于桥接同步返回与异步手动结束。 */
        private _completionResolver;
        /**
         * 初始化任务实例。
         * @param name 任务名称。
         * @param weight 任务权重，用于总体进度折算。
         * @param config 任务配置对象，由具体任务自行解释。
         */
        initialize(name: string, weight?: number, config?: any): void;
        /**
         * 设置任务名称。
         * @param value 任务名称。
         */
        set name(value: string);
        /**
         * 获取任务名称。
         */
        get name(): string;
        /**
         * 设置任务权重。
         * @param value 任务权重。
         */
        set weight(value: number);
        /**
         * 获取任务权重。
         */
        get weight(): number;
        /**
         * 设置任务配置。
         * @param value 任务配置对象。
         */
        set config(value: any);
        /**
         * 获取任务配置。
         */
        get config(): any;
        /**
         * 获取任务是否已经结束。
         */
        get isCompleted(): boolean;
        /**
         * 获取任务是否成功完成。
         */
        get isSuccess(): boolean;
        /**
         * 将任务标记为成功结束。
         */
        private completeSuccess;
        /**
         * 将任务标记为失败结束。
         */
        private completeFailure;
        /**
         * 供子类在异步回调中主动结束任务。
         * @param success 任务是否成功。
         */
        protected finishTask(success: boolean): void;
        /**
         * 执行任务逻辑。
         * @param taskData 任务上下文数据。
         * @param progress 进度回调，取值范围为 `0-1`。
         * @returns 任务是否执行成功。
         */
        abstract execute(taskData: FLAsyncTaskData, progress: FLAsyncTaskProgressor): Promise<boolean>;
        /**
         * 框架内部执行入口。
         * 兼容两种任务完成方式：
         * 1. `execute` 直接返回布尔结果；
         * 2. 子类在外部异步回调中调用 `finishTask`。
         * @param taskData 任务上下文数据。
         * @param progress 进度回调。
         * @returns 任务是否执行成功。
         */
        internalExecuteWithCompletion(taskData: FLAsyncTaskData, progress: FLAsyncTaskProgressor): Promise<boolean>;
        /**
         * 获取父级队列传入的取消令牌。
         * 用于子任务读取上层取消状态。
         */
        protected getParentCancellationToken(): FLAsyncTaskData["_internalParentCancellationToken"];
        /**
         * 注册子任务队列。
         * 子任务内部创建的新队列会交由父级队列统一取消与管理。
         * @param queue 子任务队列实例。
         */
        protected registerChildQueue(queue: any): void;
        /**
         * 清理引用对象状态。
         */
        clear(): void;
    }
    /**
     * 任务链。
     * 用于把多个 `FLAsyncTaskBase` 子任务按顺序组织为一个复合任务，
     * 前一个子任务的输出会作为下一个子任务的输入。
     */
    export class FLAsyncTaskChain extends FLAsyncTaskBase {
        /** 顺序子任务定义列表。 */
        private _subTasks;
        /**
         * 初始化任务链。
         * @param name 任务链名称。
         * @param weight 任务链整体权重。
         * @param config 任务链配置。
         */
        initialize(name: string, weight?: number, config?: any): void;
        /**
         * 向任务链追加一个子任务。
         * @param taskClass 子任务类型构造函数。
         * @param taskName 子任务名称。
         * @param weight 子任务权重。
         * @param config 子任务配置。
         * @returns 当前任务链实例，便于链式调用。
         */
        addSubTask(taskClass: new () => FLAsyncTaskBase, taskName: string, weight?: number, config?: any): FLAsyncTaskChain;
        /**
         * 顺序执行任务链中的所有子任务。
         * @param taskData 任务上下文数据。
         * @param progress 进度回调。
         * @returns 是否全部执行成功。
         */
        execute(taskData: FLAsyncTaskData, progress: FLAsyncTaskProgressor): Promise<boolean>;
        /**
         * 清理任务链状态。
         */
        clear(): void;
    }
}
declare module "src/base/fl-async-task-queue/fl-async-task-queue" {
    import { Constructor } from "src/base/data-struct/type";
    import { IReference } from "src/base/reference-pool/i-reference";
    import { FLAsyncTaskBase } from "src/base/fl-async-task-queue/fl-async-task-base";
    /**
     * 异步任务进度回调。
     * 参数范围为 `0-1`。
     */
    export type FLAsyncTaskProgressor = (p: number) => void;
    /**
     * 异步任务执行函数签名。
     * @param task 当前任务数据。
     * @param progress 进度回调。
     * @returns 任务是否执行成功。
     */
    export type FLAsyncTaskRunner = (task: FLAsyncTaskData, progress: FLAsyncTaskProgressor) => Promise<boolean>;
    /**
     * 扩展取消令牌定义。
     */
    export type FLAsyncTaskCancellationToken = {
        /** 当前令牌是否已取消。 */
        isCancelled: boolean;
        /** 取消当前令牌及其依赖令牌。 */
        cancel: () => void;
        /** 添加依赖取消令牌。 */
        addDependency: (token: FLAsyncTaskCancellationToken) => void;
        /** 移除依赖取消令牌。 */
        removeDependency: (token: FLAsyncTaskCancellationToken) => void;
        /** 注册取消回调，返回取消监听函数。 */
        onCancel?: (listener: () => void) => () => void;
        /** 存储依赖取消令牌集合。 */
        _dependencies: Set<FLAsyncTaskCancellationToken>;
    };
    /**
     * 任务队列执行模式。
     */
    export enum FLAsyncTaskExecuteMode {
        /**
         * 顺序执行。
        */
        SEQUENCE = 0,
        /**
         * 并行执行。
        */
        PARALLEL = 1
    }
    export class FLAsyncTaskData implements IReference {
        private _name;
        private _runner;
        private _weight;
        private _delay;
        private _inputData;
        private _outputData;
        private _error;
        private _timeout;
        private _retryCount;
        private _retryDelay;
        private _priority;
        set delay(delay: number);
        get delay(): number;
        /**
         * 设置任务超时时间。
         * 单位为秒，`0` 表示不设置超时。
         * @param timeout 超时时长。
         */
        set timeout(timeout: number);
        /**
         * 获取任务超时时间。
         */
        get timeout(): number;
        /**
         * 设置任务重试次数。
         * @param count 重试次数。
         */
        set retryCount(count: number);
        /**
         * 获取任务重试次数。
         */
        get retryCount(): number;
        /**
         * 设置任务重试间隔。
         * @param delay 间隔秒数。
         */
        set retryDelay(delay: number);
        /**
         * 获取任务重试间隔。
         */
        get retryDelay(): number;
        /**
         * 设置任务优先级。
         * @param priority 优先级数值，越大越优先。
         */
        set priority(priority: number);
        /**
         * 获取任务优先级。
         */
        get priority(): number;
        /**
         * 获取任务名称。
        */
        get name(): string;
        /**
         * 获取任务执行函数。
        */
        get runner(): FLAsyncTaskRunner;
        /**
         * 获取任务权重。
        */
        get weight(): number;
        /**
         * 获取任务输入数据。
        */
        get inputData(): any;
        set inputData(data: any);
        /**
         * 获取任务输出数据。
        */
        get outputData(): any;
        set outputData(data: any);
        /**
         * 获取任务执行过程中的错误信息。
        */
        get error(): Error | null;
        set error(err: Error | null);
        constructor(name: string, runner: FLAsyncTaskRunner, weight: number);
        static create(name: string, runner: FLAsyncTaskRunner, weight: number): FLAsyncTaskData;
        /**
         * 框架内部使用的父级取消令牌。
         */
        private _parentCancellationToken;
        /**
         * 框架内部使用的子队列注册回调。
         */
        private _registerChildQueueCallback;
        /**
         * 获取父级取消令牌，仅供内部使用。
         */
        get _internalParentCancellationToken(): FLAsyncTaskCancellationToken | null;
        set _internalParentCancellationToken(token: FLAsyncTaskCancellationToken | null);
        /**
         * 设置子队列注册回调，仅供内部使用。
         */
        set _internalRegisterChildQueueCallback(callback: ((queue: FLAsyncTaskQueue) => void) | null);
        /**
         * 注册子队列，供任务内部使用。
         */
        registerChildQueue(queue: FLAsyncTaskQueue): void;
        /**
         * 清理内部状态。
         */
        clear(): void;
    }
    /**
     * 异步任务队列。
     * 支持顺序执行、并行执行、嵌套队列、取消、超时、重试和进度统计。
     */
    export class FLAsyncTaskQueue implements IReference {
        /**
         * 任务列表，支持普通任务与嵌套队列。
         */
        private _taskList;
        private _taskWeights;
        private _totalWeight;
        private _isRunning;
        private _isCancelled;
        private _name;
        private _executeMode;
        private _openLog;
        private _maxConcurrentTasks;
        private _cancellationToken;
        /**
         * 获取队列名称。
        */
        get name(): string;
        /**
         * 获取队列是否正在运行。
        */
        get isRunning(): boolean;
        /**
         * 获取队列是否已取消。
        */
        get isCancelled(): boolean;
        /**
         * 获取或设置最大并发任务数。
        */
        get maxConcurrentTasks(): number;
        set maxConcurrentTasks(count: number);
        /**
         * 全局错误处理回调。
         */
        private _onErrorCallback;
        /**
         * 设置全局错误回调。
         * @param callback 错误回调。
         */
        setOnErrorCallback(callback: (error: any, task: FLAsyncTaskData) => void): void;
        /**
         * 创建队列实例。
         * @param name 队列名称。
         */
        constructor(name?: string);
        /**
         * 创建取消令牌。
         */
        createCancellationToken(): FLAsyncTaskCancellationToken;
        /**
         * 取消队列执行。
         */
        cancel(): void;
        /**
         * 设置队列是否开启日志输出。
         * @param openLog 是否开启日志输出。
         */
        set openLog(openLog: boolean);
        get openLog(): boolean;
        /**
         * 设置队列执行模式。
         * @param executeMode 执行模式，默认顺序执行。
         */
        set executeMode(executeMode: FLAsyncTaskExecuteMode);
        get executeMode(): FLAsyncTaskExecuteMode;
        /**
         * 从对象池创建任务队列。
         * @param name 队列名称。
         * @param executeMode 执行模式。
         * @returns 队列实例。
         */
        static create(name?: string, executeMode?: FLAsyncTaskExecuteMode): FLAsyncTaskQueue;
        /**
         * 添加单个任务到队列。
         * @param name 任务名称。
         * @param runner 任务执行函数。
         * @param weight 任务权重，用于计算进度。
         * @param delay 任务延迟执行时间，单位为秒。
         * @param priority 任务优先级，数字越大优先级越高。
         * @returns 队列实例，支持链式调用。
         */
        append(name: string, runner: FLAsyncTaskRunner, weight?: number, delay?: number, priority?: number): this;
        /**
         * 添加嵌套任务队列。
         * @param queue 需要嵌套的任务队列。
         * @param weight 队列权重，默认使用子队列总权重。
         * @returns 队列实例，支持链式调用。
         */
        appendQueue(queue: FLAsyncTaskQueue, weight?: number | null): this;
        /**
         * 添加基于任务类的任务到队列。
         * @param taskClass 任务类构造函数。
         * @param taskName 任务名称。
         * @param weight 任务权重。
         * @param delay 任务延迟执行时间，单位为秒。
         * @param priority 任务优先级，数字越大优先级越高。
         * @returns 任务实例，可继续配置任务参数。
        */
        appendTask<T extends Constructor<FLAsyncTaskBase>>(taskClass: T, config?: any, taskName?: string, weight?: number, delay?: number, priority?: number): InstanceType<T>;
        /**
         * 清空队列中的所有任务。
         */
        clear(): void;
        /**
         * 根据优先级对任务进行排序。
         */
        private _sortTasksByPriority;
        /**
         * 执行单个任务，支持超时和重试。
         */
        private _executeTaskWithTimeoutAndRetry;
        /**
         * 运行顺序任务，支持嵌套队列。
         * @param progress 进度回调函数。
         * @param thisObj 回调函数的 this 对象。
         * @returns 是否全部任务执行成功。
         */
        private runSequence;
        /**
         * 运行并行任务，支持嵌套队列。
         * @param progress 进度回调函数。
         * @param thisObj 回调函数的 this 对象。
         * @returns 是否全部任务执行成功。
         */
        private runParallel;
        private _waitDelayOrCancel;
        /**
        * 根据预设执行模式运行队列。
        * @param progress 进度回调函数。
        * @param thisObj 回调函数的 this 对象。
        * @returns 是否全部任务执行成功。
        */
        run(progress?: FLAsyncTaskProgressor, thisObj?: any): Promise<boolean>;
        /**
         * 更新任务进度。
         * @param completedTasks 已完成任务集合。
         * @param progress 进度回调。
         * @param thisObj 回调 this 对象。
         * @param currentTaskIndex 当前正在更新进度的任务索引。
         * @param currentTaskProgress 当前任务进度，范围为 0-1。
         */
        private _updateProgress;
        /**
         * 获取队列中任务的总数。
         */
        getTaskCount(): number;
        /**
         * 获取队列总权重。
         */
        getTotalWeight(): number;
    }
}
declare module "src/base/fl-async-task-queue/fl-async-task" {
    import { IReference } from "src/base/reference-pool/i-reference";
    export class FLAsyncTask<T = any> implements IReference {
        private _task;
        private _isFinished;
        private _finishCallback;
        private _rejectCallback;
        private _timeout;
        private _timeoutTimer;
        clear(): void;
        get task(): Promise<T>;
        static create<T = any>(finishStatus: boolean, timeout?: number): FLAsyncTask<T>;
        finish(finishStatus: boolean, data?: T, reason?: unknown): void;
        private _reset;
        private _clearTimer;
    }
}
declare module "src/base/data-struct/type-name-pair" {
    import { Constructor } from "src/base/data-struct/type";
    import { IEquatable } from "src/base/data-struct/i-equatable";
    export class TypeNamePair implements IEquatable<TypeNamePair> {
        /**
         * 类型名称。
         */
        private readonly _name;
        /**
         * 类型。
         */
        private readonly _type;
        constructor(type: Constructor<unknown>, name?: string);
        get name(): string;
        get type(): Constructor<unknown>;
        equals(other: TypeNamePair): boolean;
        equals(other: Object): boolean;
        toString(): string;
    }
}
declare module "src/base/variable/i-variable" {
    export abstract class IVariable {
        /**
         * 获取变量类型
         */
        abstract get type(): InstanceType<any>;
        /**
         * 获取变量值
         */
        abstract get value(): Object;
        /**
         * 设置变量值
        */
        abstract set value(value: Object);
        /**
         * 清空变量
         */
        abstract clear(): void;
    }
}
declare module "src/base/variable/generic-variable" {
    import { Constructor } from "src/base/data-struct/type";
    import { IVariable } from "src/base/variable/i-variable";
    export abstract class Variable<T extends Object = Object> extends IVariable {
        private _value;
        constructor();
        get type(): Constructor<T>;
        set value(value: T);
        get value(): T;
        getValue(): T;
        setValue(value: Object): void;
        clear(): void;
        toString(): string;
    }
}
declare module "src/base/index" {
    export * from "src/base/data-struct/type";
    export * from "src/base/data-struct/identifiable";
    export * from "src/base/data-struct/i-equatable";
    export * from "src/base/reference-pool/i-reference";
    export * from "src/base/reference-pool/reference-collection";
    export * from "src/base/reference-pool/reference-pool-info";
    export * from "src/base/reference-pool/reference-pool";
    export * from "src/base/framework/core/fl-framework-exception";
    export * from "src/base/framework/core/fl-framework-linkedlist";
    export * from "src/base/fl-framework-launch";
    export * from "src/base/framework/fl-framework-module";
    export * from "src/base/singleton/fl-singleton";
    export * from "src/base/fl-logger";
    export * from "src/base/fl-runtime-profiler-trace";
    export * from "src/base/fl-async-task-queue/fl-async-task-queue";
    export * from "src/base/fl-async-task-queue/fl-async-task";
    export * from "src/base/fl-async-task-queue/fl-async-task-base";
    export * from "src/base/data-struct/type-name-pair";
    export * from "src/base/variable/i-variable";
    export * from "src/base/variable/generic-variable";
}
declare module "src/util/queue" {
    export class Queue<T> implements Iterable<T> {
        private _buffer;
        private _head;
        private _tail;
        private _size;
        private _mask;
        constructor(...initialItems: T[]);
        /**
         * 入队操作（均摊时间复杂度 O(1)）
         * @param item 要入队的元素
         */
        enqueue(item: T): void;
        /**
         * 出队操作（严格时间复杂度 O(1)）
         * @returns 队首元素，队列为空时返回 `undefined`
         */
        dequeue(): T | undefined;
        /**
         * 查看队首元素（严格时间复杂度 O(1)）
         * @returns 队首元素，队列为空时返回 `undefined`
         */
        peek(): T | undefined;
        /**
         * 检查队列是否包含指定元素（非破坏式环形扫描）
         */
        contains(item: T): boolean;
        isEmpty(): boolean;
        get size(): number;
        clear(): void;
        /**
         * 非破坏式迭代器接口，支持安全的 `for...of`（中途 `break` 或抛异常不会丢失队列元素）
         */
        [Symbol.iterator](): Iterator<T>;
        print(): void;
        /**
         * 遍历队列中的所有元素（非破坏式环形读取，零临时队列分配）
         * @param callback 对每个元素执行的回调函数
         */
        forEach(callback: (item: T, index: number) => void): void;
        /**
         * 将队列转换为数组（不改变队列结构）
         * @returns 队列元素组成的数组
         */
        toArray(): T[];
        /**
         * 映射队列中的元素到新数组（非破坏式，零临时队列分配）
         * @param callback 映射函数
         * @returns 映射后的新数组
         */
        map<U>(callback: (item: T, index: number) => U): U[];
        /**
         * 过滤队列中的元素（非破坏式，零临时队列分配）
         * @param predicate 过滤条件函数
         * @returns 过滤后的新队列
         */
        filter(predicate: (item: T, index: number) => boolean): Queue<T>;
        /**
         * 批量入队操作
         * @param items 要入队的元素数组
         */
        batchEnqueue(items: T[]): void;
        /**
         * 批量出队操作
         * @param count 要出队的元素数量
         * @returns 出队的元素数组
         */
        batchDequeue(count: number): T[];
        private grow;
    }
}
declare module "src/util/stack" {
    export class Stack<T> {
        private items;
        constructor(...initialItems: T[]);
        push(item: T): void;
        pop(): T | undefined;
        peek(): T | undefined;
        isEmpty(): boolean;
        get size(): number;
        clear(): void;
        print(): void;
    }
}
declare module "src/util/uuid-generator" {
    /**
     * 自增序列号生成器。
     */
    export class UUIDGenerator {
        private static _uuidMapCache;
        private static get _uuidMap();
        static getNextUUID(name: string): number;
    }
}
declare module "src/util/utf8-codec" {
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
    /**
     * 纯 TypeScript UTF-8 编码实现（不依赖宿主 `TextEncoder`）。
     * 支持 BMP 字符、代理对（4 字节码点）及孤立代理项的安全替换（U+FFFD）。
     * @param input 待编码字符串。
     * @returns UTF-8 字节数组。
     */
    export function encodeUtf8Pure(input: string): Uint8Array;
    /**
     * 纯 TypeScript UTF-8 解码实现（不依赖宿主 `TextDecoder`）。
     * 遇到截断或非法字节序列时以 U+FFFD 安全替换，不会抛出运行时异常。
     * @param input 二进制缓冲区或视图。
     * @returns 解码后的字符串。
     */
    export function decodeUtf8Pure(input: ArrayBuffer | ArrayBufferView): string;
    /**
     * 跨引擎 VM 安全的 UTF-8 编码函数。
     * 惰性优先使用宿主 `TextEncoder`，在 QuickJS / GodotJS / 小游戏裁剪环境中自动回退纯 TS 实现。
     * @param input 待编码文本。
     * @param options 编解码选项。
     * @returns UTF-8 字节数组。
     */
    export function encodeUtf8(input: string, options?: Utf8CodecOptions): Uint8Array;
    /**
     * 跨引擎 VM 安全的 UTF-8 解码函数。
     * 惰性优先使用宿主 `TextDecoder`，在缺失 Web API 的宿主中自动回退纯 TS 实现。
     * @param input 二进制缓冲区或视图。
     * @param options 编解码选项。
     * @returns 解码后的字符串。
     */
    export function decodeUtf8(input: ArrayBuffer | ArrayBufferView, options?: Utf8CodecOptions): string;
    /**
     * 计算字符串的 UTF-8 字节长度（零分配，不依赖 `TextEncoder` 或废弃的 `unescape`）。
     * @param input 待计算文本。
     * @returns UTF-8 编码后的字节数。
     */
    export function utf8ByteLength(input: string): number;
    /**
     * 重置内部缓存的宿主 `TextEncoder` / `TextDecoder` 引用（供测试环境切换全局对象后刷新）。
     */
    export function resetUtf8NativeCodecCache(): void;
}
declare module "src/util/disposable-group" {
    /**
     * 具备 `dispose()` 释放方法的对象契约。
     */
    export interface IDisposableObject {
        /**
         * 释放所持有的资源或监听。
         */
        dispose(): void;
    }
    /**
     * 具备 `cancel()` 取消方法的对象契约（如定时器句柄 `ITimerHandle` 或可取消 RPC 请求）。
     */
    export interface ICancelableObject {
        /**
         * 取消当前挂起任务或定时器。
         * @returns 可选取消状态。
         */
        cancel(): unknown;
    }
    /**
     * 可注册到 `DisposableGroup` 统一托管释放的条目类型。
     * 同时兼容解绑函数 `() => void`、`{ dispose() }`、`{ cancel() }` 以及空值安全透传。
     */
    export type DisposableEntry = (() => void) | IDisposableObject | ICancelableObject | null | undefined;
    /**
     * 跨引擎通用的订阅与资源释放收集器。
     * 适用于在 UI 控制器、Entity 实体、Procedure 流程或业务管理器中集中收集事件监听、定时器句柄与响应式订阅，
     * 并在界面关闭（`onClose`）、实体隐藏（`onHide`）或脚本热重载时一键幂等释放，支持对象池复用周期反复注册与清空。
     */
    export class DisposableGroup implements IDisposableObject {
        private readonly _entries;
        /**
         * 当前已托管且尚未释放的条目数量。
         */
        get count(): number;
        /**
         * 注册一个可释放条目并返回原条目，便于内联链式书写。
         * @param entry 解绑函数、`{ dispose() }` 或 `{ cancel() }` 对象。
         * @returns 原样返回传入的 `entry`。
         */
        add<T extends DisposableEntry>(entry: T): T;
        /**
         * 按后进先出（LIFO）顺序安全执行全部已注册的释放回调并清空列表。
         * 单个回调抛错会被捕获记录而不阻断其余条目的清理，清空后实例可在对象池下一轮生命周期继续复用。
         */
        dispose(): void;
        /**
         * `dispose()` 的语义别名，便于在池化 UI / Entity 的 `onClose` / `onHide` 中直观调用。
         */
        clear(): void;
    }
}
declare module "src/fsm/fsm-base" {
    export abstract class FsmBase {
        private _name;
        constructor();
        get name(): string;
        set name(value: string);
        abstract get fsmStateCount(): number;
        abstract get isRunning(): boolean;
        abstract get isDestroyed(): boolean;
        abstract get currentStateName(): string | null;
        abstract get currentStateTime(): number;
        abstract get ownerType(): any;
        /**
         * 有限状态机轮询。
         * @param elapseSeconds 逻辑流逝时间，以秒为单位
         * @param realElapseSeconds 当前已流逝时间，以秒为单位.
         */
        abstract update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 关闭并清理有限状态机。
         */
        abstract shutdown(): void;
    }
}
declare module "src/fsm/i-fsm" {
    import { Constructor } from "src/base/data-struct/type";
    import { Variable } from "src/base/variable/generic-variable";
    import { FsmState } from "src/fsm/fsm-state";
    /**
     * 状态机接口。
     */
    export interface IFsm<T> {
        /**
         * 获取状态机名称。
         * @returns 状态机名称。
         */
        get name(): string;
        /**
         * 获取状态机完整名称。
         * @returns 状态机完整名称。
         */
        get fullName(): string;
        /**
         * 获取状态机 Owner。
         * @returns Owner 实例。
         */
        get owner(): T;
        /**
         * 获取状态数量。
         * @returns 状态数量。
         */
        get fsmStateCount(): number;
        /**
         * 获取状态机是否正在运行。
         * @returns 是否正在运行。
         */
        get isRunning(): boolean;
        /**
         * 获取状态机是否已销毁。
         * @returns 是否已销毁。
         */
        get isDestroyed(): boolean;
        /**
         * 获取当前状态。
         * @returns 当前状态实例，未启动时返回 `null`。
         */
        get currentState(): FsmState<T> | null;
        /**
         * 获取当前状态持续时间。
         * @returns 当前状态持续时间。
         */
        get currentStateTime(): number;
        /**
         * 启动状态机并进入指定状态。
         * @param state 状态类型。
         */
        start<TState extends Constructor<FsmState<T>>>(state: TState): void;
        /**
         * 检查是否存在指定状态。
         * @param state 状态类型。
         * @returns 是否存在。
         */
        hasState<TState extends Constructor<FsmState<T>>>(state: TState): boolean;
        /**
         * 获取指定状态实例。
         * @param state 状态类型。
         * @returns 状态实例，不存在时返回 `null`。
         */
        getState<TState extends Constructor<FsmState<T>>>(state: TState): FsmState<T> | null;
        /**
         * 获取全部状态。
         * @returns 状态列表。
         */
        getAllStates(): FsmState<T>[];
        /**
         * 更新状态机。
         * @param elapseSeconds 逻辑流逝时间。
         * @param realElapseSeconds 真实流逝时间。
         */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 检查是否存在指定数据。
         * @param key 数据键。
         * @returns 是否存在。
         */
        hasData(key: string): boolean;
        /**
         * 获取状态机数据。
         * @param key 数据键。
         * @returns 数据对象，不存在时返回 `null`。
         */
        getData<TData extends Variable = Variable>(key: string): TData | null;
        /**
         * 设置状态机数据。
         * @param key 数据键。
         * @param value 数据值。
         */
        setData<TData extends Variable = Variable>(key: string, value: TData): void;
        /**
         * 移除状态机数据。
         * @param key 数据键。
         * @returns 是否移除成功。
         */
        removeData(key: string): boolean;
    }
}
declare module "src/fsm/fsm" {
    import { Constructor } from "src/base/data-struct/type";
    import { Variable } from "src/base/variable/generic-variable";
    import { FsmBase } from "src/fsm/fsm-base";
    import { FsmState } from "src/fsm/fsm-state";
    import { IFsm } from "src/fsm/i-fsm";
    export class Fsm<T> extends FsmBase implements IFsm<T> {
        private _owner;
        private readonly _stateMap;
        private _currentState;
        private _dataMap;
        private _currentStateTime;
        private _isDestroyed;
        constructor();
        /**
         * 获取有限状态机中状态的数量。
         */
        get fsmStateCount(): number;
        /**
         * 获取有限状态机是否正在运行。
         */
        get isRunning(): boolean;
        /**
         * 获取有限状态机是否被销毁。
         */
        get isDestroyed(): boolean;
        get fullName(): string;
        /**
         * 获取有限状态机持有者。
         */
        get owner(): T;
        /**
         * 获取当前有限状态机状态。
         */
        get currentState(): FsmState<T> | null;
        /**
         * 获取有限状态机持有者类型。与c#的typeof()方法不一致，需要修改。
         */
        get ownerType(): Constructor<T> | null;
        /**
         * 获取当前有限状态机状态名称。
         */
        get currentStateName(): string | null;
        /**
         * 获取当前有限状态机状态持续时间。
         */
        get currentStateTime(): number;
        /**
         * 创建有限状态机。
         * @param name 有限状态机名称。
         * @param owner 有限状态机持有者。
         * @param states 有限状态机状态集合。
         * @returns 创建的有限状态机。
         */
        static create<T>(name: string, owner: T, ...states: FsmState<T>[]): Fsm<T>;
        clear(): void;
        /**
         * 启动有限状态机。
         * @param stateType 有限状态机状态类型。
         */
        start<TState extends Constructor<FsmState<T>>>(stateType: TState): void;
        /**
         * 获取有限状态机状态。
         * @param stateType 有限状态机状态类型。
         * @returns 有限状态机状态。
         */
        hasState<TState extends Constructor<FsmState<T>>>(stateType: TState): boolean;
        /**
         * 获取有限状态机状态。
         * @param stateType 有限状态机状态类型。
         * @returns 有限状态机状态。
         */
        getState<TState extends Constructor<FsmState<T>>>(state: TState): FsmState<T> | null;
        /**
         * 获取有限状态机状态集合。
         * @returns 有限状态机状态集合。
         */
        getAllStates(outList?: FsmState<T>[]): FsmState<T>[];
        /**
         * 获取有限状态机数据。
         * @param key 有限状态机数据键。
         * @returns 有限状态机数据。
         */
        hasData(key: string): boolean;
        /**
         * 获取有限状态机数据。
         * @param key 有限状态机数据键。
         * @returns 有限状态机数据。
         */
        getData<TData extends Variable = Variable>(key: string): TData | null;
        /**
         * 设置有限状态机数据。
         * @param key 有限状态机数据键。
         * @param value 有限状态机数据。
         */
        setData<TData extends Variable = Variable>(key: string, value: TData): void;
        /**
         * 移除有限状态机数据。
         * @param key 有限状态机数据键。
         * @returns 是否移除成功。
         */
        removeData(key: string): boolean;
        /**
         * 更新有限状态机。
         * @param elapseSeconds 逻辑流逝时间。
         * @param realElapseSeconds 真实流逝时间。
         */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 销毁有限状态机。
         */
        shutdown(): void;
        changeState<TState extends Constructor<FsmState<T>>>(stateType: TState): void;
    }
}
declare module "src/fsm/fsm-state" {
    import { Constructor } from "src/base/data-struct/type";
    import { IFsm } from "src/fsm/i-fsm";
    export abstract class FsmState<T> {
        /**
         * 状态初始化时调用。
         * @param fsm 所属状态机。
         */
        abstract onInit(fsm: IFsm<T>): void;
        /**
         * 状态进入时调用。
         * @param fsm 所属状态机。
         */
        abstract onEnter(fsm: IFsm<T>): void;
        /**
         * 状态退出时调用。
         * @param fsm 所属状态机。
         * @param isShutdown 是否由于状态机关闭而退出。
         */
        abstract onExit(fsm: IFsm<T>, isShutdown: boolean): void;
        /**
         * 状态更新时调用。
         * @param fsm 所属状态机。
         * @param elapseSeconds 逻辑流逝时间。
         * @param realElapseSeconds 真实流逝时间。
         */
        abstract onUpdate(fsm: IFsm<T>, elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 状态销毁时调用。
         * @param fsm 所属状态机。
         */
        abstract onDestroy(fsm: IFsm<T>): void;
        /**
         * 切换到目标状态。
         * @param fsm 所属状态机。
         * @param state 目标状态类型。
         */
        protected changeState<TState extends Constructor<FsmState<T>>>(fsm: IFsm<T>, state: TState): void;
    }
}
declare module "src/fsm/i-fsm-module" {
    import { Constructor } from "src/base/data-struct/type";
    import { FsmBase } from "src/fsm/fsm-base";
    import { FsmState } from "src/fsm/fsm-state";
    import { IFsm } from "src/fsm/i-fsm";
    /**
     * 状态机模块接口。
     */
    export interface IFsmModule {
        /**
         * 获取状态机数量。
         * @returns 当前已创建的状态机数量。
         */
        get count(): number;
        /**
         * 检查指定类型和名称的状态机是否存在。
         * @param type Owner 类型。
         * @param name 状态机名称。
         * @returns 是否存在。
         */
        hasFsm<T>(type: Constructor<T>, name?: string): boolean;
        /**
         * 获取指定类型和名称的状态机。
         * @param type Owner 类型。
         * @param name 状态机名称。
         * @returns 状态机实例，不存在时返回 `null`。
         */
        getFsm<T>(type: Constructor<T>, name?: string): IFsm<T> | null;
        /**
         * 获取全部状态机。
         * @param outList 输出列表，传入后会复用。
         * @returns 状态机列表。
         */
        getAllFsms(outList: FsmBase[]): FsmBase[];
        /**
         * 创建状态机。
         * @param owner Owner 实例。
         * @param states 状态集合。
         * @returns 状态机实例。
         */
        createFsm<T>(owner: T, ...states: FsmState<T>[]): IFsm<T>;
        /**
         * 创建带名称的状态机。
         * @param owner Owner 实例。
         * @param name 状态机名称。
         * @param states 状态集合。
         * @returns 状态机实例。
         */
        createFsm<T>(owner: T, name?: string, ...states: FsmState<T>[]): IFsm<T>;
        /**
         * 按类型和名称销毁状态机。
         * @param type Owner 类型。
         * @param name 状态机名称。
         * @returns 是否销毁成功。
         */
        destroyFsm<T>(type: Constructor<T>, name?: string): boolean;
        /**
         * 通过状态机基类实例销毁状态机。
         * @param fsm 状态机基类实例。
         * @returns 是否销毁成功。
         */
        destroyFsm(fsm: FsmBase): boolean;
        /**
         * 通过状态机接口实例销毁状态机。
         * @param fsm 状态机接口实例。
         * @returns 是否销毁成功。
         */
        destroyFsm<T>(fsm: IFsm<T>): boolean;
    }
}
declare module "src/fsm/fsm-module" {
    import { TypeNamePair } from "src/base/data-struct/type-name-pair";
    import { FsmBase } from "src/fsm/fsm-base";
    import { IFsm } from "src/fsm/i-fsm";
    import { IFsmModule } from "src/fsm/i-fsm-module";
    import { Constructor } from "src/base/data-struct/type";
    import { FsmState } from "src/fsm/fsm-state";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    /**
     * 有限状态机模块。
     * 负责创建、查询、更新和销毁框架内的所有状态机实例。
     */
    export class FsmModule extends FLFrameworkModule implements IFsmModule {
        /**
         * 初始化状态机模块。
         */
        init(): void;
        /**
         * 销毁状态机模块。
         */
        destroy(): void;
        private _fsmMap;
        private readonly _fsmList;
        private readonly _keyIndex;
        private _tempFsmList;
        constructor();
        /**
         * 获取框架模块优先级。
         * 优先级较高的模块会更早执行更新，关闭时更晚销毁。
         * @returns 模块优先级。
         */
        get priority(): number;
        /**
         * 获取当前已创建的有限状态机数量。
         * @returns 状态机数量。
         */
        get count(): number;
        /**
         * 轮询有限状态机。
         * @param elapseSeconds 逻辑流逝时间，以秒为单位。
         * @param realElapseSeconds 真实流逝时间，以秒为单位。
         */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 关闭有限状态机管理器。
         */
        shutdown(): void;
        /**
         * 检查指定类型和名称的状态机是否存在。
         * @param type Owner 类型。
         * @param name 状态机名称。
         * @returns 是否存在匹配的状态机。
         */
        hasFsm<T>(type: Constructor<T>, name?: string): boolean;
        /**
         * 获取指定类型和名称的状态机。
         * @param type Owner 类型。
         * @param name 状态机名称。
         * @returns 状态机实例；不存在时返回 `null`。
         */
        getFsm<T>(type: Constructor<T>, name?: string): IFsm<T> | null;
        /**
         * 获取全部状态机。
         * @param outList 可复用的输出数组。
         * @returns 全部状态机列表。
         */
        getAllFsms(outList?: FsmBase[]): FsmBase[];
        createFsm<T>(owner: T, ...states: FsmState<T>[]): IFsm<T>;
        createFsm<T>(owner: T, name?: string, ...states: FsmState<T>[]): IFsm<T>;
        destroyFsm<T>(type: Constructor<T>, name?: string): boolean;
        destroyFsm(fsm: FsmBase): boolean;
        destroyFsm<T>(fsm: IFsm<T>): boolean;
        /**
         * 检查内部状态机表中是否存在指定键。
         * @param type 状态机语义键。
         * @returns 是否存在。
         */
        internalHasFsm(type: TypeNamePair): boolean;
        /**
         * 获取内部状态机实例。
         * @param type 状态机语义键。
         * @returns 状态机实例；不存在时返回 `null`。
         */
        internalGetFsm(type: TypeNamePair): FsmBase | null;
        /**
         * 销毁内部状态机实例。
         * @param type 状态机语义键。
         * @returns 是否成功销毁。
         */
        internalDestroyFsm(type: TypeNamePair): boolean;
        /**
         * 根据语义键查找已注册的实际键实例。
         * @param typeNamePair 状态机语义键。
         * @returns 实际存储的键；未找到时返回 `null`。
         */
        private findTypeNamePair;
        private findIndexedKey;
        private registerIndexedKey;
        private unregisterIndexedKey;
        private destroyByOwnerTypeAndName;
        private destroyByResolvedKey;
    }
}
declare module "src/fsm/index" {
    export * from "src/fsm/fsm-state";
    export * from "src/fsm/i-fsm";
    export * from "src/fsm/fsm-module";
    export * from "src/fsm/i-fsm-module";
    export * from "src/fsm/fsm-base";
}
declare module "src/base/framework/core/fl-framework-event-args" {
    import { IReference } from "src/base/reference-pool/i-reference";
    export abstract class FlFrameworkEventArgs implements IReference {
        /**
         * 清理事件参数
         */
        abstract clear(): void;
    }
}
declare module "src/base/event-pool/base-event-args" {
    import { Identifiable } from "src/base/data-struct/identifiable";
    import { EventKey } from "src/base/data-struct/type";
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    /**
     * 事件参数抽象基类。
     */
    export abstract class BaseEventArgs extends Identifiable implements FlFrameworkEventArgs {
        abstract clear(): void;
        static readonly EVENT_ID: EventKey;
        /**
         * 事件类型唯一标识。
         */
        get id(): EventKey;
    }
}
declare module "src/event/game-event-args" {
    import { BaseEventArgs } from "src/base/event-pool/base-event-args";
    export abstract class GameEventArgs extends BaseEventArgs {
    }
}
declare module "src/event/i-event-module" {
    import { EventKey, FLEventHandler } from "src/base/data-struct/type";
    import { GameEventArgs } from "src/event/game-event-args";
    /**
     * 事件模块接口。
     */
    export interface IEventModule {
        /**
         * 获取当前已注册的事件处理器总数。
         * @returns 处理器总数量。
         */
        get eventHandlerCount(): number;
        /**
         * 获取队列中待下一帧派发的事件数量。
         * @returns 待派发事件数量。
         */
        get eventCount(): number;
        /**
         * 获取指定事件 ID 下注册的处理器数量。
         * @param id 事件标识（`symbol`）。
         * @returns 处理器数量。
         */
        count(id: EventKey): number;
        /**
         * 检查指定事件处理器是否已注册。
         * @param id 事件标识（`symbol`）。
         * @param handler 处理器实例。
         * @returns 已注册时返回 `true`。
         */
        check<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): boolean;
        /**
         * 订阅事件处理函数，并返回幂等退订函数。
         * @param id 事件标识（`symbol`）。
         * @param handler 处理器实例。
         * @param owner 可选业务宿主对象或标识（可通过 `unsubscribeByOwner(owner)` 批量清理）。
         * @returns 幂等取消订阅闭包。
         */
        subscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>, owner?: object | string): () => void;
        /**
         * 取消订阅事件处理函数（未找到时抛出异常）。
         * @param id 事件标识（`symbol`）。
         * @param handler 处理器实例。
         */
        unsubscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): void;
        /**
         * 安全尝试取消订阅事件处理函数（未找到时返回 `false`，不抛异常）。
         * @param id 事件标识（`symbol`）。
         * @param handler 处理器实例。
         * @returns 实际移除成功时返回 `true`。
         */
        tryUnsubscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): boolean;
        /**
         * 批量退订绑定到指定业务宿主对象或标识的全部事件监听器。
         * @param owner 业务宿主对象或标识。
         * @returns 实际退订的监听器数量。
         */
        unsubscribeByOwner(owner: object | string): number;
        /**
         * 设置未命中任何监听器时的默认事件处理函数。
         * @param handler 默认处理器实例。
         */
        setDefaultHandler(handler: FLEventHandler<GameEventArgs> | null): void;
        /**
         * 排队发送事件（下一帧 `update` 触发）。
         * @param sender 事件发送者。
         * @param eventArgs 事件参数。
         */
        fire(sender: Object, eventArgs: GameEventArgs): void;
        /**
         * 立即同步触发事件。
         * @param sender 事件发送者。
         * @param eventArgs 事件参数。
         */
        fireNow(sender: Object, eventArgs: GameEventArgs): void;
    }
}
declare module "src/base/framework/core/fl-framework-linkedlist-range" {
    import { LinkedListNode } from "src/util/linked-list";
    export class FLFrameworkLinkedListRange<T> implements Iterable<T> {
        private _first;
        private readonly _terminal;
        constructor(first: LinkedListNode<T>, terminal: LinkedListNode<T>);
        /** @internal */
        _setFirst(first: LinkedListNode<T>): void;
        get isValid(): boolean;
        get first(): LinkedListNode<T>;
        get terminal(): LinkedListNode<T>;
        get count(): number;
        contains(node: T): boolean;
        get enumerator(): Iterable<T>;
        [Symbol.iterator](): Iterator<T, any, any>;
    }
}
declare module "src/base/framework/core/fl-framework-multi-map" {
    import { LinkedListNode } from "src/util/linked-list";
    import { FLFrameworkLinkedListRange } from "src/base/framework/core/fl-framework-linkedlist-range";
    export class FLFrameworkMultiMap<T, K> implements Iterable<{
        readonly key: T;
        readonly value: FLFrameworkLinkedListRange<K>;
    }> {
        private readonly _linkedList;
        private readonly _keyMap;
        constructor();
        get count(): number;
        get(key: T): FLFrameworkLinkedListRange<K> | undefined;
        clear(): void;
        contains(key: T, value?: K): boolean;
        add(key: T, value: K): LinkedListNode<K>;
        removeNode(key: T, node: LinkedListNode<K>): boolean;
        remove(key: T, value?: K): boolean;
        forEachRange(callback: (range: FLFrameworkLinkedListRange<K>, key: T) => void): void;
        removeAll(key: T): boolean;
        [Symbol.iterator](): Iterator<{
            readonly key: T;
            readonly value: FLFrameworkLinkedListRange<K>;
        }>;
    }
}
declare module "src/base/event-pool/event" {
    import { BaseEventArgs } from "src/base/event-pool/base-event-args";
    export class FLEvent<T extends BaseEventArgs> {
        private _sender;
        private _eventArgs;
        constructor();
        get sender(): Object;
        get eventArgs(): T;
        static create<T extends BaseEventArgs>(sender: Object, eventArgs: T): FLEvent<T>;
        clear(): void;
    }
}
declare module "src/base/event-pool/event-pool-mode-type" {
    export const enum EventPoolModeType {
        /**
         * 默认模式。
         */
        Default = 0,
        /**
         * 允许不存在事件处理函数。
         */
        AllowNoHandler = 1,
        /**
         * 允许存在多个事件处理函数。
         */
        AllowMultiHandler = 2,
        /**
         * 允许存在重复的事件处理函数。
         */
        AllowDuplicateHandler = 4
    }
}
declare module "src/base/event-pool/event-pool" {
    import { EventKey, FLEventHandler } from "src/base/data-struct/type";
    import { BaseEventArgs } from "src/base/event-pool/base-event-args";
    import { EventPoolModeType } from "src/base/event-pool/event-pool-mode-type";
    export class EventPool<T extends BaseEventArgs> {
        private readonly _eventHandlerMap;
        private readonly _eventQueue;
        private readonly _dispatchIds;
        private readonly _dispatchNextNodes;
        private _dispatchDepth;
        private readonly _ownerSubscriptions;
        private _eventPoolModeType;
        private _defaultEventHandler;
        constructor(eventPoolModeType: EventPoolModeType);
        get eventHandlerCount(): number;
        get eventCount(): number;
        /**
         * @description: 轮询事件发送。
         * @param {number} elapseSeconds 逻辑流逝时间，以秒为单位。
         * @param {number} realElapseSeconds 真实流逝时间，以秒为单位。
         * @return {*}
         */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        shutDown(): void;
        clear(): void;
        getCount(id: EventKey): number;
        check(id: EventKey, handler: FLEventHandler<T>): boolean;
        /**
         * 订阅事件处理函数，返回幂等取消订阅闭包。
         * @param id 事件标识（`symbol`）。
         * @param handler 要订阅的事件处理函数。
         * @param owner 可选宿主对象或字符串标识（可通过 `unsubscribeByOwner(owner)` 批量清理）。
         * @returns 幂等退订函数。
         */
        subscribe(id: EventKey, handler: FLEventHandler<T>, owner?: object | string): () => void;
        /**
         * 尝试移除事件处理函数（不抛异常）。
         * @param id 事件标识。
         * @param handler 要移除的事件处理函数。
         * @param owner 可选宿主对象。
         * @returns 实际移除成功时返回 `true`。
         */
        tryUnsubscribe(id: EventKey, handler: FLEventHandler<T>, owner?: object | string): boolean;
        /**
         * 取消订阅事件处理函数（未找到时抛出异常）。
         * @param id 事件类型编号。
         * @param handler 要取消订阅的事件处理函数。
         */
        unsubscribe(id: EventKey, handler: FLEventHandler<T>): void;
        /**
         * 批量退订绑定到指定宿主对象或标识的全部事件监听器。
         * @param owner 宿主对象或字符串标识。
         * @returns 实际退订的监听器数量。
         */
        unsubscribeByOwner(owner: object | string): number;
        private unsubscribeNode;
        private advanceActiveDispatchCursors;
        private removeOwnerSubscriptionRecord;
        private spliceSingleRecord;
        /**
         * @description: 设置默认事件处理函数。
         * @param {FLEventHandler<T>} handler 要设置的默认事件处理函数。
         * @return {*}
         */
        setDefaultHandler(handler: FLEventHandler<T> | null): void;
        /**
         * @description: 发送事件。(下一帧触发)
         * @param {Object} sender 事件发送者。
         * @param {T} eventArgs 事件参数。
         * @return {*}
         */
        fire(sender: Object, eventArgs: T): void;
        /**
         * @description: 发送事件。(立即触发)
         * @param {Object} sender 事件发送者。
         * @param {T} eventArgs 事件参数。
         * @return {*}
         */
        fireNow(sender: Object, eventArgs: T): void;
        handleEvent(sender: Object, eventArgs: T): void;
    }
}
declare module "src/event/event-module" {
    import { EventKey, FLEventHandler } from "src/base/data-struct/type";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { GameEventArgs } from "src/event/game-event-args";
    import { IEventModule } from "src/event/i-event-module";
    /**
     * 事件管理模块。
     * 支持幂等退订闭包、按宿主对象批量清理（`unsubscribeByOwner`）以及安全尝试退订（`tryUnsubscribe`）。
     */
    export class EventModule extends FLFrameworkModule implements IEventModule {
        private readonly _eventPool;
        constructor();
        init(): void;
        destroy(): void;
        get eventHandlerCount(): number;
        get eventCount(): number;
        get priority(): number;
        /**
         * 轮询事件队列。
         * @param elapseSeconds 逻辑流逝时间。
         * @param realElapseSeconds 真实流逝时间。
         */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 关闭并清空事件池与全部监听。
         */
        shutdown(): void;
        /**
         * 获取指定事件 ID 下注册的处理器数量。
         * @param id 事件标识（`symbol`）。
         * @returns 处理器数量。
         */
        count(id: EventKey): number;
        /**
         * 检查事件处理器是否存在。
         * @param id 事件标识（`symbol`）。
         * @param handler 事件处理器。
         * @returns 已注册时返回 `true`。
         */
        check<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): boolean;
        /**
         * 订阅事件处理函数，返回幂等取消订阅闭包。
         * @param id 事件标识（`symbol`）。
         * @param handler 事件处理函数。
         * @param owner 可选宿主对象或标识（可通过 `unsubscribeByOwner(owner)` 批量清理）。
         * @returns 幂等取消订阅闭包。
         */
        subscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>, owner?: object | string): () => void;
        /**
         * 移除事件处理函数（未找到时抛出异常）。
         * @param id 事件标识（`symbol`）。
         * @param handler 事件处理函数。
         */
        unsubscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): void;
        /**
         * 安全尝试移除事件处理函数（未找到时不抛异常）。
         * @param id 事件标识（`symbol`）。
         * @param handler 事件处理函数。
         * @returns 移除成功时返回 `true`。
         */
        tryUnsubscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): boolean;
        /**
         * 批量退订绑定到指定宿主对象或标识的全部事件监听器。
         * @param owner 业务宿主对象或标识。
         * @returns 实际退订的监听器数量。
         */
        unsubscribeByOwner(owner: object | string): number;
        /**
         * 设置默认事件处理函数。
         * @param handler 默认事件处理函数。
         */
        setDefaultHandler(handler: FLEventHandler<GameEventArgs> | null): void;
        /**
         * 触发事件（下一帧触发）。
         * @param sender 事件发送者。
         * @param eventArgs 事件参数。
         */
        fire(sender: Object, eventArgs: GameEventArgs): void;
        /**
         * 触发事件（立即触发）。
         * @param sender 事件发送者。
         * @param eventArgs 事件参数。
         */
        fireNow(sender: Object, eventArgs: GameEventArgs): void;
    }
}
declare module "src/event/index" {
    export * from "src/event/i-event-module";
    export * from "src/event/game-event-args";
    export * from "src/event/event-module";
}
declare module "src/asset/enum/fl-bundle-release-policy" {
    /**
     * Bundle 释放策略。
     */
    export enum FLBundleReleasePolicy {
        /**
         * 常驻策略。
         * 不参与自动卸载，也不允许在非强制模式下手动卸载。
         */
        Persistent = "Persistent",
        /**
         * 空闲卸载策略。
         * 在逻辑引用归零并达到空闲窗口后允许自动卸载。
         */
        IdleUnload = "IdleUnload",
        /**
         * 仅手动卸载策略。
         * 不参与自动卸载，只允许业务显式触发 bundle release。
         */
        ManualOnly = "ManualOnly"
    }
}
declare module "src/asset/enum/fl-load-asset-status" {
    export const enum FLLoadAssetStatus {
        /**
         * 加载成功
        */
        Success = 0,
        /**
         * 资源不存在。
        */
        NotExist = 1,
        /**
         * 资源尚未准备完毕。
        */
        NotReady = 2,
        /**
         * 资源依赖错误。
        */
        DependencyError = 3,
        /**
         * 资源类型错误。
        */
        TypeError = 4,
        /**
         * 资源错误。
        */
        AssetError = 5
    }
}
declare module "src/asset/handle/fl-base-handle" {
    import { IReference } from "src/base/reference-pool/i-reference";
    import { FLLoadAssetStatus } from "src/asset/enum/fl-load-asset-status";
    export abstract class FLBaseHandle<T> implements IReference {
        private _status;
        private _asset;
        private _duration;
        private _error;
        set asset(value: Object | null);
        get asset(): T;
        get status(): FLLoadAssetStatus;
        set status(value: FLLoadAssetStatus);
        get isSucceed(): boolean;
        get duration(): number;
        set duration(value: number);
        set error(value: Error | null);
        get error(): Error | null;
        clear(): void;
    }
}
declare module "src/asset/handle/fl-asset-handle" {
    import { FLBaseHandle } from "src/asset/handle/fl-base-handle";
    /**
     * 资源加载完成句柄。
     */
    export class FLAssetHandle<T = Object> extends FLBaseHandle<T> {
        static create<T = Object>(asset: Object | null, duration: number, error: Error | null): FLAssetHandle<T>;
    }
}
declare module "src/asset/enum/asset-type" {
    import { FLAssetHandle } from "src/asset/handle/fl-asset-handle";
    import { FLLoadAssetStatus } from "src/asset/enum/fl-load-asset-status";
    /**
     * 加载资源成功回调
     * @param assetName 资源名称
     * @param asset 资源
     * @param duration 加载耗时
     * @param userData 用户自定义数据
    */
    export type LoadAssetSuccessCallback = (assetName: string, asset: Object, duration: number, userData?: any) => void;
    /**
     * 加载资源失败回调
     * @param assetName 资源名称
     * @param status 状态
     * @param errorMsg 错误信息
     * @param userData 用户自定义数据
    */
    export type LoadAssetFailureCallback = (assetName: string, status: FLLoadAssetStatus, errorMsg: string, userData?: any) => void;
    /**
     * 加载资源依赖资源回调
     * @param assetName 资源名称
     * @param dependencyAssetName 依赖资源名称
     * @param loadedCount 已加载资源数量
     * @param totalCount 总资源数量
     * @param userData 用户自定义数据
    */
    export type LoadAssetDependencyAssetCallback = (assetName: string, dependencyAssetName: string, loadedCount: number, totalCount: number, userData?: any) => void;
    /**
     * 加载资源进度回调
     * @param assetName 资源名称
     * @param progress 进度
     * @param userData 用户自定义数据
    */
    export type LoadAssetUpdateCallback = (assetName: string, progress: number, userData?: any) => void;
    /**
     * 加载资源进度回调
     * @param finished 已完成数量
     * @param total 总数量
     * @param item 加载项
    */
    export type FLLoadProgressCallback = (finished: number, total: number, item: Object) => void;
    /**
     * 加载资源完成回调
     * @param handle 资源加载句柄
     */
    export type FLLoadCompleteCallback<T = any> = (handle: FLAssetHandle<T>) => void;
}
declare module "src/asset/interface/i-asset-diagnostics-snapshot-options" {
    /**
     * 资源诊断快照过滤参数。
     * 用于在不直接接触内部存储结构的前提下切换调试视图。
     */
    export interface IAssetDiagnosticsSnapshotOptions {
        /**
         * 是否只输出当前记录视图。
         * 为 `true` 时会排除 released history 记录，但会保留 `Loaded / Retained / Idle` 记录。
         */
        readonly activeOnly?: boolean;
        /**
         * 是否在快照中包含已释放历史记录。
         * 未传入时使用模块当前默认配置。
         * 当 `activeOnly = true` 时，该参数会被忽略。
         */
        readonly includeReleasedHistory?: boolean;
        /**
         * 是否输出历史摘要。
         * 默认为 `true`。
         */
        readonly includeHistorySummary?: boolean;
    }
}
declare module "src/asset/enum/fl-asset-record-state" {
    /**
     * 资源记录状态。
     */
    export enum FLAssetRecordState {
        /**
         * 已加载，但当前还没有被任何 scope 持有。
         */
        Loaded = 0,
        /**
         * 当前正被一个或多个 scope 持有。
         */
        Retained = 1,
        /**
         * 当前没有活跃引用，但仍保留在缓存中等待后续释放策略处理。
         */
        Idle = 2,
        /**
         * 资源记录已经被释放或移除。
         */
        Released = 3
    }
}
declare module "src/asset/interface/i-asset-record-info" {
    import { FLAssetRecordState } from "src/asset/enum/fl-asset-record-state";
    /**
     * 资源记录调试信息接口。
     */
    export interface IAssetRecordInfo {
        /**
         * 资源记录唯一 key。
         */
        readonly assetKey: string;
        /**
         * 资源所属 bundle 名称。
         */
        readonly bundleName: string;
        /**
         * 资源逻辑名称。
         */
        readonly assetName: string;
        /**
         * 资源缓存类别，例如 `asset`、`prefab`、`bundle`、`remote`。
         */
        readonly kind: string;
        /**
         * 资源类型名称。
         */
        readonly typeName: string;
        /**
         * 当前资源记录状态。
         */
        readonly state: FLAssetRecordState;
        /**
         * 当前记录是否处于“已释放但仍保留在诊断历史中”的历史态。
         */
        readonly isHistoryRecord: boolean;
        /**
         * 当前逻辑引用计数。
         */
        readonly refCount: number;
        /**
         * 当前是否仍持有引擎侧 retain / 引用计数。
         * 该字段用于区分“逻辑引用已归零，但底层原生资源仍由框架暂时保留”的场景。
         */
        readonly isBackendRetained: boolean;
        /**
         * 当前持有该资源的作用域编号列表。
         */
        readonly ownerScopeIds: string[];
        /**
         * 当前资源依赖的父级资源记录 key 列表。
         * 动态派生资源可通过该字段追踪来源资源。
         */
        readonly parentAssetKeys: string[];
        /**
         * 当前资源最后一次访问时间戳。
         */
        readonly lastAccessTime: number;
        /**
         * 当前记录进入历史保留态的时间戳。
         * 未进入历史态时返回 `null`。
         */
        readonly releasedAt: number | null;
        /**
         * 当前资源原生对象。
         */
        readonly asset: Object | null;
    }
}
declare module "src/asset/interface/i-asset-scope-info" {
    /**
     * 资源作用域调试信息接口。
     */
    export interface IAssetScopeInfo {
        /**
         * 作用域唯一编号。
         */
        readonly id: string;
        /**
         * 作用域名称。
         */
        readonly name: string;
        /**
         * 作用域是否已释放。
         */
        readonly isDisposed: boolean;
        /**
         * 当前由该作用域持有的资源记录 key 列表。
         */
        readonly assetKeys: string[];
    }
}
declare module "src/asset/interface/i-bundle-record-info" {
    import { FLBundleReleasePolicy } from "src/asset/enum/fl-bundle-release-policy";
    /**
     * Bundle 记录调试信息接口。
     */
    export interface IBundleRecordInfo {
        /**
         * Bundle 名称。
         */
        readonly bundleName: string;
        /**
         * 当前 bundle 逻辑引用计数。
         */
        readonly refCount: number;
        /**
         * 当前 bundle 历史关联过的资源记录 key 列表。
         * 该字段用于追踪 bundle 曾经承载过哪些资源，不代表这些资源当前仍然处于活跃状态。
         */
        readonly assetKeys: string[];
        /**
         * 当前 bundle 下仍存在原生资源对象的记录 key 列表。
         * 该字段用于快速查看 bundle 当前还有哪些资源尚未进入 `asset = null` 状态。
         */
        readonly activeAssetKeys: string[];
        /**
         * 当前 bundle 下仍存在逻辑持有关系的记录 key 列表。
         * 该字段用于快速定位是谁仍在阻止 bundle 进入可卸载状态。
         */
        readonly retainedAssetKeys: string[];
        /**
         * 当前 bundle 对应的原生对象。
         */
        readonly bundle: Object | null;
        /**
         * 当前 bundle 最后一次访问时间戳。
         */
        readonly lastAccessTime: number;
        /**
         * 当前 bundle 释放策略。
         */
        readonly policy: FLBundleReleasePolicy;
        /**
         * 当前 bundle 在非强制模式下是否可手动卸载。
         */
        readonly isUnloadable: boolean;
    }
}
declare module "src/asset/interface/i-asset-budget" {
    export type AssetBudgetSeverity = "ok" | "warning" | "critical";
    export type AssetLowMemoryLevel = "warning" | "critical";
    export type AssetBudgetMetric = "activeAssetCount" | "retainedAssetCount" | "idleAssetCount" | "backendRetainedIdleAssetCount" | "bundleCount" | "loadedBundleCount" | "scopeCount";
    /**
     * 资源预算档位配置。
     */
    export interface IAssetBudgetProfile {
        /**
         * 预算档位名称。
         */
        readonly name: string;
        /**
         * 最大活跃资源记录数量。
         */
        readonly maxActiveAssetCount?: number;
        /**
         * 最大逻辑持有资源数量。
         */
        readonly maxRetainedAssetCount?: number;
        /**
         * 最大空闲资源记录数量。
         */
        readonly maxIdleAssetCount?: number;
        /**
         * 最大底层仍保留的空闲资源数量。
         */
        readonly maxBackendRetainedIdleAssetCount?: number;
        /**
         * 最大 bundle 记录数量。
         */
        readonly maxBundleCount?: number;
        /**
         * 最大已加载 bundle 数量。
         */
        readonly maxLoadedBundleCount?: number;
        /**
         * 最大资源作用域数量。
         */
        readonly maxScopeCount?: number;
    }
    /**
     * 单项资源预算超限信息。
     */
    export interface IAssetBudgetExceededItem {
        /**
         * 超限指标名称。
         */
        readonly metric: AssetBudgetMetric;
        /**
         * 当前指标值。
         */
        readonly value: number;
        /**
         * 当前预算上限。
         */
        readonly limit: number;
        /**
         * 超限严重级别。
         */
        readonly severity: AssetBudgetSeverity;
        /**
         * 面向诊断展示的超限说明。
         */
        readonly message: string;
    }
    /**
     * 资源预算评估状态。
     */
    export interface IAssetBudgetStatus {
        /**
         * 状态采集时间戳，单位毫秒。
         */
        readonly capturedAt: number;
        /**
         * 当前使用的预算档位。
         */
        readonly profile: IAssetBudgetProfile | null;
        /**
         * 当前整体预算严重级别。
         */
        readonly severity: AssetBudgetSeverity;
        /**
         * 当前全部超限项。
         */
        readonly exceeded: IAssetBudgetExceededItem[];
    }
    /**
     * 低内存清理执行结果。
     */
    export interface IAssetLowMemoryCleanupResult {
        /**
         * 本次低内存清理级别。
         */
        readonly level: AssetLowMemoryLevel;
        /**
         * 本次释放的资源记录 key 列表。
         */
        readonly releasedAssetKeys: string[];
        /**
         * 本次卸载的 bundle 名称列表。
         */
        readonly releasedBundleNames: string[];
        /**
         * 清理前的预算状态。
         */
        readonly before: IAssetBudgetStatus;
        /**
         * 清理后的预算状态。
         */
        readonly after: IAssetBudgetStatus;
    }
}
declare module "src/asset/interface/i-asset-diagnostics-summary" {
    import { AssetBudgetSeverity } from "src/asset/interface/i-asset-budget";
    /**
     * 资源诊断摘要信息。
     * 用于快速观察当前资源系统的大盘状态。
     */
    export interface IAssetDiagnosticsSummary {
        /**
         * 当前资源记录总数。
         */
        readonly assetCount: number;
        /**
         * 当前仍处于活跃诊断集合中的记录数量。
         * 包含 `Loaded / Retained / Idle` 三类记录。
         */
        readonly currentRecordCount: number;
        /**
         * 当前已进入历史保留态的记录数量。
         */
        readonly historyRecordCount: number;
        /**
         * 当前仍持有原生资源对象的资源记录数量。
         */
        readonly activeAssetCount: number;
        /**
         * 当前仍存在逻辑持有关系的资源记录数量。
         */
        readonly retainedAssetCount: number;
        /**
         * 当前已进入空闲态的资源记录数量。
         */
        readonly idleAssetCount: number;
        /**
         * 当前仍持有底层 retain / 引用计数的资源记录数量。
         */
        readonly backendRetainedAssetCount: number;
        /**
         * 当前逻辑引用已归零，但底层仍暂未释放的资源记录数量。
         */
        readonly backendRetainedIdleAssetCount: number;
        /**
         * 当前 bundle 记录总数。
         */
        readonly bundleCount: number;
        /**
         * 当前仍持有原生 bundle 对象的 bundle 数量。
         */
        readonly loadedBundleCount: number;
        /**
         * 当前非强制模式下可手动卸载的 bundle 数量。
         */
        readonly unloadableBundleCount: number;
        /**
         * 当前存活的资源作用域数量。
         */
        readonly scopeCount: number;
        /**
         * 当前资源预算状态。
         */
        readonly budgetSeverity: AssetBudgetSeverity;
    }
}
declare module "src/asset/interface/i-asset-diagnostics-history-summary" {
    /**
     * 资源诊断历史摘要。
     * 用于在快照过滤视图中，仍保留对 released history 总量与时间范围的观察能力。
     */
    export interface IAssetDiagnosticsHistorySummary {
        /**
         * 当前已进入历史保留态的记录数量。
         */
        readonly recordCount: number;
        /**
         * 当前历史记录中最早进入历史态的时间戳。
         * 没有历史记录时返回 `null`。
         */
        readonly oldestReleasedAt: number | null;
        /**
         * 当前历史记录中最近进入历史态的时间戳。
         * 没有历史记录时返回 `null`。
         */
        readonly newestReleasedAt: number | null;
    }
}
declare module "src/asset/interface/i-asset-diagnostics-retention-config" {
    /**
     * 资源诊断记录保留配置。
     * 用于表达当前 runtime 对“已释放历史记录”的保留模型。
     */
    export interface IAssetDiagnosticsRetentionConfig {
        /**
         * 已释放历史记录保留秒数。
         * `null` 表示当前未设置时间窗口上限，保持兼容现有默认行为。
         */
        readonly releasedHistoryRetentionSeconds: number | null;
        /**
         * 已释放历史记录最大数量。
         * `null` 表示当前未设置历史数量上限，保持兼容现有默认行为。
         */
        readonly maxReleasedHistoryCount: number | null;
        /**
         * 默认导出的诊断快照是否包含已释放历史记录。
         * 当前默认值应保持为 `true`，以兼容现有排障语义。
         */
        readonly defaultIncludeReleasedHistory: boolean;
    }
}
declare module "src/asset/interface/i-asset-diagnostics-snapshot" {
    import { IAssetRecordInfo } from "src/asset/interface/i-asset-record-info";
    import { IAssetScopeInfo } from "src/asset/interface/i-asset-scope-info";
    import { IBundleRecordInfo } from "src/asset/interface/i-bundle-record-info";
    import { IAssetDiagnosticsSummary } from "src/asset/interface/i-asset-diagnostics-summary";
    import { IAssetDiagnosticsHistorySummary } from "src/asset/interface/i-asset-diagnostics-history-summary";
    import { IAssetDiagnosticsRetentionConfig } from "src/asset/interface/i-asset-diagnostics-retention-config";
    import { IAssetBudgetStatus } from "src/asset/interface/i-asset-budget";
    /**
     * 资源诊断快照。
     * 用于一次性导出资产、bundle、scope 与摘要统计，便于项目侧排查泄漏与卸载阻塞。
     */
    export interface IAssetDiagnosticsSnapshot {
        /**
         * 当前资源记录图。
         * 结果按 `assetKey` 升序排序。
         */
        readonly assetGraph: IAssetRecordInfo[];
        /**
         * 当前 bundle 记录图。
         * 结果按 `bundleName` 升序排序。
         */
        readonly bundleGraph: IBundleRecordInfo[];
        /**
         * 当前资源作用域信息列表。
         * 结果按 `id` 升序排序。
         */
        readonly scopeInfos: IAssetScopeInfo[];
        /**
         * 当前诊断摘要统计。
         */
        readonly summary: IAssetDiagnosticsSummary;
        /**
         * 当前资源预算评估结果。
         */
        readonly budgetStatus: IAssetBudgetStatus;
        /**
         * 当前 released history 的聚合摘要。
         * 当调用方显式关闭该输出时返回 `null`。
         */
        readonly historySummary: IAssetDiagnosticsHistorySummary | null;
        /**
         * 当前诊断历史保留配置。
         * 当前阶段主要用于表达默认兼容策略和后续治理边界。
         */
        readonly retentionConfig: IAssetDiagnosticsRetentionConfig;
        /**
         * 当前逻辑已空闲，但底层仍暂时保留的资源记录 key 列表。
         * 常用于定位 idle 窗口下尚未实际释放的资源。
         */
        readonly backendRetainedIdleAssetKeys: string[];
        /**
         * 当前仍被阻塞、无法在非强制模式下卸载的已加载 bundle 名称列表。
         */
        readonly unloadBlockedBundleNames: string[];
    }
}
declare module "src/asset/interface/i-asset-lease" {
    /**
     * 资源持有句柄接口。
     * 表示某个 scope 对某份资源的一次显式持有关系。
     */
    export interface IAssetLease<T extends Object = Object> {
        /**
         * 当前持有关系对应的资源记录 key。
         */
        readonly assetKey: string;
        /**
         * 当前持有的资源对象。
         */
        readonly asset: T;
        /**
         * 当前持有关系所属的作用域编号。
         */
        readonly scopeId: string;
        /**
         * 当前持有关系是否已经释放。
         */
        readonly isReleased: boolean;
        /**
         * 释放当前持有关系。
         * @returns 本次调用是否成功释放。
         */
        release(): boolean;
    }
}
declare module "src/asset/interface/i-asset-release-backend" {
    /**
     * 资源释放后端接口。
     * 用于把框架层的逻辑引用变化映射到具体引擎的真实 retain/release 行为。
     */
    export interface IAssetReleaseBackend {
        /**
         * 当资源逻辑引用从 `0` 变为 `1` 时调用。
         * @param asset 原生资源对象。
         */
        retainAsset(asset: Object): void;
        /**
         * 当资源逻辑引用从 `1` 变为 `0` 时调用。
         * @param asset 原生资源对象。
         */
        releaseAsset(asset: Object): void;
        /**
         * 当 bundle 逻辑引用从 `0` 变为 `1` 时调用。
         * @param bundleName bundle 名称。
         * @param bundle 原生 bundle 对象。
         */
        retainBundle(bundleName: string, bundle: Object): void;
        /**
         * 当 bundle 逻辑引用从 `1` 变为 `0` 时调用。
         * @param bundleName bundle 名称。
         * @param bundle 原生 bundle 对象。
         */
        releaseBundle(bundleName: string, bundle: Object): void;
    }
}
declare module "src/asset/interface/i-asset-scope" {
    /**
     * 资源作用域接口。
     * 一个 scope 可以统一持有一组资源，并在 dispose 时一次性释放这些持有关系。
     */
    export interface IAssetScope {
        /**
         * 当前作用域唯一编号。
         */
        readonly id: string;
        /**
         * 当前作用域名称。
         */
        readonly name: string;
        /**
         * 当前作用域是否已经释放。
         */
        readonly isDisposed: boolean;
        /**
         * 释放当前作用域持有的全部资源。
         * @returns 本次调用是否成功执行释放。
         */
        dispose(): boolean;
    }
}
declare module "src/asset/interface/i-runtime-asset-registration-options" {
    import { Constructor } from "src/base/data-struct/type";
    /**
     * 运行期资源注册参数。
     * 用于把运行时动态创建的资源对象接入框架资源记录与依赖关系管理。
     */
    export interface IRuntimeAssetRegistrationOptions<T extends Object = Object> {
        /**
         * 运行期资源的类型构造函数。
         * 用于生成类型化缓存 key，便于后续按类型查询。
         */
        readonly assetType?: Constructor<T>;
        /**
         * 父级资源对象或资源记录 key。
         * 传入后，框架会在运行期资源存活期间自动持有其父级资源。
         */
        readonly parentAssetOrKey?: Object | string | null;
        /**
         * 运行期资源从框架缓存移除时触发的清理回调。
         * 可用于释放派生过程中额外创建的引擎对象。
         */
        readonly onReleased?: (() => void) | null;
    }
}
declare module "src/asset/event-args/load-asset-agent-helper-error-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    import { FLLoadAssetStatus } from "src/asset/enum/fl-load-asset-status";
    export class LoadAssetAgentHelperErrorEventArgs extends FlFrameworkEventArgs {
        private _status;
        private _errorMessage;
        /**
         * 获取加载资源状态。
         */
        get status(): FLLoadAssetStatus;
        /**
         * 获取错误信息。
         */
        get errorMessage(): string;
        constructor();
        clear(): void;
        /**
         * 创建加载资源代理辅助器错误事件。
         * @param status 加载资源状态。
         * @param errorMessage 错误信息。
         * @returns 创建的加载资源代理辅助器错误事件。
         */
        static create(status: FLLoadAssetStatus, errorMessage: string): LoadAssetAgentHelperErrorEventArgs;
    }
}
declare module "src/asset/event-args/load-asset-agent-helper-load-complete-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    export class LoadAssetAgentHelperLoadCompleteEventArgs extends FlFrameworkEventArgs {
        private _asset;
        /**
         * 获取加载的资源。
         * @returns 资源。
         */
        get asset(): Object;
        private set asset(value);
        constructor();
        clear(): void;
        /**
         * 创建加载资源代理辅助器更新事件。
         * @param asset 加载完成的资源对象。
         * @returns 创建的加载资源代理辅助器更新事件。
         */
        static create(asset: Object): LoadAssetAgentHelperLoadCompleteEventArgs;
    }
}
declare module "src/asset/enum/fl-load-asset-progress-type" {
    export enum FLLoadAssetProgressType {
        /**
         * 未知类型。
        */
        Unknown = 0,
        /**
         * 加载资源Bundle。
        */
        LoadBundle = 1,
        /**
         * 加载资源
        */
        LoadAsset = 2,
        /**
         * 加载场景
        */
        LoadScene = 3
    }
}
declare module "src/asset/event-args/load-asset-agent-helper-update-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    import { FLLoadAssetProgressType } from "src/asset/enum/fl-load-asset-progress-type";
    export class LoadAssetAgentHelperUpdateEventArgs extends FlFrameworkEventArgs {
        private _type;
        private _progress;
        /**
         * 资源类型
        */
        get type(): FLLoadAssetProgressType;
        /**
         * 进度
        */
        get progress(): number;
        constructor();
        clear(): void;
        /**
         * 创建加载资源代理辅助器更新事件。
         * @param type 进度类型。
         * @param progress 进度。
         * @returns 创建的加载资源代理辅助器更新事件。
        */
        static create(type: FLLoadAssetProgressType, progress: number): LoadAssetAgentHelperUpdateEventArgs;
    }
}
declare module "src/asset/fl-load-asset-callbacks" {
    import { LoadAssetDependencyAssetCallback, LoadAssetFailureCallback, LoadAssetSuccessCallback, LoadAssetUpdateCallback } from "src/asset/enum/asset-type";
    export class FLLoadAssetCallbacks {
        private readonly _loadAssetSuccessCallback;
        private readonly _loadAssetFailureCallback?;
        private readonly _loadAssetUpdateCallback?;
        private readonly _loadAssetDependencyAssetCallback?;
        constructor(loadAssetSuccessCallback: LoadAssetSuccessCallback, loadAssetFailureCallback?: LoadAssetFailureCallback, loadAssetUpdateCallback?: LoadAssetUpdateCallback, loadAssetDependencyAssetCallback?: LoadAssetDependencyAssetCallback);
        /**
         * 加载资源成功回调函数。
        */
        get loadAssetSuccessCallback(): LoadAssetSuccessCallback;
        /**
         * 加载资源失败回调函数。
        */
        get loadAssetFailureCallback(): LoadAssetFailureCallback | undefined;
        /**
         * 加载资源更新回调函数。
        */
        get loadAssetUpdateCallback(): LoadAssetUpdateCallback | undefined;
        /**
         * 加载资源依赖资源回调函数。
        */
        get loadAssetDependencyAssetCallback(): LoadAssetDependencyAssetCallback | undefined;
    }
}
declare module "src/asset/i-fl-load-asset-agent-helper" {
    import { Constructor, FLEventHandlerType } from "src/base/data-struct/type";
    import { FLLoadCompleteCallback } from "src/asset/enum/asset-type";
    import { LoadAssetAgentHelperErrorEventArgs } from "src/asset/event-args/load-asset-agent-helper-error-event-args";
    import { LoadAssetAgentHelperLoadCompleteEventArgs } from "src/asset/event-args/load-asset-agent-helper-load-complete-event-args";
    import { LoadAssetAgentHelperUpdateEventArgs } from "src/asset/event-args/load-asset-agent-helper-update-event-args";
    import { FLAssetHandle } from "src/asset/handle/fl-asset-handle";
    /**
     * flload资源agent辅助器接口。
     */
    export interface IFLLoadAssetAgentHelper {
        /**
* load资源agent辅助器update。
*/
        LoadAssetAgentHelperUpdate: FLEventHandlerType<LoadAssetAgentHelperUpdateEventArgs>;
        /**
* load资源agent辅助器loadcomplete。
*/
        LoadAssetAgentHelperLoadComplete: FLEventHandlerType<LoadAssetAgentHelperLoadCompleteEventArgs>;
        /**
* load资源agent辅助器error。
*/
        LoadAssetAgentHelperError: FLEventHandlerType<LoadAssetAgentHelperErrorEventArgs>;
        /**
* 加载资源。
* @param bundleName 资源包名称。
* @param assetName 资源名称。
* @param assetType 资源类型构造函数。
* @param loadAssetCallback 资源加载完成回调。
*/
        loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void;
        /**
* 异步加载资源。
* @param bundleName 资源包名称。
* @param assetName 资源名称。
* @param assetType 资源类型构造函数。
* @returns 异步结果。
*/
        loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>;
        /**
* 加载预制体。
* @param bundleName 资源包名称。
* @param assetName 资源名称。
* @param loadAssetCallback 资源加载完成回调。
*/
        loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void;
        /**
* 异步加载预制体。
* @param bundleName 资源包名称。
* @param assetName 资源名称。
* @returns 异步结果。
*/
        loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>;
        /**
* 加载远程。
* @param url 资源地址。
* @param loadAssetCallback 资源加载完成回调。
* @param ext 扩展参数。
*/
        loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void;
        /**
* 异步加载远程。
* @param url 资源地址。
* @param ext 扩展参数。
* @returns 异步结果。
*/
        loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>;
        /**
* 加载资源包。
* @param bundleName 资源包名称。
* @param loadAssetCallback 资源加载完成回调。
*/
        loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void;
        /**
* 异步加载资源包。
* @param bundleName 资源包名称。
* @returns 异步结果。
*/
        loadBundleAsync<T>(bundleName: string): Promise<T>;
    }
}
declare module "src/asset/i-fl-asset-module" {
    import { Constructor } from "src/base/data-struct/type";
    import { FLBundleReleasePolicy } from "src/asset/enum/fl-bundle-release-policy";
    import { FLLoadCompleteCallback } from "src/asset/enum/asset-type";
    import { FLAssetHandle } from "src/asset/handle/fl-asset-handle";
    import { IAssetDiagnosticsSnapshotOptions } from "src/asset/interface/i-asset-diagnostics-snapshot-options";
    import { IAssetDiagnosticsSnapshot } from "src/asset/interface/i-asset-diagnostics-snapshot";
    import { IAssetDiagnosticsRetentionConfig } from "src/asset/interface/i-asset-diagnostics-retention-config";
    import { IAssetLease } from "src/asset/interface/i-asset-lease";
    import { IAssetRecordInfo } from "src/asset/interface/i-asset-record-info";
    import { IAssetReleaseBackend } from "src/asset/interface/i-asset-release-backend";
    import { IAssetScope } from "src/asset/interface/i-asset-scope";
    import { IAssetScopeInfo } from "src/asset/interface/i-asset-scope-info";
    import { IBundleRecordInfo } from "src/asset/interface/i-bundle-record-info";
    import { IRuntimeAssetRegistrationOptions } from "src/asset/interface/i-runtime-asset-registration-options";
    import { AssetLowMemoryLevel, IAssetBudgetProfile, IAssetBudgetStatus, IAssetLowMemoryCleanupResult } from "src/asset/interface/i-asset-budget";
    import { IFLLoadAssetAgentHelper } from "src/asset/i-fl-load-asset-agent-helper";
    /**
     * 资源模块接口。
     * 负责资源加载、缓存查询、作用域持有与释放治理。
     */
    export interface IFLAssetModule {
        /**
         * 判断当前资源模块是否已绑定资源加载辅助器。
         * 适配层可据此确认资源模块是否已经完成宿主装配。
         * @returns 已绑定时返回 `true`。
         */
        hasLoadAssetAgentHelper(): boolean;
        /**
         * 获取当前资源诊断历史保留配置。
         * @returns 当前诊断历史保留配置快照。
         */
        getDiagnosticsRetentionConfig(): IAssetDiagnosticsRetentionConfig;
        /**
         * 设置已释放历史记录保留秒数。
         * 传入 `null` 表示恢复为“无限制时间窗口”的兼容默认行为。
         * @param seconds 历史保留秒数。
         */
        setDiagnosticsReleasedHistoryRetentionSeconds(seconds: number | null): void;
        /**
         * 设置已释放历史记录最大保留数量。
         * 传入 `null` 表示恢复为“无限制数量”的兼容默认行为。
         * @param count 最大历史记录数。
         */
        setDiagnosticsMaxReleasedHistoryCount(count: number | null): void;
        /**
         * 设置默认诊断快照是否包含已释放历史记录。
         * @param include 是否默认包含 released history。
         */
        setDiagnosticsDefaultIncludeReleasedHistory(include: boolean): void;
        /**
         * 设置当前资源预算档位。
         * 传入 `null` 表示关闭预算评估。
         * @param profile 预算档位。
         */
        setAssetBudgetProfile(profile: IAssetBudgetProfile | null): void;
        /**
         * 获取当前资源预算档位。
         * @returns 当前预算档位快照。
         */
        getAssetBudgetProfile(): IAssetBudgetProfile | null;
        /**
         * 获取当前资源预算状态。
         * @returns 预算评估结果。
         */
        getAssetBudgetStatus(): IAssetBudgetStatus;
        /**
         * 运行一次低内存清理。
         * @param level 清理级别，默认 `warning`。
         * @returns 清理前后预算状态和释放结果。
         */
        runLowMemoryCleanup(level?: AssetLowMemoryLevel): IAssetLowMemoryCleanupResult;
        /**
         * 设置资源释放后端。
         * @param backend 资源释放后端，为 `null` 时恢复为空实现。
         */
        setReleaseBackend(backend: IAssetReleaseBackend | null): void;
        /**
         * 设置资源进入空闲释放前的等待秒数。
         * `0` 表示关闭自动空闲释放。
         * @param seconds 空闲等待秒数。
         */
        setAssetIdleReleaseSeconds(seconds: number): void;
        /**
         * 设置 bundle 进入空闲卸载前的等待秒数。
         * `0` 表示关闭自动空闲卸载。
         * @param seconds 空闲等待秒数。
         */
        setBundleIdleReleaseSeconds(seconds: number): void;
        /**
         * 设置默认 bundle 释放策略。
         * 仅影响未显式设置策略的普通 bundle。
         * @param policy 默认释放策略。
         */
        setDefaultBundleReleasePolicy(policy: FLBundleReleasePolicy): void;
        /**
         * 为指定 bundle 设置释放策略。
         * @param bundleName bundle 名称。
         * @param policy 释放策略。
         */
        setBundleReleasePolicy(bundleName: string, policy: FLBundleReleasePolicy): void;
        /**
         * 获取指定 bundle 当前生效的释放策略。
         * @param bundleName bundle 名称。
         * @returns 当前生效的释放策略。
         */
        getBundleReleasePolicy(bundleName: string): FLBundleReleasePolicy;
        /**
         * 显式释放指定 bundle。
         * @param bundleName bundle 名称。
         * @param force 是否跳过策略限制，但不会绕过活动引用检查。
         * @returns 是否成功触发释放。
         */
        releaseBundle(bundleName: string, force?: boolean): boolean;
        /**
         * 显式释放当前未使用的 bundle。
         * @param force 是否跳过策略限制，但不会绕过活动引用检查。
         * @returns 本次成功释放的 bundle 名称列表。
         */
        releaseUnusedBundles(force?: boolean): string[];
        /**
         * 创建一个资源作用域。
         * @param name 作用域名称。
         * @returns 新建的资源作用域。
         */
        createAssetScope(name: string): IAssetScope;
        /**
         * 释放指定资源作用域及其持有的全部资源。
         * @param scopeOrId 作用域实例或作用域编号。
         * @returns 是否释放成功。
         */
        disposeAssetScope(scopeOrId: IAssetScope | string): boolean;
        /**
         * 按资源名称获取缓存资源。
         * 若同名资源来自多个来源，则返回 `null` 以避免歧义。
         * @param assetName 资源名称。
         * @returns 缓存中的资源对象，不存在或存在歧义时返回 `null`。
         */
        getAsset(assetName: string): Object | null;
        /**
         * 按资源名称获取缓存资源。
         * 若同名资源来自多个来源，则返回 `null` 以避免歧义。
         * @param assetName 资源名称。
         * @returns 缓存中的资源对象，不存在或存在歧义时返回 `null`。
         */
        getAsset<T>(assetName: string): T | null;
        /**
         * 按 bundle 与资源名称获取缓存资源。
         * @param bundleName bundle 名称。
         * @param assetName 资源名称。
         * @returns 缓存中的资源对象，不存在时返回 `null`。
         */
        getAsset(bundleName: string, assetName: string): Object | null;
        /**
         * 按 bundle 与资源名称获取缓存资源。
         * @param bundleName bundle 名称。
         * @param assetName 资源名称。
         * @param assetType 资源类型构造函数。
         * @returns 缓存中的资源对象，不存在时返回 `null`。
         */
        getAsset<T>(bundleName: string, assetName: string, assetType?: Constructor<T>): T | null;
        /**
         * 将已加载资源绑定到指定作用域，并返回显式持有句柄。
         * @param assetOrKey 已加载资源对象或资源记录 key。
         * @param scopeOrId 目标作用域实例或作用域编号。
         * @returns 成功时返回持有句柄，失败时返回 `null`。
         */
        retainLoadedAsset<T extends Object = Object>(assetOrKey: T | string, scopeOrId: IAssetScope | string): IAssetLease<T> | null;
        /**
         * 释放一次资源持有关系。
         * @param assetOrLease 资源对象、资源记录 key 或持有句柄。
         * @param scopeOrId 当第一个参数不是持有句柄时，可选指定作用域。
         * @returns 是否释放成功。
         */
        releaseAsset(assetOrLease: Object | string | IAssetLease, scopeOrId?: IAssetScope | string): boolean;
        /**
         * 获取指定资源记录的调试信息。
         * @param assetKey 资源记录 key。
         * @returns 调试信息，不存在时返回 `null`。
         */
        getAssetRecordInfo(assetKey: string): IAssetRecordInfo | null;
        /**
         * 获取指定 bundle 记录的调试信息。
         * @param bundleName bundle 名称。
         * @returns 调试信息，不存在时返回 `null`。
         */
        getBundleRecordInfo(bundleName: string): IBundleRecordInfo | null;
        /**
         * 获取指定作用域的调试信息。
         * @param scopeId 作用域编号。
         * @returns 调试信息，不存在时返回 `null`。
         */
        getScopeInfo(scopeId: string): IAssetScopeInfo | null;
        /**
         * 导出当前全部资源记录调试信息。
         * 返回结果按 `assetKey` 升序排序。
         * @returns 资源记录调试信息列表。
         */
        dumpAssetGraph(): IAssetRecordInfo[];
        /**
         * 导出当前全部 bundle 记录调试信息。
         * 返回结果按 `bundleName` 升序排序。
         * @returns bundle 记录调试信息列表。
         */
        dumpBundleGraph(): IBundleRecordInfo[];
        /**
         * 导出当前资源系统聚合诊断快照。
         * 一次性包含资源图、bundle 图、scope 信息与摘要统计。
         * @param options 快照过滤参数。
         * @returns 资源诊断快照。
         */
        dumpDiagnosticsSnapshot(options?: IAssetDiagnosticsSnapshotOptions): IAssetDiagnosticsSnapshot;
        /**
         * 注册运行时动态创建的资源对象。
         * 用于把 remote 派生资源、运行时生成资源接入 framework ownership 管理。
         * @param assetName 运行时资源逻辑名称。
         * @param runtimeAsset 运行时资源对象。
         * @param options 运行时资源注册参数。
         * @returns 注册后的资源记录 key。
         */
        registerRuntimeAsset<T extends Object = Object>(assetName: string, runtimeAsset: T, options?: IRuntimeAssetRegistrationOptions<T>): string;
        /**
         * 加载指定资源。
         * @param bundleName bundle 名称。
         * @param assetName 资源名称。
         * @param assetType 资源类型构造函数。
         * @param loadAssetCallback 资源加载完成回调。
         */
        loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void;
        /**
         * 异步加载指定资源。
         * @param bundleName bundle 名称。
         * @param assetName 资源名称。
         * @param assetType 资源类型构造函数。
         * @returns 资源加载句柄。
         */
        loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>;
        /**
         * 加载远程资源。
         * @param url 资源地址。
         * @param loadAssetCallback 资源加载完成回调。
         * @param ext 扩展参数。
         */
        loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void;
        /**
         * 异步加载远程资源。
         * @param url 资源地址。
         * @param ext 扩展参数。
         * @returns 远程资源异步结果。
         */
        loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>;
        /**
         * 加载资源包。
         * @param bundleName bundle 名称。
         * @param loadAssetCallback 资源加载完成回调。
         */
        loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void;
        /**
         * 异步加载资源包。
         * @param bundleName bundle 名称。
         * @returns 资源包异步结果。
         */
        loadBundleAsync<T>(bundleName: string): Promise<T>;
        /**
         * 加载预制体资源。
         * @param bundleName bundle 名称。
         * @param assetName 预制体名称。
         * @param loadAssetCallback 资源加载完成回调。
         */
        loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void;
        /**
         * 异步加载预制体资源。
         * @param bundleName bundle 名称。
         * @param assetName 预制体名称。
         * @returns 预制体加载句柄。
         */
        loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>;
        /**
         * 注册资源加载代理辅助器。
         * @param helper 资源加载辅助器实例。
         */
        addLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void;
        /**
         * 设置资源加载代理辅助器（与其它模块的 `set*Helper` 命名对齐的语义别名）。
         * @param helper 资源加载辅助器实例。
         */
        setLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void;
    }
}
declare module "src/asset/runtime/fl-asset-lease" {
    import { IAssetLease } from "src/asset/interface/i-asset-lease";
    export class FLAssetLease<T extends Object = Object> implements IAssetLease<T> {
        private readonly _onRelease;
        private _isReleased;
        readonly assetKey: string;
        readonly asset: T;
        readonly scopeId: string;
        constructor(assetKey: string, asset: T, scopeId: string, _onRelease: () => boolean);
        get isReleased(): boolean;
        markReleased(): void;
        release(): boolean;
    }
}
declare module "src/asset/runtime/fl-asset-record" {
    import { FLAssetRecordState } from "src/asset/enum/fl-asset-record-state";
    import { IAssetRecordInfo } from "src/asset/interface/i-asset-record-info";
    export class FLAssetRecord {
        private readonly _ownerRefCounts;
        private readonly _parentAssetKeys;
        private _refCount;
        private _state;
        private _lastAccessTime;
        private _releasedAt;
        private _asset;
        private _isBackendRetained;
        readonly assetKey: string;
        readonly bundleName: string;
        readonly assetName: string;
        readonly kind: string;
        readonly typeName: string;
        constructor(assetKey: string, bundleName: string, assetName: string, kind: string, typeName: string, asset: Object | null);
        get asset(): Object | null;
        get state(): FLAssetRecordState;
        get isBackendRetained(): boolean;
        get refCount(): number;
        get isHistoryRecord(): boolean;
        get ownerScopeIds(): string[];
        hasOwnerScope(scopeId: string): boolean;
        get singleOwnerScopeId(): string | null;
        get parentAssetKeys(): string[];
        get lastAccessTime(): number;
        get releasedAt(): number | null;
        updateAsset(asset: Object | null): void;
        setBackendRetained(value: boolean): void;
        setParentAssetKeys(parentAssetKeys: string[]): void;
        retain(scopeId: string): {
            refCountBefore: number;
            refCountAfter: number;
        };
        release(scopeId: string): {
            refCountBefore: number;
            refCountAfter: number;
            released: boolean;
            scopeExhausted: boolean;
        };
        releaseScope(scopeId: string): {
            refCountBefore: number;
            refCountAfter: number;
            releasedCount: number;
        };
        markReleased(): void;
        toInfo(): IAssetRecordInfo;
        private enterReleasedHistory;
        private setState;
        private touch;
    }
}
declare module "src/asset/runtime/fl-asset-scope" {
    import { IAssetScope } from "src/asset/interface/i-asset-scope";
    export class FLAssetScope implements IAssetScope {
        private readonly _onDispose;
        private _isDisposed;
        private _ownedAssetKeys;
        readonly id: string;
        readonly name: string;
        constructor(id: string, name: string, _onDispose: (scopeId: string) => boolean);
        get isDisposed(): boolean;
        get ownedAssetKeys(): ReadonlySet<string>;
        addAssetKey(assetKey: string): void;
        removeAssetKey(assetKey: string): void;
        clearAssetKeys(): void;
        markDisposed(): void;
        dispose(): boolean;
    }
}
declare module "src/asset/runtime/fl-bundle-record" {
    import { FLBundleReleasePolicy } from "src/asset/enum/fl-bundle-release-policy";
    import { IBundleRecordInfo } from "src/asset/interface/i-bundle-record-info";
    export class FLBundleRecord {
        private readonly _assetKeys;
        private _bundle;
        private _isBackendRetained;
        private _lastAccessTime;
        private _policy;
        private _refCount;
        readonly bundleName: string;
        constructor(bundleName: string, bundle?: Object | null, policy?: FLBundleReleasePolicy);
        get refCount(): number;
        get bundle(): Object | null;
        get isBackendRetained(): boolean;
        setBackendRetained(value: boolean): void;
        get lastAccessTime(): number;
        get policy(): FLBundleReleasePolicy;
        get assetKeys(): string[];
        setPolicy(policy: FLBundleReleasePolicy): void;
        updateBundle(bundle: Object | null): void;
        clearBundle(): void;
        addAssetKey(assetKey: string): void;
        removeAssetKey(assetKey: string): void;
        retain(): {
            refCountBefore: number;
            refCountAfter: number;
        };
        release(): {
            refCountBefore: number;
            refCountAfter: number;
            released: boolean;
        };
        canAutoRelease(): boolean;
        canManualRelease(force?: boolean): boolean;
        toInfo(activeAssetKeys?: string[], assetKeys?: string[], retainedAssetKeys?: string[], isUnloadable?: boolean): IBundleRecordInfo;
        private touch;
    }
}
declare module "src/asset/fl-asset-module" {
    import { Constructor } from "src/base/data-struct/type";
    import { FLFrameworkModule, FLLowMemoryLevel } from "src/base/framework/fl-framework-module";
    import { FLBundleReleasePolicy } from "src/asset/enum/fl-bundle-release-policy";
    import { FLLoadCompleteCallback } from "src/asset/enum/asset-type";
    import { IAssetLease } from "src/asset/interface/i-asset-lease";
    import { IAssetDiagnosticsSnapshot } from "src/asset/interface/i-asset-diagnostics-snapshot";
    import { IAssetDiagnosticsSnapshotOptions } from "src/asset/interface/i-asset-diagnostics-snapshot-options";
    import { AssetLowMemoryLevel, IAssetBudgetProfile, IAssetBudgetStatus, IAssetLowMemoryCleanupResult } from "src/asset/interface/i-asset-budget";
    import { IAssetDiagnosticsRetentionConfig } from "src/asset/interface/i-asset-diagnostics-retention-config";
    import { IAssetRecordInfo } from "src/asset/interface/i-asset-record-info";
    import { IAssetReleaseBackend } from "src/asset/interface/i-asset-release-backend";
    import { IAssetScope } from "src/asset/interface/i-asset-scope";
    import { IAssetScopeInfo } from "src/asset/interface/i-asset-scope-info";
    import { IBundleRecordInfo } from "src/asset/interface/i-bundle-record-info";
    import { IRuntimeAssetRegistrationOptions } from "src/asset/interface/i-runtime-asset-registration-options";
    import { FLAssetHandle } from "src/asset/handle/fl-asset-handle";
    import { IFLAssetModule } from "src/asset/i-fl-asset-module";
    import { IFLLoadAssetAgentHelper } from "src/asset/i-fl-load-asset-agent-helper";
    /**
     * 框架资源模块。
     * 在原有加载与缓存能力之上，增加资源作用域、逻辑持有与 bundle 引用管理能力。
     */
    export class FLAssetModule extends FLFrameworkModule implements IFLAssetModule {
        private _assetHelper;
        private _releaseBackend;
        private readonly _assetCache;
        private readonly _assetAliasCache;
        private readonly _assetAliasSourceMap;
        private readonly _assetRecordMap;
        private readonly _releasedHistoryMap;
        private readonly _bundleRecordMap;
        private readonly _assetScopeMap;
        private readonly _boundDisposeAssetScope;
        private readonly _assetObjectKeyMap;
        private readonly _assetLeaseMap;
        private readonly _assetDependencyMap;
        private readonly _assetReleaseCallbackMap;
        private readonly _bundleReleasePolicyMap;
        private readonly _bundleActiveAssetKeyMap;
        private _diagnosticsRetentionConfig;
        private _assetBudgetProfile;
        private _assetIdleReleaseSeconds;
        private _bundleIdleReleaseSeconds;
        private _assetIdleSweepIntervalSeconds;
        private _bundleIdleSweepIntervalSeconds;
        private _diagnosticsPruneIntervalSeconds;
        private _assetIdleSweepIterator;
        private _assetIdleSweepBatchSize;
        private _nextAssetIdleSweepAt;
        private _nextBundleIdleSweepAt;
        private _nextDiagnosticsPruneAt;
        private _defaultBundleReleasePolicy;
        private _nextScopeId;
        private _lifecycleEpoch;
        private _assetTypeTokenMap;
        private readonly _assetTypeNameOwnerMap;
        private _nextAssetTypeTokenId;
        constructor();
        get diagnosticModuleId(): string;
        init(): void;
        destroy(): void;
        /**
         * 判断当前资源模块是否已绑定资源加载辅助器。
         * @returns 已绑定时返回 `true`。
         */
        hasLoadAssetAgentHelper(): boolean;
        /**
         * 获取当前资源诊断历史保留配置。
         * @returns 当前诊断历史保留配置快照。
         */
        getDiagnosticsRetentionConfig(): IAssetDiagnosticsRetentionConfig;
        /**
         * 设置已释放历史记录保留秒数。
         * 传入 `null` 表示恢复为“无限制时间窗口”的兼容默认行为。
         * @param seconds 历史保留秒数。
         */
        setDiagnosticsReleasedHistoryRetentionSeconds(seconds: number | null): void;
        /**
         * 设置已释放历史记录最大保留数量。
         * 传入 `null` 表示恢复为“无限制数量”的兼容默认行为。
         * @param count 最大历史记录数。
         */
        setDiagnosticsMaxReleasedHistoryCount(count: number | null): void;
        /**
         * 设置默认诊断快照是否包含已释放历史记录。
         * @param include 是否默认包含 released history。
         */
        setDiagnosticsDefaultIncludeReleasedHistory(include: boolean): void;
        setAssetBudgetProfile(profile: IAssetBudgetProfile | null): void;
        getAssetBudgetProfile(): IAssetBudgetProfile | null;
        getAssetBudgetStatus(): IAssetBudgetStatus;
        runLowMemoryCleanup(level?: AssetLowMemoryLevel): IAssetLowMemoryCleanupResult;
        addLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void;
        setLoadAssetAgentHelper(helper: IFLLoadAssetAgentHelper): void;
        setReleaseBackend(backend: IAssetReleaseBackend | null): void;
        /**
         * 设置资源空闲释放窗口。
         * @param seconds 资源在无逻辑引用后保留于框架缓存中的秒数，`0` 表示关闭自动清理。
         */
        setAssetIdleReleaseSeconds(seconds: number): void;
        /**
         * 设置 bundle 空闲清理窗口。
         * @param seconds bundle 在无逻辑引用后保留于框架缓存中的秒数，`0` 表示关闭自动清理。
         */
        setBundleIdleReleaseSeconds(seconds: number): void;
        /**
         * 设置默认 bundle 释放策略。
         * @param policy 默认释放策略。
         */
        setDefaultBundleReleasePolicy(policy: FLBundleReleasePolicy): void;
        /**
         * 为指定 bundle 设置释放策略。
         * @param bundleName bundle 名称。
         * @param policy 释放策略。
         */
        setBundleReleasePolicy(bundleName: string, policy: FLBundleReleasePolicy): void;
        /**
         * 获取指定 bundle 当前生效的释放策略。
         * @param bundleName bundle 名称。
         * @returns 当前生效的释放策略。
         */
        getBundleReleasePolicy(bundleName: string): FLBundleReleasePolicy;
        /**
         * 显式释放指定 bundle。
         * @param bundleName bundle 名称。
         * @param force 是否跳过策略限制。
         * @returns 是否成功触发释放。
         */
        releaseBundle(bundleName: string, force?: boolean): boolean;
        /**
         * 显式释放当前未使用的 bundle。
         * @param force 是否跳过策略限制。
         * @returns 本次成功释放的 bundle 名称列表。
         */
        releaseUnusedBundles(force?: boolean): string[];
        onLowMemory(level: FLLowMemoryLevel): void;
        update(_elapseSeconds: number, _realElapseSec: number): void;
        createAssetScope(name: string): IAssetScope;
        disposeAssetScope(scopeOrId: IAssetScope | string): boolean;
        getAsset(assetName: string): Object | null;
        getAsset<T>(assetName: string): T | null;
        getAsset(bundleName: string, assetName: string): Object | null;
        getAsset<T>(bundleName: string, assetName: string, assetType?: Constructor<T>): T | null;
        retainLoadedAsset<T extends Object = Object>(assetOrKey: T | string, scopeOrId: IAssetScope | string): IAssetLease<T> | null;
        releaseAsset(assetOrLease: Object | string | IAssetLease, scopeOrId?: IAssetScope | string): boolean;
        getAssetRecordInfo(assetKey: string): IAssetRecordInfo | null;
        getBundleRecordInfo(bundleName: string): IBundleRecordInfo | null;
        getScopeInfo(scopeId: string): IAssetScopeInfo | null;
        dumpAssetGraph(): IAssetRecordInfo[];
        dumpBundleGraph(): IBundleRecordInfo[];
        dumpDiagnosticsSnapshot(options?: IAssetDiagnosticsSnapshotOptions): IAssetDiagnosticsSnapshot;
        /**
         * 注册运行时动态创建的资源对象。
         * 用于把 remote 派生资源、运行时生成资源接入 framework ownership 管理。
         * @param assetName 运行时资源逻辑名称。
         * @param runtimeAsset 运行时资源对象。
         * @param options 运行时资源注册参数。
         * @returns 注册后的资源记录 key。
         */
        registerRuntimeAsset<T extends Object = Object>(assetName: string, runtimeAsset: T, options?: IRuntimeAssetRegistrationOptions<T>): string;
        loadAsset<T>(bundleName: string, assetName: string, assetType: Constructor<T>, loadAssetCallback: FLLoadCompleteCallback): void;
        loadAssetAsync<T>(bundleName: string, assetName: string, assetType: Constructor<T>): Promise<FLAssetHandle<T>>;
        loadRemote<T>(url: string, loadAssetCallback: FLLoadCompleteCallback, ext?: Object): void;
        loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>;
        loadPrefab(bundleName: string, assetName: string, loadAssetCallback: FLLoadCompleteCallback): void;
        loadPrefabAsync(bundleName: string, assetName: string): Promise<FLAssetHandle>;
        loadBundle(bundleName: string, loadAssetCallback: FLLoadCompleteCallback): void;
        loadBundleAsync<T>(bundleName: string): Promise<T>;
        private checkAssetHelperValid;
        private cacheLoadedHandleAsset;
        private cacheLoadedAsset;
        private bindAssetRecord;
        private bindRuntimeAssetParent;
        private bindRuntimeAssetReleaseCallback;
        private ensureBundleRecord;
        private afterRecordRetain;
        private afterRecordRelease;
        private resolveAssetRecord;
        private resolveScopeId;
        private tryResolveSingleOwnerScopeId;
        private registerAssetObjectKey;
        private unregisterAssetObjectKey;
        private resolveAssetTypeToken;
        private createAssetCacheKey;
        private createScopedAssetCacheKey;
        private setAliasSource;
        private removeAliasSource;
        private refreshAliasCache;
        private createLeaseMapKey;
        private registerTrackedLease;
        private unregisterTrackedLease;
        private releaseOneTrackedLease;
        private releaseTrackedLeases;
        private cleanupReleasedAssetRecord;
        private cleanupRuntimeAssetBinding;
        private runAssetReleaseCallbacks;
        private flushDestroyReleases;
        private sweepIdleAssets;
        private releaseIdleAssetRecord;
        private sweepIdleBundles;
        private tryReleaseBundleRecord;
        private performBundleRelease;
        private traceAssetCached;
        private upsertAssetProfilerAttribution;
        private removeAssetProfilerAttribution;
        private traceAssetEvent;
        private createAssetProfilerAttributionId;
        private validateBundleName;
        private resolveBundleReleasePolicy;
        private isResourcesBundleName;
        private buildBundleRecordInfo;
        private dumpScopeInfos;
        private cloneDiagnosticsRetentionConfig;
        private resolveDiagnosticsSnapshotOptions;
        private buildSnapshotAssetGraph;
        private buildSnapshotBundleGraph;
        private buildDiagnosticsSummary;
        private buildAssetBudgetStatus;
        private collectBudgetExceeded;
        private resolveBudgetSeverity;
        private buildDiagnosticsHistorySummary;
        private static createDefaultDiagnosticsRetentionConfig;
        private createScopedAssetCacheKeyByTypeName;
        private hasActiveNonBundleAssets;
        private addBundleActiveAssetKey;
        private removeBundleActiveAssetKey;
        private trackReleasedHistoryTransition;
        private pruneReleasedHistoryRecords;
        private resetAssetIdleSweepCursor;
        private shouldRunTimedSweep;
        private shouldRunDiagnosticsPrune;
        private resolveNextSweepAt;
        private resolveIdleSweepIntervalSeconds;
        private pruneReleasedHistoryByRetentionWindow;
        private pruneReleasedHistoryByMaxCount;
        private removeReleasedHistoryRecord;
    }
}
declare module "src/asset/event-args/index" {
    export * from "src/asset/event-args/load-asset-agent-helper-error-event-args";
    export * from "src/asset/event-args/load-asset-agent-helper-load-complete-event-args";
    export * from "src/asset/event-args/load-asset-agent-helper-update-event-args";
}
declare module "src/asset/index" {
    export * from "src/asset/i-fl-asset-module";
    export * from "src/asset/fl-asset-module";
    export * from "src/asset/i-fl-load-asset-agent-helper";
    export * from "src/asset/enum/fl-load-asset-progress-type";
    export * from "src/asset/enum/fl-load-asset-status";
    export * from "src/asset/enum/fl-asset-record-state";
    export * from "src/asset/enum/fl-bundle-release-policy";
    export * from "src/asset/interface/i-asset-release-backend";
    export * from "src/asset/interface/i-asset-scope";
    export * from "src/asset/interface/i-asset-scope-info";
    export * from "src/asset/interface/i-asset-lease";
    export * from "src/asset/interface/i-asset-diagnostics-summary";
    export * from "src/asset/interface/i-asset-diagnostics-history-summary";
    export * from "src/asset/interface/i-asset-diagnostics-snapshot";
    export * from "src/asset/interface/i-asset-diagnostics-snapshot-options";
    export * from "src/asset/interface/i-asset-diagnostics-retention-config";
    export * from "src/asset/interface/i-asset-budget";
    export * from "src/asset/interface/i-asset-record-info";
    export * from "src/asset/interface/i-bundle-record-info";
    export * from "src/asset/interface/i-runtime-asset-registration-options";
    export * from "src/asset/handle/fl-asset-handle";
    export * from "src/asset/handle/fl-base-handle";
    export * as event from "src/asset/event-args/index";
    export * as type from "src/asset/enum/asset-type";
}
declare module "src/object-pool/fl-object-base" {
    import { IReference } from "src/base/reference-pool/i-reference";
    export abstract class FLObjectBase implements IReference {
        private _name;
        private _target;
        private _locked;
        private _priority;
        private _lastUseTime;
        constructor();
        /** 对象名称。 */
        get name(): string;
        /** 对象目标。 */
        get target(): Object;
        /** 获取或设置对象是否被加锁。 */
        get locked(): boolean;
        set locked(value: boolean);
        /** 获取或设置对象优先级。 */
        get priority(): number;
        set priority(value: number);
        /** 获取或设置对象最后一次使用时间。 */
        get lastUseTime(): number;
        set lastUseTime(value: number);
        get customCanReleaseFlag(): boolean;
        /**
         * 初始化对象。
         * @param target 对象目标。
         * @param name 对象名称。
         * @param locked 对象是否被加锁。
         * @param priority 对象优先级。
         */
        init(target: Object, name?: string, locked?: boolean, priority?: number): void;
        clear(): void;
        onSpawn(): void;
        onUnspawn(): void;
        abstract release(isShutdown: boolean): void;
    }
}
declare module "src/object-pool/fl-object" {
    import { FLObjectBase } from "src/object-pool/fl-object-base";
    import { IReference } from "src/base/reference-pool/i-reference";
    import { LinkedListNode } from "src/util/linked-list";
    export class FLObject<T extends FLObjectBase> implements IReference {
        private _object;
        private _spawnedCount;
        /** @internal */
        _listNode: LinkedListNode<FLObject<T>> | null;
        /** @internal */
        _idleSlotIndex: number;
        constructor();
        get object(): T;
        get spawnedCount(): number;
        get name(): string;
        /**
         * 获取对象是否被锁定。
         */
        get locked(): boolean;
        set locked(value: boolean);
        /**
         * 获取或设置对象优先级。
         */
        get priority(): number;
        set priority(value: number);
        /**
         * 获取对象最后一次使用时间。
         */
        get lastUseTime(): number;
        get customCanReleaseFlag(): boolean;
        /**
         * 获取对象是否正在使用中。
         */
        get isInUse(): boolean;
        /**
         * 获取对象被生成的次数。
         */
        get spawnCount(): number;
        /**
         * 创建对象包装器。
         * @param object 目标对象。
         * @param spawned 对象是否已被生成。
         * @returns 对象包装器。
         */
        static create<T extends FLObjectBase>(object: T, spawned: boolean): FLObject<T>;
        clear(): void;
        /**
         * 查看对象但不改变生成次数。
         * @returns 对象实例。
         */
        peek(): T;
        /**
         * 生成对象。
         * @returns 对象实例。
         */
        spawn(): T;
        /**
         * 回收对象。
         */
        unspawn(): void;
        /**
         * 释放对象。
         * @param isShutdown 是否因对象池关闭而触发。
         */
        release(isShutdown: boolean): void;
    }
}
declare module "src/object-pool/fl-object-info" {
    export class FLObjectInfo {
        private readonly _name;
        private readonly _locked;
        private readonly _customCanReleaseFlag;
        private readonly _priority;
        private readonly _lastUseTime;
        private readonly _spawnCount;
        /**
         * 创建对象信息。
         * @param name 对象名称。
         * @param locked 是否锁定。
         * @param customCanReleaseFlag 是否自定义释放标志。
         * @param priority 优先级。
         * @param lastUseTime 最后使用时间。
         * @param spawnCount 获取次数。
        */
        constructor(name: string, locked: boolean, customCanReleaseFlag: boolean, priority: number, lastUseTime: number, spawnCount: number);
        /**
         * 对象名称。
        */
        get name(): string;
        /**
         * 是否锁定。
        */
        get locked(): boolean;
        /**
         * 是否自定义释放标志。
        */
        get customCanReleaseFlag(): boolean;
        /**
         * 优先级。
        */
        get priority(): number;
        /**
         * 最后使用时间。
        */
        get lastUseTime(): number;
        /**
         * 获取次数。
        */
        get spawnCount(): number;
        get isInUse(): boolean;
    }
}
declare module "src/object-pool/object-pool-base" {
    import { Constructor } from "src/base/data-struct/type";
    import { FLObjectBase } from "src/object-pool/fl-object-base";
    import { FLObjectInfo } from "src/object-pool/fl-object-info";
    export abstract class ObjectPoolBase {
        private readonly _name;
        constructor(name?: string);
        get name(): string;
        /**
         * 对象池全名
        */
        get fullName(): string;
        /**
         * 对象类型
        */
        abstract get objectType(): Constructor<FLObjectBase>;
        /**
         * 对象数量
        */
        abstract get count(): number;
        /**
         * 可释放对象数量
        */
        abstract get canReleaseCount(): number;
        /**
         * 是否允许对象被多次获取
        */
        abstract get allowMultiSpawn(): boolean;
        /**
         * 自动释放间隔时间
        */
        abstract get autoReleaseInterval(): number;
        abstract set autoReleaseInterval(value: number);
        /**
         * 对象池容量
        */
        abstract get capacity(): number;
        abstract set capacity(value: number);
        /**
         * 对象过期时间
        */
        abstract get expiredTime(): number;
        abstract set expiredTime(value: number);
        /**
         * 对象优先级
        */
        abstract set priority(value: number);
        abstract get priority(): number;
        /**
         * 释放对象
         * @param toReleaseCount 释放对象数量
        */
        abstract release(toReleaseCount?: number): void;
        /**
         * 释放所有未使用的对象
        */
        abstract releaseAllUnused(): void;
        abstract update(elapseSeconds: number, realElapseSeconds: number): void;
        abstract shutdown(): void;
        /**
         * 获取所有对象信息列表
         * @param outList 输出列表
         * @returns 所有对象信息列表
        */
        abstract getAllObjectInfos(outList?: FLObjectInfo[]): FLObjectInfo[];
    }
}
declare module "src/object-pool/release-objectFilter-callback" {
    import { FLObjectBase } from "src/object-pool/fl-object-base";
    import { ObjectPoolBase } from "src/object-pool/object-pool-base";
    export type ReleaseObjectFilterCallback<T extends FLObjectBase> = (candidateObjects: T[], toReleaseCount: number, expiredTime: number) => T[];
    export type ObjectPoolSortFunction = (a: ObjectPoolBase, b: ObjectPoolBase) => number;
}
declare module "src/object-pool/i-object-pool" {
    import { Constructor } from "src/base/data-struct/type";
    import { FLObjectBase } from "src/object-pool/fl-object-base";
    import { ReleaseObjectFilterCallback } from "src/object-pool/release-objectFilter-callback";
    /**
     * 对象池接口。
     */
    export interface IObjectPool<T extends FLObjectBase> {
        /**
         * 获取对象池名称。
         * @returns 对象池名称。
         */
        get name(): string;
        /**
         * 获取对象池完整名称。
         * @returns 对象池完整名称。
         */
        get fullName(): string;
        /**
         * 获取对象类型。
         * @returns 对象类型构造函数。
         */
        get objectType(): Constructor<T>;
        /**
         * 获取对象池对象数量。
         * @returns 对象数量。
         */
        get count(): number;
        /**
         * 获取当前可释放对象数量。
         * @returns 可释放对象数量。
         */
        get canReleaseCount(): number;
        /**
         * 获取是否允许多次生成同一对象。
         * @returns 是否允许多次生成。
         */
        get allowMultiSpawn(): boolean;
        /**
         * 获取自动释放间隔。
         * @returns 自动释放间隔。
         */
        get autoReleaseInterval(): number;
        /**
         * 设置自动释放间隔。
         * @param value 自动释放间隔。
         */
        set autoReleaseInterval(value: number);
        /**
         * 获取对象池容量。
         * @returns 对象池容量。
         */
        get capacity(): number;
        /**
         * 设置对象池容量。
         * @param value 对象池容量。
         */
        set capacity(value: number);
        /**
         * 获取对象过期时间。
         * @returns 对象过期时间。
         */
        get expiredTime(): number;
        /**
         * 设置对象过期时间。
         * @param value 对象过期时间。
         */
        set expiredTime(value: number);
        /**
         * 设置对象优先级。
         * @param value 优先级。
         */
        set priority(value: number);
        /**
         * 获取对象优先级。
         * @returns 对象优先级。
         */
        get priority(): number;
        /**
         * 注册对象到对象池。
         * @param object 对象实例。
         * @param spawned 对象是否已处于生成状态。
         */
        register(object: T, spawned: boolean): void;
        /**
         * 检查是否可以生成对象。
         * @param name 对象名称。
         * @returns 是否可以生成。
         */
        canSpawn(name?: string): boolean;
        /**
         * 从对象池生成对象。
         * @param name 对象名称。
         * @returns 对象实例，无可用实例时返回 `null`。
         */
        spawn(name?: string): T | null;
        /**
         * 回收对象到对象池。
         * @param object 对象实例。
         */
        unspawn(object: T | Object): void;
        /**
         * 设置对象锁定状态。
         * @param target 目标对象。
         * @param locked 是否锁定。
         */
        setLocked(target: T | Object, locked: boolean): void;
        /**
         * 设置对象优先级。
         * @param target 目标对象。
         * @param priority 优先级。
         */
        setPriority(target: T | Object, priority: number): void;
        /**
         * 释放指定对象。
         * @param object 对象实例。
         */
        releaseObject(object: T | Object): void;
        /**
         * 按条件释放对象。
         * @param toReleaseCount 计划释放的数量。
         * @param callback 释放过滤回调。
         */
        release(toReleaseCount?: number, callback?: ReleaseObjectFilterCallback<T>): void;
        /**
         * 释放全部未使用对象。
         */
        releaseAllUnused(): void;
    }
}
declare module "src/object-pool/i-object-pool-diagnostics-snapshot" {
    /**
     * 对象池诊断信息。
     */
    export interface IObjectPoolDiagnosticsInfo {
        /**
         * 对象池名称。
         */
        readonly name: string;
        /**
         * 对象池完整名称。
         */
        readonly fullName: string;
        /**
         * 对象类型名称。
         */
        readonly objectTypeName: string;
        /**
         * 当前对象总数。
         */
        readonly count: number;
        /**
         * 当前可释放对象数量。
         */
        readonly canReleaseCount: number;
        /**
         * 是否允许多次获取同一对象。
         */
        readonly allowMultiSpawn: boolean;
        /**
         * 自动释放间隔秒数。
         */
        readonly autoReleaseInterval: number;
        /**
         * 对象池容量。
         */
        readonly capacity: number;
        /**
         * 对象过期秒数。
         */
        readonly expiredTime: number;
        /**
         * 对象池优先级。
         */
        readonly priority: number;
    }
    /**
     * 对象池模块诊断快照。
     */
    export interface IObjectPoolDiagnosticsSnapshot {
        /**
         * 当前对象池数量。
         */
        readonly poolCount: number;
        /**
         * 当前对象总数。
         */
        readonly objectCount: number;
        /**
         * 当前可释放对象总数。
         */
        readonly canReleaseObjectCount: number;
        /**
         * 对象池诊断列表。
         */
        readonly pools: IObjectPoolDiagnosticsInfo[];
    }
}
declare module "src/object-pool/i-object-pool-module" {
    import { Constructor, Predicate } from "src/base/data-struct/type";
    import { IObjectPool } from "src/object-pool/i-object-pool";
    import { FLObjectBase } from "src/object-pool/fl-object-base";
    import { IObjectPoolDiagnosticsSnapshot } from "src/object-pool/i-object-pool-diagnostics-snapshot";
    import { ObjectPoolBase } from "src/object-pool/object-pool-base";
    /**
     * 对象池模块接口。
     */
    export interface IObjectPoolModule {
        /**
         * 获取当前对象池数量。
         * @returns 已创建的对象池数量。
         */
        get count(): number;
        /**
         * 检查指定类型的对象池是否存在。
         * @param type 对象类型构造函数。
         * @param name 对象池名称。
         * @returns 是否存在对应对象池。
         */
        hasObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): boolean;
        /**
         * 按过滤条件检查对象池是否存在。
         * @param type 对象池过滤条件。
         * @param name 对象池名称。
         * @returns 是否存在匹配的对象池。
         */
        hasObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): boolean;
        /**
         * 获取指定类型的对象池。
         * @param type 对象类型构造函数。
         * @param name 对象池名称。
         * @returns 对象池实例，不存在时返回 `null`。
         */
        getObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): IObjectPool<T> | null;
        /**
         * 按过滤条件获取对象池。
         * @param type 对象池过滤条件。
         * @param name 对象池名称。
         * @returns 对象池实例，不存在时返回 `null`。
         */
        getObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): ObjectPoolBase | null;
        /**
         * 获取满足条件的对象池列表。
         * @param condition 对象池过滤条件。
         * @param outList 输出列表，传入后会复用。
         * @returns 对象池列表。
         */
        getObjectPools(condition: Predicate<ObjectPoolBase>, outList?: ObjectPoolBase[]): ObjectPoolBase[];
        /**
         * 获取全部对象池。
         * @param outList 输出列表，传入后会复用。
         * @param isSort 是否按优先级排序。
         * @returns 对象池列表。
         */
        getAllObjectPools(outList?: ObjectPoolBase[], isSort?: boolean): ObjectPoolBase[];
        /**
         * 导出当前对象池模块诊断快照。
         * @returns 对象池模块运行态诊断数据。
         */
        dumpDiagnosticsSnapshot(): IObjectPoolDiagnosticsSnapshot;
        /**
         * 创建单实例生成对象池。
         * @param objectType 对象类型构造函数。
         * @param name 对象池名称。
         * @param autoReleaseInterval 自动释放间隔秒数。
         * @param capacity 容量。
         * @param expiredTime 过期秒数。
         * @param priority 优先级。
         * @returns 新建的对象池实例。
         */
        createSingleSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T>;
        /**
         * 创建多实例生成对象池。
         * @param objectType 对象类型构造函数。
         * @param name 对象池名称。
         * @param autoReleaseInterval 自动释放间隔秒数。
         * @param capacity 容量。
         * @param expiredTime 过期秒数。
         * @param priority 优先级。
         * @returns 新建的对象池实例。
         */
        createMultiSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T>;
        /**
         * 销毁对象池。
         * @param objectType 对象类型或对象池实例。
         * @param name 对象池名称。
         * @returns 是否销毁成功。
         */
        destroyObjectPool<T extends FLObjectBase>(objectType: Constructor<T> | ObjectPoolBase, name?: string): boolean;
    }
}
declare module "src/object-pool/object-pool" {
    import { Constructor } from "src/base/data-struct/type";
    import { FLObject } from "src/object-pool/fl-object";
    import { FLObjectBase } from "src/object-pool/fl-object-base";
    import { IObjectPool } from "src/object-pool/i-object-pool";
    import { FLObjectInfo } from "src/object-pool/fl-object-info";
    import { ObjectPoolBase } from "src/object-pool/object-pool-base";
    import { ReleaseObjectFilterCallback } from "src/object-pool/release-objectFilter-callback";
    export class ObjectPool<T extends FLObjectBase> extends ObjectPoolBase implements IObjectPool<T> {
        private readonly _objectType;
        private readonly _objectNameMap;
        private readonly _idleObjectsByName;
        private readonly _objectMap;
        private readonly _defaultReleaseObjectFilterCallback;
        private readonly _cacheCanReleaseObjects;
        private readonly _cacheToReleaseObjects;
        private readonly _allowMultiSpawn;
        private _autoReleaseInterval;
        private _capacity;
        private _expiredTime;
        private _priority;
        private _autoReleaseTime;
        /**
         * 创建对象池。
         * @param name 对象池名称。
         * @param allowMultiSpawn 对象是否允许多次获取。
         * @param autoReleaseInterval 自动释放间隔时间。
         * @param capacity 对象池容量。
         * @param expireTime 对象过期时间。
         * @param priority 对象优先级。
        */
        constructor(objectType: Constructor<T>, name: string, allowMultiSpawn: boolean, autoReleaseInterval: number, capacity: number, expireTime: number, priority: number);
        /**
         * 对象类型。
        */
        get objectType(): Constructor<T>;
        /**
         * 获取对象池中对象的数量。
        */
        get count(): number;
        /**
         * 可释放对象数量。
        */
        get canReleaseCount(): number;
        /**
         * 对象是否允许多次获取。
        */
        get allowMultiSpawn(): boolean;
        /**
         * 获取或设置对象池自动释放可释放对象的间隔秒数。
        */
        get autoReleaseInterval(): number;
        set autoReleaseInterval(value: number);
        /**
         * 获取或设置对象池的容量。
        */
        get capacity(): number;
        set capacity(value: number);
        /**
         * 获取或设置对象池对象过期秒数。
        */
        get expiredTime(): number;
        set expiredTime(value: number);
        /**
         * 获取或设置对象池的优先级。
        */
        get priority(): number;
        set priority(value: number);
        /**
         * 注册对象。
         * @param object 对象。
         * @param spawned 对象是否已被获取。
        */
        register(object: T, spawned: boolean): void;
        /**
         * 检查对象。
         * @param name 对象名称。
         * @returns 要检查的对象是否存在。
        */
        canSpawn(name?: string): boolean;
        /**
         * 获取对象。
         * @param name 对象名称。
         * @returns 对象。
        */
        spawn(name?: string): T | null;
        /**
         * 释放对象。
         * @param target 对象。
        */
        unspawn(target: Object | T): void;
        /**
         * 设置对象锁定。
         * @param target 对象。
         * @param locked 是否锁定。
        */
        setLocked(target: T | Object, locked: boolean): void;
        /**
         * 设置对象优先级。
         * @param target 对象。
         * @param priority 优先级。
        */
        setPriority(target: T | Object, priority: number): void;
        /**
         * 释放对象。
         * @param target 对象。
         * @returns 是否释放成功。
        */
        releaseObject(target: T | Object): boolean;
        /**
         * 释放对象。
         * @param toReleaseCount 释放对象数量。
         * @param releaseObjectFilterCallback 释放对象筛选函数。
        */
        release(toReleaseCount?: number, releaseObjectFilterCallback?: ReleaseObjectFilterCallback<T>): void;
        /**
         * 释放所有未使用的对象。
        */
        releaseAllUnused(): void;
        /**
         * 获取所有对象信息。
         * @param outList 输出列表。
         * @returns 所有对象信息。
        */
        getAllObjectInfos(outList?: FLObjectInfo[]): FLObjectInfo[];
        /**
         *
         * @param elapseSeconds
         * @param realElapseSeconds
         */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 关闭对象池。
        */
        shutdown(): void;
        getObject(object: Object | T): FLObject<T> | undefined;
        getCanReleaseObjects(results: T[]): void;
        defaultReleaseObjectFilterCallback(candidateObjects: T[], toReleaseCount: number, expiredTime: number): T[];
        private normalizeTarget;
        private pushIdleObject;
        private removeIdleObject;
    }
}
declare module "src/object-pool/fl-object-pool-module" {
    import { Constructor, Predicate } from "src/base/data-struct/type";
    import { TypeNamePair } from "src/base/data-struct/type-name-pair";
    import { FLFrameworkModule, FLLowMemoryLevel } from "src/base/framework/fl-framework-module";
    import { FLObjectBase } from "src/object-pool/fl-object-base";
    import { IObjectPool } from "src/object-pool/i-object-pool";
    import { IObjectPoolDiagnosticsSnapshot } from "src/object-pool/i-object-pool-diagnostics-snapshot";
    import { IObjectPoolModule } from "src/object-pool/i-object-pool-module";
    import { ObjectPoolBase } from "src/object-pool/object-pool-base";
    export class FLObjectPoolModule extends FLFrameworkModule implements IObjectPoolModule {
        private readonly _defaultAutoReleaseInterval;
        private readonly _defaultCapacity;
        private readonly _defaultExpiredTime;
        private readonly _defaultPriority;
        private readonly _objectPoolMap;
        private readonly _poolList;
        private readonly _keyIndex;
        private readonly _cachedAllObjectPools;
        private _objectPoolSortFunction;
        constructor();
        /**
         * 获取游戏框架模块优先级。后续需要放开设置
         * 优先级较高的模块会优先轮询，并且关闭操作会后进行
         */
        get priority(): number;
        get diagnosticModuleId(): string;
        /**
         * 对象池数量
        */
        get count(): number;
        /**
         * 响应低内存告警释放对象池缓存。
         * @param level 低内存告警级别。
         */
        onLowMemory(level: FLLowMemoryLevel): void;
        /**
         * 轮询
         * @param elapseSeconds 逻辑流逝时间，以秒为单位
         * @param realElapseSec 真实流逝时间，以秒为单位
         */
        update(elapseSeconds: number, realElapseSec: number): void;
        /**
         * 销毁并清理对象池管理器
         */
        destroy(): void;
        /**
         * 检查是否存在指定类型或符合指定条件的对象池。
         * @template T - 对象池内对象的类型，继承自 FLObjectBase。
         * @param type - 可以是构造函数或者谓词函数。构造函数用于指定对象类型，谓词函数用于筛选对象池。
         * @param name - 对象池的可选名称。
         * @returns 如果存在指定类型或符合条件的对象池，则返回 true；否则返回 false。
        */
        hasObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): boolean;
        hasObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): boolean;
        /**
         * 获取指定类型或符合指定条件的对象池。
         * @template T - 对象池内对象的类型，继承自 FLObjectBase。
         * @param type - 可以是构造函数或者谓词函数。构造函数用于指定对象类型，谓词函数用于筛选对象池。
         * @param name - 对象池的可选名称。
         * @returns 如果存在指定类型或符合条件的对象池，则返回该对象池；否则返回 null。
         * @throws 如果传入的 type 为 null，则抛出 FlFrameworkException 异常。
        */
        getObjectPool<T extends FLObjectBase>(type: Constructor<T>, name?: string): IObjectPool<T> | null;
        getObjectPool<T extends FLObjectBase>(type: Predicate<ObjectPoolBase>, name?: string): ObjectPoolBase | null;
        /**
         * 根据指定条件筛选对象池，并将符合条件的对象池添加到输出列表中。
         * @param condition - 用于筛选对象池的谓词函数，接收一个 ObjectPoolBase 类型的参数，返回布尔值。
         * @param outList - 可选参数，用于存储符合条件的对象池的数组。如果未提供，则会创建一个新数组。
         * @returns 返回包含所有符合条件的对象池的数组。
         * @throws 如果传入的 condition 为 null，则抛出 FlFrameworkException 异常。
        */
        getObjectPools(condition: Predicate<ObjectPoolBase>, outList?: ObjectPoolBase[]): ObjectPoolBase[];
        /**
         * 获取所有的对象池。
         * @param outList - 可选参数，用于存储所有对象池的数组。如果未提供，则会创建一个新数组。
         * @param isSort - 可选参数，指示是否对获取到的对象池数组进行排序。默认为 false。
         * @returns 返回包含所有对象池的数组。
        */
        getAllObjectPools(outList?: ObjectPoolBase[], isSort?: boolean): ObjectPoolBase[];
        dumpDiagnosticsSnapshot(): IObjectPoolDiagnosticsSnapshot;
        /**
         * 创建一个单实例生成的对象池。单实例生成表示对象在同一时间只能被一个地方使用。
         * @template T - 对象池内对象的类型，需继承自 FLObjectBase。
         * @param objectType - 对象池内对象的构造函数。
         * @param name - 对象池的可选名称。
         * @param autoReleaseInterval - 对象池的自动释放间隔（秒），默认为未指定值。
         * @param capacity - 对象池的可选容量，默认为未指定值。
         * @param expiredTime - 对象池内对象的过期时间（秒），默认为未指定值。
         * @param priority - 对象池的优先级，默认为未指定值。
         * @returns 返回创建好的对象池实例，若对象池已存在则抛出异常。
         * @throws {FlFrameworkException} 当指定类型和名称的对象池已存在时抛出异常。
        */
        createSingleSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T>;
        /**
         * 创建一个单实例生成的对象池。单实例生成表示对象在同一时间只能被一个地方使用。
         * @template T - 对象池内对象的类型，需继承自 FLObjectBase。
         * @param objectType - 对象池内对象的构造函数。
         * @param name - 对象池的可选名称。
         * @param autoReleaseInterval - 对象池的自动释放间隔（秒），默认为未指定值。
         * @param capacity - 对象池的可选容量，默认为未指定值。
         * @param expiredTime - 对象池内对象的过期时间（秒），默认为未指定值。
         * @param priority - 对象池的优先级，默认为未指定值。
         * @returns 返回创建好的对象池实例，若对象池已存在则抛出异常。
         * @throws {FlFrameworkException} 当指定类型和名称的对象池已存在时抛出异常。
        */
        createMultiSpawnObjectPool<T extends FLObjectBase>(objectType: Constructor<T>, name?: string, autoReleaseInterval?: number, capacity?: number, expiredTime?: number, priority?: number): IObjectPool<T>;
        destroyObjectPool<T extends FLObjectBase>(objectType: Constructor<T> | ObjectPoolBase, name?: string): boolean;
        internalDestroyObjectPool(typeNamePair: TypeNamePair): boolean;
        private destroyByResolvedKey;
        private internalCreateObjectPool;
        private findTypeNamePair;
        private findIndexedKey;
        private registerIndexedKey;
        private unregisterIndexedKey;
        private defaultObjectPoolSortFunction;
        private traceObjectPoolEvent;
        /**
         * 释放对象池中的可释放对象。
        */
        release(): void;
        releaseAllUnused(): void;
    }
}
declare module "src/object-pool/index" {
    export * from "src/object-pool/fl-object-base";
    export * from "src/object-pool/fl-object";
    export * from "src/object-pool/fl-object-info";
    export * from "src/object-pool/i-object-pool";
    export * from "src/object-pool/i-object-pool-diagnostics-snapshot";
    export * from "src/object-pool/i-object-pool-module";
    export * from "src/object-pool/fl-object-pool-module";
    export * from "src/object-pool/object-pool";
    export * from "src/object-pool/object-pool-base";
    export * from "src/object-pool/release-objectFilter-callback";
}
declare module "src/ui/i-ui-group-helper" {
    /**
     * UI 分组帮助器接口。
     * 用于把框架层的分组深度同步到具体引擎或宿主实现。
     */
    export interface IUIGroupHelper {
        /**
         * 设置 UI 分组深度。
         * @param depth 分组深度值。
         */
        setDepth(depth: number): void;
    }
}
declare module "src/ui/i-ui-group" {
    import { Constructor } from "src/base/data-struct/type";
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    import { IUIGroupHelper } from "src/ui/i-ui-group-helper";
    /**
     * uigroup接口。
     */
    export interface IUIGroup {
        /**
* 获取name。
* @returns 字符串结果。
*/
        get name(): string;
        /**
* 获取depth。
* @returns 数值结果。
*/
        get depth(): number;
        /**
* 设置depth。
* @param value 文本值。
*/
        set depth(value: number);
        /**
* 获取pause。
* @returns 布尔结果。
*/
        get pause(): boolean;
        /**
* 设置pause。
* @param value 文本值。
*/
        set pause(value: boolean);
        /**
* 获取uictrl数量。
* @returns 数值结果。
*/
        get uiCtrlCount(): number;
        /**
* 获取current界面控制器。
* @returns 结果对象。
*/
        get currentUICtrl(): IUICtrl | null;
        /**
* 获取group辅助器。
* @returns 结果对象。
*/
        get groupHelper(): IUIGroupHelper;
        /**
* 检查是否存在界面控制器。
* @param serialId 序列编号。
* @returns 检查结果。
*/
        hasUICtrl(serialId: number): boolean;
        /**
* 检查是否存在界面控制器。
* @param uiAssetName 界面资源名称。
* @returns 检查结果。
*/
        hasUICtrl(uiAssetName: string): boolean;
        /**
* 检查是否存在界面控制器。
* @param uiCtrl 界面控制器实例。
* @returns 检查结果。
*/
        hasUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): boolean;
        /**
* 获取界面控制器。
* @param serialId 序列编号。
* @returns 结果对象。
*/
        getUICtrl(serialId: number): IUICtrl | null;
        /**
* 获取界面控制器。
* @param uiAssetName 界面资源名称。
* @returns 结果对象。
*/
        getUICtrl(uiAssetName: string): IUICtrl | null;
        /**
* 获取界面控制器。
* @param uiCtrl 界面控制器实例。
* @returns 结果对象。
*/
        getUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): IUICtrl | null;
        /**
* 获取uictrls。
* @param uiAssetName 界面资源名称。
* @param outList 输出列表，传入后会复用该列表。
* @returns 结果列表。
*/
        getUICtrls(uiAssetName: string, outList?: IUICtrl[]): IUICtrl[];
        /**
* 获取uictrls。
* @param uiCtrl 界面控制器实例。
* @param outList 输出列表，传入后会复用该列表。
* @returns 结果列表。
*/
        getUICtrls<T extends IUICtrl>(uiCtrl: Constructor<T>, outList?: IUICtrl[]): IUICtrl[];
        /**
* 获取alluictrls。
* @param outList 输出列表，传入后会复用该列表。
* @returns 结果列表。
*/
        getAllUICtrls(outList?: IUICtrl[]): IUICtrl[];
    }
}
declare module "src/ui/i-ui-ctrl" {
    import { IUIGroup } from "src/ui/i-ui-group";
    /**
     * UI 控制器接口。
     */
    export interface IUICtrl {
        /**
         * 获取运行时 UI 编号。
         * @returns UI 唯一编号。
         */
        get UIID(): number;
        /**
         * 获取运行时资源缓存键。
         * @returns UI 资源缓存键。
         */
        get uiCtrlAssetName(): string;
        /**
         * 获取宿主层 UI 句柄。
         * @returns 宿主对象。
         */
        get uiHandler(): Object;
        /**
         * 获取所属 UI 分组。
         * @returns UI 分组实例。
         */
        get uiGroup(): IUIGroup;
        /**
         * 获取组内深度。
         * @returns 当前组内深度。
         */
        get depthInGroup(): number;
        /**
         * 获取同组覆盖时是否暂停（保留历史拼写兼容）。
         * @deprecated 请优先实现或读取 `pauseCoveredUICtrl`。
         * @returns 是否暂停被覆盖界面。
         */
        get pauseCoverdUICtrl(): boolean;
        /**
         * 获取同组覆盖时是否暂停。
         * @returns 是否暂停被覆盖界面。
         */
        readonly pauseCoveredUICtrl?: boolean;
        /**
         * 首次创建后初始化控制器。
         * @param UIID 运行时 UI 编号。
         * @param uiCtrlAssetName 运行时资源缓存键。
         * @param uiGroup 所属 UI 分组。
         * @param pauseCoverdUiCtrl 同组覆盖时是否暂停。
         * @param isNewInstance 是否为新实例。
         * @param userData 打开时透传数据。
         */
        onInit(UIID: number, uiCtrlAssetName: string, uiGroup: IUIGroup, pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void;
        /**
         * UI 显示时回调。
         * @param userData 打开时透传数据。
         */
        onShow(userData?: Object): void;
        /**
         * UI 回收到对象池时回调。
         */
        onRecycle(): void;
        /**
         * UI 关闭时回调。
         * @param isShutdown 是否处于框架关闭流程。
         * @param userData 关闭时透传数据。
         */
        onClose(isShutdown: boolean, userData?: Object): void;
        /**
         * 同组堆叠暂停时回调。
         */
        onPause(): void;
        /**
         * 同组堆叠恢复时回调。
         */
        onResume(): void;
        /**
         * 同组堆叠覆盖时回调。
         */
        onCover(): void;
        /**
         * 同组堆叠取消覆盖时回调。
         */
        onUncover(): void;
        /**
         * 成为当前激活界面时回调。
         * @param userData 激活时透传数据。
         */
        onActive(userData?: Object): void;
        /**
         * 每帧更新回调。
         * @param elapseSeconds 逻辑帧增量。
         * @param realElapseSec 真实时间增量。
         */
        onUpdate(elapseSeconds: number, realElapseSec: number): void;
        /**
         * 深度变化时回调。
         * @param uiGroupDepth 分组深度。
         * @param depthInGroup 组内深度。
         */
        onDepthChanged(uiGroupDepth: number, depthInGroup: number): void;
        /**
         * 被跨组 modal 覆盖时回调。
         * @param reason 当前 modal 调度结果。
         */
        onCoveredByModal?(reason?: unknown): void;
        /**
         * 跨组 modal 解除覆盖时回调。
         * @param reason 当前 modal 调度结果。
         */
        onUncoveredByModal?(reason?: unknown): void;
        /**
         * 需要暂停重特效时回调。
         */
        onSuspendHeavyEffects?(): void;
        /**
         * 允许恢复重特效时回调。
         */
        onResumeHeavyEffects?(): void;
        /**
         * 成功进入 freeze 会话时回调。
         * 该生命周期独立于 `onCoveredByModal` / `onPause` / `onSuspendHeavyEffects`。
         * @param session 当前 freeze 会话句柄。
         */
        onFreezeStart?(session?: unknown): void;
        /**
         * freeze 会话结束时回调。
         * 该生命周期独立于 `onUncoveredByModal` / `onResume` / `onResumeHeavyEffects`。
         * @param session 刚结束的 freeze 会话句柄。
         */
        onFreezeEnd?(session?: unknown): void;
    }
}
declare module "src/ui/ui-show-config" {
    /**
     * 商业 UI 运行时使用的语义化 UI 类型。
     */
    export enum UIKind {
        Page = 1,
        HUD = 2,
        Popup = 3,
        Overlay = 4,
        Toast = 5
    }
    /**
     * 标准化商业 UI 层级名称。
     */
    export enum UILayerName {
        Page = 1,
        HUD = 2,
        Popup = 3,
        Overlay = 4,
        Toast = 5
    }
    /**
     * UI 打开意图。
     */
    export enum UINavigationIntent {
        Auto = 1,
        Push = 2,
        Replace = 3,
        Popup = 4,
        Overlay = 5,
        Toast = 6
    }
    /**
     * 重复打开同一个 UIID 时的处理策略。
     */
    export enum UIDuplicateOpenPolicy {
        Reject = 1,
        FocusExisting = 2,
        ReplaceExisting = 3,
        StackNew = 4
    }
    /**
     * 从底到顶的 UI 层级顺序。
     */
    export const UI_LAYER_ORDER: readonly UILayerName[];
    /**
     * Popup 或 Overlay 的遮罩策略。
     */
    export interface UIMaskPolicy {
        /**
         * 是否启用可视化遮罩。
         */
        enabled?: boolean;
        /**
         * 遮罩透明度，范围 0-255。
         */
        opacity?: number;
        /**
         * 遮罩颜色，使用 `#RRGGBB` 格式。
         */
        color?: string;
        /**
         * 遮罩是否阻断点击输入。
         */
        blockInput?: boolean;
        /**
         * 兼容旧设计稿保留的字段。
         * 运行时应优先使用 `UIClosePolicy.closeOnMaskTap`。
         */
        closeOnMaskTap?: boolean;
    }
    /**
     * 跨层 modal 行为策略。
     */
    export interface UIModalPolicy {
        /**
         * 当前 UI 是否参与 modal 调度。
         */
        enabled?: boolean;
        /**
         * 当前 modal 影响到的目标层列表。
         */
        affectLayers?: UILayerName[];
        /**
         * 目标层是否需要暂停更新。
         */
        pauseBelow?: boolean;
        /**
         * 预留给未来隐藏下层界面的能力。
         */
        hideBelow?: boolean;
        /**
         * 目标层是否需要暂停重特效。
         */
        suspendHeavyEffectsBelow?: boolean;
        /**
         * 允许当前 UI 进入 freeze 候选流程。
         * 运行时仍需结合框架层 freeze backend 能力判定，无法满足时应自动回退到常规 modal 行为。
         */
        freezeBelow?: boolean;
    }
    /**
     * 框架级统一关闭策略。
     */
    export interface UIClosePolicy {
        /**
         * 是否允许遮罩、返回键、关闭按钮等用户入口关闭。
         */
        allowUserClose?: boolean;
        /**
         * 点击遮罩时是否关闭。
         */
        closeOnMaskTap?: boolean;
        /**
         * 是否响应平台返回键。
         */
        closeOnBackKey?: boolean;
        /**
         * 是否响应 Escape 键。
         */
        closeOnEscapeKey?: boolean;
    }
    /**
     * 运行时附加特性开关。
     */
    export interface UIRuntimeFeatures {
        /**
         * 是否为长驻型界面。
         */
        persistent?: boolean;
        /**
         * 是否按单例界面处理。
         */
        singleton?: boolean;
        /**
         * 是否允许多实例堆叠。
         */
        allowStack?: boolean;
        /**
         * 被覆盖时是否继续存活。
         */
        keepAliveWhenCovered?: boolean;
        /**
         * 是否默认消费输入。
         */
        consumeInput?: boolean;
    }
    /**
     * UI 导航策略。
     */
    export interface UINavigationPolicy {
        /**
         * 业务路由键，用于诊断、返回栈和未来路由恢复。
         */
        routeKey?: string;
        /**
         * 本次 UI 在导航系统中的打开意图。
         */
        intent?: UINavigationIntent;
        /**
         * 重复打开同一个 UIID 时的处理策略。
         */
        duplicatePolicy?: UIDuplicateOpenPolicy;
        /**
         * 弹窗优先级，数值越大越靠前。
         */
        popupPriority?: number;
        /**
         * 弹窗合并键，相同合并键可用于未来队列聚合。
         */
        popupMergeKey?: string;
        /**
         * 弹窗互斥组，相同互斥组可用于未来队列互斥。
         */
        popupMutexGroup?: string;
        /**
         * 弹窗请求是否进入运行时弹窗调度器。
         * Popup 类型默认开启。
         */
        popupQueue?: boolean;
        /**
         * 弹窗排队过期时间，单位毫秒。
         * `0` 或未配置表示排队期间不过期。
         */
        popupExpireMs?: number;
        /**
         * 是否允许关闭同互斥组内当前可见的低优先级弹窗。
         */
        popupInterruptLowerPriority?: boolean;
    }
    /**
     * UI 显示配置协议。
     */
    export interface UIShowConfig {
        /**
         * 资源所在 bundle 名称。
         */
        bundleName: string;
        /**
         * bundle 内的 prefab 或场景路径。
         */
        prefabPath: string;
        /**
         * 语义化 UI 类型。
         */
        uiKind: UIKind;
        /**
         * 运行时目标层级。
         */
        layer?: UILayerName;
        /**
         * 遮罩行为配置。
         */
        maskPolicy?: UIMaskPolicy;
        /**
         * Modal 行为配置。
         */
        modalPolicy?: UIModalPolicy;
        /**
         * 关闭行为配置。
         */
        closePolicy?: UIClosePolicy;
        /**
         * 运行时附加特性。
         */
        runtimeFeatures?: UIRuntimeFeatures;
        /**
         * UI 导航策略配置。
         */
        navigationPolicy?: UINavigationPolicy;
        /**
         * 是否暂停被覆盖界面。
         */
        pauseCovered?: boolean;
    }
    /**
     * 根据显式层级或语义类型解析 UI 层级名称。
     * @param layer 显式配置的层级。
     * @param uiKind 语义化 UI 类型。
     * @returns 解析后的层级名称。
     */
    export function resolveUILayerName(layer?: UILayerName, uiKind?: UIKind): UILayerName | undefined;
    /**
     * 根据显式类型或目标层级解析语义化 UI 类型。
     * @param uiKind 显式配置的 UI 类型。
     * @param layer 目标层级。
     * @returns 解析后的语义化 UI 类型。
     */
    export function resolveUIKind(uiKind?: UIKind, layer?: UILayerName): UIKind | undefined;
    /**
     * 获取层级对应的标准 UI 组名。
     * @param layer UI 层级。
     * @returns 对应 UI 组名；未知层级返回 `undefined`。
     */
    export function getUILayerGroupName(layer?: UILayerName | null): string | undefined;
    /**
     * 从 UI 组名解析标准层级。
     * @param name UI 组名。
     * @returns 对应 UI 层级；非标准组名返回 `undefined`。
     */
    export function parseUILayerName(name?: string | null): UILayerName | undefined;
    /**
     * 克隆遮罩策略。
     * @param policy 源策略。
     * @returns 克隆后的策略；没有输入时返回 `undefined`。
     */
    export function cloneUIMaskPolicy(policy?: UIMaskPolicy): UIMaskPolicy | undefined;
    /**
     * 克隆模态策略。
     * @param policy 源策略。
     * @returns 克隆后的策略；没有输入时返回 `undefined`。
     */
    export function cloneUIModalPolicy(policy?: UIModalPolicy): UIModalPolicy | undefined;
    /**
     * 克隆关闭策略。
     * @param policy 源策略。
     * @returns 克隆后的策略；没有输入时返回 `undefined`。
     */
    export function cloneUIClosePolicy(policy?: UIClosePolicy): UIClosePolicy | undefined;
    /**
     * 克隆运行时特性开关。
     * @param features 源特性配置。
     * @returns 克隆后的特性配置；没有输入时返回 `undefined`。
     */
    export function cloneUIRuntimeFeatures(features?: UIRuntimeFeatures): UIRuntimeFeatures | undefined;
    /**
     * 克隆导航策略。
     * @param policy 源策略。
     * @returns 克隆后的策略；没有输入时返回 `undefined`。
     */
    export function cloneUINavigationPolicy(policy?: UINavigationPolicy): UINavigationPolicy | undefined;
    /**
     * 根据语义类型或层级获取默认遮罩策略。
     * @param uiKind 语义化 UI 类型。
     * @param layer 目标层级。
     * @returns 默认遮罩策略。
     */
    export function getDefaultUIMaskPolicy(uiKind?: UIKind, layer?: UILayerName): UIMaskPolicy | undefined;
    /**
     * 根据语义类型或层级获取默认模态策略。
     * @param uiKind 语义化 UI 类型。
     * @param layer 目标层级。
     * @returns 默认模态策略。
     */
    export function getDefaultUIModalPolicy(uiKind?: UIKind, layer?: UILayerName): UIModalPolicy | undefined;
    /**
     * 根据语义类型或层级获取默认关闭策略。
     * @param uiKind 语义化 UI 类型。
     * @param layer 目标层级。
     * @returns 默认关闭策略。
     */
    export function getDefaultUIClosePolicy(uiKind?: UIKind, layer?: UILayerName): UIClosePolicy | undefined;
    /**
     * 根据语义类型或层级获取默认运行时特性开关。
     * @param uiKind 语义化 UI 类型。
     * @param layer 目标层级。
     * @returns 默认运行时特性开关。
     */
    export function getDefaultUIRuntimeFeatures(uiKind?: UIKind, layer?: UILayerName): UIRuntimeFeatures | undefined;
    /**
     * 根据语义类型或层级获取默认导航策略。
     * @param uiKind 语义化 UI 类型。
     * @param layer 目标层级。
     * @returns 默认导航策略。
     */
    export function getDefaultUINavigationPolicy(uiKind?: UIKind, layer?: UILayerName): UINavigationPolicy | undefined;
    /**
     * 解析兼容旧同组覆盖逻辑的默认暂停标记。
     * @param showConfig 运行时 UI 配置。
     * @returns 解析后的暂停标记。
     */
    export function resolvePauseCoveredUICtrl(showConfig: Pick<UIShowConfig, "pauseCovered" | "modalPolicy">): boolean;
    /**
     * 将 UI 显示配置标准化为运行时可直接使用的配置。
     * @param showConfig 基础显示配置。
     * @param overrides 运行时覆盖配置。
     * @returns 标准化后的运行时配置。
     */
    export function normalizeUIShowConfig(showConfig: UIShowConfig, overrides?: {
        layer?: UILayerName;
        maskPolicy?: Partial<UIMaskPolicy>;
        modalPolicy?: Partial<UIModalPolicy>;
        closePolicy?: Partial<UIClosePolicy>;
        runtimeFeatures?: Partial<UIRuntimeFeatures>;
        navigationPolicy?: Partial<UINavigationPolicy>;
        pauseCovered?: boolean;
    }): UIShowConfig;
}
declare module "src/ui/i-ui-ctrl-helper" {
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    import { IUIGroup } from "src/ui/i-ui-group";
    import { UIClosePolicy, UIKind, UILayerName, UIMaskPolicy, UIModalPolicy, UINavigationPolicy, UIRuntimeFeatures, UIShowConfig } from "src/ui/ui-show-config";
    /**
     * UI 控制器创建上下文。
     */
    export interface IUICtrlCreateContext {
        /**
         * UI 运行时编号。
         */
        UIID: number;
        /**
         * 创建该运行时实例的 UI 配置编号。
         * 当同一配置以多实例堆叠方式打开时，该值与运行时 `UIID` 不同。
         */
        sourceUIID?: number;
        /**
         * UI 运行时资源缓存键。
         */
        uiCtrlAssetName: string;
        /**
         * 资源所在 bundle 名称。
         */
        bundleName: string;
        /**
         * 资源 prefab 路径。
         */
        prefabPath: string;
        /**
         * 语义化 UI 类型。
         */
        uiKind?: UIKind;
        /**
         * 语义化 UI 层级。
         */
        layer?: UILayerName;
        /**
         * 运行时遮罩策略。
         */
        maskPolicy?: UIMaskPolicy;
        /**
         * 运行时 modal 策略。
         */
        modalPolicy?: UIModalPolicy;
        /**
         * 运行时关闭策略。
         */
        closePolicy?: UIClosePolicy;
        /**
         * 运行时特性开关。
         */
        runtimeFeatures?: UIRuntimeFeatures;
        /**
         * 运行时导航策略。
         */
        navigationPolicy?: UINavigationPolicy;
    }
    /**
     * UI 控制器辅助器接口。
     */
    export interface IUICtrlHelper {
        /**
         * 根据已加载资产实例化宿主层 UI 对象。
         * @param uiCtrlAsset 已加载 UI 资产。
         * @returns 宿主层实例对象。
         */
        instantiateUICtrl(uiCtrlAsset: Object): Object;
        /**
         * 根据宿主实例创建框架 UI 控制器。
         * @param uiCtrlInstance 宿主层 UI 实例。
         * @param uiGroup 所属 UI 分组。
         * @param userData 打开时透传数据。
         * @param context 运行时创建上下文。
         * @returns 创建出的 UI 控制器。
         */
        createUICtrl(uiCtrlInstance: Object, uiGroup: IUIGroup, userData: Object, context?: IUICtrlCreateContext): IUICtrl;
        /**
         * 释放 UI 控制器宿主对象。
         * @param uiCtrlAsset 源 UI 资产。
         * @param uiCtrlInstance 宿主层 UI 实例。
         */
        releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void;
        /**
         * 根据 UIID 获取显示配置。
         * @param UIID UI 运行时编号。
         * @returns UI 显示配置。
         */
        getUICtrlShowConfig(UIID: number): UIShowConfig;
    }
}
declare module "src/ui/i-ui-diagnostics-snapshot" {
    import { UIDuplicateOpenPolicy, UIKind, UILayerName, UINavigationIntent } from "src/ui/ui-show-config";
    /**
     * UI 分组诊断信息。
     */
    export interface IUIDiagnosticsGroupInfo {
        /**
         * 分组名称。
         */
        readonly name: string;
        /**
         * 分组深度。
         */
        readonly depth: number;
        /**
         * 分组是否暂停。
         */
        readonly pause: boolean;
        /**
         * 分组内已加载 UI 数量。
         */
        readonly uiCtrlCount: number;
        /**
         * 当前栈顶 UI 编号。
         */
        readonly currentUIId: number | null;
        /**
         * 当前栈顶 UI 资源名。
         */
        readonly currentAssetName: string | null;
    }
    /**
     * 已加载 UI 诊断信息。
     */
    export interface IUIDiagnosticsCtrlInfo {
        /**
         * UI 运行时编号。
         */
        readonly uiId: number;
        /**
         * 创建该运行时实例的 UI 配置编号。
         */
        readonly sourceUIId: number;
        /**
         * UI 资源名。
         */
        readonly assetName: string;
        /**
         * 所属分组名称。
         */
        readonly groupName: string;
        /**
         * 组内深度。
         */
        readonly depthInGroup: number;
        /**
         * 同组覆盖时是否暂停下层 UI。
         */
        readonly pauseCoveredUICtrl: boolean;
        /**
         * 当前是否被同组栈覆盖。
         */
        readonly covered: boolean;
        /**
         * 当前是否被同组栈暂停。
         */
        readonly paused: boolean;
        /**
         * 当前是否被跨层 modal 覆盖。
         */
        readonly coveredByModal: boolean;
        /**
         * 当前是否被要求暂停重特效。
         */
        readonly heavyEffectsSuspended: boolean;
    }
    /**
     * UI 导航诊断条目。
     */
    export interface IUIDiagnosticsNavigationEntry {
        /**
         * UI 运行时编号。
         */
        readonly uiId: number;
        /**
         * 创建该运行时实例的 UI 配置编号。
         */
        readonly sourceUIId: number;
        /**
         * UI 资源名。
         */
        readonly assetName: string;
        /**
         * 所属分组名称。
         */
        readonly groupName: string;
        /**
         * 所属分组深度。
         */
        readonly groupDepth: number;
        /**
         * 运行时层级。
         */
        readonly layer: UILayerName | null;
        /**
         * 语义化 UI 类型。
         */
        readonly uiKind: UIKind | null;
        /**
         * 业务路由键。
         */
        readonly routeKey: string | null;
        /**
         * 打开意图。
         */
        readonly intent: UINavigationIntent | null;
        /**
         * 重复打开策略。
         */
        readonly duplicatePolicy: UIDuplicateOpenPolicy | null;
        /**
         * 弹窗优先级。
         */
        readonly popupPriority: number | null;
        /**
         * 弹窗合并键。
         */
        readonly popupMergeKey: string | null;
        /**
         * 弹窗互斥组。
         */
        readonly popupMutexGroup: string | null;
        /**
         * 当前弹窗是否由弹窗调度器管理。
         */
        readonly popupQueued: boolean;
        /**
         * 弹窗调度队列请求编号。
         */
        readonly popupQueueId: number | null;
        /**
         * 弹窗进入队列的时间戳。
         */
        readonly popupEnqueuedAt: number | null;
        /**
         * 弹窗队列请求过期时间戳。
         */
        readonly popupExpiresAt: number | null;
        /**
         * 是否允许中断同互斥组内优先级更低的弹窗。
         */
        readonly popupInterruptLowerPriority: boolean;
        /**
         * 组内深度。
         */
        readonly depthInGroup: number;
        /**
         * 打开顺序，数值越大越新。
         */
        readonly openOrder: number;
        /**
         * 是否为所在分组栈顶。
         */
        readonly topInGroup: boolean;
    }
    /**
     * UI 模块诊断快照。
     */
    export interface IUIDiagnosticsSnapshot {
        /**
         * 当前 UI 分组数量。
         */
        readonly uiGroupCount: number;
        /**
         * 当前已加载 UI 数量。
         */
        readonly loadedUICtrlCount: number;
        /**
         * 当前正在加载的 UI 数量。
         */
        readonly loadingUICtrlCount: number;
        /**
         * 当前等待加载完成后立即关闭的 UI 数量。
         */
        readonly releaseOnLoadUICtrlCount: number;
        /**
         * 是否已注入 freeze 后端。
         */
        readonly freezeBackendReady: boolean;
        /**
         * 分组诊断列表。
         */
        readonly groups: IUIDiagnosticsGroupInfo[];
        /**
         * 已加载 UI 诊断列表。
         */
        readonly loadedUICtrls: IUIDiagnosticsCtrlInfo[];
        /**
         * 按视觉层级和打开顺序排序的导航栈。
         */
        readonly navigationStack: IUIDiagnosticsNavigationEntry[];
        /**
         * 页面栈，栈顶排在前面。
         */
        readonly pageStack: IUIDiagnosticsNavigationEntry[];
        /**
         * HUD 栈，栈顶排在前面。
         */
        readonly hudStack: IUIDiagnosticsNavigationEntry[];
        /**
         * 弹窗栈，栈顶排在前面。
         */
        readonly popupStack: IUIDiagnosticsNavigationEntry[];
        /**
         * 覆盖层栈，栈顶排在前面。
         */
        readonly overlayStack: IUIDiagnosticsNavigationEntry[];
        /**
         * Toast 栈，栈顶排在前面。
         */
        readonly toastStack: IUIDiagnosticsNavigationEntry[];
        /**
         * 当前等待调度的弹窗请求列表。
         */
        readonly popupQueue: IUIDiagnosticsNavigationEntry[];
        /**
         * 正在加载的 UI 编号列表。
         */
        readonly loadingUIIds: number[];
        /**
         * 等待加载完成后立即关闭的 UI 编号列表。
         */
        readonly releaseOnLoadUIIds: number[];
    }
}
declare module "src/ui/ui-modal-coordinator" {
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    import { IUIGroup } from "src/ui/i-ui-group";
    import { UILayerName, UIShowConfig } from "src/ui/ui-show-config";
    /**
     * 目标层的 modal 计算结果。
     */
    export interface UIModalLayerState {
        /**
         * 目标层名称。
         */
        layer: UILayerName;
        /**
         * 当前影响该层的 modal 来源层列表。
         */
        modalSources: UILayerName[];
        /**
         * 当前层是否被上层 modal 覆盖。
         */
        isCoveredByModal: boolean;
        /**
         * 当前层是否需要暂停更新。
         */
        isPausedByModal: boolean;
        /**
         * 当前层是否需要暂停重特效。
         */
        isHeavyEffectsSuspended: boolean;
        /**
         * 当前层是否进入 freeze 候选流程。
         */
        isFreezeRequestedByModal: boolean;
        /**
         * 当前请求 freeze 的 modal 来源层。
         */
        freezeSources: UILayerName[];
    }
    /**
     * 计算当前已打开 UI 分组产生的跨层级模态影响。
     */
    export class UIModalCoordinator {
        /**
         * 根据当前 UI 分组构建模态层级状态。
         * @param uiGroups 当前 UI 分组。
         * @param resolveShowConfig 控制器运行时显示配置解析器。
         * @returns 计算后的层级状态映射。
         */
        buildLayerState(uiGroups: Iterable<IUIGroup>, resolveShowConfig: (uiCtrl: IUICtrl) => UIShowConfig | null | undefined): Map<UILayerName, UIModalLayerState>;
        private collectLayerCtrls;
        private tryParseLayerName;
        private getLayerOrder;
    }
}
declare module "src/ui/i-ui-freeze-backend" {
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    import { UIModalLayerState } from "src/ui/ui-modal-coordinator";
    import { UILayerName } from "src/ui/ui-show-config";
    /**
     * UI freeze 运行模式。
     */
    export type UIFreezeMode = "none" | "screenshot";
    /**
     * 单次 freeze 请求对应的后端能力快照。
     */
    export interface UIFreezeCapability {
        /**
         * 当前后端是否能够处理这次 freeze 请求。
         */
        supported: boolean;
        /**
         * 当前请求选中的 freeze 模式。
         */
        mode: UIFreezeMode;
        /**
         * 当前请求被拒绝时的可选诊断原因。
         */
        reason?: string;
    }
    /**
     * 由 UI 运行时传入宿主后端的 freeze 请求。
     */
    export interface UIFreezeRequest {
        /**
         * 稳定的运行时 freeze 会话键。
         */
        sessionKey: string;
        /**
         * 可能进入 freeze 的目标 UI 控制器。
         */
        uiCtrl: IUICtrl;
        /**
         * 当前目标 UI 所在层级。
         */
        targetLayer: UILayerName;
        /**
         * 触发本次 freeze 的上层 modal 来源层级列表。
         */
        sourceLayers: ReadonlyArray<UILayerName>;
        /**
         * 目标层级对应的完整 modal 状态快照。
         */
        modalState?: Readonly<UIModalLayerState> | null;
    }
    /**
     * 由后端持有的 freeze 会话句柄。
     * 框架层只依赖这份抽象协议，不依赖具体引擎对象。
     */
    export interface UIFreezeSession {
        /**
         * 与来源请求一致的会话键。
         */
        readonly sessionKey: string;
        /**
         * 当前会话实际启用的 freeze 模式。
         */
        readonly mode: Exclude<UIFreezeMode, "none">;
        /**
         * 当前 freeze 会话绑定的目标 UI 控制器。
         */
        readonly uiCtrl: IUICtrl;
        /**
         * 当前 freeze 会话绑定的目标层级。
         */
        readonly targetLayer: UILayerName;
    }
    /**
     * 宿主引擎侧的 freeze 后端协议。
     * UI 运行时通过它探测能力、创建会话并回收 freeze 资源。
     */
    export interface IUIFreezeBackend {
        /**
         * 检查后端是否可以处理当前 freeze 请求。
         * 返回 `supported: false` 时应视为能力不可用，而不是错误。
         * @param request 运行时 freeze 请求。
         * @returns 当前请求对应的后端能力快照。
         */
        getCapability(request: Readonly<UIFreezeRequest>): UIFreezeCapability;
        /**
         * 尝试为当前请求创建 freeze 会话。
         * 返回 `null` 表示本次请求应平滑回退到常规 modal 路径。
         * @param request 运行时 freeze 请求。
         * @returns 创建成功后的 freeze 会话句柄。
         */
        createSession(request: Readonly<UIFreezeRequest>): UIFreezeSession | Promise<UIFreezeSession | null> | null;
        /**
         * 释放一个已经创建完成的 freeze 会话。
         * @param session 需要释放的 freeze 会话句柄。
         * @returns 回收完成后的结果；同步实现可不返回值。
         */
        releaseSession(session: UIFreezeSession): void | Promise<void>;
    }
}
declare module "src/ui/event-args/close-ui-ctrl-complete-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    import { IUIGroup } from "src/ui/i-ui-group";
    export class CloseUICtrlCompleteEventArgs extends FlFrameworkEventArgs {
        private _serialId;
        private _uiCtrlAssetName;
        private _uiGroup;
        private _userData;
        constructor();
        get serialId(): number;
        get uiCtrlAssetName(): string;
        get uiGroup(): IUIGroup;
        get userData(): Object | null;
        /**
         * 创建事件参数。
         * @param serialId 界面序列编号。
         * @param uiCtrlAssetName 界面资源名称。
         * @param uiGroup 界面所属的界面组。
         * @param userData 用户自定义数据。
         * @returns 事件参数。
         */
        static create(serialId: number, uiCtrlAssetName: string, uiGroup: IUIGroup, userData?: Object | null): CloseUICtrlCompleteEventArgs;
        clear(): void;
    }
}
declare module "src/ui/event-args/open-ui-ctrl-failure-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    export class OpenUICtrlFailureEventArgs extends FlFrameworkEventArgs {
        private _serialId;
        private _uiCtrlAssetName;
        private _uiGroupName;
        private _pauseCoveredUICtrl;
        private _errorMsg;
        private _userData;
        constructor();
        clear(): void;
        get serialId(): number;
        get uiCtrlAssetName(): string;
        get uiGroupName(): string;
        get pauseCoveredUICtrl(): boolean;
        get errorMsg(): string;
        get userData(): Object | null;
        /**
         * 创建事件。
         * @param serialId 界面序列ID。
         * @param uiCtrlAssetName 界面资源名称。
         * @param uiGroupName 界面组名称。
         * @param pauseCoveredUICtrl 是否暂停被覆盖的界面。
         * @param errorMsg 错误信息。
         * @param userData 用户自定义数据。
         * @returns 返回事件。
         */
        static create(serialId: number, uiCtrlAssetName: string, uiGroupName: string, pauseCoveredUICtrl: boolean, errorMsg: string, userData?: Object | null): OpenUICtrlFailureEventArgs;
    }
}
declare module "src/ui/event-args/open-ui-ctrl-success-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    export class OpenUICtrlSuccessEventArgs extends FlFrameworkEventArgs {
        private _uiCtrl;
        private _duration;
        private _userData;
        constructor();
        /**
         * 获取打开成功的界面。
         */
        get uiCtrl(): IUICtrl;
        /**
         * 获取打开界面耗时。
         */
        get duration(): number;
        /**
         * 获取用户自定义数据。
         */
        get userData(): Object | null;
        /**
         * 创建事件。
         * @param uiCtrl 要打开的界面。
         * @param duration 打开界面耗时。
         * @param userData 用户自定义数据。
         * @returns 返回事件。
         */
        static create(uiCtrl: IUICtrl, duration: number, userData?: Object | null): OpenUICtrlSuccessEventArgs;
        clear(): void;
    }
}
declare module "src/ui/event-args/open-ui-ctrl-update-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    export class OpenUICtrlUpdateEventArgs extends FlFrameworkEventArgs {
        private _serialId;
        private _uiCtrlAssetName;
        private _uiGroupName;
        private _pauseCoveredUICtrl;
        private _progress;
        private _userData;
        constructor();
        /**
         * 获取界面组序列号。
         * @returns 返回界面组序列号。
         */
        get serialId(): number;
        /**
         * 获取界面资源名称。
         * @returns 返回界面资源名称。
         */
        get uiCtrlAssetName(): string;
        /**
         * 获取界面组名称。
         * @returns 返回界面组名称。
         */
        get uiGroupName(): string;
        /**
         * 获取是否暂停被覆盖的界面。
         * @returns 返回是否暂停被覆盖的界面。
         */
        get pauseCoveredUICtrl(): boolean;
        /**
         * 获取进度。
         * @returns 返回进度。
         */
        get progress(): number;
        /**
         * 获取用户自定义数据。
         * @returns 返回用户自定义数据。
         */
        get userData(): Object | null;
        /**
         * 创建事件参数。
         * @param serialId 界面组序列号。
         * @param uiCtrlAssetName 界面资源名称。
         * @param uiGroupName 界面组名称。
         * @param pauseCoveredUICtrl 是否暂停被覆盖的界面。
         * @param progress 进度。
         * @param userData 用户自定义数据。
         * @returns 返回事件参数。
         */
        static create(serialId: number, uiCtrlAssetName: string, uiGroupName: string, pauseCoveredUICtrl: boolean, progress: number, userData?: Object | null): OpenUICtrlUpdateEventArgs;
        clear(): void;
    }
}
declare module "src/ui/i-ui-module" {
    import { IFLAssetModule } from "src/asset/i-fl-asset-module";
    import { FLEventHandlerType } from "src/base/data-struct/type";
    import { IObjectPoolModule } from "src/object-pool/i-object-pool-module";
    import { CloseUICtrlCompleteEventArgs } from "src/ui/event-args/close-ui-ctrl-complete-event-args";
    import { OpenUICtrlFailureEventArgs } from "src/ui/event-args/open-ui-ctrl-failure-event-args";
    import { OpenUICtrlSuccessEventArgs } from "src/ui/event-args/open-ui-ctrl-success-event-args";
    import { OpenUICtrlUpdateEventArgs } from "src/ui/event-args/open-ui-ctrl-update-event-args";
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    import { IUICtrlHelper } from "src/ui/i-ui-ctrl-helper";
    import { IUIDiagnosticsSnapshot } from "src/ui/i-ui-diagnostics-snapshot";
    import { IUIFreezeBackend } from "src/ui/i-ui-freeze-backend";
    import { IUIGroup } from "src/ui/i-ui-group";
    import { IUIGroupHelper } from "src/ui/i-ui-group-helper";
    import { OpenUICtrlDependencyAssetEventArgs } from "src/ui/index";
    import { UIClosePolicy, UILayerName, UIMaskPolicy, UIModalPolicy, UINavigationPolicy } from "src/ui/ui-show-config";
    /**
     * 用户关闭入口来源。
     */
    export type UIUserCloseTrigger = "mask" | "back" | "escape" | "button";
    /**
     * 基于 layer 驱动的 UI 打开选项。
     */
    export interface OpenUICtrlOptions {
        /**
         * 显式 UI 分组名。
         * 未传入时模块会尝试根据 `targetLayer` 与 `UIShowConfig.layer/uiKind` 推导。
         */
        uiGroupName?: string;
        /**
         * 透传给 UI 控制器的用户数据。
         */
        userData?: Object;
        /**
         * 覆盖默认的 pause-covered 策略。
         */
        pauseCoveredUICtrl?: boolean;
        /**
         * 用于推导分组的显式目标层级。
         */
        targetLayer?: UILayerName;
        /**
         * 本次打开的遮罩策略覆盖项。
         */
        maskPolicyOverride?: Partial<UIMaskPolicy>;
        /**
         * 本次打开的 modal 策略覆盖项。
         */
        modalPolicyOverride?: Partial<UIModalPolicy>;
        /**
         * 本次打开的关闭策略覆盖项。
         */
        closePolicyOverride?: Partial<UIClosePolicy>;
        /**
         * 本次打开的导航策略覆盖项。
         */
        navigationPolicyOverride?: Partial<UINavigationPolicy>;
    }
    /**
     * 界面模块接口。
     */
    export interface IUIModule {
        /**
         * 获取当前界面组数量。
         * @returns 已创建的界面组数量。
         */
        get uiGroupCount(): number;
        /**
         * 获取界面实例对象池自动释放间隔。
         * @returns 自动释放间隔秒数。
         */
        get instanceAutoReleaseInterval(): number;
        /**
         * 设置界面实例对象池自动释放间隔。
         * @param value 自动释放间隔秒数。
         */
        set instanceAutoReleaseInterval(value: number);
        /**
         * 获取界面实例对象池容量。
         * @returns 对象池容量。
         */
        get instanceCapacity(): number;
        /**
         * 设置界面实例对象池容量。
         * @param value 对象池容量。
         */
        set instanceCapacity(value: number);
        /**
         * 获取界面实例对象池过期时间。
         * @returns 过期时间秒数。
         */
        get instanceExpireTime(): number;
        /**
         * 设置界面实例对象池过期时间。
         * @param value 过期时间秒数。
         */
        set instanceExpireTime(value: number);
        /**
         * 获取界面实例对象池优先级。
         * @returns 对象池优先级。
         */
        get instancePriority(): number;
        /**
         * 设置界面实例对象池优先级。
         * @param value 对象池优先级。
         */
        set instancePriority(value: number);
        /** 打开界面成功事件。 */
        openUICtrlSuccess: FLEventHandlerType<OpenUICtrlSuccessEventArgs>;
        /** 打开界面失败事件。 */
        openUICtrlFail: FLEventHandlerType<OpenUICtrlFailureEventArgs>;
        /** 打开界面进度更新事件。 */
        openUICtrlUpdate: FLEventHandlerType<OpenUICtrlUpdateEventArgs>;
        /** 关闭界面完成事件。 */
        closeUICtrlComplete: FLEventHandlerType<CloseUICtrlCompleteEventArgs>;
        /** 打开界面时的依赖资源加载事件。 */
        openUICtrlDependencyAsset: FLEventHandlerType<OpenUICtrlDependencyAssetEventArgs>;
        /**
         * 设置对象池模块。
         * @param objectPoolManager 对象池模块实例。
         */
        setObjectPoolModule(objectPoolManager: IObjectPoolModule): void;
        /**
         * 设置资源模块。
         * @param assetManager 资源模块实例。
         */
        setAssetModule(assetManager: IFLAssetModule): void;
        /**
         * 设置 UI freeze 后端。
         * 传入 `null` 表示禁用截图冻结后端，运行时应回退到常规 modal 行为。
         * @param backend freeze 后端实例。
         */
        setFreezeBackend(backend: IUIFreezeBackend | null): void;
        /**
         * 获取当前 UI freeze 后端。
         * @returns 当前已注入的 freeze 后端，未注入时返回 `null`。
         */
        getFreezeBackend(): IUIFreezeBackend | null;
        /**
         * 设置界面控制器辅助器。
         * @param uiCtrlHelper 界面控制器辅助器实例。
         */
        setUICtrlHelper(uiCtrlHelper: IUICtrlHelper): void;
        /**
         * 获取指定界面组。
         * @param uiGroupName 界面组名称。
         * @returns 界面组实例，不存在时返回 `null`。
         */
        getUIGroup(uiGroupName: string): IUIGroup | null;
        /**
         * 检查界面组是否存在。
         * @param uiGroupName 界面组名称。
         * @returns 是否存在对应界面组。
         */
        hasUIGroup(uiGroupName: string): boolean;
        /**
         * 新增界面组。
         * @param uiGroupName 界面组名称。
         * @param uiGroupHelper 界面组辅助器实例。
         * @param uiGroupDepth 界面组深度。
         * @returns 是否新增成功。
         */
        addUIGroup(uiGroupName: string, uiGroupHelper: IUIGroupHelper, uiGroupDepth?: number): boolean;
        /**
         * 获取全部界面组。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 界面组列表。
         */
        getAllUIGroups(outList?: IUIGroup[]): IUIGroup[];
        /**
         * 按资源名检查界面是否存在。
         * @param uiCtrlAssetName 界面资源名称。
         * @returns 是否存在对应界面。
         */
        hasUICtrl(uiCtrlAssetName: string): boolean;
        /**
         * 按编号检查界面是否存在。
         * @param serialId 界面编号。
         * @returns 是否存在对应界面。
         */
        hasUICtrl(serialId: number): boolean;
        /**
         * 按资源名或编号检查界面是否存在。
         * @param serialId 界面编号或资源名称。
         * @returns 是否存在对应界面。
         */
        hasUICtrl(serialId: number | string): boolean;
        /**
         * 按资源名获取界面实例。
         * @param uiCtrlAssetName 界面资源名称。
         * @returns 界面实例，不存在时返回 `null`。
         */
        getUICtrl(uiCtrlAssetName: string): IUICtrl | null;
        /**
         * 按编号获取界面实例。
         * @param serialId 界面编号。
         * @returns 界面实例，不存在时返回 `null`。
         */
        getUICtrl(serialId: number): IUICtrl | null;
        /**
         * 按资源名或编号获取界面实例。
         * @param serialId 界面编号或资源名称。
         * @returns 界面实例，不存在时返回 `null`。
         */
        getUICtrl(serialId: number | string): IUICtrl | null;
        /**
         * 获取指定资源名对应的全部界面实例。
         * @param uiCtrlAssetName 界面资源名称。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 界面实例列表。
         */
        getUICtrls(uiCtrlAssetName: string, outList?: IUICtrl[]): IUICtrl[];
        /**
         * 获取全部已加载界面。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 已加载界面列表。
         */
        getAllLoadedUICtrls(outList?: IUICtrl[]): IUICtrl[];
        /**
         * 获取全部正在加载的界面编号。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 正在加载的界面编号列表。
         */
        getAllLoadingUICtrlUIIDs(outList?: number[]): number[];
        /**
         * 导出当前 UI 模块诊断快照。
         * @returns UI 模块运行态诊断数据。
         */
        dumpDiagnosticsSnapshot(): IUIDiagnosticsSnapshot;
        /**
         * 查找当前最上层且响应指定用户关闭入口的 UI。
         * @param trigger 用户关闭入口。
         * @returns 命中的 UI；没有命中时返回 `null`。
         */
        findTopmostUserClosableUICtrl(trigger: UIUserCloseTrigger): IUICtrl | null;
        /**
         * 关闭当前最上层且响应指定用户关闭入口的 UI。
         * @param trigger 用户关闭入口。
         * @param userData 关闭时透传数据。
         * @returns 是否成功关闭。
         */
        closeTopmostUserClosableUICtrl(trigger: UIUserCloseTrigger, userData?: Object): boolean;
        /**
         * 以页面入栈语义打开 UI。
         * @param UIID 界面编号。
         * @param options 打开选项；模块会强制使用 Page 层和 Push 导航意图。
         * @returns 界面编号。
         */
        pushPage(UIID: number, options?: OpenUICtrlOptions): number;
        /**
         * 以页面入栈语义异步打开 UI。
         * @param UIID 界面编号。
         * @param options 打开选项；模块会强制使用 Page 层和 Push 导航意图。
         * @returns 打开的界面实例。
         */
        pushPageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;
        /**
         * 替换当前栈顶页面。
         * @param UIID 界面编号。
         * @param options 打开选项；模块会强制使用 Page 层和 Replace 导航意图。
         * @returns 界面编号。
         */
        replacePage(UIID: number, options?: OpenUICtrlOptions): number;
        /**
         * 异步替换当前栈顶页面。
         * @param UIID 界面编号。
         * @param options 打开选项；模块会强制使用 Page 层和 Replace 导航意图。
         * @returns 打开的界面实例。
         */
        replacePageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;
        /**
         * 关闭当前页面栈顶。
         * 根页面不会被此方法关闭。
         * @param userData 关闭时透传数据。
         * @returns 是否关闭了页面。
         */
        popPage(userData?: Object): boolean;
        /**
         * 回退到指定页面编号，关闭其上方所有页面。
         * @param UIID 目标页面编号。
         * @param userData 关闭时透传数据。
         * @returns 是否找到目标页面。
         */
        popToPage(UIID: number, userData?: Object): boolean;
        /**
         * 回退到指定路由，关闭其上方所有页面。
         * @param routeKey 目标页面路由键。
         * @param userData 关闭时透传数据。
         * @returns 是否找到目标路由。
         */
        popToRoute(routeKey: string, userData?: Object): boolean;
        /**
         * 重置页面栈，并打开新的根页面。
         * @param UIID 新根页面编号。
         * @param options 打开选项；模块会强制使用 Page 层和 Replace 导航意图。
         * @returns 界面编号。
         */
        resetPageStack(UIID: number, options?: OpenUICtrlOptions): number;
        /**
         * 异步重置页面栈，并打开新的根页面。
         * @param UIID 新根页面编号。
         * @param options 打开选项；模块会强制使用 Page 层和 Replace 导航意图。
         * @returns 打开的界面实例。
         */
        resetPageStackAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;
        /**
         * 按资源名检查界面是否正在加载。
         * @param uiCtrlAssetName 界面资源名称。
         * @returns 是否正在加载。
         */
        isLoadingUICtrl(uiCtrlAssetName: string): boolean;
        /**
         * 按编号检查界面是否正在加载。
         * @param serialId 界面编号。
         * @returns 是否正在加载。
         */
        isLoadingUICtrl(serialId: number): boolean;
        /**
         * 按资源名或编号检查界面是否正在加载。
         * @param serialId 界面编号或资源名称。
         * @returns 是否正在加载。
         */
        isLoadingUICtrl(serialId: number | string): boolean;
        /**
         * 检查界面实例是否仍然有效。
         * @param uiCtrl 界面实例。
         * @returns 是否有效。
         */
        isValidUICtrl(uiCtrl: IUICtrl): boolean;
        /**
         * 打开界面。
         * @param UIID 界面编号。
         * @param options 打开选项，可用于按 layer 推导分组。
         * @returns 界面编号。
         */
        openUICtrl(UIID: number, options?: OpenUICtrlOptions): number;
        /**
         * 打开界面。
         * @param UIID 界面编号。
         * @param uiGroupName 界面组名称。
         * @param userData 透传业务数据。
         * @param pauseCoveredUICtrl 是否暂停被覆盖界面。
         * @returns 界面编号。
         */
        openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUICtrl?: boolean): number;
        /**
         * 异步打开界面。
         * @param UIID 界面编号。
         * @param options 打开选项，可用于按 layer 推导分组。
         * @returns 界面实例。
         */
        openUICtrlAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;
        /**
         * 异步打开界面。
         * @param UIID 界面编号。
         * @param uiGroupName 界面组名称。
         * @param userData 透传业务数据。
         * @param pauseCoveredUICtrl 是否暂停被覆盖界面。
         * @returns 界面实例。
         */
        openUICtrlAsync(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUICtrl?: boolean): Promise<IUICtrl>;
        /**
         * 关闭指定界面。
         * @param uiCtrl 界面实例。
         * @param userData 透传业务数据。
         */
        closeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;
        /**
         * 按编号关闭界面。
         * @param serialId 界面编号。
         * @param userData 透传业务数据。
         */
        closeUICtrl(serialId: number, userData?: Object): void;
        /**
         * 按编号或实例关闭界面。
         * @param serialId 界面编号或实例。
         * @param userData 透传业务数据。
         */
        closeUICtrl(serialId: number | IUICtrl, userData?: Object): void;
        /**
         * 关闭全部已加载界面。
         * @param userData 透传业务数据。
         */
        closeAllLoadedUICtrls(userData?: Object): void;
        /** 关闭全部正在加载的界面。 */
        closeAllLoadingUICtrls(): void;
        /**
         * 激活指定界面。
         * @param uiCtrl 界面实例。
         * @param userData 透传业务数据。
         */
        activeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;
        /**
         * 设置界面实例锁定状态。
         * @param uiCtrlInstance 界面实例对象。
         * @param locked 是否锁定。
         */
        setUICtrlInstanceLocked(uiCtrlInstance: Object, locked: boolean): void;
        /**
         * 设置界面实例优先级。
         * @param uiCtrlInstance 界面实例对象。
         * @param priority 优先级。
         */
        setUICtrlInstancePriority(uiCtrlInstance: Object, priority: number): void;
    }
}
declare module "src/ui/ui-ctrl-info" {
    import { IReference } from "src/base/reference-pool/i-reference";
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    export class UICtrlInfo implements IReference {
        private _uiCtrl;
        private _paused;
        private _covered;
        /** @internal */
        _lastGroupDepth: number;
        /** @internal */
        _lastDepthInGroup: number;
        constructor();
        get uiCtrl(): IUICtrl;
        get paused(): boolean;
        set paused(value: boolean);
        get covered(): boolean;
        set covered(value: boolean);
        static create(uiCtrl: IUICtrl): UICtrlInfo;
        clear(): void;
    }
}
declare module "src/ui/event-args/open-ui-ctrl-dependency-asset-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    export class OpenUICtrlDependencyAssetEventArgs extends FlFrameworkEventArgs {
        private _serialId;
        private _uiCtrlAssetName;
        private _uiGroupName;
        private _pauseCoverdUiCtrl;
        private _dependencyAssetName;
        private _loadedCount;
        private _totalCount;
        private _userData;
        constructor();
        /**
         * 获取序列ID。
         * @returns 返回序列ID。
         */
        get serialId(): number;
        /**
         * 获取UI控件资源名称。
         * @returns 返回UI控件资源名称。
         */
        get uiCtrlAssetName(): string;
        /**
         * 获取UI组名称。
         * @returns 返回UI组名称。
         */
        get uiGroupName(): string;
        /**
         * 获取是否暂停覆盖的UI控件。
         * @returns 返回是否暂停覆盖的UI控件。
         */
        get pauseCoverdUiCtrl(): boolean;
        /**
         * 获取依赖资源名称。
         * @returns 返回依赖资源名称。
         */
        get dependencyAssetName(): string;
        /**
         * 获取已加载的资源数量。
         * @returns 返回已加载的资源数量。
         */
        get loadedCount(): number;
        /**
         * 获取总资源数量。
         * @returns 返回总资源数量。
         */
        get totalCount(): number;
        /**
         * 获取用户自定义数据。
         * @returns 返回用户自定义数据。
         */
        get userData(): Object | null;
        /**
         * 创建打开界面时加载依赖资源事件。
         * @param serialId 序列ID。
         * @param uiCtrlAssetName UI控件资源名称。
         * @param uiGroupName UI组名称。
         * @param pauseCoverdUiCtrl 是否暂停覆盖的UI控件。
         * @param dependencyAssetName 依赖资源名称。
         * @param loadedCount 已加载的资源数量。
         * @param totalCount 总资源数量。
         * @param userData 用户自定义数据。
         * @returns 返回一个初始化后的 `OpenUICtrlDependencyAssetEventArgs` 实例。
         */
        static create(serialId: number, uiCtrlAssetName: string, uiGroupName: string, pauseCoverdUiCtrl: boolean, dependencyAssetName: string, loadedCount: number, totalCount: number, userData?: Object | null): OpenUICtrlDependencyAssetEventArgs;
        clear(): void;
    }
}
declare module "src/ui/ui-group" {
    import { Constructor } from "src/base/data-struct/type";
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    import { IUIGroup } from "src/ui/i-ui-group";
    import { IUIGroupHelper } from "src/ui/i-ui-group-helper";
    import { UICtrlInfo } from "src/ui/ui-ctrl-info";
    export class UIGroup implements IUIGroup {
        private readonly _name;
        private _depth;
        private _pause;
        private readonly _uiGroupHelper;
        private readonly _uiCtrlInfoList;
        private readonly _ctrlNodeByCtrlMap;
        private readonly _ctrlNodeByIdMap;
        private _cacheNode;
        /**
         * @description: 构造函数。
         * @param {string} name 界面组名称。
         * @param {number} depth 界面组深度。
         * @param {IUIGroupHelper} uiGroupHelper 界面组辅助器。
         * @return {*}
        */
        constructor(name: string, depth: number, uiGroupHelper: IUIGroupHelper);
        /**
         * @description: 获取界面组名称。
         * @return {string}
        */
        get name(): string;
        /**
         * @description: 获取或设置界面组深度。
         * @return {number}
        */
        get depth(): number;
        set depth(value: number);
        /**
         * @description: 获取或设置界面组是否暂停。
         * @return {boolean}
        */
        get pause(): boolean;
        set pause(value: boolean);
        /**
         * @description: 获取界面组中界面数量。
         * @return {number}
        */
        get uiCtrlCount(): number;
        /**
         * @description: 获取当前界面控制器。
         * @return {IUICtrl}
        */
        get currentUICtrl(): IUICtrl | null;
        /**
         * @description: 获取界面组辅助器。
         * @return {IUIGroupHelper}
        */
        get groupHelper(): IUIGroupHelper;
        /**
         * @description: 界面组轮询。
         * @param elapseSeconds - 逻辑流逝时间，以秒为单位。
         * @param realElapseSeconds - 真实流逝时间，以秒为单位。
         * @returns 无返回值。
        */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * @description: 界面组中是否存在界面。
         * @return {IUICtrl}
        */
        hasUICtrl(serialId: number): boolean;
        hasUICtrl(uiAssetName: string): boolean;
        hasUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): boolean;
        /**
         * @description: 获取界面。
         * @return {IUICtrl}
        */
        getUICtrl(serialId: number): IUICtrl | null;
        getUICtrl(uiAssetName: string): IUICtrl | null;
        getUICtrl<T extends IUICtrl>(uiCtrl: Constructor<T>): IUICtrl | null;
        /**
         * @description: 从界面组中获取界面。
         * @return {IUICtrl}
        */
        getUICtrls(uiAssetName: string, outList?: IUICtrl[]): IUICtrl[];
        getUICtrls<T extends IUICtrl>(uiCtrl: Constructor<T>, outList?: IUICtrl[]): IUICtrl[];
        /**
         * @description: 从界面组中获取所有界面。
         * @return {IUICtrl}
        */
        getAllUICtrls(outList?: IUICtrl[]): IUICtrl[];
        /**
         * @description: 添加界面。
         * @param {IUICtrl} uiCtrl 界面。
         * @return {void}
        */
        addUICtrl(uiCtrl: IUICtrl): void;
        /**
         * @description: 移除界面。
         * @param {IUICtrl} uiCtrl 界面。
         * @return {void}
        */
        removeUICtrl(uiCtrl: IUICtrl): void;
        /**
         * @description: 激活界面。
         * @param {IUICtrl} uiCtrl 界面。
         * @param {Object} userData 用户自定义数据。
         * @return {void}
        */
        activeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;
        /**
         * @description: 刷新界面组。
         * @return {void}
        */
        refresh(): void;
        internalGetUICtrls(uiCtrl: string, outList?: IUICtrl[]): IUICtrl[];
        internalGetAllUICtrls(outList?: IUICtrl[]): IUICtrl[];
        /** @internal */
        internalSomeUICtrl(predicate: (uiCtrl: IUICtrl) => boolean): boolean;
        /**
         * @description: 获取界面信息。
         * @param {IUICtrl} uiCtrl 界面。
         * @return {UICtrlInfo}
        */
        getUICtrlInfo(uiCtrl: IUICtrl): UICtrlInfo | null;
    }
}
declare module "src/ui/open-ui-ctrl-info" {
    import { IReference } from "src/base/reference-pool/i-reference";
    import { UIShowConfig } from "src/ui/ui-show-config";
    import { UIGroup } from "src/ui/ui-group";
    export class OpenUICtrlInfo implements IReference {
        private _uiid;
        private _sourceUIID;
        private _loadSerialId;
        private _uiGroup;
        private _pauseCoveredUICtrl;
        private _userData;
        private _showConfig;
        constructor();
        get UIID(): number;
        get sourceUIID(): number;
        get loadSerialId(): number;
        get uiGroup(): UIGroup;
        get pauseCoveredUICtrl(): boolean;
        get userData(): Object | null;
        get showConfig(): UIShowConfig | null;
        static create(serialId: number, uiGroup: UIGroup, pauseCoveredUICtrl: boolean, userData?: Object | null, showConfig?: UIShowConfig | null, sourceUIID?: number, loadSerialId?: number): OpenUICtrlInfo;
        clear(): void;
    }
}
declare module "src/ui/ui-ctrl-instance-object" {
    import { IAssetScope } from "src/asset/interface/i-asset-scope";
    import { FLObjectBase } from "src/object-pool/fl-object-base";
    import { IUICtrlHelper } from "src/ui/i-ui-ctrl-helper";
    export class UICtrlInstanceObject extends FLObjectBase {
        private _uiCtrlAsset;
        private _uiCtrlHelper;
        private _instanceScope;
        constructor();
        static create(name: string, uiCtrlAsset: Object, uiCtrlInstance: Object, uiCtrlHelper: IUICtrlHelper, instanceScope?: IAssetScope | null): UICtrlInstanceObject;
        clear(): void;
        release(isShutdowns: boolean): void;
    }
}
declare module "src/ui/ui-freeze-coordinator" {
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    import { IUIFreezeBackend, UIFreezeSession } from "src/ui/i-ui-freeze-backend";
    import { UIModalLayerState } from "src/ui/ui-modal-coordinator";
    import { UILayerName, UIShowConfig } from "src/ui/ui-show-config";
    /**
     * freeze 协调器生命周期回调。
     */
    export interface UIFreezeCoordinatorLifecycle {
        /**
         * freeze 会话成功激活后触发。
         * @param uiCtrl 当前会话关联的 UI 控制器。
         * @param session 当前激活的 freeze 会话。
         */
        onSessionActivated?(uiCtrl: IUICtrl, session: UIFreezeSession): void;
        /**
         * freeze 会话释放前触发。
         * @param uiCtrl 当前会话关联的 UI 控制器。
         * @param session 即将被释放的 freeze 会话。
         */
        onSessionReleased?(uiCtrl: IUICtrl, session: UIFreezeSession): void;
    }
    /**
     * 基于已计算的模态层级状态协调运行时 freeze 会话。
     * 该类只依赖框架抽象，不直接触碰引擎对象。
     */
    export class UIFreezeCoordinator {
        private readonly _activeSessionMap;
        private readonly _lifecycle;
        private _operationVersionMap;
        private _globalEpoch;
        constructor(lifecycle?: UIFreezeCoordinatorLifecycle | null);
        /**
         * 对齐当前存活 UI 控制器期望的 freeze 状态。
         * @param uiCtrls 已加载的 UI 控制器。
         * @param layerStateMap 当前模态层级状态。
         * @param resolveShowConfig 运行时显示配置解析器。
         * @param backend 当前注入的 freeze 后端。
         */
        reconcile(uiCtrls: Iterable<IUICtrl>, layerStateMap: ReadonlyMap<UILayerName, UIModalLayerState>, resolveShowConfig: (uiCtrl: IUICtrl) => UIShowConfig | null, backend: IUIFreezeBackend | null): void;
        /**
         * 释放指定 UI 控制器关联的 freeze 会话。
         * @param uiCtrl 目标 UI 控制器。
         */
        releaseForUICtrl(uiCtrl: IUICtrl | null | undefined): void;
        /**
         * 释放全部托管的 freeze 会话，并使待完成操作失效。
         */
        releaseAll(): void;
        private buildRequest;
        private ensureSession;
        private releaseStaleSessions;
        private tryGetCapability;
        private releaseSessionRecord;
        private tryReleaseLooseSession;
        private bumpOperationVersion;
        private getOperationVersion;
        private tryParseLayerName;
        private isPromiseLike;
    }
}
declare module "src/ui/ui-module" {
    import { IFLAssetModule } from "src/asset/i-fl-asset-module";
    import { FLEventHandlerType } from "src/base/data-struct/type";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { IObjectPoolModule } from "src/object-pool/i-object-pool-module";
    import { CloseUICtrlCompleteEventArgs } from "src/ui/event-args/close-ui-ctrl-complete-event-args";
    import { OpenUICtrlDependencyAssetEventArgs } from "src/ui/event-args/open-ui-ctrl-dependency-asset-event-args";
    import { OpenUICtrlFailureEventArgs } from "src/ui/event-args/open-ui-ctrl-failure-event-args";
    import { OpenUICtrlSuccessEventArgs } from "src/ui/event-args/open-ui-ctrl-success-event-args";
    import { OpenUICtrlUpdateEventArgs } from "src/ui/event-args/open-ui-ctrl-update-event-args";
    import { IUICtrl } from "src/ui/i-ui-ctrl";
    import { IUICtrlHelper } from "src/ui/i-ui-ctrl-helper";
    import { IUIDiagnosticsSnapshot } from "src/ui/i-ui-diagnostics-snapshot";
    import { IUIFreezeBackend } from "src/ui/i-ui-freeze-backend";
    import { IUIGroup } from "src/ui/i-ui-group";
    import { IUIGroupHelper } from "src/ui/i-ui-group-helper";
    import { IUIModule, OpenUICtrlOptions, UIUserCloseTrigger } from "src/ui/i-ui-module";
    import { UIGroup } from "src/ui/ui-group";
    import { UIShowConfig } from "src/ui/ui-show-config";
    export class UIModule extends FLFrameworkModule implements IUIModule {
        private readonly _uiGroupMap;
        private readonly _uiGroupList;
        private readonly _loadedUICtrlByIdMap;
        private readonly _uiCtrlBeingLoadedMap;
        private readonly _uiCtrlToReleaseOnLoadMap;
        private readonly _uiCtrlLoadingSerialMap;
        private readonly _uiCtrlLoadingLayerMap;
        private readonly _uiCtrlSessionScopeMap;
        private readonly _uiCtrlRuntimeConfigMap;
        private readonly _uiCtrlSourceUIIDMap;
        private readonly _uiCtrlLoadingSourceMap;
        private readonly _uiCtrlLoadingPromiseMap;
        private readonly _uiCtrlLoadingListenersMap;
        private readonly _uiCtrlPendingPopupQueueMap;
        private readonly _uiCtrlAppliedModalStateMap;
        private readonly _uiNavigationEntryMap;
        private readonly _modalPauseBaselineMap;
        private readonly _popupQueue;
        private readonly _recycleQueue;
        private readonly _freezeCoordinator;
        private readonly _modalCoordinator;
        private _objectPoolManager;
        private _assetManager;
        private _uiFreezeBackend;
        private _instancePool;
        private _uiCtrlHelper;
        private _isShutdown;
        private _nextLoadSerialId;
        private _nextNavigationOpenOrder;
        private _nextStackedRuntimeUIID;
        private _nextPopupQueueId;
        private _isProcessingPopupQueue;
        private _isInterruptingPopup;
        private _openUICtrlSuccessEventHandler;
        private _openUICtrlFailureEventHandler;
        private _openUICtrlUpdateEventHandler;
        private _openUICtrlDependencyAssetEventHandler;
        private _closeUICtrlCompleteEventHandler;
        constructor();
        get diagnosticModuleId(): string;
        init(): void;
        /**
         * 获取所有UI组数量。
        */
        get uiGroupCount(): number;
        /**
         * 获取或设置界面实例对象池自动释放可释放对象的间隔秒数。
        */
        get instanceAutoReleaseInterval(): number;
        set instanceAutoReleaseInterval(value: number);
        /**
         * 获取或设置界面实例对象池容量。
        */
        get instanceCapacity(): number;
        set instanceCapacity(value: number);
        /**
         * 获取或设置界面实例对象池过期时间。
        */
        get instanceExpireTime(): number;
        set instanceExpireTime(value: number);
        /**
         * 获取或设置界面实例对象池优先级。
        */
        get instancePriority(): number;
        set instancePriority(value: number);
        openUICtrlSuccess: FLEventHandlerType<OpenUICtrlSuccessEventArgs>;
        openUICtrlFail: FLEventHandlerType<OpenUICtrlFailureEventArgs>;
        openUICtrlUpdate: FLEventHandlerType<OpenUICtrlUpdateEventArgs>;
        closeUICtrlComplete: FLEventHandlerType<CloseUICtrlCompleteEventArgs>;
        openUICtrlDependencyAsset: FLEventHandlerType<OpenUICtrlDependencyAssetEventArgs>;
        /**
         * 更新 UI 模块状态。
         * @param elapseSeconds 逻辑流逝时间，单位秒。
         * @param realElapseSec 真实流逝时间，单位秒。
        */
        update(elapseSeconds: number, realElapseSec: number): void;
        destroy(): void;
        /**
         * 设置对象池管理器。
         * @param objectPoolManager 对象池管理器。
        */
        setObjectPoolModule(objectPoolManager: IObjectPoolModule): void;
        /**
         * 设置资源管理器。
         * @param assetManager 资源管理器。
        */
        setAssetModule(assetManager: IFLAssetModule): void;
        /**
         * 设置 UI freeze 后端。
         * @param backend freeze 后端实例，传入 `null` 表示禁用该能力。
         */
        setFreezeBackend(backend: IUIFreezeBackend | null): void;
        /**
         * 获取当前 UI freeze 后端。
         * @returns 已注入的 freeze 后端。
         */
        getFreezeBackend(): IUIFreezeBackend | null;
        /**
         * 设置界面控制器辅助器。
         * @param uiCtrlHelper 界面控制器辅助器。
        */
        setUICtrlHelper(uiCtrlHelper: IUICtrlHelper): void;
        /**
         * 获取界面组。
         * @param uiGroupName 界面组名称。
         */
        getUIGroup(uiGroupName: string): IUIGroup | null;
        /**
         * 是否存在界面组。
         * @param uiGroupName
         * @returns
        */
        hasUIGroup(uiGroupName: string): boolean;
        /**
         * 增加界面组。
         * @param uiGroupName 界面组名称。
         * @param uiGroupHelper 界面组辅助器。
         * @param uiGroupDepth 界面组深度。
         * @return {boolean} 是否增加界面组成功。
        */
        addUIGroup(uiGroupName: string, uiGroupHelper: IUIGroupHelper, uiGroupDepth?: number): boolean;
        /**
         * 获取所有界面组。
         * @param outList 获取到的界面组列表。
         * @return {IUIGroup[]} 所有界面组。
        */
        getAllUIGroups(outList?: IUIGroup[]): IUIGroup[];
        /**
         * 检查界面是否存在。
         * 支持通过界面资源名或界面序列号查询。
         * @return {boolean} 是否存在界面。
        */
        hasUICtrl(uiCtrlAssetName: string): boolean;
        hasUICtrl(UIID: number): boolean;
        /**
         * 获取界面。
         * 通过资源名或序列号获取界面。
         * @return {IUICtrl} 界面。
        */
        getUICtrl(uiCtrlAssetName: string): IUICtrl | null;
        getUICtrl(UIID: number): IUICtrl | null;
        /**
         * 获取界面。
         * 根据资源名获取全部界面实例。
         * @return {IUICtrl[]} 界面。
        */
        getUICtrls(uiCtrlAssetName: string, outList?: IUICtrl[]): IUICtrl[];
        /**
         * 获取所有已加载的界面。
         * @param outList 获取到的界面列表。
         * @return {IUICtrl[]} 所有界面。
        */
        getAllLoadedUICtrls(outList?: IUICtrl[]): IUICtrl[];
        /**
         * 获取所有正在加载界面的序列编号。
         * @param outList 所有正在加载界面的序列编号。
         * @return {number[]} 所有正在加载界面的序列编号。
        */
        getAllLoadingUICtrlUIIDs(outList?: number[]): number[];
        dumpDiagnosticsSnapshot(): IUIDiagnosticsSnapshot;
        findTopmostUserClosableUICtrl(trigger: UIUserCloseTrigger): IUICtrl | null;
        closeTopmostUserClosableUICtrl(trigger: UIUserCloseTrigger, userData?: Object): boolean;
        pushPage(UIID: number, options?: OpenUICtrlOptions): number;
        pushPageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;
        replacePage(UIID: number, options?: OpenUICtrlOptions): number;
        replacePageAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;
        popPage(userData?: Object): boolean;
        popToPage(UIID: number, userData?: Object): boolean;
        popToRoute(routeKey: string, userData?: Object): boolean;
        resetPageStack(UIID: number, options?: OpenUICtrlOptions): number;
        resetPageStackAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;
        /**
         * 检查界面是否正在加载。
         * 支持通过界面资源名或界面序列号查询。
         * @return {boolean} 是否正在加载界面。
        */
        isLoadingUICtrl(uiCtrlAssetName: string): boolean;
        isLoadingUICtrl(UIID: number): boolean;
        /**
         * 是否有效界面。
         * @param uiCtrl 界面。
         * @return {boolean} 是否有效界面。
        */
        isValidUICtrl(uiCtrl: IUICtrl): boolean;
        /**
         * 打开指定的界面控制器。
         * @param UIID 界面唯一编号。
         * @param options 基于 layer 的打开选项。
         * @returns 打开的界面控制器序列号。
        */
        openUICtrl(UIID: number, options?: OpenUICtrlOptions): number;
        /**
         * 打开指定的界面控制器。
         * @param UIID 界面唯一编号。
         * @param uiGroupName 界面组名称。
         * @param userData 旧签名下透传给界面控制器的用户数据。
         * @param pauseCoveredUICtrl 旧签名下是否暂停被覆盖界面。
         * @returns 打开的界面控制器序列号。
        */
        openUICtrl(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUICtrl?: boolean): number;
        /**
         * 异步打开指定的界面控制器。
         * @param UIID 界面唯一编号。
         * @param options 基于 layer 的打开选项。
         * @returns 打开的界面控制器实例。
         */
        openUICtrlAsync(UIID: number, options?: OpenUICtrlOptions): Promise<IUICtrl>;
        /**
         * 异步打开指定的界面控制器。
         * @param UIID 界面唯一编号。
         * @param uiGroupName 界面组名称。
         * @param userData 旧签名下透传给界面控制器的用户数据。
         * @param pauseCoveredUICtrl 旧签名下是否暂停被覆盖界面。
         * @returns 打开的界面控制器实例。
         */
        openUICtrlAsync(UIID: number, uiGroupName: string, userData?: Object, pauseCoveredUICtrl?: boolean): Promise<IUICtrl>;
        /**
         * 关闭指定的界面控制器。
         * @param userData 关闭时透传的用户数据。
        */
        closeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;
        closeUICtrl(UIID: number, userData?: Object): void;
        /**
         * 关闭所有已加载的界面控制器。
         * @param userData 可选的用户数据，将传递给每个界面控制器的关闭事件。
        */
        closeAllLoadedUICtrls(userData?: Object): void;
        /**
         * 关闭所有正在加载的界面。
        */
        closeAllLoadingUICtrls(): void;
        /**
         * 激活指定的界面控制器。
         * 该方法用于将指定的界面控制器置于激活状态，可能会涉及到界面的显示、焦点处理等操作。
         * 目前该方法尚未实现，调用时会抛出错误。
         * @param uiCtrl 要激活的界面控制器实例。
         * @param userData 可选的用户数据，可用于在激活界面控制器时传递额外信息。
        */
        activeUICtrl(uiCtrl: IUICtrl, userData?: Object): void;
        /**
         * 设置界面实例是否被加锁。
         * @param uiCtrlInstance 要设置是否被加锁的界面实例。
         * @param locked 界面实例是否被加锁。
        */
        setUICtrlInstanceLocked(uiCtrlInstance: Object, locked: boolean): void;
        /**
         * 设置界面实例的优先级。
         * @param uiCtrlInstance 要设置优先级的界面实例。
         * @param priority 界面实例优先级。
         */
        setUICtrlInstancePriority(uiCtrlInstance: Object, priority: number): void;
        /**
         * @param UIID
         * @param assetName
         * @param asset
         * @param duration
         * @param userData
         * @returns
         */
        loadAssetSuccessCallback(UIID: number, assetName: string, asset: Object, duration: number, userData: Object): IUICtrl | null;
        loadAssetFailureCallback(assetName: string, status: number, errorMsg: string, userData: Object): IUICtrl | null;
        loadAssetUpdateCallback(assetName: string, progress: number, userData: Object): void;
        loadAssetDependencyAssetCallback(assetName: string, dependencyAssetName: string, loadedCount: number, totalCount: number, userData: Object): void;
        internalOpenUICtrl(UIID: number, sourceUIID: number, uiFormAssetName: string, uiGroup: UIGroup, uiFormInstance: Object, pauseCoveredUICtrl: boolean, isNewInstance: boolean, duration: number, userData?: Object | null, showConfig?: UIShowConfig): IUICtrl;
        private startOpenUICtrl;
        private startOpenUICtrlAsync;
        private resolveOpenUICtrlOptions;
        private inferUIGroupNameByLayer;
        private getRequiredUIGroup;
        private buildUICtrlCreateContext;
        private refreshModalState;
        private notifyFreezeSessionStarted;
        private notifyFreezeSessionEnded;
        private resolveRuntimeShowConfig;
        private resolveLayerForGroup;
        private applyModalPauseToGroup;
        private restoreModalPausedGroups;
        private tryParseLayerName;
        private prepareDuplicateOpen;
        private createRuntimeUIIDForOpen;
        private allocateStackedRuntimeUIID;
        private resolveSourceUIID;
        private isSourceUIIDLoading;
        private findLoadingRuntimeUIIDBySourceUIID;
        private settleLoadingListeners;
        private releaseAssetHandleSafely;
        private getLoadedUICtrlsBySourceUIID;
        private markPendingPopupQueue;
        private trySchedulePopupOpen;
        private shouldSchedulePopupOpen;
        private comparePopupQueueEntries;
        private findLoadedPopupByMergeKey;
        private findQueuedPopupByMergeKey;
        private findQueuedPopupBySourceUIID;
        private isSourceUIIDQueued;
        private isRuntimeUIIDQueued;
        private hasLoadingPopupInLayer;
        private hasAnyLoadedLayerUICtrl;
        private clearLoadingTrackingForUIID;
        private cancelQueuedPopupByUIID;
        private cancelQueuedPopupEntry;
        private dropExpiredPopupQueueEntries;
        private processPopupQueue;
        private rejectAndClearLoadingListeners;
        private rejectAndClearPopupQueue;
        private rejectPopupQueueEntry;
        private createDiagnosticsPopupQueueEntries;
        private createDiagnosticsPopupQueueEntry;
        private createRuntimeNavigationEntry;
        private createDiagnosticsNavigationEntry;
        private compareDiagnosticsNavigationEntries;
        private compareTopmostUICtrl;
        private getUICtrlSortInfo;
        private getUICtrlLayer;
        private getLayerSortOrder;
        private isUserCloseAllowed;
        private createPageNavigationOpenOptions;
        private getLayerUICtrlsTopFirst;
        private getTopmostLayerUICtrl;
        private popToPageByPredicate;
        private closeLoadedUICtrls;
        private ensureUICtrlCanOpen;
        private rollbackFailedUICtrlOpen;
        /**
         * 清空回收队列，确保 onRecycle/unspawn 不会被跳过。
         */
        private drainRecycleQueue;
        private createAssetScopeSafely;
        private retainLoadedAssetSafely;
        private disposeAssetScopeSafely;
        private disposeUICtrlSessionScope;
        private traceUIEvent;
    }
}
declare module "src/ui/virtual-list" {
    export type VirtualListItemKey = string | number;
    /**
     * 虚拟列表视口与布局采样数据。
     * 支持单列定高、网格多列（`columns` + 行列间距）、首尾内边距以及单列不等高（`itemSizeResolver`）布局。
     */
    export interface VirtualListViewport {
        /** 数据总条数。 */
        readonly itemCount: number;
        /** 单条默认主轴尺寸（高度或宽度，支持小于 1 的世界单位正数）。 */
        readonly itemSize: number;
        /** 当前主轴滚动偏移。 */
        readonly scrollOffset: number;
        /** 可视区域主轴尺寸。 */
        readonly viewportSize: number;
        /** 额外预渲染行数（单列下即额外条数），默认 `1`。 */
        readonly overscan?: number;
        /** 网格交叉轴列数（或水平滚动时的行数），默认 `1`。 */
        readonly columns?: number;
        /** 主轴相邻行（或单列相邻条目）间距，默认 `0`。 */
        readonly rowGap?: number;
        /** 交叉轴相邻列间距，默认 `0`。 */
        readonly columnGap?: number;
        /** 交叉轴单格尺寸（用于计算网格条目的 `crossOffset`），默认 `0`。 */
        readonly crossItemSize?: number;
        /** 主轴起始内边距，默认 `0`。 */
        readonly paddingStart?: number;
        /** 主轴末尾内边距，默认 `0`。 */
        readonly paddingEnd?: number;
        /** 可选单列不等高尺寸解析器（当 `columns === 1` 时生效）。 */
        readonly itemSizeResolver?: (index: number) => number;
    }
    /**
     * 虚拟列表跳转偏移计算配置。
     */
    export type VirtualListScrollTargetOptions = Omit<VirtualListViewport, "itemCount" | "scrollOffset" | "viewportSize" | "overscan">;
    /**
     * 虚拟列表本帧需要渲染的数据范围。
     */
    export interface VirtualListRange {
        /** 可见区间起始下标。 */
        readonly startIndex: number;
        /** 可见区间结束下标，空列表或不可见时为 `-1`。 */
        readonly endIndex: number;
        /** 本帧需要渲染的条数。 */
        readonly visibleCount: number;
        /** 完整内容主轴总尺寸（含内边距与间距）。 */
        readonly totalSize: number;
        /** 起始可见行之前的占位主轴偏移。 */
        readonly offsetBefore: number;
    }
    /**
     * 单条可见数据的渲染描述。
     */
    export interface VirtualListItemView<T> {
        /** 数据下标。 */
        readonly index: number;
        /** 原始数据。 */
        readonly item: T;
        /** 稳定 key，用于宿主复用节点。 */
        readonly key: VirtualListItemKey;
        /** 当前条目相对完整内容起点的主轴偏移。 */
        readonly offset: number;
        /** 当前条目主轴尺寸。 */
        readonly size: number;
        /** 所在行下标（单列时等于 `index`）。 */
        readonly rowIndex: number;
        /** 所在列下标（单列时恒为 `0`）。 */
        readonly columnIndex: number;
        /** 交叉轴偏移（`columnIndex * (crossItemSize + columnGap)`）。 */
        readonly crossOffset: number;
    }
    /**
     * 虚拟列表本帧输出给宿主引擎的渲染帧。
     */
    export interface VirtualListRenderFrame<T> {
        /** 本帧可见范围。 */
        readonly range: VirtualListRange;
        /** 本帧可见条目。 */
        readonly items: readonly VirtualListItemView<T>[];
    }
    /**
     * 虚拟列表数据源。
     */
    export interface VirtualListDataSource<T> {
        /** 完整数据集合。 */
        readonly items: readonly T[];
        /** 可选稳定 key 生成函数。 */
        readonly getKey?: (item: T, index: number) => VirtualListItemKey;
    }
    /**
     * 计算虚拟列表可见区间（纯函数，支持单列、多列网格与不等高模式）。
     * @param viewport 视口与布局参数。
     * @returns 可见范围描述。
     */
    export function calculateVirtualListRange(viewport: VirtualListViewport): VirtualListRange;
    /**
     * 跨引擎虚拟列表/虚拟网格状态控制器。
     * 在滚动未跨越可见索引边界且数据源未变化时自动复用上一帧渲染结果，实现滚动热路径零对象分配。
     */
    export class VirtualListController<T> {
        private _items;
        private _getKey;
        private _dataVersion;
        private _cachedMeasureVersion;
        private _cachedMeasureCount;
        private _cachedMeasureItemSize;
        private _cachedMeasureRowGap;
        private _cachedMeasurePaddingStart;
        private _cachedMeasureResolver;
        private _cachedOffsets;
        private _cachedSizes;
        private _cachedContentEnd;
        private _cachedFrameVersion;
        private _cachedStartIndex;
        private _cachedEndIndex;
        private _cachedTotalSize;
        private _cachedOffsetBefore;
        private _cachedItemSize;
        private _cachedColumns;
        private _cachedRowGap;
        private _cachedColumnGap;
        private _cachedCrossItemSize;
        private _cachedPaddingStart;
        private _cachedFrameResolver;
        private _cachedFrame;
        /**
         * 绑定或更新完整数据源（自动触发测量与渲染缓存失效）。
         * @param source 数据源描述。
         */
        setDataSource(source: VirtualListDataSource<T>): void;
        /**
         * 当外部原地修改数组内容或不等高尺寸发生变化时，手动标记缓存失效。
         */
        invalidate(): void;
        /** 当前数据源总条数。 */
        get itemCount(): number;
        /**
         * 根据当前视口采样输出可见条目视图帧。
         * @param viewport 视口与布局配置。
         * @returns 可见范围与条目描述。
         */
        render(viewport: Omit<VirtualListViewport, "itemCount">): VirtualListRenderFrame<T>;
        /**
         * 计算滚动至指定数据下标所需的主轴偏移量。
         * @param index 目标数据下标。
         * @param itemSizeOrOptions 单条尺寸或完整布局参数（含 `columns` / `rowGap` / `itemSizeResolver`）。
         * @returns 目标滚动偏移量。
         */
        getScrollOffsetForIndex(index: number, itemSizeOrOptions: number | VirtualListScrollTargetOptions): number;
        private ensureVariableMeasure;
    }
}
declare module "src/ui/index" {
    export * from "src/ui/i-ui-ctrl";
    export * from "src/ui/i-ui-ctrl-helper";
    export * from "src/ui/i-ui-diagnostics-snapshot";
    export * from "src/ui/i-ui-freeze-backend";
    export * from "src/ui/i-ui-module";
    export * from "src/ui/i-ui-group";
    export * from "src/ui/i-ui-group-helper";
    export * from "src/ui/ui-show-config";
    export * from "src/ui/ui-ctrl-info";
    export * from "src/ui/ui-module";
    export * from "src/ui/ui-group";
    export * from "src/ui/ui-modal-coordinator";
    export * from "src/ui/virtual-list";
    export * from "src/ui/event-args/close-ui-ctrl-complete-event-args";
    export * from "src/ui/event-args/open-ui-ctrl-dependency-asset-event-args";
    export * from "src/ui/event-args/open-ui-ctrl-failure-event-args";
    export * from "src/ui/event-args/open-ui-ctrl-success-event-args";
    export * from "src/ui/event-args/open-ui-ctrl-update-event-args";
}
declare module "src/entity/interface/i-entity-group-helper" {
    /**
     * 实体分组帮助器接口。
     * 用于承载不同引擎对实体分组的宿主扩展能力。
     */
    export interface IEntityGroupHelper {
    }
}
declare module "src/entity/interface/i-entity-group" {
    import { IEntity } from "src/entity/interface/i-entity";
    import { IEntityGroupHelper } from "src/entity/interface/i-entity-group-helper";
    /**
     * 实体分组接口。
     */
    export interface IEntityGroup {
        /**
* 获取name。
* @returns 字符串结果。
*/
        get name(): string;
        /**
* 获取entity数量。
* @returns 数值结果。
*/
        get entityCount(): number;
        /**
* 获取instanceautorelease间隔。
* @returns 数值结果。
*/
        get instanceAutoReleaseInterval(): number;
        /**
* 设置instanceautorelease间隔。
* @param value 文本值。
*/
        set instanceAutoReleaseInterval(value: number);
        /**
* 获取instancecapacity。
* @returns 数值结果。
*/
        get instanceCapacity(): number;
        /**
* 设置instancecapacity。
* @param value 文本值。
*/
        set instanceCapacity(value: number);
        /**
* 获取instanceexpire时间。
* @returns 数值结果。
*/
        get instanceExpireTime(): number;
        /**
* 设置instanceexpire时间。
* @param value 文本值。
*/
        set instanceExpireTime(value: number);
        /**
* 获取instance优先级。
* @returns 数值结果。
*/
        get instancePriority(): number;
        /**
* 设置instance优先级。
* @param value 文本值。
*/
        set instancePriority(value: number);
        /**
* 获取helper。
* @returns 结果对象。
*/
        get helper(): IEntityGroupHelper;
        /**
* 检查是否存在实体。
* @param entityId 实体编号。
* @returns 检查结果。
*/
        hasEntity(entityId: number): boolean;
        /**
* 检查是否存在实体。
* @param entityAssetName 实体资源名称。
* @returns 检查结果。
*/
        hasEntity(entityAssetName: string): boolean;
        /**
* 获取实体。
* @param entityId 实体编号。
* @returns 结果对象。
*/
        getEntity(entityId: number): IEntity | null;
        /**
* 获取实体。
* @param entityAssetName 实体资源名称。
* @returns 结果对象。
*/
        getEntity(entityAssetName: string): IEntity | null;
        /**
* 获取实体列表。
* @param entityId 实体编号。
* @param outList 输出列表，传入后会复用该列表。
* @returns 结果列表。
*/
        getEntities(entityId: number, outList?: IEntity[]): IEntity[];
        /**
* 获取实体列表。
* @param entityAssetName 实体资源名称。
* @param outList 输出列表，传入后会复用该列表。
* @returns 结果列表。
*/
        getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[];
        /**
* 获取all实体列表。
* @param outList 输出列表，传入后会复用该列表。
* @returns 结果列表。
*/
        getAllEntities(outList?: IEntity[]): IEntity[];
        /**
* 设置实体instancelocked。
* @param entityInstance entityinstance。
* @param locked 是否锁定。
*/
        setEntityInstanceLocked(entityInstance: Object, locked: boolean): void;
        /**
* 设置实体instance优先级。
* @param entityInstance entityinstance。
* @param priority 优先级。
*/
        setEntityInstancePriority(entityInstance: Object, priority: number): void;
    }
}
declare module "src/entity/interface/i-entity" {
    import { IEntityGroup } from "src/entity/interface/i-entity-group";
    /**
     * 实体接口。
     */
    export interface IEntity {
        /**
* 获取编号。
* @returns 数值结果。
*/
        get id(): number;
        /**
* 获取bundle名称。
* @returns 字符串结果。
*/
        get bundleName(): string;
        /**
* 获取entity资源名称。
* @returns 字符串结果。
*/
        get entityAssetName(): string;
        /**
* 获取handle。
* @returns 结果对象。
*/
        get handle(): Object;
        /**
* 获取entity分组。
* @returns 结果对象。
*/
        get entityGroup(): IEntityGroup;
        /**
* 执行oninit。
* @param entityId 实体编号。
* @param entityAssetName 实体资源名称。
* @param entityGroup entity分组。
* @param isNewInstance 是否newinstance。
* @param userData 用户自定义数据。
*/
        onInit(entityId: number, entityAssetName: string, entityGroup: IEntityGroup, isNewInstance: boolean, userData: Object): void;
        /**
* 执行onrecycle。
*/
        onRecycle(): void;
        /**
* 执行onshow。
* @param userData 用户自定义数据。
*/
        onShow(userData?: Object): void;
        /**
* 执行onhide。
* @param isShutdown 是否shutdown。
* @param userData 用户自定义数据。
*/
        onHide(isShutdown: boolean, userData: Object): void;
        /**
* 执行onattached。
* @param childEntity 子实体或子实体编号。
* @param userData 用户自定义数据。
*/
        onAttached(childEntity: IEntity, userData: Object): void;
        /**
* 执行ondetached。
* @param childEntity 子实体或子实体编号。
* @param userData 用户自定义数据。
*/
        onDetached(childEntity: IEntity, userData: Object): void;
        /**
* 执行onattachto。
* @param parentEntity 父实体或父实体编号。
* @param userData 用户自定义数据。
*/
        onAttachTo(parentEntity: IEntity, userData: Object): void;
        /**
* 执行ondetachfrom。
* @param parentEntity 父实体或父实体编号。
* @param userData 用户自定义数据。
*/
        onDetachFrom(parentEntity: IEntity, userData: Object): void;
        /**
* 执行onupdate。
* @param elapseSeconds 逻辑流逝秒数。
* @param realElapseSeconds 真实流逝秒数。
*/
        onUpdate(elapseSeconds: number, realElapseSeconds: number): void;
    }
}
declare module "src/entity/entity-status" {
    export const enum EntityStatus {
        /**
         * 未知状态。
         */
        Unknown = 0,
        /**
         * 即将初始化。
         */
        WillInit = 1,
        /**
         * 初始化完成。
         */
        Inited = 2,
        /**
         * 即将显示。
         */
        WillShow = 3,
        /**
         * 显示完成。
         */
        Showed = 4,
        /**
         * 即将隐藏。
         */
        WillHide = 5,
        /**
         * 隐藏完成。
         */
        Hidden = 6,
        /**
         * 即将回收。
         */
        WillRecycle = 7,
        /**
         * 回收完成。
         */
        Recycled = 8
    }
}
declare module "src/entity/interface/i-entity-diagnostics-snapshot" {
    import { EntityStatus } from "src/entity/entity-status";
    /**
     * 实体分组诊断信息。
     */
    export interface IEntityDiagnosticsGroupInfo {
        /**
         * 分组名称。
         */
        readonly name: string;
        /**
         * 当前已加载实体数量。
         */
        readonly entityCount: number;
        /**
         * 实例池自动释放间隔秒数。
         */
        readonly instanceAutoReleaseInterval: number;
        /**
         * 实例池容量。
         */
        readonly instanceCapacity: number;
        /**
         * 实例池对象过期秒数。
         */
        readonly instanceExpireTime: number;
        /**
         * 实例池优先级。
         */
        readonly instancePriority: number;
    }
    /**
     * 已加载实体诊断信息。
     */
    export interface IEntityDiagnosticsInfo {
        /**
         * 实体编号。
         */
        readonly entityId: number;
        /**
         * 实体资源名。
         */
        readonly assetName: string;
        /**
         * 实体所属 bundle 名称。
         */
        readonly bundleName: string;
        /**
         * 所属实体分组名称。
         */
        readonly groupName: string;
        /**
         * 实体生命周期状态。
         */
        readonly status: EntityStatus;
        /**
         * 父实体编号。
         */
        readonly parentEntityId: number | null;
        /**
         * 子实体编号列表。
         */
        readonly childEntityIds: number[];
    }
    /**
     * 实体模块诊断快照。
     */
    export interface IEntityDiagnosticsSnapshot {
        /**
         * 当前已加载实体数量。
         */
        readonly entityCount: number;
        /**
         * 当前实体分组数量。
         */
        readonly entityGroupCount: number;
        /**
         * 当前正在加载的实体数量。
         */
        readonly loadingEntityCount: number;
        /**
         * 当前等待加载完成后立即隐藏的实体数量。
         */
        readonly releaseOnLoadEntityCount: number;
        /**
         * 实体分组诊断列表。
         */
        readonly groups: IEntityDiagnosticsGroupInfo[];
        /**
         * 已加载实体诊断列表。
         */
        readonly entities: IEntityDiagnosticsInfo[];
        /**
         * 正在加载的实体编号列表。
         */
        readonly loadingEntityIds: number[];
        /**
         * 等待加载完成后立即隐藏的实体编号列表。
         */
        readonly releaseOnLoadEntityIds: number[];
    }
}
declare module "src/entity/event-args/hide-entity-complete-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    import { IEntityGroup } from "src/entity/interface/i-entity-group";
    export class HideEntityCompleteEventArgs extends FlFrameworkEventArgs {
        private _entityId;
        private _entityAssetName;
        private _entityGroup;
        private _userData;
        constructor();
        get entityId(): number;
        get entityAssetName(): string;
        get entityGroup(): IEntityGroup;
        get userData(): Object | null;
        /**
         * 创建隐藏实体完成事件。
         * @param entityId 实体编号。
         * @param entityAssetName 实体资源名称。
         * @param entityGroup 实体所属的实体组。
         * @param userData 用户自定义数据。
         * @returns 创建的隐藏实体完成事件。
         */
        static create(entityId: number, entityAssetName: string, entityGroup: IEntityGroup, userData?: Object | null): HideEntityCompleteEventArgs;
        clear(): void;
    }
}
declare module "src/entity/event-args/show-entity-dependency-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    export class ShowEntityDependencyAssetEventArgs extends FlFrameworkEventArgs {
        private _entityId;
        private _entityAssetName;
        private _entityGroupName;
        private _dependencyAssetName;
        private _loadedCount;
        private _totalCount;
        private _userData;
        constructor();
        get entityId(): number;
        get entityAssetName(): string;
        get entityGroupName(): string;
        get dependencyAssetName(): string;
        get loadedCount(): number;
        get totalCount(): number;
        get userData(): Object | null;
        /**
         * 创建显示实体时加载依赖资源事件。
         * @param entityId 实体编号。
         * @param entityAssetName 实体资源名称。
         * @param entityGroupName 实体组名称。
         * @param dependencyAssetName 被加载的依赖资源名称。
         * @param loadedCount 当前已加载依赖资源数量。
         * @param totalCount 总共加载依赖资源数量。
         * @param userData 用户自定义数据。
         * @returns 创建的显示实体时加载依赖资源事件。
         */
        static create(entityId: number, entityAssetName: string, entityGroupName: string, dependencyAssetName: string, loadedCount: number, totalCount: number, userData?: Object | null): ShowEntityDependencyAssetEventArgs;
        clear(): void;
    }
}
declare module "src/entity/event-args/show-entity-failure-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    export class ShowEntityFailureEventArgs extends FlFrameworkEventArgs {
        private _entityId;
        private _entityAssetName;
        private _entityGroupName;
        private _userData;
        private _errorMessage;
        constructor();
        get entityId(): number;
        get entityAssetName(): string;
        get entityGroupName(): string;
        get errorMessage(): string;
        get userData(): Object | null;
        /**
         * 创建显示实体失败事件。
         * @param entityId 实体编号。
         * @param entityAssetName 实体资源名称。
         * @param entityGroupName 实体所属的实体组名称。
         * @param errorMessage 错误信息。
         * @param userData 用户自定义数据。
         * @returns 创建的显示实体失败事件。
         */
        static create(entityId: number, entityAssetName: string, entityGroupName: string, errorMessage: string, userData?: Object | null): ShowEntityFailureEventArgs;
        clear(): void;
    }
}
declare module "src/entity/event-args/show-entity-success-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    import { IEntity } from "src/entity/interface/i-entity";
    export class ShowEntitySuccessEventArgs extends FlFrameworkEventArgs {
        private _entity;
        private _duration;
        private _userData;
        constructor();
        get entity(): IEntity;
        get duration(): number;
        get userData(): Object | null;
        /**
         * 创建显示实体成功事件。
         * @param entity 实体。
         * @param duration 显示耗时。
         * @param userData 用户自定义数据。
         * @returns 创建的显示实体成功事件。
         */
        static create(entity: IEntity, duration: number, userData?: Object | null): ShowEntitySuccessEventArgs;
        clear(): void;
    }
}
declare module "src/entity/event-args/show-entity-update-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    export class ShowEntityUpdateEventArgs extends FlFrameworkEventArgs {
        private _entityId;
        private _entityAssetName;
        private _entityGroupName;
        private _userData;
        private _progress;
        constructor();
        get entityId(): number;
        get progress(): number;
        get userData(): Object | null;
        get entityGroupName(): string;
        get entityAssetName(): string;
        /**
         * 创建显示实体进度更新事件。
         * @param entityId 实体编号。
         * @param entityAssetName 实体资源名称。
         * @param entityGroupName 实体所属的实体组名称。
         * @param progress 显示实体进度。
         * @param userData 用户自定义数据。
         * @returns 创建的显示实体进度更新事件。
         */
        static create(entityId: number, entityAssetName: string, entityGroupName: string, progress: number, userData?: Object | null): ShowEntityUpdateEventArgs;
        clear(): void;
    }
}
declare module "src/entity/interface/i-entity-helper" {
    import { IEntity } from "src/entity/interface/i-entity";
    import { IEntityGroup } from "src/entity/interface/i-entity-group";
    /**
     * 实体创建上下文。
     */
    export interface IEntityCreateContext {
        /**
         * 业务层实体资源键。
         */
        entityAssetName: string;
        /**
         * 资源所属 bundle 名称。
         */
        bundleName: string;
        /**
         * 预制体路径。
         */
        prefabPath: string;
    }
    /**
     * 实体资源定位配置。
     */
    export interface IEntityPrefabLoadConfig {
        /**
         * 资源所属 bundle 名称。
         */
        bundleName: string;
        /**
         * 预制体路径。
         */
        prefabPath: string;
    }
    /**
     * 实体辅助器接口。
     */
    export interface IEntityHelper {
        /**
         * 执行 instantiate 实体。
         * @param entityAsset 实体资源对象。
         * @returns 创建后的实例对象。
         */
        instantiateEntity(entityAsset: Object): Object;
        /**
         * 创建实体。
         * @param entityInstance 实体实例对象。
         * @param entityGroup 实体分组。
         * @param userData 用户自定义数据。
         * @param context 创建上下文，包含实体键与资源定位信息。
         * @returns 创建完成的实体对象。
         */
        createEntity(entityInstance: Object, entityGroup: IEntityGroup, userData: Object, context?: IEntityCreateContext): IEntity;
        /**
         * 执行 release 实体。
         * @param entityAsset 实体资源对象。
         * @param entityInstance 实体实例对象。
         */
        releaseEntity(entityAsset: Object, entityInstance: Object): void;
        /**
         * 根据业务资源键查询实体资源定位配置。
         * @param assetName 业务实体资源键。
         * @returns 资源定位配置；未实现或未命中时可返回空。
         */
        getConfigByAssetName?(assetName: string): IEntityPrefabLoadConfig | null;
    }
}
declare module "src/entity/interface/i-entity-module" {
    import { IFLAssetModule } from "src/asset/i-fl-asset-module";
    import { FLEventHandlerType } from "src/base/data-struct/type";
    import { IObjectPoolModule } from "src/object-pool/i-object-pool-module";
    import { HideEntityCompleteEventArgs } from "src/entity/event-args/hide-entity-complete-event-args";
    import { ShowEntityDependencyAssetEventArgs } from "src/entity/event-args/show-entity-dependency-event-args";
    import { ShowEntityFailureEventArgs } from "src/entity/event-args/show-entity-failure-event-args";
    import { ShowEntitySuccessEventArgs } from "src/entity/event-args/show-entity-success-event-args";
    import { ShowEntityUpdateEventArgs } from "src/entity/event-args/show-entity-update-event-args";
    import { IEntity } from "src/entity/interface/i-entity";
    import { IEntityDiagnosticsSnapshot } from "src/entity/interface/i-entity-diagnostics-snapshot";
    import { IEntityGroup } from "src/entity/interface/i-entity-group";
    import { IEntityGroupHelper } from "src/entity/interface/i-entity-group-helper";
    import { IEntityHelper } from "src/entity/interface/i-entity-helper";
    /**
     * 实体模块接口。
     */
    export interface IEntityModule {
        /**
         * 获取当前实体数量。
         * @returns 已加载实体数量。
         */
        get entityCount(): number;
        /**
         * 获取当前实体组数量。
         * @returns 已创建实体组数量。
         */
        get entityGroupCount(): number;
        /** 显示实体成功事件。 */
        showEntitySuccess: FLEventHandlerType<ShowEntitySuccessEventArgs>;
        /** 显示实体失败事件。 */
        showEntityFailure: FLEventHandlerType<ShowEntityFailureEventArgs>;
        /** 显示实体进度更新事件。 */
        showEntityUpdate: FLEventHandlerType<ShowEntityUpdateEventArgs>;
        /** 显示实体依赖资源加载事件。 */
        showEntityDependencyAsset: FLEventHandlerType<ShowEntityDependencyAssetEventArgs>;
        /** 隐藏实体完成事件。 */
        hideEntityComplete: FLEventHandlerType<HideEntityCompleteEventArgs>;
        /**
         * 设置对象池模块。
         * @param objectPoolManager 对象池模块实例。
         */
        setObjectPoolManager(objectPoolManager: IObjectPoolModule): void;
        /**
         * 设置对象池模块（与 `UIModule.setObjectPoolModule` 命名对齐的语义别名）。
         * @param objectPoolManager 对象池模块实例。
         */
        setObjectPoolModule(objectPoolManager: IObjectPoolModule): void;
        /**
         * 设置资源模块。
         * @param assetManager 资源模块实例。
         */
        setFLAssetManager(assetManager: IFLAssetModule): void;
        /**
         * 设置资源模块（与 `UIModule.setAssetModule` / `AudioModule.setAssetModule` 命名对齐的语义别名）。
         * @param assetManager 资源模块实例。
         */
        setAssetModule(assetManager: IFLAssetModule): void;
        /**
         * 设置实体辅助器。
         * @param entityHelper 实体辅助器实例。
         */
        setEntityHelper(entityHelper: IEntityHelper): void;
        /**
         * 检查实体组是否存在。
         * @param entityGroupName 实体组名称。
         * @returns 是否存在。
         */
        hasEntityGroup(entityGroupName: string): boolean;
        /**
         * 获取实体组。
         * @param entityGroupName 实体组名称。
         * @returns 实体组实例，不存在时返回 `null`。
         */
        getEntityGroup(entityGroupName: string): IEntityGroup | null;
        /**
         * 获取全部实体组。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 实体组列表。
         */
        getAllEntityGroups(outList?: IEntityGroup[]): IEntityGroup[];
        /**
         * 新增实体组。
         * @param entityGroupName 实体组名称。
         * @param instanceAutoReleaseInterval 实例自动释放间隔秒数。
         * @param instanceCapacity 实例池容量。
         * @param instanceExpireTime 实例过期时间秒数。
         * @param instancePriority 实例池优先级。
         * @param entityGroupHelper 实体组辅助器实例。
         * @returns 是否新增成功。
         */
        addEntityGroup(entityGroupName: string, instanceAutoReleaseInterval: number, instanceCapacity: number, instanceExpireTime: number, instancePriority: number, entityGroupHelper: IEntityGroupHelper): boolean;
        /**
         * 按编号检查实体是否存在。
         * @param entityId 实体编号。
         * @returns 是否存在。
         */
        hasEntity(entityId: number): boolean;
        /**
         * 按资源名检查实体是否存在。
         * @param entityAssetName 实体资源名称。
         * @returns 是否存在。
         */
        hasEntity(entityAssetName: string): boolean;
        /**
         * 按编号获取实体。
         * @param entityId 实体编号。
         * @returns 实体实例，不存在时返回 `null`。
         */
        getEntity(entityId: number): IEntity | null;
        /**
         * 按资源名获取实体。
         * @param entityAssetName 实体资源名称。
         * @returns 实体实例，不存在时返回 `null`。
         */
        getEntity(entityAssetName: string): IEntity | null;
        /**
         * 获取指定资源名对应的全部实体。
         * @param entityAssetName 实体资源名称。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 实体列表。
         */
        getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[];
        /**
         * 获取全部已加载实体。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 实体列表。
         */
        getAllLoadedEntities(outList?: IEntity[]): IEntity[];
        /**
         * 获取全部正在加载的实体编号。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 实体编号列表。
         */
        getAllLoadingEntityIds(outList?: number[]): number[];
        /**
         * 导出当前实体模块诊断快照。
         * @returns 实体模块运行态诊断数据。
         */
        dumpDiagnosticsSnapshot(): IEntityDiagnosticsSnapshot;
        /**
         * 检查实体是否正在加载。
         * @param entityId 实体编号。
         * @returns 是否正在加载。
         */
        isLoadingEntity(entityId: number): boolean;
        /**
         * 检查实体实例是否有效。
         * @param entity 实体实例。
         * @returns 是否有效。
         */
        isValidEntity(entity: IEntity): boolean;
        /**
         * 显示实体。
         * @param entityId 实体编号。
         * @param entityAssetName 实体资源名称。
         * @param entityGroupName 实体组名称。
         * @param priority 优先级。
         * @param userData 透传业务数据。
         */
        showEntity(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): void;
        /**
         * 异步显示实体。
         * @param entityId 实体编号。
         * @param entityAssetName 实体资源名称。
         * @param entityGroupName 实体组名称。
         * @param priority 优先级。
         * @param userData 透传业务数据。
         * @returns 实体显示成功后的实体实例。
         */
        showEntityAsync(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): Promise<IEntity>;
        /**
         * 按编号隐藏实体。
         * @param entityId 实体编号。
         * @param userData 透传业务数据。
         */
        hideEntity(entityId: number, userData?: Object): void;
        /**
         * 按实例隐藏实体。
         * @param entity 实体实例。
         * @param userData 透传业务数据。
         */
        hideEntity(entity: IEntity, userData?: Object): void;
        /**
         * 隐藏全部已加载实体。
         * @param userData 透传业务数据。
         */
        hideAllLoadedEntities(userData?: Object): void;
        /**
         * 获取父实体。
         * @param entityId 子实体编号。
         * @returns 父实体实例，无父实体时返回 `null`。
         */
        getParentEntity(entityId: number): IEntity | null;
        /**
         * 获取父实体。
         * @param childEntity 子实体实例。
         * @returns 父实体实例，无父实体时返回 `null`。
         */
        getParentEntity(childEntity: IEntity): IEntity | null;
        /**
         * 获取子实体数量。
         * @param parentEntityId 父实体编号。
         * @returns 子实体数量。
         */
        getChildEntityCount(parentEntityId: number): number;
        /**
         * 获取一个子实体。
         * @param parentEntity 父实体编号。
         * @returns 子实体实例，无子实体时返回 `null`。
         */
        getChildEntity(parentEntity: number): IEntity | null;
        /**
         * 获取一个子实体。
         * @param parentEntity 父实体实例。
         * @returns 子实体实例，无子实体时返回 `null`。
         */
        getChildEntity(parentEntity: IEntity): IEntity | null;
        /**
         * 获取全部子实体。
         * @param parentEntity 父实体编号。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 子实体列表。
         */
        getChildEntities(parentEntity: number, outList?: IEntity[]): IEntity[];
        /**
         * 获取全部子实体。
         * @param parentEntity 父实体实例。
         * @param outList 可选输出列表，传入后会被复用。
         * @returns 子实体列表。
         */
        getChildEntities(parentEntity: IEntity, outList?: IEntity[]): IEntity[];
        /**
         * 挂接实体到父实体。
         * @param childEntity 子实体或子实体编号。
         * @param parentEntity 父实体或父实体编号。
         * @param userData 透传业务数据。
         */
        attachEntity(childEntity: number | IEntity, parentEntity: number | IEntity, userData?: Object): void;
        /**
         * 将实体从父实体分离。
         * @param childEntity 子实体或子实体编号。
         * @param userData 透传业务数据。
         */
        detachEntity(childEntity: number | IEntity, userData?: Object): void;
        /**
         * 分离指定父实体的全部子实体。
         * @param parentEntity 父实体或父实体编号。
         * @param userData 透传业务数据。
         */
        detachChildEntities(parentEntity: number | IEntity, userData?: Object): void;
    }
}
declare module "src/entity/entity-instance-object" {
    import { IAssetScope } from "src/asset/interface/i-asset-scope";
    import { FLObjectBase } from "src/object-pool/index";
    import { IEntityHelper } from "src/entity/interface/i-entity-helper";
    export class EntityInstanceObject extends FLObjectBase {
        private _entityAsset;
        private _entityHelper;
        private _instanceScope;
        constructor();
        static create(name: string, entityAsset: Object, entityInstance: Object, entityHelper: IEntityHelper, instanceScope?: IAssetScope | null): EntityInstanceObject;
        release(isShutdowns: boolean): void;
        clear(): void;
    }
}
declare module "src/entity/entity-group" {
    import { IObjectPoolModule } from "src/object-pool/i-object-pool-module";
    import { EntityInstanceObject } from "src/entity/entity-instance-object";
    import { IEntity } from "src/entity/interface/i-entity";
    import { IEntityGroup } from "src/entity/interface/i-entity-group";
    import { IEntityGroupHelper } from "src/entity/interface/i-entity-group-helper";
    export class EntityGroup implements IEntityGroup {
        private readonly _name;
        private readonly _entityGroupHelper;
        private readonly _instancePool;
        private readonly _entityList;
        private readonly _entityNodeByIdMap;
        private _cachedNode;
        constructor(groupName: string, instanceAutoReleaseInterval: number, instanceCapacity: number, instanceExpireTime: number, instancePriority: number, entityGroupHelper: IEntityGroupHelper, objectPoolManager: IObjectPoolModule);
        /**
         * 获取实体组名称。
        */
        get name(): string;
        /**
         * 获取实体组中实体数量。
        */
        get entityCount(): number;
        /**
         * 获取或设置实体组实例对象池自动释放可释放对象的间隔秒数。
        */
        get instanceAutoReleaseInterval(): number;
        set instanceAutoReleaseInterval(value: number);
        /**
         * 获取或设置实体组实例对象池的容量。
        */
        get instanceCapacity(): number;
        set instanceCapacity(value: number);
        /**
         * 获取或设置实体组实例对象池对象过期秒数。
        */
        get instanceExpireTime(): number;
        set instanceExpireTime(value: number);
        /**
         * 获取或设置实体组实例对象池的优先级。
        */
        get instancePriority(): number;
        set instancePriority(value: number);
        get helper(): IEntityGroupHelper;
        /**
         * 实体组更新。
         * @param elapseSeconds 逻辑流逝秒数。
         * @param realElapseSeconds 真实流逝秒数。
        */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        hasEntity(entityId: number): boolean;
        hasEntity(entityAssetName: string): boolean;
        getEntity(entityId: number): IEntity | null;
        getEntity(entityAssetName: string): IEntity | null;
        getEntities(entityId: number, outList?: IEntity[]): IEntity[];
        getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[];
        getAllEntities(outList?: IEntity[]): IEntity[];
        /**
         * 往实体组增加实体。
         * @param entity 实体。
        */
        addEntity(entity: IEntity): void;
        /**
         * 从实体组移除实体。
         * @param entity 实体。
        */
        removeEntity(entity: IEntity): void;
        /**
         * 注册实体实例对象。
         * @param obj 实体实例对象。
         * @param spawned 实体实例对象是否已被获取。
        */
        registerEntityInstanceObject(obj: EntityInstanceObject, spawned: boolean): void;
        /**
         * 获取实体实例对象。
         * @param name 实体实例对象名称。
         * @returns 实体实例对象。
        */
        spawnEntityInstanceObject(name: string): EntityInstanceObject | null;
        unspawnEntity(entity: IEntity): void;
        releaseEntityInstanceObject(entityInstance: Object): void;
        setEntityInstanceLocked(entityInstance: Object, locked: boolean): void;
        setEntityInstancePriority(entityInstance: Object, priority: number): void;
    }
}
declare module "src/entity/entity-info" {
    import { IReference } from "src/base/index";
    import { EntityStatus } from "src/entity/entity-status";
    import { IEntity } from "src/entity/interface/i-entity";
    export class EntityInfo implements IReference {
        private _entity;
        private _status;
        private _parentEntity;
        private _childEntities;
        constructor(entity?: IEntity);
        get entity(): IEntity;
        get status(): EntityStatus;
        set status(value: EntityStatus);
        get parentEntity(): IEntity | null;
        set parentEntity(value: IEntity | null);
        get childEntityCount(): number;
        static create(entity: IEntity): EntityInfo;
        clear(): void;
        getChildEntity(): IEntity | null;
        getChildEntities(outList?: IEntity[]): IEntity[];
        addChildEntity(childEntity: IEntity): void;
        removeChildEntity(childEntity: IEntity): void;
    }
}
declare module "src/entity/show-entity-info" {
    import { IReference } from "src/base/index";
    import { IEntityPrefabLoadConfig } from "src/entity/interface/i-entity-helper";
    import { EntityGroup } from "src/entity/entity-group";
    /**
     * 实体显示请求上下文。
     */
    export class ShowEntityInfo implements IReference {
        private _serialId;
        private _entityId;
        private _entityGroup;
        private _userData;
        private _entityAssetName;
        private _prefabLoadConfig;
        constructor();
        /**
         * 获取加载流水号。
         */
        get serialId(): number;
        /**
         * 获取实体编号。
         */
        get entityId(): number;
        /**
         * 获取目标实体分组。
         */
        get entityGroup(): EntityGroup;
        /**
         * 获取用户数据。
         */
        get userData(): Object | null;
        /**
         * 获取业务实体资源名。
         */
        get entityAssetName(): string;
        /**
         * 获取资源加载配置。
         */
        get prefabLoadConfig(): IEntityPrefabLoadConfig | null;
        /**
         * 创建显示实体信息。
         * @param serialId 实体加载流水号。
         * @param entityId 实体编号。
         * @param entityGroup 实体分组。
         * @param userData 用户数据。
         * @param entityAssetName 业务实体资源名。
         * @param prefabLoadConfig 资源加载配置。
         * @returns 显示实体信息对象。
         */
        static create(serialId: number, entityId: number, entityGroup: EntityGroup, userData?: Object | null, entityAssetName?: string, prefabLoadConfig?: IEntityPrefabLoadConfig | null): ShowEntityInfo;
        /**
         * 清理引用数据。
         */
        clear(): void;
    }
}
declare module "src/entity/entity-module" {
    import { IFLAssetModule } from "src/asset/i-fl-asset-module";
    import { FLEventHandlerType } from "src/base/data-struct/type";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { IObjectPoolModule } from "src/object-pool/i-object-pool-module";
    import { EntityGroup } from "src/entity/entity-group";
    import { EntityInfo } from "src/entity/entity-info";
    import { HideEntityCompleteEventArgs } from "src/entity/event-args/hide-entity-complete-event-args";
    import { ShowEntityDependencyAssetEventArgs } from "src/entity/event-args/show-entity-dependency-event-args";
    import { ShowEntityFailureEventArgs } from "src/entity/event-args/show-entity-failure-event-args";
    import { ShowEntitySuccessEventArgs } from "src/entity/event-args/show-entity-success-event-args";
    import { ShowEntityUpdateEventArgs } from "src/entity/event-args/show-entity-update-event-args";
    import { IEntity } from "src/entity/interface/i-entity";
    import { IEntityDiagnosticsSnapshot } from "src/entity/interface/i-entity-diagnostics-snapshot";
    import { IEntityGroup } from "src/entity/interface/i-entity-group";
    import { IEntityGroupHelper } from "src/entity/interface/i-entity-group-helper";
    import { IEntityHelper, IEntityPrefabLoadConfig } from "src/entity/interface/i-entity-helper";
    import { IEntityModule } from "src/entity/interface/i-entity-module";
    export class EntityModule extends FLFrameworkModule implements IEntityModule {
        private readonly _entityInfoMap;
        private readonly _entityGroupMap;
        private readonly _entityGroupList;
        private readonly _entityBeingLoadedMap;
        private readonly _entityToReleaseOnLoadSet;
        private readonly _entitySessionScopeMap;
        private readonly _showEntityAsyncPendingMap;
        private readonly _recycleQueue;
        private _objectPoolManager;
        private _assetManager;
        private _entityHelper;
        private _serialId;
        private _isShutdown;
        private _showEntitySuccessEventHandler;
        private _showEntityFailureEventHandler;
        private _showEntityUpdateEventHandler;
        private _showEntityDependencyAssetEventHandler;
        private _hideEntityCompleteEventHandler;
        constructor();
        get diagnosticModuleId(): string;
        init(): void;
        get entityCount(): number;
        get entityGroupCount(): number;
        showEntitySuccess: FLEventHandlerType<ShowEntitySuccessEventArgs>;
        showEntityFailure: FLEventHandlerType<ShowEntityFailureEventArgs>;
        showEntityUpdate: FLEventHandlerType<ShowEntityUpdateEventArgs>;
        showEntityDependencyAsset: FLEventHandlerType<ShowEntityDependencyAssetEventArgs>;
        hideEntityComplete: FLEventHandlerType<HideEntityCompleteEventArgs>;
        /**
         * 实体管理器轮询。
         * @param elapseSeconds 逻辑流逝时间，以秒为单位。
         * @param realElapseSec 真实流逝时间，以秒为单位。
        */
        update(elapseSeconds: number, realElapseSec: number): void;
        /**
         * 销毁实体管理器。
        */
        destroy(): void;
        /**
         * 设置对象池管理器。
         * @param objectPoolManager 对象池管理器。
        */
        setObjectPoolManager(objectPoolManager: IObjectPoolModule): void;
        setObjectPoolModule(objectPoolManager: IObjectPoolModule): void;
        setFLAssetManager(assetManager: IFLAssetModule): void;
        setAssetModule(assetManager: IFLAssetModule): void;
        setEntityHelper(entityHelper: IEntityHelper): void;
        hasEntityGroup(entityGroupName: string): boolean;
        getEntityGroup(entityGroupName: string): IEntityGroup | null;
        getAllEntityGroups(outList?: IEntityGroup[]): IEntityGroup[];
        addEntityGroup(entityGroupName: string, instanceAutoReleaseInterval: number, instanceCapacity: number, instanceExpireTime: number, instancePriority: number, entityGroupHelper: IEntityGroupHelper): boolean;
        hasEntity(entityId: number): boolean;
        hasEntity(entityAssetName: string): boolean;
        getEntity(entityId: number): IEntity | null;
        getEntity(entityAssetName: string): IEntity | null;
        getEntities(entityAssetName: string, outList?: IEntity[]): IEntity[];
        getAllLoadedEntities(outList?: IEntity[]): IEntity[];
        getAllLoadingEntityIds(outList?: number[]): number[];
        dumpDiagnosticsSnapshot(): IEntityDiagnosticsSnapshot;
        isLoadingEntity(entityId: number): boolean;
        isValidEntity(entity: IEntity): boolean;
        showEntity(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): void;
        showEntityAsync(entityId: number, entityAssetName: string, entityGroupName: string, priority?: number, userData?: Object): Promise<IEntity>;
        hideEntity(entityId: number, userData?: Object): void;
        hideEntity(entity: IEntity, userData?: Object): void;
        hideAllLoadedEntities(userData?: Object): void;
        hideAllLoadingEntities(): void;
        getParentEntity(entityId: number): IEntity | null;
        getParentEntity(childEntity: IEntity): IEntity | null;
        getChildEntityCount(parentEntityId: number): number;
        getChildEntity(parentEntity: number): IEntity | null;
        getChildEntity(parentEntity: IEntity): IEntity | null;
        getChildEntities(parentEntity: number, outList?: IEntity[]): IEntity[];
        getChildEntities(parentEntity: IEntity, outList?: IEntity[]): IEntity[];
        attachEntity(childEntity: number | IEntity, parentEntity: number | IEntity, userData?: Object): void;
        detachEntity(childEntity: number | IEntity, userData?: Object): void;
        detachChildEntities(parentEntity: number | IEntity, userData?: Object): void;
        private getEntityInfo;
        internalShowEntity(entityId: number, entityAssetName: string, entityGroup: EntityGroup, entityInstance: Object, isNewInstance: boolean, duration: number, userData: Object | null, prefabLoadConfig?: IEntityPrefabLoadConfig | null): void;
        private rollbackFailedEntityOpen;
        internalHideEntity(entityInfo: EntityInfo, userData?: Object): void;
        /**
         * 加载资源成功
         * @param assetName
         * @param asset
         * @param duration
         * @param userData
         * @returns
        */
        loadAssetSuccessCallback(assetName: string, asset: Object, duration: number, userData: Object): void;
        loadAssetFailureCallback(assetName: string, status: number, errorMsg: string, userData: Object): void;
        loadAssetUpdateCallback(assetName: string, progress: number, userData: Object): void;
        loadAssetDependencyAssetCallback(assetName: string, dependencyAssetName: string, loadedCount: number, totalCount: number, userData: Object): void;
        private drainRecycleQueue;
        private buildEntityCreateContext;
        private createEntityAssetCacheName;
        private resolveShowEntityAsyncPending;
        private rejectShowEntityAsyncPending;
        private rejectAllShowEntityAsyncPending;
        private createAssetScopeSafely;
        private retainLoadedAssetSafely;
        private disposeAssetScopeSafely;
        private disposeEntitySessionScope;
        private releaseAssetHandleSafely;
        private traceEntityEvent;
    }
}
declare module "src/entity/event-args/index" {
    export * from "src/entity/event-args/hide-entity-complete-event-args";
    export * from "src/entity/event-args/show-entity-dependency-event-args";
    export * from "src/entity/event-args/show-entity-failure-event-args";
    export * from "src/entity/event-args/show-entity-success-event-args";
    export * from "src/entity/event-args/show-entity-update-event-args";
}
declare module "src/entity/index" {
    export * from "src/entity/interface/i-entity";
    export * from "src/entity/interface/i-entity-diagnostics-snapshot";
    export * from "src/entity/interface/i-entity-module";
    export * from "src/entity/interface/i-entity-group";
    export * from "src/entity/interface/i-entity-group-helper";
    export * from "src/entity/interface/i-entity-helper";
    export * from "src/entity/entity-group";
    export * from "src/entity/entity-info";
    export * from "src/entity/entity-instance-object";
    export * from "src/entity/entity-status";
    export * from "src/entity/entity-module";
    export * as event from "src/entity/event-args/index";
}
declare module "src/procedure/i-procedure-diagnostics-snapshot" {
    /**
     * 流程状态诊断信息。
     */
    export interface IProcedureDiagnosticsStateInfo {
        /** 流程类名。 */
        readonly name: string;
        /** 是否为当前正在运行的流程。 */
        readonly current: boolean;
    }
    /**
     * 流程模块诊断快照。
     */
    export interface IProcedureDiagnosticsSnapshot {
        /** 流程模块是否已经初始化状态机。 */
        readonly initialized: boolean;
        /** 流程状态机是否已经启动。 */
        readonly running: boolean;
        /** 已注册流程数量。 */
        readonly procedureCount: number;
        /** 当前流程类名。 */
        readonly currentProcedureName: string | null;
        /** 当前流程停留时间，单位秒。 */
        readonly currentProcedureStayTime: number;
        /** 已注册流程列表。 */
        readonly procedures: IProcedureDiagnosticsStateInfo[];
    }
}
declare module "src/procedure/i-procedure-module" {
    import { Constructor } from "src/base/data-struct/type";
    import { IFsmModule } from "src/fsm/i-fsm-module";
    import { IProcedureDiagnosticsSnapshot } from "src/procedure/i-procedure-diagnostics-snapshot";
    import { ProcedureBase } from "src/procedure/procedure-base";
    /**
     * 流程模块接口。
     */
    export interface IProcedureModule {
        /**
         * 获取当前流程实例。
         * @returns 当前正在运行的流程对象。
         */
        get currentProcedure(): ProcedureBase;
        /**
         * 获取当前流程持续时间。
         * @returns 当前流程已持续的时间。
         */
        get currentProcedureStayTime(): number;
        /**
         * 初始化流程模块。
         * @param fsmManager 状态机模块实例。
         * @param procedures 流程实例列表。
         */
        initialize(fsmManager: IFsmModule, ...procedures: ProcedureBase[]): void;
        /**
         * 启动指定流程。
         * @param procedureType 流程类型。
         */
        startProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): void;
        /**
         * 检查是否存在指定流程。
         * @param procedureType 流程类型。
         * @returns 是否存在。
         */
        hasProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): boolean;
        /**
         * 获取指定流程实例。
         * @param procedureType 流程类型。
         * @returns 流程实例，不存在时返回 `null`。
         */
        getProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): ProcedureBase | null;
        /**
         * 导出当前流程模块诊断快照。
         * @returns 流程模块诊断快照。
         */
        dumpDiagnosticsSnapshot(): IProcedureDiagnosticsSnapshot;
    }
}
declare module "src/procedure/procedure-base" {
    import { FsmState } from "src/fsm/fsm-state";
    import { IFsm } from "src/fsm/i-fsm";
    import { IProcedureModule } from "src/procedure/i-procedure-module";
    export type ProcedureOwner = IFsm<IProcedureModule>;
    /**
     * 流程状态基类。
     */
    export abstract class ProcedureBase extends FsmState<IProcedureModule> {
        /**
         * 初始化流程。
         * @param procedureOwner 流程所属的状态机。
         */
        onInit(procedureOwner: ProcedureOwner): void;
        /**
         * 进入流程。
         * @param procedureOwner 流程所属的状态机。
         */
        onEnter(procedureOwner: ProcedureOwner): void;
        /**
         * 离开流程。
         * @param procedureOwner 流程所属的状态机。
         * @param isShutdown 是否因关闭流程系统而退出。
         */
        onExit(procedureOwner: ProcedureOwner, isShutdown: boolean): void;
        /**
         * 更新流程。
         * @param procedureOwner 流程所属的状态机。
         * @param elapseSeconds 逻辑流逝时间，单位秒。
         * @param realElapseSeconds 真实流逝时间，单位秒。
         */
        onUpdate(procedureOwner: ProcedureOwner, elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 销毁流程。
         * @param procedureOwner 流程所属的状态机。
         */
        onDestroy(procedureOwner: ProcedureOwner): void;
    }
}
declare module "src/procedure/procedure-module" {
    import { Constructor } from "src/base/data-struct/type";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { IFsmModule } from "src/fsm/i-fsm-module";
    import { IProcedureDiagnosticsSnapshot } from "src/procedure/i-procedure-diagnostics-snapshot";
    import { IProcedureModule } from "src/procedure/i-procedure-module";
    import { ProcedureBase } from "src/procedure/procedure-base";
    /**
     * 流程模块实现。
     */
    export class ProcedureModule extends FLFrameworkModule implements IProcedureModule {
        private _fsmManager;
        private _procedureFsm;
        constructor();
        /**
         * 获取流程模块优先级。
         * 优先级较高的模块会更早轮询，并且在关闭时更晚销毁。
         */
        get priority(): number;
        get diagnosticModuleId(): string;
        /**
         * 获取当前流程。
         */
        get currentProcedure(): ProcedureBase;
        /**
         * 获取当前流程已持续的时间。
         */
        get currentProcedureStayTime(): number;
        /**
         * 启动指定流程。
         * @param procedureType 流程类型。
         */
        startProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): void;
        /**
         * 检查是否存在指定流程。
         * @param procedureType 流程类型。
         * @returns 是否存在。
         */
        hasProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): boolean;
        /**
         * 获取指定流程实例。
         * @param procedureType 流程类型。
         * @returns 流程实例，不存在时返回 `null`。
         */
        getProcedure<T extends ProcedureBase>(procedureType: Constructor<T>): ProcedureBase | null;
        /**
         * 导出当前流程模块诊断快照。
         * 该方法只读取状态，不会触发流程初始化或状态切换。
         */
        dumpDiagnosticsSnapshot(): IProcedureDiagnosticsSnapshot;
        update(elapseSeconds: number, realElapseSec: number): void;
        destroy(): void;
        /**
         * 初始化流程模块。
         * @param fsmManager 状态机模块。
         * @param procedures 流程实例列表。
         */
        initialize(fsmManager: IFsmModule, ...procedures: ProcedureBase[]): void;
        /**
         * 确保流程系统已初始化。
         */
        private ensureInitialized;
        /**
         * 确保流程系统已经启动。
         */
        private ensureRunning;
        /**
         * 校验流程列表。
         * @param procedures 流程实例列表。
         */
        private validateProcedures;
    }
}
declare module "src/procedure/index" {
    export * from "src/procedure/procedure-base";
    export * from "src/procedure/procedure-module";
    export * from "src/procedure/i-procedure-module";
    export * from "src/procedure/i-procedure-diagnostics-snapshot";
}
declare module "src/http/http-enum" {
    export enum HttpCodeEnum {
        SUCCESS = 0,
        StatusError = 201,
        /**
         * 响应或网络传输异常。
         */
        ResponseError = 301,
        /**
         * 响应异常（保留历史拼写兼容）。
         * @deprecated 请改用 `HttpCodeEnum.ResponseError`。
         */
        ResopnseError = 301,
        TimeOutError = 302,
        AbortError = 303
    }
    export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
    export type HttpRequestHeaders = Record<string, string>;
    export type HttpResponseType = 'json' | 'text' | 'arraybuffer' | 'blob' | 'document';
    export type HttpRequestData = any;
}
declare module "src/http/http-base-result" {
    import { IReference } from "src/base/reference-pool/i-reference";
    import { HttpCodeEnum } from "src/http/http-enum";
    export class HttpBaseResult implements IReference {
        status: HttpCodeEnum;
        httpStatus?: number;
        statusText: string;
        data: any;
        headers: Record<string, string>;
        expire?: number;
        static create(status: HttpCodeEnum, statusText: string, data?: any, httpStatus?: number): HttpBaseResult;
        clear(): void;
    }
}
declare module "src/http/i-http-transport-backend" {
    import { HttpCodeEnum, HttpMethod, HttpRequestHeaders, HttpResponseType } from "src/http/http-enum";
    /**
     * HTTP 传输层请求描述。
     */
    export interface HttpTransportRequest {
        /** 请求目标 URL。 */
        url: string;
        /** HTTP 请求方法。 */
        method: HttpMethod;
        /** 期望响应数据类型。 */
        responseType: HttpResponseType;
        /** 原始或序列化前的请求参数/负载。 */
        body?: any;
        /** 请求头集合。 */
        headers: HttpRequestHeaders;
        /** 超时时间（毫秒），`0` 表示不限制。 */
        timeoutMs: number;
    }
    /**
     * HTTP 传输层响应描述。
     */
    export interface HttpTransportResponse {
        /** 框架归一化状态码（如 `HttpCodeEnum.SUCCESS`）。 */
        status: HttpCodeEnum;
        /** 原始 HTTP 状态码（如 200、404、500；网络错误时可为 0）。 */
        httpStatus?: number;
        /** 状态描述文本。 */
        statusText: string;
        /** 响应头键值表。 */
        headers: Record<string, string>;
        /** 已按 `responseType` 解析后的响应数据。 */
        data: any;
    }
    /**
     * HTTP 传输执行句柄，支持取消在途请求。
     */
    export interface HttpTransportExecution {
        /** 响应结果 Promise。 */
        promise: Promise<HttpTransportResponse>;
        /** 可选取消回调，在 `HttpModule.destroy()` 时调用以中断底层传输。 */
        abort?: () => void;
    }
    /**
     * 跨引擎 HTTP 传输后端契约。
     * Web / Cocos 默认使用 `XhrHttpTransportBackend`；
     * 微信/抖音小游戏（`wx.request` / `tt.request`）与 GodotJS / 原生宿主可通过 `HttpModule.setTransportBackend` 注入。
     */
    export interface IHttpTransportBackend {
        /**
         * 发送单次 HTTP 请求。
         * @param request 归一化后的请求描述。
         * @returns 包含响应 Promise 与可选取消钩子的执行对象，或直接返回响应 Promise。
         */
        send(request: HttpTransportRequest): HttpTransportExecution | Promise<HttpTransportResponse>;
    }
}
declare module "src/http/i-http-module" {
    import { HttpBaseResult } from "src/http/http-base-result";
    import { HttpMethod, HttpRequestHeaders, HttpResponseType } from "src/http/http-enum";
    import { IHttpTransportBackend } from "src/http/i-http-transport-backend";
    /**
     * HTTP 模块接口，统一管理请求并支持去重、缓存、跨引擎传输后端与完整结果查询。
     */
    export interface IHttpModule {
        /**
         * 每个服务端允许的最大并发连接数。
         */
        maxConnectionPerServer: number;
        /**
         * 注入自定义 HTTP 传输后端（例如 `wx.request`、`tt.request` 或 GodotJS HTTP 桥接）。
         * 传入 `null` 时回退到默认的 `XhrHttpTransportBackend`。
         * @param backend 自定义传输后端实例或 `null`。
         */
        setTransportBackend(backend: IHttpTransportBackend | null): void;
        /**
         * 获取当前生效的 HTTP 传输后端实例。
         * @returns 当前传输后端。
         */
        getTransportBackend(): IHttpTransportBackend;
        /**
         * 发起 HTTP 请求并返回完整结果对象。
         * @param url 请求地址。
         * @param method 请求方法。
         * @param responseType 响应数据类型。
         * @param params 请求参数或请求体。
         * @param headers 自定义请求头。
         * @param timeout 超时时间，单位为毫秒。
         * @param dedupe 是否对同键请求进行复用。
         * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
         * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
         * @returns 完整的 HTTP 结果对象，使用完毕后需调用 `ReferencePool.release` 释放。
         */
        requestResult(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult>;
        /**
         * 发起 HTTP 请求并在成功时返回响应数据，失败时返回 `null`。
         * @param url 请求地址。
         * @param method 请求方法。
         * @param responseType 响应数据类型。
         * @param params 请求参数或请求体。
         * @param headers 自定义请求头。
         * @param timeout 超时时间，单位为毫秒。
         * @param dedupe 是否对同键请求进行复用。
         * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
         * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
         * @returns 请求成功时返回响应数据，失败时返回 `null`。
         */
        request<T = any>(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string): Promise<T | null>;
        /**
         * 执行 GET 请求并返回完整结果对象。
         * @param url 请求地址。
         * @param responseType 响应数据类型。
         * @param headers 自定义请求头。
         * @param timeout 超时时间，单位为毫秒。
         * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
         * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
         * @returns 完整的 HTTP 结果对象，使用完毕后需调用 `ReferencePool.release` 释放。
         */
        getResult(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult>;
        /**
         * 执行 GET 请求并在成功时返回响应数据，失败时返回 `null`。
         * @param url 请求地址。
         * @param responseType 响应数据类型。
         * @param headers 自定义请求头。
         * @param timeout 超时时间，单位为毫秒。
         * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
         * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
         * @returns 请求成功时返回响应数据，失败时返回 `null`。
         */
        get<T = any>(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<T | null>;
        /**
         * 执行 POST 请求并返回完整结果对象。
         * @param url 请求地址。
         * @param responseType 响应数据类型。
         * @param params 请求体数据。
         * @param headers 自定义请求头。
         * @param timeout 超时时间，单位为毫秒。
         * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
         * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
         * @returns 完整的 HTTP 结果对象，使用完毕后需调用 `ReferencePool.release` 释放。
         */
        postResult(url: string, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult>;
        /**
         * 执行 POST 请求并在成功时返回响应数据，失败时返回 `null`。
         * @param url 请求地址。
         * @param responseType 响应数据类型。
         * @param params 请求体数据。
         * @param headers 自定义请求头。
         * @param timeout 超时时间，单位为毫秒。
         * @param cache 是否启用缓存，传入数字时表示缓存毫秒数。
         * @param cacheKey 自定义缓存键，用于覆盖默认键生成规则。
         * @returns 请求成功时返回响应数据，失败时返回 `null`。
         */
        post<T = any>(url: string, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<T | null>;
        /**
         * 移除指定缓存键的缓存数据。
         * @param key 缓存键。
         */
        removeCache(key: string): void;
        /**
         * 清空所有 HTTP 响应缓存。
         */
        clearCache(): void;
    }
}
declare module "src/http/xhr-http-transport-backend" {
    import { HttpTransportExecution, HttpTransportRequest, IHttpTransportBackend } from "src/http/i-http-transport-backend";
    /**
     * 基于宿主 `XMLHttpRequest` 的默认 HTTP 传输后端。
     * 若运行环境不存在全局 `XMLHttpRequest`（例如纯 GodotJS 或小游戏无适配层环境），不会在模块加载期崩溃，
     * 而是在发起请求时返回明确的 `HttpCodeEnum.ResopnseError` 错误结果。
     */
    export class XhrHttpTransportBackend implements IHttpTransportBackend {
        /**
         * 发送单次 XHR 请求。
         * @param request 传输请求参数。
         * @returns 支持 abort 的传输执行对象。
         */
        send(request: HttpTransportRequest): HttpTransportExecution;
        private parseXhrResponse;
    }
}
declare module "src/http/http-module" {
    import { FLFrameworkModule, FLLowMemoryLevel } from "src/base/framework/fl-framework-module";
    import { HttpBaseResult } from "src/http/http-base-result";
    import { HttpMethod, HttpRequestHeaders, HttpResponseType } from "src/http/http-enum";
    import { IHttpModule } from "src/http/i-http-module";
    import { IHttpTransportBackend } from "src/http/i-http-transport-backend";
    export class HttpModule extends FLFrameworkModule implements IHttpModule {
        private readonly _waitingQueue;
        private readonly _responseCacheMap;
        private readonly _customCacheKeyMap;
        private readonly _pendingRequestMap;
        private readonly _activeAbortSet;
        private readonly _defaultTransportBackend;
        private _transportBackend;
        private _isDestroyed;
        private _processingCount;
        maxConnectionPerServer: number;
        maxCacheEntries: number;
        requestTimeout: number;
        init(): void;
        setTransportBackend(backend: IHttpTransportBackend | null): void;
        getTransportBackend(): IHttpTransportBackend;
        onLowMemory(level: FLLowMemoryLevel): void;
        update(elapseSeconds: number, realElapseSec: number): void;
        destroy(): void;
        requestResult(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult>;
        request<T = any>(url: string, method: HttpMethod, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, dedupe?: boolean, cache?: boolean | number, cacheKey?: string): Promise<T | null>;
        getResult(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult>;
        get<T = any>(url: string, responseType?: HttpResponseType, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<T | null>;
        postResult(url: string, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<HttpBaseResult>;
        post<T = any>(url: string, responseType?: HttpResponseType, params?: any, headers?: HttpRequestHeaders, timeout?: number, cache?: boolean | number, cacheKey?: string): Promise<T | null>;
        removeCache(key: string): void;
        clearCache(): void;
        private storeCachedSnapshot;
        private deleteCachedRequestKey;
        private processQueue;
        private createRawRequest;
        private startRequest;
        private executeRequest;
        private transportResponseToResult;
        private resultToSnapshot;
        private snapshotToResult;
        private createFailureResult;
        private generateRequestKey;
        private serializeKeyPart;
    }
}
declare module "src/http/http-base-request" {
    import { IReference } from "src/base/reference-pool/i-reference";
    import { HttpMethod, HttpRequestHeaders, HttpResponseType } from "src/http/http-enum";
    export class HttpBaseRequest<T = any> implements IReference {
        method?: HttpMethod;
        headers?: HttpRequestHeaders;
        data?: T;
        timeout?: number;
        responseType?: HttpResponseType;
        URL: string;
        static create(url: string, method?: HttpMethod, headers?: HttpRequestHeaders, data?: any, timeout?: number, responseType?: HttpResponseType): HttpBaseRequest;
        clear(): void;
    }
}
declare module "src/http/index" {
    export * from "src/http/http-module";
    export * from "src/http/http-base-request";
    export * from "src/http/http-base-result";
    export * from "src/http/i-http-module";
    export * from "src/http/i-http-transport-backend";
    export * from "src/http/xhr-http-transport-backend";
    export * from "src/http/http-enum";
}
declare module "src/network/enum/net-message-type" {
    /**
     * 网络消息语义类型。
     * 用于显式区分单向通知、请求、响应与服务端推送。
     */
    export enum NetMessageType {
        /**
         * 未知类型。
         * 主要用于兼容缺少显式 `type` 字段的旧协议包。
         */
        Unknown = 0,
        /**
         * 单向通知消息。
         * 不需要响应，序号固定为 `0`。
         */
        Notify = 1,
        /**
         * 请求消息。
         * 需要服务端返回响应，序号必须大于 `0`。
         */
        Request = 2,
        /**
         * 响应消息。
         * 需要命中等待中的 RPC 请求，序号必须大于 `0`。
         */
        Response = 3,
        /**
         * 服务端主动推送消息。
         * 不属于某个等待中的 RPC 请求。
         */
        Push = 4
    }
    /**
     * 解析网络消息语义类型。
     * 兼容数字枚举值与字符串名称。
     * @param value 原始消息类型值。
     * @returns 标准化后的消息类型。
     */
    export function resolveNetMessageType(value: unknown): NetMessageType;
    /**
     * 解析网络消息序号。
     * 优先读取新协议的 `seq` 字段，若不存在则回退到旧协议的 `rpcCallId`。
     * @param seq 新协议序号字段。
     * @param rpcCallId 旧协议请求编号字段。
     * @returns 标准化后的消息序号；返回 `0` 表示非 RPC 消息。
     */
    export function resolveNetMessageSequence(seq: unknown, rpcCallId: unknown): number;
}
declare module "src/network/impl/net-request-object" {
    import { IReference } from "src/base/reference-pool/i-reference";
    import { NetMessageType } from "src/network/enum/net-message-type";
    import { IMessage } from "src/network/index";
    export class NetRequestObject implements IReference {
        private _message;
        private _sequence;
        private _messageId;
        private _messageType;
        /**
         * 设置请求序号。
         * @param sequence 请求序号，`0` 表示不参与 RPC 匹配。
         */
        setSequence(sequence: number): void;
        /**
         * 获取请求序号。
         * @returns 当前请求序号。
         */
        getSequence(): number;
        /**
         * 兼容旧字段名 `rpcCallId`。
         * @param rpcCallId 旧协议请求编号。
         */
        setRpcCallId(rpcCallId: number): void;
        /**
         * 兼容旧字段名 `rpcCallId`。
         * @returns 当前请求编号。
         */
        getRpcCallId(): number;
        /**
         * 设置消息类型。
         * @param messageType 消息语义类型。
         */
        setMessageType(messageType: NetMessageType): void;
        /**
         * 获取消息类型。
         * @returns 当前消息语义类型。
         */
        getMessageType(): NetMessageType;
        get message(): IMessage;
        get messageId(): number | string;
        clear(): void;
        static create(message: IMessage, messageId: number | string, messageType?: NetMessageType, sequence?: number): NetRequestObject;
    }
}
declare module "src/network/enum/net-enum" {
    /**
     * 消息处理器类型接口。
     */
    export interface MessageHandlerType {
        /** 目标对象。 */
        target: Object;
        /** 处理函数。 */
        func: Function;
    }
    /** 跨平台二进制接收格式（兼容浏览器 `BinaryType` 而不依赖全局 `DOM` 类型库）。 */
    export type NetBinaryType = "arraybuffer" | "blob";
    /**
     * 跨平台 `Blob` 最小结构化契约（兼容浏览器 `Blob` 且不依赖全局 `DOM` 类型库）。
     */
    export interface NetBlobLike {
        /** 字节大小。 */
        readonly size: number;
        /** MIME 类型。 */
        readonly type: string;
    }
    /**
     * 跨平台连接关闭事件最小契约（兼容浏览器 `CloseEvent` 与小游戏关闭回调）。
     */
    export interface NetCloseEventLike {
        /** 关闭状态码。 */
        readonly code?: number;
        /** 关闭原因描述。 */
        readonly reason?: string;
        /** 是否正常握手关闭。 */
        readonly wasClean?: boolean;
    }
    /** 跨平台网络帧数据类型。 */
    export type NetDataType = string | ArrayBufferLike | NetBlobLike | ArrayBufferView;
}
declare module "src/network/stream/net-send-stream" {
    import { NetDataType } from "src/network/enum/net-enum";
    export class NetSendStream {
        private _netData;
        setNetData(netData: NetDataType | null): void;
        getNetData(): NetDataType | null;
        reset(): void;
    }
}
declare module "src/network/interface/handler/i-message-send-handler" {
    import { NetRequestObject } from "src/network/impl/net-request-object";
    import { NetSendStream } from "src/network/stream/net-send-stream";
    /**
     * 消息发送处理器接口。
     * 负责将请求对象编码并写入发送流。
     */
    export interface IMessageSendHandler {
        /**
         * 消息头长度。
         * @returns 当前消息头长度。
         */
        get msgHeaderLength(): number;
        /**
         * 当前消息编号。
         * @returns 当前消息编号。
         */
        get id(): number;
        /**
         * 当前消息体长度。
         * @returns 当前消息体长度。
         */
        get msgLength(): number;
        /**
         * 当前消息是否压缩。
         * @returns 已压缩时返回 `true`。
         */
        get isCompressed(): boolean;
        /**
         * 压缩阈值长度。
         * @returns 触发压缩的长度阈值。
         */
        get limitCompressLength(): number;
        /**
         * 执行消息发送编码。
         * @param sendStream 发送流对象。
         * @param request 框架内部请求对象。
         * @returns 编码是否成功。
         */
        handler(sendStream: NetSendStream, request: NetRequestObject): boolean;
    }
}
declare module "src/network/interface/handler/i-message-receive-header-handler" {
    import { NetMessageType } from "src/network/enum/net-message-type";
    import { NetDataType } from "src/network/enum/net-enum";
    /**
     * 消息头接收处理器接口。
     * 负责从原始数据中解析消息头信息，并写入处理器自身状态字段。
     */
    export interface IMessageReceiveHeaderHandler {
        /** 消息头长度。 */
        msgHeaderLength: number;
        /** 当前消息协议号。 */
        id: number;
        /** 当前消息体长度。 */
        msgLength: number;
        /** 当前消息是否已压缩。 */
        isCompressed: boolean;
        /** 当前消息序号，`0` 表示非 RPC 消息。 */
        sequence: number;
        /** 当前消息对应的旧协议 RPC 编号。 */
        rpcCallId: number;
        /** 当前消息的语义类型。 */
        messageType: NetMessageType;
        /** 当前消息错误码。 */
        errorCode: number;
        /** 当前消息错误消息。 */
        errorMessage: string | null;
        /** 当前消息体原始数据。 */
        bodyData: NetDataType | null;
        /**
         * 执行消息头解析。
         * @param data 底层收到的原始数据对象。
         * @returns 解析是否成功。
         */
        handler(data: Object): boolean;
    }
}
declare module "src/network/interface/handler/i-message-receive-body-handler" {
    import { NetDataType } from "src/network/enum/net-enum";
    /**
     * 消息体接收处理器接口。
     * 负责把原始消息体转换为框架或业务可识别的结构。
     */
    export interface IMessageReceiveBodyHandler {
        /**
         * 执行消息体解析。
         * @param source 原始消息体数据源。
         * @param messageObject 框架内部响应对象或业务承载对象。
         * @returns 解析是否成功。
         */
        handler(source: NetDataType, messageObject: Object): boolean;
    }
}
declare module "src/network/interface/handler/i-message-send-body-handler" {
    /**
     * 消息发送消息体处理器接口。
     */
    export interface IMessageSendBodyHandler {
        /**
* 执行handle。
* @param message message。
* @returns 结果对象。
*/
        handle(message: ArrayBuffer): true;
    }
}
declare module "src/network/interface/handler/i-message-heartbeat-handler" {
    /**
     * 消息心跳处理器接口。
     * 负责定义心跳发送间隔、超时阈值以及心跳执行逻辑。
     */
    export interface IMessageHeartbeatHandler {
        /** 心跳发送间隔，单位为秒。 */
        heartBeatIntervalSeconds: number;
        /** 达到该丢失次数后关闭连接。 */
        missHeartBeatCountByClose: number;
        /**
         * 执行一次心跳处理。
         * @returns 处理结果，由具体实现决定返回值含义。
         */
        handle(): any;
    }
}
declare module "src/network/interface/handler/i-message-compress-handler" {
    import { NetDataType } from "src/network/enum/net-enum";
    /**
     * 消息压缩处理器接口。
     * 负责对待发送消息数据执行压缩。
     */
    export interface IMessageCompressHandler {
        /**
         * 压缩消息数据。
         * @param msg 原始消息数据。
         * @returns 压缩后的消息数据。
         */
        handler(msg: NetDataType): NetDataType;
    }
}
declare module "src/network/interface/handler/i-message-decompress-handler" {
    import { NetDataType } from "src/network/enum/net-enum";
    /**
     * 消息解压处理器接口。
     * 负责对收到的压缩消息数据执行解压。
     */
    export interface IMessageDecompressHandler {
        /**
         * 解压消息数据。
         * @param msg 压缩后的消息数据。
         * @returns 解压后的消息数据。
         */
        handler(msg: NetDataType): NetDataType;
    }
}
declare module "src/network/impl/handler/base-message-send-handler" {
    import { IMessageSendHandler } from "src/network/interface/handler/i-message-send-handler";
    import { NetSendStream } from "src/network/stream/net-send-stream";
    import { NetRequestObject } from "src/network/impl/net-request-object";
    export class BaseMessageSendHandler implements IMessageSendHandler {
        /** 消息长度。 */
        protected readonly NetNessageLength = 4;
        /** 消息码长度。 */
        protected readonly NetCmdLength = 2;
        /** 操作类型长度。 */
        protected readonly NetOperationTypeLength = 1;
        /** 压缩标记长度。 */
        protected readonly NetCompressedFlagLength = 1;
        protected _msgHeaderLength: number;
        protected _id: number;
        protected _msgLength: number;
        protected _isCompressed: boolean;
        protected _limitCompressLength: number;
        constructor();
        get msgHeaderLength(): number;
        get id(): number;
        get msgLength(): number;
        get isCompressed(): boolean;
        get limitCompressLength(): number;
        handler(sendStream: NetSendStream, request: NetRequestObject): boolean;
    }
}
declare module "src/network/impl/handler/base-message-receive-header-handler" {
    import { NetMessageType } from "src/network/enum/net-message-type";
    import { NetDataType } from "src/network/enum/net-enum";
    import { IMessageReceiveHeaderHandler } from "src/network/interface/handler/i-message-receive-header-handler";
    export class BaseMessageReceiveHeaderHandler implements IMessageReceiveHeaderHandler {
        msgHeaderLength: number;
        id: number;
        msgLength: number;
        isCompressed: boolean;
        sequence: number;
        limitCompressLength: number;
        rpcCallId: number;
        messageType: NetMessageType;
        bodyData: NetDataType | null;
        errorCode: number;
        errorMessage: string | null;
        constructor();
        clear(): void;
        handler(data: NetDataType): boolean;
    }
}
declare module "src/network/impl/net-response-object" {
    import { IReference } from "src/base/reference-pool/i-reference";
    import { NetMessageType } from "src/network/enum/net-message-type";
    export class NetResponseObject implements IReference {
        /** 消息协议号。 */
        messageId: number | string;
        /** 消息体数据。 */
        messageData: any;
        /** 消息序号，`0` 表示非 RPC 消息。 */
        sequence: number;
        /** 消息语义类型。 */
        messageType: NetMessageType;
        /** 错误码。 */
        errorCode: number;
        /** 错误消息。 */
        errorMessage: string | null;
        setSequence(sequence: number): void;
        getSequence(): number;
        setRpcCallId(rpcCallId: number): void;
        getRpcCallId(): number;
        setMessageType(messageType: NetMessageType): void;
        getMessageType(): NetMessageType;
        setErrorCode(errorCode: number): void;
        getErrorCode(): number;
        setErrorMessage(errorMessage: string | null): void;
        getErrorMessage(): string | null;
        clear(): void;
        static create(): NetResponseObject;
    }
}
declare module "src/network/impl/handler/base-message-receive-body-handler" {
    import { NetDataType } from "src/network/enum/net-enum";
    import { IMessageReceiveBodyHandler } from "src/network/interface/handler/i-message-receive-body-handler";
    import { NetResponseObject } from "src/network/impl/net-response-object";
    export class BaseMessageReceiveBodyHandler implements IMessageReceiveBodyHandler {
        handler(data: NetDataType, messageObject: NetResponseObject): boolean;
    }
}
declare module "src/network/interface/handler/index" {
    export * from "src/network/interface/handler/i-message-send-handler";
    export * from "src/network/interface/handler/i-message-receive-header-handler";
    export * from "src/network/interface/handler/i-message-receive-body-handler";
    export * from "src/network/interface/handler/i-message-send-body-handler";
    export * from "src/network/interface/handler/i-message-heartbeat-handler";
    export * from "src/network/interface/handler/i-message-compress-handler";
    export * from "src/network/interface/handler/i-message-decompress-handler";
    export * from "src/network/impl/handler/base-message-send-handler";
    export * from "src/network/impl/handler/base-message-receive-header-handler";
    export * from "src/network/impl/handler/base-message-receive-body-handler";
    export * from "src/network/impl/handler/base-message-send-handler";
}
declare module "src/network/enum/address-family" {
    export enum AddressFamily {
        Unknown = 0,
        /**
         * IPv4
         */
        IPv4 = 1,
        /**
         * IPv6
         */
        IPv6 = 2
    }
}
declare module "src/network/enum/net-channel-close-source" {
    /**
     * 网络通道关闭来源。
     */
    export enum NetChannelCloseSource {
        /**
         * 当前没有关闭记录。
         */
        None = 0,
        /**
         * 由业务层主动调用 `close()` 关闭。
         */
        Manual = 1,
        /**
         * 由框架内部逻辑触发关闭，例如心跳超时。
         */
        Internal = 2,
        /**
         * 由底层连接中断、服务端断开等远端原因触发关闭。
         */
        Remote = 3
    }
}
declare module "src/network/enum/net-channel-state" {
    export enum NetChannelState {
        /**
         * 通道未连接或已断开。
         */
        Disconnected = 0,
        /**
         * 通道正在建立连接。
         */
        Connecting = 1,
        /**
         * 通道已建立连接。
         */
        Connected = 2,
        /**
         * 通道正在主动关闭。
         */
        Closing = 3,
        /**
         * 通道已被销毁。
         */
        Destroyed = 4
    }
}
declare module "src/network/interface/message/i-response-message" {
    /**
     * 响应消息接口。
     * 用于承载服务端返回的业务错误码与错误消息等公共字段。
     */
    export interface IResponseMessage {
        /**
         * 业务错误码。
         * `0` 表示成功，非 `0` 表示业务失败。
         */
        errorCode: number;
        /**
         * 业务错误消息。
         * 可选字段，适用于把服务端可读错误原因透传给业务层。
         */
        errorMessage?: string | null;
    }
}
declare module "src/network/interface/i-net-rpc-request" {
    import { IResponseMessage } from "src/network/interface/message/i-response-message";
    /**
     * 可取消的 RPC 请求句柄。
     */
    export interface INetRpcRequest<TResult extends IResponseMessage = IResponseMessage> {
        /**
         * 当前 RPC 请求序号。
         */
        readonly sequence: number;
        /**
         * 当前 RPC 请求结果。
         * 请求完成、超时、失败或取消后都会结束这个 Promise。
         */
        readonly task: Promise<TResult>;
        /**
         * 当前 RPC 请求是否已经结束。
         */
        readonly isCompleted: boolean;
        /**
         * 当前 RPC 请求是否由业务层主动取消。
         */
        readonly isCancelled: boolean;
        /**
         * 主动取消当前 RPC 请求。
         * 这里只会结束客户端本地等待，不负责通知服务端撤销业务处理。
         * @param reason 可选取消原因。
         * @returns 本次调用是否成功触发取消。
         */
        cancel(reason?: unknown): boolean;
    }
}
declare module "src/network/interface/message/i-message" {
    import { IReference } from "src/base/reference-pool/i-reference";
    /**
     * 网络消息基类。
     * 所有请求消息、推送消息和响应消息都可以围绕该抽象基类建立引用池生命周期。
     */
    export abstract class IMessage implements IReference {
        /**
         * 清理消息内部状态，供引用池回收时复用。
         * @returns 清理结果。
         */
        abstract clear(): void;
    }
}
declare module "src/network/interface/i-net-socket" {
    import { NetBinaryType, NetDataType } from "src/network/enum/net-enum";
    /**
     * 网络底层 Socket 创建工厂。
     * 可用于注入浏览器 WebSocket、微信/抖音小游戏 `wx.connectSocket`、GodotJS WebSocket/TCP/KCP 等传输实现。
     */
    export type NetSocketFactory = (address: string, protocols?: string | string[]) => INetSocket;
    /**
     * 网络 Socket 接口。
     * 封装底层 WebSocket、TCP、KCP 或小游戏 SocketTask 的统一收发与生命周期契约。
     */
    export interface INetSocket {
        /** 当前底层连接是否已建立。 */
        isConnected: boolean;
        /**
         * 发起异步连接。
         * @returns 连接成功建立返回 `true`，失败返回 `false`。
         */
        connectAsync(): Promise<boolean>;
        /**
         * 发送原始网络数据。
         * @param data 待发送的字符串或二进制缓冲区。
         */
        send(data: NetDataType): void;
        /**
         * 主动关闭底层连接。
         */
        close(): void;
        /**
         * 销毁底层连接对象并解绑回调。
         */
        shutDown(): void;
        /**
         * 初始化底层事件处理器。
         * @param onOpen 连接建立时的回调。
         * @param onMessage 收到消息或字节流分片时的回调。
         * @param onClose 连接关闭时的回调。
         * @param onError 连接异常时的回调。
         */
        initHandler?(onOpen?: (data: any) => void, onMessage?: (data: any) => void, onClose?: (data: any) => void, onError?: (data: any) => void): void;
        /**
         * 初始化底层二进制接收类型。
         * @param binaryType 目标二进制类型（如 `"arraybuffer"`）。
         */
        initBinaryType(binaryType?: NetBinaryType): void;
    }
}
declare module "src/network/interface/i-net-channel" {
    import { AddressFamily } from "src/network/enum/address-family";
    import { NetChannelCloseSource } from "src/network/enum/net-channel-close-source";
    import { NetChannelState } from "src/network/enum/net-channel-state";
    import { IMessageCompressHandler } from "src/network/interface/handler/i-message-compress-handler";
    import { IMessageDecompressHandler } from "src/network/interface/handler/i-message-decompress-handler";
    import { IMessageHeartbeatHandler } from "src/network/interface/handler/i-message-heartbeat-handler";
    import { IMessageReceiveBodyHandler } from "src/network/interface/handler/i-message-receive-body-handler";
    import { IMessageReceiveHeaderHandler } from "src/network/interface/handler/i-message-receive-header-handler";
    import { IMessageSendHandler } from "src/network/interface/handler/i-message-send-handler";
    import { INetRpcRequest } from "src/network/interface/i-net-rpc-request";
    import { IMessage } from "src/network/interface/message/i-message";
    import { IResponseMessage } from "src/network/interface/message/i-response-message";
    import { INetSocket } from "src/network/interface/i-net-socket";
    /**
     * 网络通道接口，描述连接状态、消息处理器注册以及消息发送能力。
     */
    export interface INetChannel {
        /**
         * 通道编号。
         */
        channelId: number;
        /**
         * 通道当前绑定的底层 Socket，未连接或已关闭时为 `null`。
         */
        socket: INetSocket | null;
        /**
         * 获取通道是否已建立底层连接。
         * @returns 已连接时返回 `true`。
         */
        get isConnected(): boolean;
        /**
         * 获取通道当前状态。
         * @returns 当前网络通道状态枚举值。
         */
        get state(): NetChannelState;
        /**
         * 获取最近一次显式发起连接时使用的地址。
         * @returns 最近一次连接地址，未连接过时返回 `null`。
         */
        get lastConnectAddress(): string | null;
        /**
         * 获取最近一次显式发起连接时使用的子协议。
         * @returns 最近一次连接子协议，未设置时返回 `null`。
         */
        get lastConnectProtocols(): string | string[] | null;
        /**
         * 获取最近一次通道关闭来源。
         * @returns 最近一次关闭来源枚举值。
         */
        get lastCloseSource(): NetChannelCloseSource;
        /**
         * 网络地址族。
         */
        addressFamily: AddressFamily;
        /**
         * 成功发送的消息数量。
         */
        sendMsgCount: number;
        /**
         * 当前发送队列中的待发送消息数量。
         */
        hasSendMsgCount: number;
        /**
         * 已接收消息数量。
         */
        receiveMsgCount: number;
        /**
         * 接收消息时是否重置心跳累计时间。
         */
        resetHeartBeatElapseSecondsWhenReceiveMsg: boolean;
        /**
         * 已丢失的心跳次数。
         */
        missedHeartBeatCount: number;
        /**
         * 心跳发送间隔，单位为秒。
         */
        heartBeatIntervalSeconds: number;
        /**
         * 心跳超时时间，单位为秒。
         */
        heartBeatTimeoutSeconds: number;
        /**
         * 获取消息发送处理器。
         * @returns 当前发送处理器实例。
         */
        get messageSendHandler(): IMessageSendHandler;
        /**
         * 获取心跳处理器。
         * @returns 当前心跳处理器实例。
         */
        get messageHeartbeatHandler(): IMessageHeartbeatHandler;
        /**
         * 获取消息头接收处理器。
         * @returns 当前消息头处理器实例。
         */
        get messageReceiveHeaderHandler(): IMessageReceiveHeaderHandler;
        /**
         * 获取消息体接收处理器。
         * @returns 当前消息体处理器实例。
         */
        get messageReceiveBodyHandler(): IMessageReceiveBodyHandler;
        /**
         * 获取消息压缩处理器。
         * @returns 当前消息压缩处理器实例。
         */
        get messageCompressHandler(): IMessageCompressHandler;
        /**
         * 获取消息解压处理器。
         * @returns 当前消息解压处理器实例。
         */
        get messageDecompressHandler(): IMessageDecompressHandler;
        /**
         * 注册消息压缩处理器。
         * @param handler 压缩处理器实例。
         */
        registerMessageCompressHandler(handler: IMessageCompressHandler): void;
        /**
         * 注册消息解压处理器。
         * @param handler 解压处理器实例。
         */
        registerMessageDecompressHandler(handler: IMessageDecompressHandler): void;
        /**
         * 注册心跳处理器。
         * @param handler 心跳处理器实例。
         */
        registerHeartBeatHandler(handler: IMessageHeartbeatHandler): void;
        /**
         * 注册发送方向的心跳处理器。
         * @param handler 心跳处理器实例。
         */
        registerSendHeartHandler(handler: IMessageHeartbeatHandler): void;
        /**
         * 注册接收方向的心跳处理器。
         * @param handler 心跳处理器实例。
         */
        registerReceiveHeartHandler(handler: IMessageHeartbeatHandler): void;
        /**
         * 注册发送处理器。
         * @param handler 发送处理器实例。
         */
        registerSendHandler(handler: IMessageSendHandler): void;
        /**
         * 注册消息体接收处理器。
         * @param handler 消息体处理器实例。
         */
        registerReceiveBodyHandler(handler: IMessageReceiveBodyHandler): void;
        /**
         * 注册消息头接收处理器。
         * @param handler 消息头处理器实例。
         */
        registerReceiveHeaderHandler(handler: IMessageReceiveHeaderHandler): void;
        /**
         * 连接到目标地址。
         * @param address 连接地址。
         * @param protocols 可选的子协议列表。
         * @returns 连接流程是否成功启动或建立完成。
         */
        connect(address: string, protocols?: string | string[]): Promise<boolean>;
        /**
         * 关闭当前通道。
         */
        close(): void;
        /**
         * 发送消息。
         * 该接口始终按 `Notify` 语义发送，不会分配 RPC 序号，也不会等待响应。
         * @param messageObject 要发送的消息对象。
         */
        send<T extends IMessage>(messageObject: T): void;
        /**
         * 发送消息并等待响应。
         * 该接口始终按 `Request` 语义发送，并由框架自动分配同通道内唯一的 RPC 序号。
         * @param messageObject 要发送的消息对象。
         * @param rpcTimeout RPC 超时时间，单位为毫秒。
         * @returns 异步响应结果。
         */
        sendAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): Promise<TResult>;
        /**
         * 发送消息并返回可取消的 RPC 句柄。
         * 与 `sendAsync` 相比，这个接口允许业务层主动结束本地等待中的 RPC。
         * @param messageObject 要发送的消息对象。
         * @param rpcTimeout RPC 超时时间，单位为毫秒。
         * @returns 可取消的 RPC 请求句柄。
         */
        sendCancelableAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): INetRpcRequest<TResult>;
    }
}
declare module "src/network/interface/i-net-channel-helper" {
    import { NetBinaryType, NetDataType } from "src/network/enum/net-enum";
    import { NetRequestObject } from "src/network/index";
    import { NetResponseObject } from "src/network/impl/net-response-object";
    import { NetSendStream } from "src/network/stream/net-send-stream";
    import { INetChannel } from "src/network/interface/i-net-channel";
    /**
     * 网络通道辅助器接口。
     * 用于衔接底层网络载体和框架网络通道，负责消息头/消息体编解码与连接准备。
     */
    export interface INetChannelHelper {
        /**
         * 当前底层连接期望使用的二进制类型。
         * @returns 二进制接收格式枚举值。
         */
        get binaryType(): NetBinaryType;
        /**
         * 初始化辅助器并绑定网络通道。
         * @param channel 当前网络通道实例。
         */
        init(channel: INetChannel): void;
        /**
         * 关闭辅助器并释放内部引用。
         * @returns 关闭处理结果。
         */
        shutDown(): void;
        /**
         * 连接前的准备工作。
         * 通常用于初始化协议状态、缓冲区或注册辅助对象。
         * @returns 预处理结果。
         */
        prepareConnect(): void;
        /**
         * 发送一次心跳消息。
         * @returns 发送是否成功。
         */
        sendHeartBeat(): boolean;
        /**
         * 反序列化消息头。
         * @param data 底层收到的原始数据。
         * @returns 解析是否成功。
         */
        deserializeMessageHeader(data: NetDataType): boolean;
        /**
         * 反序列化消息体。
         * @param data 底层收到的原始数据。
         * @param messageObject 框架内部响应对象。
         * @returns 解析结果，可按实现返回布尔值或其它处理结果。
         */
        deserializeMessageBody(data: NetDataType, messageObject: NetResponseObject): any;
        /**
         * 序列化待发送消息。
         * @param sendStream 发送流对象。
         * @param request 框架内部请求对象。
         * @returns 序列化是否成功。
         */
        serializeMessage(sendStream: NetSendStream, request: NetRequestObject): boolean;
    }
}
declare module "src/network/helper/base-network-channel-helper" {
    import { NetBinaryType, NetDataType } from "src/network/enum/net-enum";
    import { NetRequestObject } from "src/network/impl/net-request-object";
    import { NetResponseObject } from "src/network/impl/net-response-object";
    import { INetChannel } from "src/network/interface/i-net-channel";
    import { INetChannelHelper } from "src/network/interface/i-net-channel-helper";
    import { NetSendStream } from "src/network/stream/net-send-stream";
    export abstract class BaseNetworkChannelHelper implements INetChannelHelper {
        protected _channel: INetChannel | null;
        get binaryType(): NetBinaryType;
        abstract init(channel: INetChannel): void;
        shutDown(): void;
        abstract prepareConnect(): void;
        sendHeartBeat(): boolean;
        deserializeMessageHeader(data: NetDataType): boolean;
        deserializeMessageBody(data: NetDataType | null, messageObject: NetResponseObject): any;
        serializeMessage(sendStream: NetSendStream, request: NetRequestObject): boolean;
    }
}
declare module "src/network/helper/string-network-channel-helper" {
    import { INetChannel } from "src/network/interface/i-net-channel";
    import { BaseNetworkChannelHelper } from "src/network/helper/base-network-channel-helper";
    export class StringNetworkChannelHelper extends BaseNetworkChannelHelper {
        init(channel: INetChannel): void;
        prepareConnect(): void;
    }
}
declare module "src/network/enum/network-error-code-enum" {
    export enum NetworkErrorCodeEnum {
        Unknown = 0,
        /**
         * 地址族错误。
        */
        AddressFamilyError = 1,
        /**
         * Socket 初始化或底层套接字错误。
        */
        SocketError = 2,
        /**
         * 连接建立失败。
        */
        ConnectError = 3,
        /**
         * 发送消息失败。
        */
        SendError = 4,
        /**
         * 接收消息失败。
        */
        ReceiveError = 5,
        /**
         * 消息序列化失败。
        */
        SerializeError = 6,
        /**
         * 消息反序列化失败。
        */
        DeserializeError = 7,
        /**
         * 连接建立前被关闭。
        */
        ConnectClosed = 8,
        /**
         * 已建立的网络通道被关闭。
        */
        ChannelClosed = 9
    }
}
declare module "src/network/impl/net-message-cmd-handler" {
    export class NetMessageCMDHandler {
        private static _constructorMapCache;
        private static _messageMapCache;
        private static get _constructorMap();
        private static get _messageMap();
        static addMessageCMDHandler(cmd: number | string, handler: Object): void;
        static getMessageCMDByHandler(handler: Object): string | number | undefined;
        static getMessageHandlerByCMD(cmd: number | string): Object | undefined;
    }
}
declare module "src/network/impl/net-message-handler" {
    import { MessageHandlerType } from "src/network/enum/net-enum";
    export class NetMessageHandler {
        private static _messageHandlerMapCache;
        private static _constructorMapCache;
        private static get _messageHandlerMap();
        private static get _constructorMap();
        static addHandler(handler: Object): void;
        static addMessageHandler(cmd: number | string, handler: Object, funcName: Function): void;
        static removeMessageHandler(cmd: number | string, handler: Object, funcName?: Function): boolean;
        static removeHandlersByTarget(handler: Object): number;
        static clear(): void;
        static getHandlerList(cmd: number | string, outList: MessageHandlerType[]): MessageHandlerType[];
    }
}
declare module "src/network/impl/net-rpc-request" {
    import { IResponseMessage } from "src/network/interface/message/i-response-message";
    import { INetRpcRequest } from "src/network/interface/i-net-rpc-request";
    /**
     * 网络层内部使用的 RPC 请求句柄实现。
     */
    export class NetRpcRequest<TResult extends IResponseMessage = IResponseMessage> implements INetRpcRequest<TResult> {
        private readonly _task;
        private _resolve;
        private _reject;
        private _isCompleted;
        private _isCancelled;
        private _timeoutTimer;
        private _cleanup;
        /**
         * 当前 RPC 请求序号。
         */
        readonly sequence: number;
        constructor(sequence: number, timeout: number, cleanup: () => void);
        /**
         * 获取当前 RPC 的异步结果。
         * @returns RPC 完成后返回的响应结果 Promise。
         */
        get task(): Promise<TResult>;
        /**
         * 获取当前 RPC 是否已经结束。
         * @returns 已完成、失败、超时或取消后返回 `true`。
         */
        get isCompleted(): boolean;
        /**
         * 获取当前 RPC 是否由业务层主动取消。
         * @returns 业务主动调用 `cancel` 后返回 `true`。
         */
        get isCancelled(): boolean;
        /**
         * 成功结束当前 RPC。
         * @param data 响应消息。
         * @returns 是否成功结束。
         */
        resolve(data: TResult): boolean;
        /**
         * 失败结束当前 RPC。
         * @param reason 失败原因。
         * @returns 是否成功结束。
         */
        reject(reason?: unknown): boolean;
        /**
         * 主动取消当前 RPC 请求。
         * @param reason 可选取消原因。
         * @returns 本次调用是否成功触发取消。
         */
        cancel(reason?: unknown): boolean;
        private _finalize;
        private _clearTimer;
    }
}
declare module "src/network/impl/net-rpc-response-error" {
    import { FlFrameworkException } from "src/base/framework/core/fl-framework-exception";
    import { IResponseMessage } from "src/network/interface/message/i-response-message";
    /**
     * RPC 响应失败时抛出的标准错误对象。
     * 业务层可以稳定读取错误码、错误消息、请求序号以及原始响应体。
     */
    export class NetRpcResponseError<TResult extends IResponseMessage = IResponseMessage> extends FlFrameworkException {
        /**
         * 服务端或协议层返回的错误码。
         */
        readonly errorCode: number;
        /**
         * 对应 RPC 的请求序号。
         */
        readonly sequence: number;
        /**
         * 对应响应的消息协议号。
         */
        readonly messageId: number | string;
        /**
         * 标准化后的错误消息。
         */
        readonly errorMessage: string | null;
        /**
         * 原始响应对象。
         * 可能来自响应体解析结果，也可能为 `null`。
         */
        readonly response: TResult | null;
        /**
         * 创建 RPC 响应错误对象。
         * @param errorCode 错误码。
         * @param sequence RPC 请求序号。
         * @param messageId 响应消息协议号。
         * @param errorMessage 错误消息。
         * @param response 原始响应对象。
         */
        constructor(errorCode: number, sequence: number, messageId: number | string, errorMessage?: string | null, response?: TResult | null);
    }
}
declare module "src/network/impl/net-channel-base" {
    import { FLFrameworkLinkedList } from "src/base/framework/core/fl-framework-linkedlist";
    import { Queue } from "src/util/queue";
    import { AddressFamily } from "src/network/enum/address-family";
    import { NetChannelCloseSource } from "src/network/enum/net-channel-close-source";
    import { NetChannelState } from "src/network/enum/net-channel-state";
    import { MessageHandlerType } from "src/network/enum/net-enum";
    import { NetworkErrorCodeEnum } from "src/network/enum/network-error-code-enum";
    import { IMessageCompressHandler } from "src/network/interface/handler/i-message-compress-handler";
    import { IMessageDecompressHandler } from "src/network/interface/handler/i-message-decompress-handler";
    import { IMessageHeartbeatHandler } from "src/network/interface/handler/i-message-heartbeat-handler";
    import { IMessageReceiveBodyHandler } from "src/network/interface/handler/i-message-receive-body-handler";
    import { IMessageReceiveHeaderHandler } from "src/network/interface/handler/i-message-receive-header-handler";
    import { IMessageSendHandler } from "src/network/interface/handler/i-message-send-handler";
    import { INetChannel } from "src/network/interface/i-net-channel";
    import { INetChannelHelper } from "src/network/interface/i-net-channel-helper";
    import { INetRpcRequest } from "src/network/interface/i-net-rpc-request";
    import { INetSocket } from "src/network/interface/i-net-socket";
    import { IMessage } from "src/network/interface/message/i-message";
    import { IResponseMessage } from "src/network/interface/message/i-response-message";
    import { NetSendStream } from "src/network/stream/net-send-stream";
    import { NetRequestObject } from "src/network/impl/net-request-object";
    import { NetResponseObject } from "src/network/impl/net-response-object";
    /**
     * 网络频道基类。
     * 负责管理连接状态、发送队列、接收分发、心跳检测以及 RPC 等待请求。
     */
    export abstract class NetChannelBase implements INetChannel {
        private readonly _rpcTimeout;
        private _state;
        private _lastConnectAddress;
        private _lastConnectProtocols;
        private _lastCloseSource;
        /**
         * 已丢失的心跳次数。
         */
        missedHeartBeatCount: number;
        /**
         * 心跳发送间隔，单位为秒。
         */
        heartBeatIntervalSeconds: number;
        /**
         * 心跳超时时长，单位为秒。
         */
        heartBeatTimeoutSeconds: number;
        private _messageHeartbeatHandler;
        private _heartBeatElapseSeconds;
        private _lastReceiveElapseSeconds;
        /**
         * 注册心跳处理器。
         * @param handler 心跳处理器实例。
         */
        registerHeartBeatHandler(handler: IMessageHeartbeatHandler): void;
        /**
         * 注册发送方向的心跳处理器。
         * @param handler 心跳处理器实例。
         */
        registerSendHeartHandler(handler: IMessageHeartbeatHandler): void;
        /**
         * 注册接收方向的心跳处理器。
         * @param handler 心跳处理器实例。
         */
        registerReceiveHeartHandler(handler: IMessageHeartbeatHandler): void;
        /**
         * 发起连接流程。
         * 子类通常会在 `super.connect` 成功后执行具体的连接实现。
         * @param address 目标地址。
         * @param protocols 可选子协议。
         * @returns 是否允许继续连接。
         */
        connect(address: string, protocols?: string | string[]): Promise<boolean>;
        /**
         * 在发起新一轮连接前静默清理残留 socket，避免误标记为 Manual 关闭从而打断自动重连记录。
         */
        protected _cleanupSocketBeforeReconnect(): void;
        /**
         * 关闭当前网络频道。
         */
        close(): void;
        /**
         * 按指定来源关闭当前网络频道。
         * @param closeSource 关闭来源。
         */
        protected _closeChannel(closeSource: NetChannelCloseSource): void;
        /**
         * 发送消息。
         * @param message 要发送的消息对象。
         */
        send<T extends IMessage>(message: T): void;
        /**
         * 发送消息并等待响应。
         * @param messageObject 请求消息。
         * @param rpcTimeout RPC 超时时间，单位为毫秒。
         * @returns 响应结果。
         */
        sendAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): Promise<TResult>;
        /**
         * 发送消息并返回可取消的 RPC 句柄。
         * @param messageObject 请求消息。
         * @param rpcTimeout RPC 超时时间，单位为毫秒。
         * @returns 可取消的 RPC 句柄。
         */
        sendCancelableAsync<T extends IMessage, TResult extends IResponseMessage>(messageObject: T, rpcTimeout?: number): INetRpcRequest<TResult>;
        /**
         * 默认心跳间隔时长，单位为秒。
         * @default 30
        */
        private readonly defaultHeartBeatInterval;
        /**
         * 默认丢失心跳后断开连接的次数。
         * @default 10
        */
        private readonly defaultMissHeartBeatCountByClose;
        protected readonly _sendMessagePoolQueue: Queue<NetRequestObject>;
        protected readonly _networkChannelHelper: INetChannelHelper;
        protected readonly _executionMessageLinkedList: FLFrameworkLinkedList<NetResponseObject>;
        protected readonly _messageHandlerList: MessageHandlerType[];
        private _messageSendHandler;
        private _messageReceiveHeaderHandler;
        private _messageReceiveBodyHandler;
        private _messageDecompressHandler;
        private _messageCompressHandler;
        /**
         * 网络地址类型。
        */
        addressFamily: AddressFamily;
        /**
         * 收到消息时是否重置心跳计时。
         */
        resetHeartBeatElapseSecondsWhenReceiveMsg: boolean;
        /**
         * 丢失心跳后断开连接的次数。
         */
        missHeartBeatCountByClose: number;
        /**
         * 忽略发送日志的消息 ID 列表。
        */
        ignoreSendIds: number[];
        /**
         * 忽略接收日志的消息 ID 列表。
        */
        ignoreReceiveIds: number[];
        /**
         * 当前频道使用的 socket。
        */
        socket: INetSocket | null;
        /**
         * 成功发送的消息数量。
         */
        sendMsgCount: number;
        /**
         * 当前发送队列中的待发送消息数量。
         */
        hasSendMsgCount: number;
        /**
         * 频道接收消息计数。
         */
        receiveMsgCount: number;
        /** 频道 ID。 */
        channelId: number;
        /**
         * 获取是否正在连接（当频道正在连接时为 `true`）。
         */
        isConnecting: boolean;
        protected _isDestroyed: boolean;
        private _isActive;
        /**
         * 数据发送流。
        */
        protected _sendStream: NetSendStream;
        /**
         * 当前通道分配到的下一个 RPC 序号。
        */
        private _nextRpcSequence;
        /** 异步等待请求列表，通过 RPC 异步调用发起的请求会在这里等待返回结果。 */
        private readonly _waitRequestMap;
        /**
         * 当 socket 连接成功时触发。
        */
        onNetChannelConnected?: (channel: NetChannelBase, userData?: Object) => void;
        /**
         * 当 socket 连接关闭时触发。
        */
        onNetChannelClosed?: (channel: NetChannelBase) => void;
        /**
         * 当 socket 频道激活状态变化时触发。
        */
        onNetChannelActiveChanged?: (channel: NetChannelBase, isActive: boolean) => void;
        /**
         * 当 socket 频道丢失心跳消息时触发。
        */
        onNetChannelMissedHeartBeat?: (channel: NetChannelBase, count: number) => void;
        /**
         * 当 socket 频道报错时触发。
        */
        onNetChannelError?: (channel: NetChannelBase, errorCode: NetworkErrorCodeEnum, msg: string) => void;
        /**
         * 获取是否已激活。
        */
        get active(): boolean;
        set active(value: boolean);
        get state(): NetChannelState;
        /**
         * 获取最近一次显式发起连接时使用的地址。
         */
        get lastConnectAddress(): string | null;
        /**
         * 获取最近一次显式发起连接时使用的子协议。
         */
        get lastConnectProtocols(): string | string[] | null;
        /**
         * 获取最近一次通道关闭来源。
         */
        get lastCloseSource(): NetChannelCloseSource;
        /**
         * 构造函数。
         * @param channelId 频道 ID。
         * @param netChannelHelper 网络频道助手。
         * @param rpcTimeout RPC 超时时间，单位为毫秒。
        */
        constructor(channelId: number, netChannelHelper: INetChannelHelper, rpcTimeout: number);
        get messageHeartbeatHandler(): IMessageHeartbeatHandler;
        get messageReceiveHeaderHandler(): IMessageReceiveHeaderHandler;
        get messageReceiveBodyHandler(): IMessageReceiveBodyHandler;
        get messageSendHandler(): IMessageSendHandler;
        get messageCompressHandler(): IMessageCompressHandler;
        get messageDecompressHandler(): IMessageDecompressHandler;
        registerSendHandler(handler: IMessageSendHandler): void;
        registerReceiveHeaderHandler(handler: IMessageReceiveHeaderHandler): void;
        registerReceiveBodyHandler(handler: IMessageReceiveBodyHandler): void;
        registerMessageCompressHandler(handler: IMessageCompressHandler): void;
        registerMessageDecompressHandler(handler: IMessageDecompressHandler): void;
        get isConnected(): boolean;
        /**
         * 更新网络频道。
         * @param elapseSeconds 逻辑流逝时间，单位为秒。
         * @param realElapseSeconds 真实流逝时间，单位为秒。
         * @returns 无返回值。
        */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 处理待发送消息。
        */
        private _processSendList;
        /**
         * 处理接收到的消息。
        */
        private _processReceiveList;
        /**
         * 处理心跳消息。
         * @param realElapseSeconds 真实流逝时间。
        */
        private _processHeartBeatMessage;
        protected _processSendMessage(request: NetRequestObject): boolean;
        protected _clearWaitRequests(): void;
        protected _releasePendingSendRequests(): void;
        protected _releasePendingReceiveMessages(): void;
        private _exucteWaitRequest;
        /**
         * 设置忽略日志的网络 ID 列表。
         * @param ignoreSendIds 忽略发送的消息 ID 列表。
         * @param ignoreReceiveIds 忽略接收的消息 ID 列表。
        */
        setIgnoreLogNetworkIds(ignoreSendIds: number[], ignoreReceiveIds: number[]): void;
        destroy(isDestroy?: boolean): void;
        protected setState(value: NetChannelState): void;
        /**
         * 标记最近一次通道关闭来源。
         * @param closeSource 关闭来源。
         */
        protected _setLastCloseSource(closeSource: NetChannelCloseSource): void;
        protected _resetChannelRuntimeState(): void;
        private _enqueueMessage;
        private _ensureCanSend;
        private _allocateRpcSequence;
        private _shouldHandleAsRpcResponse;
        private _resolveRpcResponseErrorCode;
        private _createRpcResponseError;
        private _tryGetResponseMessage;
        private _startWaitRequest;
        private _rejectWaitRequestForSendFailure;
        private _createRejectedRpcRequest;
    }
}
declare module "src/network/stream/length-prefixed-packet-framer" {
    import { NetDataType } from "src/network/enum/net-enum";
    /**
     * 长度前缀流式分帧器配置。
     * 用于 TCP / KCP 等面向字节流或分片传输协议的粘包拆包与半包重组。
     */
    export interface LengthPrefixedFrameOptions {
        /**
         * 包头长度字段字节数，支持 `2`（uint16）或 `4`（uint32）。默认 `4`。
         */
        headerBytes?: 2 | 4;
        /**
         * 包头长度字段是否使用小端字节序。默认 `false`（网络标准大端序）。
         */
        littleEndian?: boolean;
        /**
         * 包头中的长度值是否包含包头自身字节数。
         * - `false`（默认）：长度值仅表示业务负载（Body）字节数，完整帧长 = `headerBytes + length`；
         * - `true`：长度值表示整帧总字节数，业务负载字节数 = `length - headerBytes`。
         */
        lengthIncludesHeader?: boolean;
        /**
         * 单帧业务负载允许的最大字节数，超出即判定为异常/恶意包头并抛出异常。
         * 默认 `4194304`（4 MB）。
         */
        maxFrameBytes?: number;
        /**
         * 是否允许业务负载长度为 `0` 的空帧（如极简裸心跳）。默认 `false`。
         */
        allowEmptyPayload?: boolean;
        /**
         * 接收重组缓冲区初始字节容量。默认 `4096`。
         */
        initialBufferBytes?: number;
    }
    /**
     * 纯 TypeScript 长度前缀流式拆包/封包器。
     * 具备自动紧凑化缓冲（避免高频 `slice` 分配）、粘包连续拆解、半包等待以及断线重连干净重置能力。
     */
    export class LengthPrefixedPacketFramer {
        private readonly _headerBytes;
        private readonly _littleEndian;
        private readonly _lengthIncludesHeader;
        private readonly _maxFrameBytes;
        private readonly _allowEmptyPayload;
        private readonly _initialBufferBytes;
        private _buffer;
        private _readOffset;
        private _writeOffset;
        constructor(options?: LengthPrefixedFrameOptions);
        /** 当前尚未凑齐完整帧的缓存字节数。 */
        get pendingByteLength(): number;
        /** 包头字节长度（2 或 4）。 */
        get headerBytes(): 2 | 4;
        /**
         * 清空未完成的半包残留数据，并在经历峰值大包扩容后收缩回常规缓冲容量。
         */
        reset(): void;
        /**
         * 将单条业务数据包封装为带长度前缀的字节帧。
         * @param payload 待发送的原始消息负载。
         * @returns 包含长度包头与负载体的完整帧。
         */
        encodeFrame(payload: NetDataType): Uint8Array;
        /**
         * 推入一段底层收到的字节流分片，并提取所有已就绪的完整业务负载帧。
         * @param chunk 底层 Socket 收到的字节流分片。
         * @param outFrames 可选复用的输出数组。
         * @returns 本次解出的完整业务负载帧列表（无完整帧时返回空数组）。
         */
        push(chunk: NetDataType, outFrames?: Uint8Array[]): Uint8Array[];
        private readDeclaredLengthFrom;
        private appendBytes;
    }
}
declare module "src/network/impl/websocket/web-net-socket" {
    import { NetBinaryType, NetDataType } from "src/network/enum/net-enum";
    import { INetSocket } from "src/network/interface/i-net-socket";
    export class WebNetSocket implements INetSocket {
        private _isConnecting;
        private _socket;
        private _connectTask;
        private _address;
        private _protocols?;
        private _isConnected;
        private _binaryType;
        private _onMessage?;
        private _onClose?;
        private _onError?;
        private _onOpen?;
        constructor(address: string, protocols?: string | string[]);
        initHandler(onOpen?: (data: any) => void, onMessage?: (data: any) => void, onClose?: (data: any) => void, onError?: (data: any) => void): void;
        initBinaryType(binaryType?: NetBinaryType): void;
        close(): void;
        shutDown(): void;
        connectAsync(): Promise<boolean>;
        private onOpen;
        private onError;
        private onMessage;
        private onClose;
        send(data: NetDataType): void;
        get isConnected(): boolean;
        private _finishConnectTask;
    }
}
declare module "src/network/impl/websocket/websocket-channel" {
    import { NetCloseEventLike, NetDataType } from "src/network/enum/net-enum";
    import { INetChannelHelper } from "src/network/interface/i-net-channel-helper";
    import { NetSocketFactory } from "src/network/interface/i-net-socket";
    import { NetChannelBase } from "src/network/impl/net-channel-base";
    import { NetRequestObject } from "src/network/impl/net-request-object";
    /**
     * 面向完整消息边界的数据包网络通道实现。
     * 默认使用 `WebNetSocket`，也可通过 `socketFactory` 注入微信/抖音小游戏 `SocketTask` 或自定义跨引擎传输层。
     */
    export class WebSocketChannel extends NetChannelBase {
        protected readonly _socketFactory: NetSocketFactory;
        constructor(channelId: number, networkChannelHelper: INetChannelHelper, rpcTimeout?: number, socketFactory?: NetSocketFactory);
        /**
         * 连接到目标地址。
         * @param address 网络地址。
         * @param protocols 可选子协议。
         * @returns 连接是否成功建立。
         */
        connect(address: string, protocols?: string | string[]): Promise<boolean>;
        /**
         * 执行实际的异步连接流程。
         * @param userData 可选的连接附加数据。
         * @returns 连接是否成功。
         */
        private _connectAsync;
        /**
         * 处理连接成功后的状态初始化。
         * @param userData 可选的连接附加数据。
         * @returns 初始化是否成功。
         */
        protected _onConnected(userData?: Object): boolean;
        /**
         * 处理单条发送请求。
         * @param request 待发送请求对象。
         * @returns 是否发送成功。
         */
        protected _processSendMessage(request: NetRequestObject): boolean;
        /**
         * 对序列化完成的单条逻辑包做传输层封装（子类如 `StreamNetChannel` 可在此添加长度包头）。
         * @param packetData 逻辑数据包。
         * @returns 交给底层 Socket 发送的数据。
         */
        protected _transformOutgoingPacket(packetData: NetDataType): NetDataType;
        /**
         * 接收底层 Socket 回调的原始数据（子类如 `StreamNetChannel` 可覆写做粘包/半包拆帧）。
         * @param rawData 原始网络数据。
         */
        protected _onMessage(rawData: NetDataType): void;
        /**
         * 处理一条已具备完整边界的逻辑数据包。
         * @param data 完整数据包字节或文本。
         */
        protected _dispatchCompletePacket(data: NetDataType): void;
        /**
         * 处理底层连接关闭事件。
         * @param ev 关闭事件对象。
         */
        protected _onClose(ev?: NetCloseEventLike): void;
        /**
         * 获取通道是否已关闭。
         */
        protected get isClosed(): boolean;
    }
}
declare module "src/network/impl/stream/stream-net-channel" {
    import { NetCloseEventLike, NetDataType } from "src/network/enum/net-enum";
    import { INetChannelHelper } from "src/network/interface/i-net-channel-helper";
    import { NetSocketFactory } from "src/network/interface/i-net-socket";
    import { LengthPrefixedFrameOptions } from "src/network/stream/length-prefixed-packet-framer";
    import { WebSocketChannel } from "src/network/impl/websocket/websocket-channel";
    /**
     * 面向字节流传输（TCP / KCP 流模式 / 原生 Socket 桥接）的长度前缀分帧网络通道。
     * 自动在发送端追加长度头，并在接收端处理粘包连续拆解、半包缓存等待、异常帧长度防护以及重连缓冲区清理。
     */
    export class StreamNetChannel extends WebSocketChannel {
        private readonly _framer;
        private readonly _reusableFrames;
        private _reusableFramesInUse;
        constructor(channelId: number, networkChannelHelper: INetChannelHelper, rpcTimeout?: number, socketFactory?: NetSocketFactory, frameOptions?: LengthPrefixedFrameOptions);
        /** 当前流式拆包器中尚未凑齐完整帧的半包残留字节数。 */
        get pendingStreamByteLength(): number;
        close(): void;
        destroy(isDestroy?: boolean): void;
        protected _onConnected(userData?: Object): boolean;
        protected _onClose(ev?: NetCloseEventLike): void;
        protected _transformOutgoingPacket(packetData: NetDataType): NetDataType;
        protected _onMessage(rawData: NetDataType): void;
    }
}
declare module "src/network/adapter/index" {
    /**
     * 网络适配扩展层导出。
     * 该命名空间面向引擎适配器、协议扩展和高级接入代码，
     * 用于集中暴露网络子系统中偏底层但对适配层确实有价值的类型。
     */
    export * from "src/network/helper/base-network-channel-helper";
    export * from "src/network/helper/string-network-channel-helper";
    export * from "src/network/impl/handler/base-message-receive-body-handler";
    export * from "src/network/impl/handler/base-message-receive-header-handler";
    export * from "src/network/impl/handler/base-message-send-handler";
    export * from "src/network/impl/net-channel-base";
    export * from "src/network/impl/net-message-cmd-handler";
    export * from "src/network/impl/net-message-handler";
    export * from "src/network/impl/net-request-object";
    export * from "src/network/impl/net-response-object";
    export * from "src/network/impl/stream/stream-net-channel";
    export * from "src/network/impl/websocket/web-net-socket";
    export * from "src/network/impl/websocket/websocket-channel";
    export * from "src/network/stream/length-prefixed-packet-framer";
    export * from "src/network/stream/net-send-stream";
}
declare module "src/network/helper/index" {
    export * from "src/network/helper/base-network-channel-helper";
    export * from "src/network/helper/string-network-channel-helper";
}
declare module "src/network/interface/i-net-channel-options" {
    import { LengthPrefixedFrameOptions } from "src/network/stream/length-prefixed-packet-framer";
    import { NetSocketFactory } from "src/network/interface/i-net-socket";
    /**
     * 网络通道底层传输模式。
     * - `"packet"`：底层每次 `onMessage` 即代表完整业务数据包（适用于 WebSocket、`wx.connectSocket`、WebRTC DataChannel 等自带消息边界的传输）；
     * - `"stream"`：底层为连续字节流或任意分片（适用于 TCP、KCP 流模式、原生 Socket 桥接），由框架 `LengthPrefixedPacketFramer` 自动完成长度包头封包与粘包/半包拆解。
     */
    export type NetChannelTransportMode = "packet" | "stream";
    /**
     * 创建网络通道时的可选传输层配置。
     */
    export interface NetChannelCreateOptions {
        /**
         * 通道传输模式，默认 `"packet"`。
         */
        transportMode?: NetChannelTransportMode;
        /**
         * 当前通道专属的底层 `INetSocket` 工厂；未传时回退到 `NetworkModule.getSocketFactory()`，再回退到默认 `WebNetSocket`。
         */
        socketFactory?: NetSocketFactory;
        /**
         * 当 `transportMode === "stream"` 时的长度前缀分帧参数。
         */
        frameOptions?: LengthPrefixedFrameOptions;
    }
}
declare module "src/network/interface/i-network-reconnect-context" {
    import { NetChannelCloseSource } from "src/network/enum/net-channel-close-source";
    import { NetworkErrorCodeEnum } from "src/network/enum/network-error-code-enum";
    import { INetChannel } from "src/network/interface/i-net-channel";
    /**
     * 网络重连上下文。
     * 用于向上层重连策略暴露当前通道、关闭来源、历史错误以及下一次尝试次数等信息。
     */
    export interface INetworkReconnectContext {
        /**
         * 当前网络通道实例。
         */
        readonly channel: INetChannel;
        /**
         * 当前网络通道编号。
         */
        readonly channelId: number;
        /**
         * 即将执行的重连尝试次数，从 `1` 开始递增。
         */
        readonly attempt: number;
        /**
         * 上一次成功或显式发起连接时使用的地址。
         */
        readonly address: string | null;
        /**
         * 上一次成功或显式发起连接时使用的子协议。
         */
        readonly protocols: string | string[] | null;
        /**
         * 最近一次通道关闭来源。
         */
        readonly closeSource: NetChannelCloseSource;
        /**
         * 最近一次网络错误码。
         */
        readonly lastErrorCode: NetworkErrorCodeEnum | null;
        /**
         * 最近一次网络错误消息。
         */
        readonly lastErrorMessage: string | null;
    }
}
declare module "src/network/interface/i-network-reconnect-policy" {
    import { INetworkReconnectContext } from "src/network/interface/i-network-reconnect-context";
    /**
     * 网络重连策略接口。
     * 由业务层或上层网络管理器决定是否需要自动重连，以及每次重连前的等待时长。
     */
    export interface INetworkReconnectPolicy {
        /**
         * 判断当前上下文下是否应继续重连。
         * @param context 当前重连上下文。
         * @returns 返回 `true` 时表示允许继续发起重连。
         */
        shouldReconnect(context: INetworkReconnectContext): boolean;
        /**
         * 获取当前这次重连前需要等待的秒数。
         * @param context 当前重连上下文。
         * @returns 等待秒数，小于 `0` 时会按 `0` 处理。
         */
        getReconnectDelaySeconds(context: INetworkReconnectContext): number;
    }
}
declare module "src/network/interface/i-network-diagnostics-snapshot" {
    import { AddressFamily } from "src/network/enum/address-family";
    import { NetChannelCloseSource } from "src/network/enum/net-channel-close-source";
    import { NetChannelState } from "src/network/enum/net-channel-state";
    import { NetworkErrorCodeEnum } from "src/network/enum/network-error-code-enum";
    /**
     * 网络通道待重连诊断信息。
     */
    export interface INetworkPendingReconnectInfo {
        /**
         * 通道编号。
         */
        readonly channelId: number;
        /**
         * 当前重连尝试次数。
         */
        readonly attempt: number;
        /**
         * 重连调度代际编号。
         */
        readonly generation: number;
        /**
         * 当前是否已经进入连接流程。
         */
        readonly isConnecting: boolean;
        /**
         * 剩余重连等待时间，单位秒。
         */
        readonly remainingDelaySeconds: number;
    }
    /**
     * 网络通道诊断信息。
     */
    export interface INetworkChannelDiagnosticsInfo {
        /**
         * 通道编号。
         */
        readonly channelId: number;
        /**
         * 通道当前状态。
         */
        readonly state: NetChannelState;
        /**
         * 当前是否已连接。
         */
        readonly isConnected: boolean;
        /**
         * 当前是否正在连接。
         */
        readonly isConnecting: boolean;
        /**
         * 当前是否处于激活状态。
         */
        readonly active: boolean;
        /**
         * 网络地址族。
         */
        readonly addressFamily: AddressFamily;
        /**
         * 最近一次连接地址。
         */
        readonly lastConnectAddress: string | null;
        /**
         * 最近一次连接子协议。
         */
        readonly lastConnectProtocols: string | string[] | null;
        /**
         * 最近一次关闭来源。
         */
        readonly lastCloseSource: NetChannelCloseSource;
        /**
         * 成功发送消息数量。
         */
        readonly sendMsgCount: number;
        /**
         * 当前待发送消息数量。
         */
        readonly pendingSendMsgCount: number;
        /**
         * 已接收消息数量。
         */
        readonly receiveMsgCount: number;
        /**
         * 已丢失心跳数量。
         */
        readonly missedHeartBeatCount: number;
        /**
         * 心跳发送间隔，单位秒。
         */
        readonly heartBeatIntervalSeconds: number;
        /**
         * 心跳超时时间，单位秒。
         */
        readonly heartBeatTimeoutSeconds: number;
        /**
         * 最近一次错误码。
         */
        readonly lastErrorCode: NetworkErrorCodeEnum | null;
        /**
         * 最近一次错误信息。
         */
        readonly lastErrorMessage: string | null;
        /**
         * 当前待重连信息。
         */
        readonly pendingReconnect: INetworkPendingReconnectInfo | null;
    }
    /**
     * 网络模块诊断快照。
     */
    export interface INetworkDiagnosticsSnapshot {
        /**
         * 当前网络通道数量。
         */
        readonly channelCount: number;
        /**
         * 当前是否启用自动重连策略。
         */
        readonly reconnectPolicyEnabled: boolean;
        /**
         * 当前待重连通道数量。
         */
        readonly pendingReconnectCount: number;
        /**
         * 网络通道诊断列表。
         */
        readonly channels: INetworkChannelDiagnosticsInfo[];
        /**
         * 待重连诊断列表。
         */
        readonly pendingReconnects: INetworkPendingReconnectInfo[];
    }
}
declare module "src/network/event-args/network-closed-event-args" {
    import { GameEventArgs } from "src/event/game-event-args";
    import { INetChannel } from "src/network/interface/i-net-channel";
    export class NetworkClosedEventArgs extends GameEventArgs {
        /**
         * 网络频道。
         */
        networkChannel: INetChannel;
        clear(): void;
        constructor();
        /**
         * 创建网络连接关闭事件。
         * @param networkChannel 网络频道。
         * @returns 网络连接关闭事件。
         */
        static create(networkChannel: INetChannel): NetworkClosedEventArgs;
    }
}
declare module "src/network/event-args/network-connected-event-args" {
    import { GameEventArgs } from "src/event/game-event-args";
    import { INetChannel } from "src/network/interface/i-net-channel";
    export class NetworkConnectedEventArgs extends GameEventArgs {
        /**
         * 网络频道。
         */
        networkChannel: INetChannel;
        /**
         * 用户自定义数据。
         */
        userData: Object | null;
        clear(): void;
        constructor();
        /**
         * 创建网络连接事件。
         * @param networkChannel 网络频道。
         * @param userData 用户自定义数据。
         * @returns 网络连接事件。
         */
        static create(networkChannel: INetChannel, userData?: Object | null): NetworkConnectedEventArgs;
    }
}
declare module "src/network/event-args/network-error-event-args" {
    import { GameEventArgs } from "src/event/game-event-args";
    import { NetworkErrorCodeEnum } from "src/network/enum/network-error-code-enum";
    import { INetChannel } from "src/network/interface/i-net-channel";
    export class NetworkErrorEventArgs extends GameEventArgs {
        /**
         * 网络频道。
         */
        networkChannel: INetChannel;
        errorCode: NetworkErrorCodeEnum;
        errorMsg: string;
        clear(): void;
        constructor();
        /**
         * 创建网络错误事件。
         * @param networkChannel 网络频道。
         * @param errorCode 错误码。
         * @param message 错误信息。
         * @returns 网络错误事件。
         */
        static create(networkChannel: INetChannel, errorCode: NetworkErrorCodeEnum, message: string): NetworkErrorEventArgs;
    }
}
declare module "src/network/event-args/network-miss-heartbeat-event-args" {
    import { GameEventArgs } from "src/event/game-event-args";
    import { INetChannel } from "src/network/interface/i-net-channel";
    export class NetworkMissHeartBeatEventArgs extends GameEventArgs {
        /**
         * 网络频道。
         */
        networkChannel: INetChannel;
        /**
         * 丢失心跳的次数。
         */
        missCount: number;
        clear(): void;
        constructor();
        /**
         * 创建网络丢失心跳事件。
         * @param networkChannel 网络频道。
         * @param missCount 心跳包已丢失次数。
         * @returns 网络丢失心跳事件。
         */
        static create(networkChannel: INetChannel, missCount: number): NetworkMissHeartBeatEventArgs;
    }
}
declare module "src/network/interface/i-network-module" {
    import { FLEventHandlerType } from "src/base/data-struct/type";
    import { NetworkClosedEventArgs } from "src/network/event-args/network-closed-event-args";
    import { NetworkConnectedEventArgs } from "src/network/event-args/network-connected-event-args";
    import { NetworkErrorEventArgs } from "src/network/event-args/network-error-event-args";
    import { NetworkMissHeartBeatEventArgs } from "src/network/event-args/network-miss-heartbeat-event-args";
    import { NetChannelState } from "src/network/enum/net-channel-state";
    import { INetChannel } from "src/network/interface/i-net-channel";
    import { INetChannelHelper } from "src/network/interface/i-net-channel-helper";
    import { NetChannelCreateOptions } from "src/network/interface/i-net-channel-options";
    import { NetSocketFactory } from "src/network/interface/i-net-socket";
    import { INetworkDiagnosticsSnapshot } from "src/network/interface/i-network-diagnostics-snapshot";
    import { INetworkReconnectPolicy } from "src/network/interface/i-network-reconnect-policy";
    /**
     * 网络模块接口，统一管理网络通道的创建、查询、底层传输注入和事件分发。
     */
    export interface INetworkModule {
        /**
         * 当前网络通道数量。
         * @returns 已创建的网络通道数量。
         */
        get channelCount(): number;
        /**
         * 网络连接成功事件。
         */
        networkConnectedEvent: FLEventHandlerType<NetworkConnectedEventArgs>;
        /**
         * 网络连接关闭事件。
         */
        networkClosedEvent: FLEventHandlerType<NetworkClosedEventArgs>;
        /**
         * 心跳丢失事件。
         */
        networkMissHeartBeatEvent: FLEventHandlerType<NetworkMissHeartBeatEventArgs>;
        /**
         * 网络异常事件。
         */
        networkErrorEvent: FLEventHandlerType<NetworkErrorEventArgs>;
        /**
         * 当前自动重连策略。
         * 未设置时表示关闭自动重连调度。
         */
        reconnectPolicy: INetworkReconnectPolicy | null;
        /**
         * 设置全局默认底层 `INetSocket` 工厂（如小游戏 `wx.connectSocket` 或 GodotJS WebSocket/TCP 桥接）。
         * 传入 `null` 时回退到内置 `WebNetSocket`。
         * @param socketFactory Socket 创建工厂或 `null`。
         */
        setSocketFactory(socketFactory: NetSocketFactory | null): void;
        /**
         * 获取当前全局默认底层 `INetSocket` 工厂。
         * @returns 已注入的工厂函数，未注入时返回 `null`。
         */
        getSocketFactory(): NetSocketFactory | null;
        /**
         * 检查指定通道是否存在。
         * @param channelId 通道编号。
         * @returns 是否存在对应通道。
         */
        hasNetChannel(channelId: number): boolean;
        /**
         * 获取指定通道实例。
         * @param channelId 通道编号。
         * @returns 网络通道实例。
         * @throws 当通道不存在时抛出异常。
         */
        getNetChannel(channelId: number): INetChannel;
        /**
         * 获取指定通道当前状态。
         * @param channelId 通道编号。
         * @returns 通道存在时返回当前状态，不存在时返回 `null`。
         */
        getNetChannelState(channelId: number): NetChannelState | null;
        /**
         * 按状态获取网络通道列表。
         * @param state 目标状态枚举值。
         * @param outList 输出列表，传入后会复用该列表。
         * @returns 所有匹配状态的网络通道列表。
         */
        getNetChannelsByState(state: NetChannelState, outList?: INetChannel[]): INetChannel[];
        /**
         * 获取全部通道。
         * @param outList 输出列表，传入后会复用该列表。
         * @returns 网络通道列表。
         */
        getAllNetChannel(outList?: INetChannel[]): INetChannel[];
        /**
         * 导出当前网络模块诊断快照。
         * @returns 网络模块运行态诊断数据。
         */
        dumpDiagnosticsSnapshot(): INetworkDiagnosticsSnapshot;
        /**
         * 销毁指定通道。
         * @param channelId 通道编号。
         * @returns 是否销毁成功。
         */
        destroyNetChannel(channelId: number): boolean;
        /**
         * 创建网络通道。
         * @param channelId 通道编号。
         * @param networkChannelHelper 网络通道辅助器。
         * @param rpcTimeout RPC 超时时间（毫秒）。
         * @param options 可选传输层配置（支持切换 `"packet"` / `"stream"` 分帧模式与自定义 `socketFactory`）。
         * @returns 新创建的网络通道实例。
         */
        createNetChannel(channelId: number, networkChannelHelper: INetChannelHelper, rpcTimeout: number, options?: NetChannelCreateOptions): INetChannel;
        /**
         * 取消指定通道当前已排队的自动重连。
         * @param channelId 通道编号。
         * @returns 是否成功取消。
         */
        cancelReconnect(channelId: number): boolean;
    }
}
declare module "src/network/event-args/index" {
    export * from "src/network/event-args/network-closed-event-args";
    export * from "src/network/event-args/network-connected-event-args";
    export * from "src/network/event-args/network-error-event-args";
    export * from "src/network/event-args/network-miss-heartbeat-event-args";
}
declare module "src/network/impl/network-module" {
    import { FLEventHandlerType } from "src/base/data-struct/type";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { NetChannelState } from "src/network/enum/net-channel-state";
    import { NetworkClosedEventArgs } from "src/network/event-args/network-closed-event-args";
    import { NetworkConnectedEventArgs } from "src/network/event-args/network-connected-event-args";
    import { NetworkErrorEventArgs } from "src/network/event-args/network-error-event-args";
    import { NetworkMissHeartBeatEventArgs } from "src/network/event-args/network-miss-heartbeat-event-args";
    import { INetChannel } from "src/network/interface/i-net-channel";
    import { INetChannelHelper } from "src/network/interface/i-net-channel-helper";
    import { NetChannelCreateOptions } from "src/network/interface/i-net-channel-options";
    import { NetSocketFactory } from "src/network/interface/i-net-socket";
    import { INetworkDiagnosticsSnapshot } from "src/network/interface/i-network-diagnostics-snapshot";
    import { INetworkReconnectPolicy } from "src/network/interface/i-network-reconnect-policy";
    import { INetworkModule } from "src/network/interface/i-network-module";
    import { NetChannelBase } from "src/network/impl/net-channel-base";
    export class NetworkModule extends FLFrameworkModule implements INetworkModule {
        private readonly _channelMap;
        private readonly _channelList;
        private readonly _pendingReconnectMap;
        private readonly _channelErrorMap;
        private readonly _reconnectGenerationMap;
        private _networkConnectedEventHandler;
        private _networkClosedEventHandler;
        private _networkMissHeartBeatEventHandler;
        private _networkErrorEventHandler;
        private _reconnectPolicy;
        private _socketFactory;
        get channelCount(): number;
        get diagnosticModuleId(): string;
        get reconnectPolicy(): INetworkReconnectPolicy | null;
        set reconnectPolicy(value: INetworkReconnectPolicy | null);
        constructor();
        setSocketFactory(socketFactory: NetSocketFactory | null): void;
        getSocketFactory(): NetSocketFactory | null;
        networkConnectedEvent: FLEventHandlerType<NetworkConnectedEventArgs>;
        networkClosedEvent: FLEventHandlerType<NetworkClosedEventArgs>;
        networkMissHeartBeatEvent: FLEventHandlerType<NetworkMissHeartBeatEventArgs>;
        networkErrorEvent: FLEventHandlerType<NetworkErrorEventArgs>;
        update(elapseSeconds: number, realElapseSec: number): void;
        destroy(): void;
        shutdown(): void;
        hasNetChannel(channelId: number): boolean;
        getNetChannel(channelId: number): INetChannel;
        getNetChannelState(channelId: number): NetChannelState | null;
        getNetChannelsByState(state: NetChannelState, outList?: INetChannel[]): INetChannel[];
        getAllNetChannel(outList?: INetChannel[]): INetChannel[];
        dumpDiagnosticsSnapshot(): INetworkDiagnosticsSnapshot;
        destroyNetChannel(channelId: number): boolean;
        createNetChannel(channelId: number, networkChannelHelper: INetChannelHelper, rpcTimeout: number, options?: NetChannelCreateOptions): INetChannel;
        cancelReconnect(channelId: number): boolean;
        /**
         * 创建底层网络通道实例。
         * 子类可覆写该方法，或通过 `options` / `setSocketFactory` 注入自定义传输与流式分帧模式。
         * @param channelId 通道编号。
         * @param networkChannelHelper 通道辅助器。
         * @param rpcTimeout RPC 超时时间。
         * @param options 可选传输层配置。
         * @returns 网络通道实例。
         */
        protected createNetChannelInstance(channelId: number, networkChannelHelper: INetChannelHelper, rpcTimeout: number, options?: NetChannelCreateOptions): NetChannelBase;
        private _onNetChannelConnected;
        private _onNetChannelClosed;
        private _onNetChannelMissedHeartBeat;
        private _onNetChannelError;
        private _updateReconnects;
        private _tryReconnect;
        private _scheduleReconnect;
        private _createReconnectContext;
        private createPendingReconnectDiagnosticsInfo;
        private createChannelTraceData;
        private traceNetworkEvent;
    }
}
declare module "src/network/decorator/net-decorator" {
    export type MsgKeyType = string | number;
    export function message(key: MsgKeyType): (target: Object, propertyKey: string, descriptor: TypedPropertyDescriptor<any>) => void;
    /**
     * 网络监听装饰器，只有添加过此类的装饰器才可以在方法前使用message装饰器
     * @returns
    */
    export function handler(target: Object): void;
    /**
     * 网络消息号装饰器
     * @param cmd
     * @returns
     */
    export function cmd(cmd: number | string): (target: Object) => void;
}
declare module "src/network/index" {
    export * as handler from "src/network/interface/handler/index";
    export * as adapter from "src/network/adapter/index";
    export * as helper from "src/network/helper/index";
    export * from "src/network/enum/address-family";
    export * from "src/network/enum/net-channel-close-source";
    export * from "src/network/enum/net-channel-state";
    export * from "src/network/enum/net-enum";
    export * from "src/network/enum/net-message-type";
    export * from "src/network/enum/network-error-code-enum";
    export * from "src/network/interface/handler/index";
    export * from "src/network/interface/i-net-channel-helper";
    export * from "src/network/interface/i-net-channel-options";
    export * from "src/network/interface/i-net-rpc-request";
    export * from "src/network/interface/i-network-reconnect-context";
    export * from "src/network/interface/i-network-reconnect-policy";
    export * from "src/network/interface/message/i-message";
    export * from "src/network/interface/message/i-response-message";
    export * from "src/network/interface/i-net-channel";
    export * from "src/network/interface/i-net-socket";
    export * from "src/network/interface/i-network-diagnostics-snapshot";
    export * from "src/network/interface/i-network-module";
    export * as event from "src/network/event-args/index";
    export * from "src/network/event-args/index";
    export * from "src/network/impl/network-module";
    export * from "src/network/impl/net-channel-base";
    export * from "src/network/impl/websocket/web-net-socket";
    export * from "src/network/impl/websocket/websocket-channel";
    export * from "src/network/impl/stream/stream-net-channel";
    export * as netDecorator from "src/network/decorator/net-decorator";
    export * from "src/network/decorator/net-decorator";
    export * from "src/network/impl/net-request-object";
    export * from "src/network/impl/net-message-cmd-handler";
    export * from "src/network/impl/net-message-handler";
    export * from "src/network/impl/net-rpc-request";
    export * from "src/network/impl/net-rpc-response-error";
    export * from "src/network/impl/net-response-object";
    export * from "src/network/stream/length-prefixed-packet-framer";
    export * from "src/network/stream/net-send-stream";
}
declare module "src/localization/language-type" {
    /** 本地化语言类型枚举。 */
    export enum LanguageType {
        /** 未指定语言类型。 */
        Unspecified = 0,
        /** 南非荷兰语。 */
        Afrikaans = 1,
        /** 阿尔巴尼亚语。 */
        Albanian = 2,
        /** 阿拉伯语。 */
        Arabic = 3,
        /** 巴斯克语。 */
        Basque = 4,
        /** 白俄罗斯语。 */
        Belarusian = 5,
        /** 保加利亚语。 */
        Bulgarian = 6,
        /** 加泰罗尼亚语。 */
        Catalan = 7,
        /** 简体中文。 */
        ChineseSimplified = 8,
        /** 繁体中文。 */
        ChineseTraditional = 9,
        /** 克罗地亚语。 */
        Croatian = 10,
        /** 捷克语。 */
        Czech = 11,
        /** 丹麦语。 */
        Danish = 12,
        /** 荷兰语。 */
        Dutch = 13,
        /** 英语。 */
        English = 14,
        /** 爱沙尼亚语。 */
        Estonian = 15,
        /** 法罗语。 */
        Faroese = 16,
        /** 芬兰语。 */
        Finnish = 17,
        /** 法语。 */
        French = 18,
        /** 格鲁吉亚语。 */
        Georgian = 19,
        /** 德语。 */
        German = 20,
        /** 希腊语。 */
        Greek = 21,
        /** 希伯来语。 */
        Hebrew = 22,
        /** 匈牙利语。 */
        Hungarian = 23,
        /** 冰岛语。 */
        Icelandic = 24,
        /** 印度尼西亚语。 */
        Indonesian = 25,
        /** 意大利语。 */
        Italian = 26,
        /** 日语。 */
        Japanese = 27,
        /** 韩语。 */
        Korean = 28,
        /** 拉脱维亚语。 */
        Latvian = 29,
        /** 立陶宛语。 */
        Lithuanian = 30,
        /** 马其顿语。 */
        Macedonian = 31,
        /** 马拉雅拉姆语。 */
        Malayalam = 32,
        /** 挪威语。 */
        Norwegian = 33,
        /** 波斯语。 */
        Persian = 34,
        /** 波兰语。 */
        Polish = 35,
        /** 巴西葡萄牙语。 */
        PortugueseBrazil = 36,
        /** 葡萄牙葡萄牙语。 */
        PortuguesePortugal = 37,
        /** 罗马尼亚语。 */
        Romanian = 38,
        /** 俄语。 */
        Russian = 39,
        /** 塞尔维亚-克罗地亚语。 */
        SerboCroatian = 40,
        /** 塞尔维亚西里尔字母。 */
        SerbianCyrillic = 41,
        /** 塞尔维亚拉丁字母。 */
        SerbianLatin = 42,
        /** 斯洛伐克语。 */
        Slovak = 43,
        /** 斯洛文尼亚语。 */
        Slovenian = 44,
        /** 西班牙语。 */
        Spanish = 45,
        /** 瑞典语。 */
        Swedish = 46,
        /** 泰语。 */
        Thai = 47,
        /** 土耳其语。 */
        Turkish = 48,
        /** 乌克兰语。 */
        Ukrainian = 49,
        /** 越南语。 */
        Vietnamese = 50
    }
}
declare module "src/localization/i-localization-helper" {
    import { LanguageType } from "src/localization/language-type";
    /**
     * 本地化辅助器接口。
     * 用于提供宿主环境中的系统语言等基础信息。
     */
    export interface ILocalizationHelper {
        /**
         * 当前宿主环境识别出的系统语言类型。
         * @returns 系统语言对应的语言类型枚举值。
         */
        get systemLanguageType(): LanguageType;
    }
}
declare module "src/localization/event-args/localization-language-changed-event-args" {
    import { FlFrameworkEventArgs } from "src/base/framework/core/fl-framework-event-args";
    import { LanguageType } from "src/localization/language-type";
    export class LocalizationLanguageChangedEventArgs extends FlFrameworkEventArgs {
        private _previousLanguage;
        private _currentLanguage;
        get previousLanguage(): LanguageType;
        get currentLanguage(): LanguageType;
        static create(previousLanguage: LanguageType, currentLanguage: LanguageType): LocalizationLanguageChangedEventArgs;
        clear(): void;
    }
}
declare module "src/localization/i-localization-source" {
    import { LocalizationTextMap } from "src/localization/i-localization-module";
    import { LanguageType } from "src/localization/language-type";
    /**
     * 本地化数据源接口。
     * 用于从文件、远端接口或其它来源加载多语言文本。
     */
    export interface ILocalizationSource {
        /**
         * 加载指定语言的文本映射表。
         * @param language 目标语言类型。
         * @returns 文本映射表；允许同步或异步返回。
         */
        loadTexts(language: LanguageType): Promise<LocalizationTextMap | null> | LocalizationTextMap | null;
    }
}
declare module "src/localization/i-localization-storage" {
    import { LanguageType } from "src/localization/language-type";
    /**
     * 本地化存储器接口。
     * 用于保存和恢复用户选择的语言设置。
     */
    export interface ILocalizationStorage {
        /**
         * 读取已保存的语言设置。
         * @returns 已保存的语言类型；不存在时返回 null。
         */
        loadLanguage(): Promise<LanguageType | null> | LanguageType | null;
        /**
         * 保存语言设置。
         * @param language 要保存的语言类型。
         * @returns 保存任务结果；允许同步或异步返回。
         */
        saveLanguage(language: LanguageType): Promise<void> | void;
    }
}
declare module "src/localization/i-localization-module" {
    import { FLEventHandlerType } from "src/base/data-struct/type";
    import { LocalizationLanguageChangedEventArgs } from "src/localization/event-args/localization-language-changed-event-args";
    import { ILocalizationHelper } from "src/localization/i-localization-helper";
    import { ILocalizationSource } from "src/localization/i-localization-source";
    import { ILocalizationStorage } from "src/localization/i-localization-storage";
    import { LanguageType } from "src/localization/language-type";
    /** 本地化文本映射表。 */
    export type LocalizationTextMap = Record<string, string>;
    /** 本地化格式化参数。 */
    export type LocalizationFormatArgs = Array<string | number | boolean | null | undefined> | Record<string, unknown>;
    /**
     * 本地化模块接口。
     * 负责语言切换、文本查询、文本加载、文本持久化以及格式化输出。
     */
    export interface ILocalizationModule {
        /** 语言切换事件。 */
        languageChangedEvent: FLEventHandlerType<LocalizationLanguageChangedEventArgs>;
        /**
         * 当前生效的语言类型。
         * @returns 当前正在使用的语言类型枚举值。
         */
        get language(): LanguageType;
        /**
         * 当前配置的兜底语言类型。
         * @returns 当前兜底语言对应的语言类型枚举值。
         */
        get fallbackLanguage(): LanguageType;
        /**
         * 设置本地化辅助器。
         * @param helper 用于提供系统语言等宿主信息的辅助器实例。
         */
        setLocalizationHelper(helper: ILocalizationHelper): void;
        /**
         * 设置本地化数据源。
         * @param source 用于加载多语言文本的数据源实例。
         */
        setLocalizationSource(source: ILocalizationSource): void;
        /**
         * 设置本地化存储器。
         * @param storage 用于持久化语言设置的存储器实例。
         */
        setLocalizationStorage(storage: ILocalizationStorage): void;
        /**
         * 使用系统语言作为当前语言。
         * @param defaultLanguage 当系统语言不可用时使用的默认语言。
         * @returns 最终生效的语言类型。
         */
        useSystemLanguage(defaultLanguage?: LanguageType): LanguageType;
        /**
         * 设置当前语言。
         * @param language 目标语言类型。
         */
        setLanguage(language: LanguageType): void;
        /**
         * 设置兜底语言。
         * @param language 兜底语言类型。
         */
        setFallbackLanguage(language: LanguageType): void;
        /**
         * 判断指定语言下是否存在某条文本。
         * @param key 文本键。
         * @param language 目标语言类型，未传时使用当前语言。
         * @returns 是否存在对应文本。
         */
        hasText(key: string, language?: LanguageType): boolean;
        /**
         * 获取指定语言下的文本内容。
         * @param key 文本键。
         * @param language 目标语言类型，未传时使用当前语言。
         * @param defaultValue 未命中时返回的默认文本。
         * @returns 查询到的文本内容。
         */
        getText(key: string, language?: LanguageType, defaultValue?: string): string;
        /**
         * 获取并格式化指定文本。
         * @param key 文本键。
         * @param args 格式化参数，支持数组占位符和命名占位符。
         * @param language 目标语言类型，未传时使用当前语言。
         * @param defaultValue 未命中时返回的默认文本。
         * @returns 格式化后的文本内容。
         */
        format(key: string, args?: LocalizationFormatArgs, language?: LanguageType, defaultValue?: string): string;
        /**
         * 写入单条文本。
         * @param language 语言类型。
         * @param key 文本键。
         * @param value 文本值。
         */
        setText(language: LanguageType, key: string, value: string): void;
        /**
         * 批量写入文本表。
         * @param language 语言类型。
         * @param texts 文本映射表。
         * @param replace 是否整体替换该语言现有文本。
         */
        addTexts(language: LanguageType, texts: LocalizationTextMap, replace?: boolean): void;
        /**
         * 删除指定文本。
         * @param language 语言类型。
         * @param key 文本键。
         * @returns 是否删除成功。
         */
        removeText(language: LanguageType, key: string): boolean;
        /**
         * 清空文本数据。
         * @param language 指定时只清空该语言文本，未传时清空全部文本。
         */
        clearTexts(language?: LanguageType): void;
        /**
         * 异步加载指定语言的文本。
         * @param language 目标语言类型，未传时使用当前语言。
         * @param replace 是否替换已存在文本。
         * @returns 加载得到的文本映射表。
         */
        loadTextsAsync(language?: LanguageType, replace?: boolean): Promise<LocalizationTextMap>;
        /**
         * 重新加载当前语言的文本。
         * @param replace 是否替换已存在文本。
         * @returns 重新加载后的文本映射表。
         */
        reloadCurrentLanguageTextsAsync(replace?: boolean): Promise<LocalizationTextMap>;
        /**
         * 从持久化存储恢复语言设置。
         * @param defaultLanguage 当存储中没有语言信息时使用的默认语言。
         * @returns 恢复后的语言类型。
         */
        restoreLanguageAsync(defaultLanguage?: LanguageType): Promise<LanguageType>;
        /**
         * 持久化当前语言设置。
         * @returns 持久化任务结果。
         */
        persistLanguageAsync(): Promise<void>;
    }
}
declare module "src/localization/i-locallization-module" {
    /**
     * 兼容旧拼写的本地化模块导出。
     * @deprecated 请改用 "./i-localization-module"。
     */
    export * from "src/localization/i-localization-module";
}
declare module "src/localization/localization-module" {
    import { FLEventHandlerType } from "src/base/data-struct/type";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { ILocalizationHelper } from "src/localization/i-localization-helper";
    import { ILocalizationModule, LocalizationFormatArgs, LocalizationTextMap } from "src/localization/i-localization-module";
    import { LocalizationLanguageChangedEventArgs } from "src/localization/event-args/localization-language-changed-event-args";
    import { ILocalizationSource } from "src/localization/i-localization-source";
    import { ILocalizationStorage } from "src/localization/i-localization-storage";
    import { LanguageType } from "src/localization/language-type";
    export class LocalizationModule extends FLFrameworkModule implements ILocalizationModule {
        private readonly _textMap;
        private readonly _languageChangedEventHandler;
        private _helper;
        private _source;
        private _storage;
        private _language;
        private _fallbackLanguage;
        private _lifecycleEpoch;
        languageChangedEvent: FLEventHandlerType<LocalizationLanguageChangedEventArgs>;
        get language(): LanguageType;
        get fallbackLanguage(): LanguageType;
        get needsUpdate(): boolean;
        update(elapseSeconds: number, realElapseSec: number): void;
        destroy(): void;
        setLocalizationHelper(helper: ILocalizationHelper): void;
        setLocalizationSource(source: ILocalizationSource): void;
        setLocalizationStorage(storage: ILocalizationStorage): void;
        useSystemLanguage(defaultLanguage?: LanguageType): LanguageType;
        setLanguage(language: LanguageType): void;
        setFallbackLanguage(language: LanguageType): void;
        hasText(key: string, language?: LanguageType): boolean;
        getText(key: string, language?: LanguageType, defaultValue?: string): string;
        format(key: string, args?: LocalizationFormatArgs, language?: LanguageType, defaultValue?: string): string;
        setText(language: LanguageType, key: string, value: string): void;
        addTexts(language: LanguageType, texts: LocalizationTextMap, replace?: boolean): void;
        removeText(language: LanguageType, key: string): boolean;
        clearTexts(language?: LanguageType): void;
        loadTextsAsync(language?: LanguageType, replace?: boolean): Promise<LocalizationTextMap>;
        reloadCurrentLanguageTextsAsync(replace?: boolean): Promise<LocalizationTextMap>;
        restoreLanguageAsync(defaultLanguage?: LanguageType): Promise<LanguageType>;
        persistLanguageAsync(): Promise<void>;
        private resolveLanguage;
        private findText;
        private getOrCreateTextMap;
        private formatText;
        private ensureLanguage;
        private ensureKey;
        private emitLanguageChanged;
        private isLanguageValue;
        private isLocalizationTextMap;
    }
}
declare module "src/localization/event-args/index" {
    export * from "src/localization/event-args/localization-language-changed-event-args";
}
declare module "src/localization/sources/json-localization-source" {
    import { ILocalizationSource } from "src/localization/i-localization-source";
    import { LocalizationTextMap } from "src/localization/i-localization-module";
    import { LanguageType } from "src/localization/language-type";
    export type LocalizationJsonRegistry = Record<string, LocalizationTextMap>;
    /**
     * JSON本地化数据源options接口。
     */
    export interface JsonLocalizationSourceOptions {
        /**
* languagekey解析器。
*/
        languageKeyResolver?: (language: LanguageType) => string;
    }
    export class JsonLocalizationSource implements ILocalizationSource {
        private readonly _registry;
        private readonly _languageKeyResolver;
        constructor(registry: LocalizationJsonRegistry, options?: JsonLocalizationSourceOptions);
        loadTexts(language: LanguageType): LocalizationTextMap | null;
    }
}
declare module "src/localization/sources/remote-localization-source" {
    import { HttpRequestHeaders } from "src/http/http-enum";
    import { IHttpModule } from "src/http/i-http-module";
    import { IHttpTransportBackend } from "src/http/i-http-transport-backend";
    import { ILocalizationSource } from "src/localization/i-localization-source";
    import { LocalizationTextMap } from "src/localization/i-localization-module";
    import { LanguageType } from "src/localization/language-type";
    /**
     * 跨平台 `fetch` 请求初始化参数契约（兼容标准 `RequestInit` 且不依赖全局 `DOM` 类型库）。
     */
    export interface RemoteLocalizationRequestInit {
        /** 请求方法。 */
        method?: string;
        /** 请求头集合。 */
        headers?: Record<string, string> | [string, string][] | object;
        /** 请求体载荷。 */
        body?: string | ArrayBuffer | ArrayBufferView | object | null;
        /** 跨域模式。 */
        mode?: string;
        /** 凭证携带策略。 */
        credentials?: string;
        /** 缓存模式。 */
        cache?: string;
        /** 重定向策略。 */
        redirect?: string;
        /** 引用来源。 */
        referrer?: string;
        /** 中止信号对象。 */
        signal?: object | null;
    }
    /**
     * 跨平台 `fetch` 响应最小契约。
     */
    export interface RemoteLocalizationFetchResponse {
        /** 状态码是否在 200-299 范围内。 */
        readonly ok: boolean;
        /** HTTP 状态码。 */
        readonly status: number;
        /** HTTP 状态描述文本。 */
        readonly statusText: string;
        /**
         * 解析 JSON 响应体。
         * @returns 解析后的 JSON 数据。
         */
        json(): Promise<unknown>;
    }
    /**
     * 跨平台自定义 `fetch` 请求函数签名。
     */
    export type RemoteLocalizationFetcher = (input: string, init?: RemoteLocalizationRequestInit) => Promise<RemoteLocalizationFetchResponse>;
    /**
     * 远程本地化数据源配置接口。
     */
    export interface RemoteLocalizationSourceOptions {
        /**
         * URL 构建器。
         */
        urlBuilder: (language: LanguageType) => string;
        /**
         * 响应转换函数。
         */
        transform?: (data: unknown, language: LanguageType) => LocalizationTextMap;
        /**
         * 基于 `fetch` 时的请求初始化参数。
         */
        requestInit?: RemoteLocalizationRequestInit;
        /**
         * 自定义 `fetch` 请求器。
         */
        fetcher?: RemoteLocalizationFetcher;
        /**
         * 可选的框架 `IHttpModule` 实例（用于无全局 `fetch` 的小游戏或 GodotJS 宿主）。
         */
        httpModule?: IHttpModule;
        /**
         * 可选的跨引擎 `IHttpTransportBackend` 实例（优先级次于 `httpModule`，高于默认 `fetch`）。
         */
        httpBackend?: IHttpTransportBackend;
        /**
         * 通过 `httpModule` 或 `httpBackend` 请求时的自定义请求头。
         */
        headers?: HttpRequestHeaders;
        /**
         * 通过 `httpModule` 或 `httpBackend` 请求时的超时时间（毫秒）。
         */
        timeoutMs?: number;
    }
    export class RemoteLocalizationSource implements ILocalizationSource {
        private readonly _urlBuilder;
        private readonly _transform;
        private readonly _requestInit?;
        private readonly _fetcher?;
        private readonly _httpModule?;
        private readonly _httpBackend?;
        private readonly _headers?;
        private readonly _timeoutMs?;
        constructor(options: RemoteLocalizationSourceOptions);
        loadTexts(language: LanguageType): Promise<LocalizationTextMap | null>;
        private fetchRawData;
        private resolveDefaultFetcher;
    }
}
declare module "src/localization/sources/index" {
    export * from "src/localization/sources/json-localization-source";
    export * from "src/localization/sources/remote-localization-source";
}
declare module "src/localization/storage/browser-localization-storage" {
    import { ILocalizationStorage } from "src/localization/i-localization-storage";
    import { LanguageType } from "src/localization/language-type";
    export class BrowserLocalizationStorage implements ILocalizationStorage {
        private readonly _storageKey;
        constructor(_storageKey?: string);
        loadLanguage(): LanguageType | null;
        saveLanguage(language: LanguageType): void;
    }
}
declare module "src/localization/storage/index" {
    export * from "src/localization/storage/browser-localization-storage";
}
declare module "src/localization/index" {
    /**
     * 本地化模块公共导出。
     * 包含语言枚举、本地化模块、事件参数以及数据源和存储扩展点。
     */
    export * from "src/localization/i-localization-helper";
    export * from "src/localization/i-localization-module";
    export * from "src/localization/i-localization-source";
    export * from "src/localization/i-localization-storage";
    export * from "src/localization/i-locallization-module";
    export * from "src/localization/language-type";
    export * from "src/localization/localization-module";
    export * as event from "src/localization/event-args/index";
    export * from "src/localization/event-args/index";
    export * as sources from "src/localization/sources/index";
    export * from "src/localization/sources/index";
    export * as storage from "src/localization/storage/index";
    export * from "src/localization/storage/index";
}
declare module "src/diagnostics/i-runtime-diagnostics-provider" {
    import { RuntimeDiagnosticsCaptureContext, RuntimeDiagnosticsSection } from "src/diagnostics/runtime-diagnostics-types";
    /**
     * 运行时诊断 provider。
     */
    export interface IRuntimeDiagnosticsProvider<TData = unknown> {
        /**
         * Provider 唯一编号。
         */
        readonly id: string;
        /**
         * Provider 展示标题。
         */
        readonly title?: string;
        /**
         * 捕获当前 provider 对应的诊断区块。
         * @param context 当前采集上下文。
         * @returns 诊断区块；返回 `null` 表示本次无输出。
         */
        capture(context: RuntimeDiagnosticsCaptureContext): RuntimeDiagnosticsSection<TData> | null | undefined;
    }
}
declare module "src/diagnostics/i-runtime-diagnostics-module" {
    import { IRuntimeDiagnosticsProvider } from "src/diagnostics/i-runtime-diagnostics-provider";
    import { RuntimeDiagnosticsCaptureOptions, RuntimeDiagnosticsSnapshot } from "src/diagnostics/runtime-diagnostics-types";
    /**
     * 运行时诊断模块接口。
     */
    export interface IRuntimeDiagnosticsModule {
        /**
         * 获取当前已注册 provider 数量。
         * @returns Provider 数量。
         */
        get providerCount(): number;
        /**
         * 注册诊断 provider。
         * @param provider 诊断 provider。
         * @returns 注册成功时返回 `true`，编号重复时返回 `false`。
         */
        registerProvider(provider: IRuntimeDiagnosticsProvider): boolean;
        /**
         * 注销诊断 provider。
         * @param providerId Provider 编号。
         * @returns 成功注销时返回 `true`。
         */
        unregisterProvider(providerId: string): boolean;
        /**
         * 获取全部 provider 编号。
         * @param outList 输出列表，传入后会复用。
         * @returns Provider 编号列表。
         */
        getProviderIds(outList?: string[]): string[];
        /**
         * 捕获当前运行时诊断总快照。
         * @param options 采集选项。
         * @returns 当前运行时诊断快照。
         */
        captureSnapshot(options?: RuntimeDiagnosticsCaptureOptions): RuntimeDiagnosticsSnapshot;
    }
}
declare module "src/storage/i-storage-backend" {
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
}
declare module "src/storage/memory-storage-backend" {
    import { IStorageBackend } from "src/storage/i-storage-backend";
    /**
     * 内存键值存储后端。
     */
    export class MemoryStorageBackend implements IStorageBackend {
        private readonly _items;
        /**
         * 读取内存存储中的字符串值。
         * @param key 完整后端键。
         * @returns 字符串值；不存在时返回 `null`。
         */
        getItem(key: string): string | null;
        /**
         * 写入内存存储的字符串值。
         * @param key 完整后端键。
         * @param value 字符串值。
         */
        setItem(key: string, value: string): void;
        /**
         * 删除内存存储中的指定键。
         * @param key 完整后端键。
         */
        removeItem(key: string): void;
        /**
         * 清空内存存储的全部键值对。
         */
        clear(): void;
        /**
         * 获取内存存储中的全部键名。
         * @returns 完整后端键名数组。
         */
        getAllKeys(): string[];
    }
}
declare module "src/storage/storage-scope" {
    /**
     * 存储层级类型。
     */
    export enum StorageScopeType {
        /** 全局级，适合设备设置、画质、音量等不绑定账号的数据。 */
        Global = "global",
        /** 账号级，适合登录令牌、账号偏好、服务器列表等数据。 */
        Account = "account",
        /** 角色级，适合角色设置、存档快照、玩法进度等数据。 */
        Character = "character",
        /** 会话级，适合一次运行或一次登录周期内的临时数据。 */
        Session = "session",
        /** 自定义级，适合项目侧扩展分区。 */
        Custom = "custom"
    }
    /**
     * 存储层级上下文。
     */
    export interface StorageScopeContext {
        /** 存储层级。未传时使用全局级。 */
        scope?: StorageScopeType | string;
        /** 命名空间。未传时使用模块默认命名空间。 */
        namespace?: string;
        /** 账号编号。账号级和角色级常用。 */
        accountId?: string | number;
        /** 角色编号。角色级常用。 */
        characterId?: string | number;
        /** 兼容网游常用命名的角色编号别名。 */
        roleId?: string | number;
        /** 会话编号。会话级常用。 */
        sessionId?: string | number;
        /** 自定义层级分段。会追加到框架生成的层级路径之后。 */
        segments?: Array<string | number>;
    }
    /**
     * 存储层级输入，可以是完整上下文、层级枚举或自定义层级字符串。
     */
    export type StorageScopeInput = StorageScopeContext | StorageScopeType | string;
    /**
     * 存储层级便捷工厂参数。
     */
    export type StorageScopeOptions = Omit<StorageScopeContext, "scope">;
    /**
     * 存储层级便捷工厂。
     */
    export const StorageScopes: Readonly<{
        /**
         * 创建全局级上下文。
         *
         * @param options 附加层级参数。
         * @returns 全局级上下文。
         */
        global(options?: StorageScopeOptions): StorageScopeContext;
        /**
         * 创建账号级上下文。
         *
         * @param accountId 账号编号。
         * @param options 附加层级参数。
         * @returns 账号级上下文。
         */
        account(accountId: string | number, options?: Omit<StorageScopeOptions, "accountId">): StorageScopeContext;
        /**
         * 创建角色级上下文。
         *
         * @param accountId 账号编号。
         * @param characterId 角色编号。
         * @param options 附加层级参数。
         * @returns 角色级上下文。
         */
        character(accountId: string | number, characterId: string | number, options?: Omit<StorageScopeOptions, "accountId" | "characterId" | "roleId">): StorageScopeContext;
        /**
         * 创建角色级上下文，使用 roleId 命名。
         *
         * @param accountId 账号编号。
         * @param roleId 角色编号。
         * @param options 附加层级参数。
         * @returns 角色级上下文。
         */
        role(accountId: string | number, roleId: string | number, options?: Omit<StorageScopeOptions, "accountId" | "characterId" | "roleId">): StorageScopeContext;
        /**
         * 创建会话级上下文。
         *
         * @param sessionId 会话编号。
         * @param options 附加层级参数。
         * @returns 会话级上下文。
         */
        session(sessionId: string | number, options?: Omit<StorageScopeOptions, "sessionId">): StorageScopeContext;
        /**
         * 创建自定义层级上下文。
         *
         * @param segments 自定义层级分段。
         * @param options 附加层级参数。
         * @returns 自定义层级上下文。
         */
        custom(segments?: Array<string | number>, options?: Omit<StorageScopeOptions, "segments">): StorageScopeContext;
        /**
         * 创建命名层级上下文。
         *
         * @param scope 自定义层级名称。
         * @param options 附加层级参数。
         * @returns 命名层级上下文。
         */
        named(scope: string, options?: StorageScopeOptions): StorageScopeContext;
    }>;
    /**
     * 已解析的存储键。
     */
    export interface ResolvedStorageKey {
        /** 完整后端键。 */
        fullKey: string;
        /** 当前命名空间。 */
        namespace: string;
        /** 层级路径前缀。 */
        scopePrefix: string;
        /** 业务原始键。 */
        sourceKey: string;
        /** 解析后的层级分段。 */
        scopeParts: string[];
    }
}
declare module "src/storage/storage-module" {
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { IStorageBackend } from "src/storage/i-storage-backend";
    import { ResolvedStorageKey, StorageScopeInput } from "src/storage/storage-scope";
    /**
     * 分级键值存储模块。
     */
    export class StorageModule extends FLFrameworkModule {
        private _backend;
        private _namespace;
        private _defaultScope;
        /**
         * 当前默认命名空间。
         *
         * @returns 命名空间。
         */
        get namespace(): string;
        /**
         * 当前存储后端。
         *
         * @returns 存储后端。
         */
        get backend(): IStorageBackend;
        /**
         * 存储模块不参与每帧轮询。
         * @returns 固定返回 `false`。
         */
        get needsUpdate(): boolean;
        /**
         * 更新存储模块。
         *
         * @param _elapseSeconds 逻辑帧间隔。
         * @param _realElapseSec 真实帧间隔。
         */
        update(_elapseSeconds: number, _realElapseSec: number): void;
        /**
         * 销毁模块并恢复默认内存后端。
         */
        destroy(): void;
        /**
         * 设置存储后端。
         * @param backend 存储后端。
         */
        setBackend(backend: IStorageBackend): void;
        /**
         * 设置默认命名空间。
         * @param namespace 命名空间。
         */
        setNamespace(namespace: string): void;
        /**
         * 设置默认层级上下文。
         * @param context 默认层级上下文。
         */
        setDefaultScope(context: StorageScopeInput): void;
        /**
         * 解析完整后端键。
         * @param key 业务键。
         * @param context 层级上下文。
         * @returns 完整后端键信息。
         */
        resolveKey(key: string, context?: StorageScopeInput): ResolvedStorageKey;
        /**
         * 读取字符串值。
         * @param key 业务键。
         * @param context 层级上下文。
         * @returns 字符串值；不存在时返回 null。
         */
        getString(key: string, context?: StorageScopeInput): string | null;
        /**
         * 写入字符串值。
         * @param key 业务键。
         * @param value 字符串值。
         * @param context 层级上下文。
         */
        setString(key: string, value: string, context?: StorageScopeInput): void;
        /**
         * 读取 JSON 值。
         * @param key 业务键。
         * @param context 层级上下文。
         * @param defaultValue 默认值。
         * @returns JSON 值或默认值。
         */
        getJson<TValue>(key: string, context?: StorageScopeInput, defaultValue?: TValue): TValue | null;
        /**
         * 写入 JSON 值。
         * @param key 业务键。
         * @param value JSON 值。
         * @param context 层级上下文。
         */
        setJson(key: string, value: unknown, context?: StorageScopeInput): void;
        /**
         * 判断键是否存在。
         * @param key 业务键。
         * @param context 层级上下文。
         * @returns 是否存在。
         */
        hasItem(key: string, context?: StorageScopeInput): boolean;
        /**
         * 删除单个键。
         * @param key 业务键。
         * @param context 层级上下文。
         */
        removeItem(key: string, context?: StorageScopeInput): void;
        /**
         * 清空指定层级下的全部键。
         * @param context 层级上下文。
         * @returns 删除数量。
         */
        clearScope(context?: StorageScopeInput): number;
        /**
         * 清空指定命名空间下的全部键。
         * @param namespace 命名空间；未传时使用默认命名空间。
         * @returns 删除数量。
         */
        clearNamespace(namespace?: string): number;
        /**
         * 清空整个后端。
         */
        clearAll(): void;
        private resolveScopePrefix;
        private removeKeysByPrefix;
        private mergeContext;
        private toScopeContext;
        private resolveScopeParts;
        private requirePart;
        private normalizePart;
        private encodePart;
    }
}
declare module "src/audio/audio-types" {
    import type { Constructor } from "src/base/data-struct/type";
    import type { IFLAssetModule } from "src/asset/i-fl-asset-module";
    import type { StorageModule } from "src/storage/storage-module";
    import type { StorageScopeInput } from "src/storage/storage-scope";
    /**
     * 标准音频混音通道枚举。
     */
    export enum AudioChannel {
        /** 全局主音量总线（控制所有子通道的最终乘算音量与静音）。 */
        Master = "master",
        /** 背景音乐通道。 */
        BGM = "bgm",
        /** 游戏音效通道。 */
        SFX = "sfx",
        /** 角色语音/配音通道。 */
        Voice = "voice",
        /** 界面交互音效通道。 */
        UI = "ui"
    }
    /**
     * 混音通道名称类型（支持内置枚举或自定义扩展总线名）。
     */
    export type AudioChannelName = AudioChannel | string;
    /**
     * 逻辑资源包路径描述。
     */
    export interface AudioBundleAssetDescriptor {
        /**
         * 所属资源包名称（未传时使用 `AudioModule` 默认音频包名）。
         */
        bundle?: string;
        /**
         * 包内资源路径。
         */
        assetPath: string;
        /**
         * 可选逻辑键名（用于同音效节流和相同 BGM 判重；未传时默认取 `bundle:assetPath`）。
         */
        assetKey?: string;
        /**
         * 可选资源构造类型（传给 `FLAssetModule.loadAsset`）。
         */
        assetType?: Constructor<Object>;
    }
    /**
     * 直接携带已加载音频剪辑对象的描述。
     */
    export interface AudioDirectClipDescriptor {
        /**
         * 音频逻辑键名（用于同音效节流与相同 BGM 判重）。
         */
        assetKey: string;
        /**
         * 已加载的宿主音频资源对象。
         */
        clip: Object;
    }
    /**
     * 音频播放源输入（支持纯字符串路径/键、`bundle + assetPath` 描述或直接传入已加载的 `clip` 对象）。
     */
    export type AudioAssetSource = string | AudioBundleAssetDescriptor | AudioDirectClipDescriptor;
    /**
     * 自定义异步音频剪辑加载器签名。
     */
    export type AudioClipLoader = (source: AudioAssetSource, resolvedKey: string) => Promise<{
        clip?: Object;
        release?: () => void;
    } | Object | undefined>;
    /**
     * 底层音频宿主后端播放请求参数。
     */
    export interface AudioBackendPlayParams {
        /**
         * 本次播放实例唯一编号。
         */
        readonly playId: number;
        /**
         * 所属音频通道。
         */
        readonly channel: AudioChannelName;
        /**
         * 归一化音频逻辑键名。
         */
        readonly assetKey: string;
        /**
         * 可选已加载的宿主音频剪辑对象（使用 URL/路径直播的小游戏或自定义宿主时可为空）。
         */
        readonly clip?: Object;
        /**
         * 初始最终合成音量 `[0, 1]`（已乘算 Master、Channel、Fade、Ducking 与单实例音量）。
         */
        readonly volume: number;
        /**
         * 播放速率/音高倍率（默认 `1`）。
         */
        readonly pitch: number;
        /**
         * 立体声声像偏移 `[-1, 1]`（默认 `0` 居中）。
         */
        readonly pan: number;
        /**
         * 是否循环播放。
         */
        readonly loop: boolean;
        /**
         * 起始播放时间偏移（秒，默认 `0`）。
         */
        readonly startTimeSeconds: number;
        /**
         * 非循环音频自然播放结束时由后端调用的通知回调。
         */
        readonly onEnded: () => void;
        /**
         * 后端播放异常通知回调。
         */
        readonly onError?: (error: unknown) => void;
    }
    /**
     * 跨引擎音频宿主播放后端契约。
     * 各引擎（Godot / Cocos / 微信小游戏 / Unity）仅需实现该薄接口即可接入 `AudioModule` 全套混音、渐变与并发治理能力。
     */
    export interface IAudioBackend {
        /**
         * 启动底层音频实例播放。
         * @param params 播放参数。
         * @returns 可选的宿主侧实例令牌/句柄，后续控制调用会原样回传。
         */
        play(params: AudioBackendPlayParams): unknown;
        /**
         * 停止并释放指定播放实例。
         * @param playId 播放实例编号。
         * @param token `play` 返回的宿主令牌。
         */
        stop(playId: number, token?: unknown): void;
        /**
         * 暂停指定播放实例。
         * @param playId 播放实例编号。
         * @param token `play` 返回的宿主令牌。
         */
        pause(playId: number, token?: unknown): void;
        /**
         * 恢复指定播放实例。
         * @param playId 播放实例编号。
         * @param token `play` 返回的宿主令牌。
         */
        resume(playId: number, token?: unknown): void;
        /**
         * 更新指定播放实例的实时最终音量 `[0, 1]`。
         * @param playId 播放实例编号。
         * @param volume 合成后的最终音量 `[0, 1]`。
         * @param token `play` 返回的宿主令牌。
         */
        setVolume(playId: number, volume: number, token?: unknown): void;
        /**
         * 更新指定播放实例的音高/倍速（可选能力）。
         * @param playId 播放实例编号。
         * @param pitch 音高倍率。
         * @param token `play` 返回的宿主令牌。
         */
        setPitch?(playId: number, pitch: number, token?: unknown): void;
        /**
         * 更新指定播放实例的立体声声像（可选能力）。
         * @param playId 播放实例编号。
         * @param pan 声像 `[-1, 1]`。
         * @param token `play` 返回的宿主令牌。
         */
        setPan?(playId: number, pan: number, token?: unknown): void;
        /**
         * 跳转到指定播放秒数（可选能力）。
         * @param playId 播放实例编号。
         * @param timeSeconds 目标播放秒数。
         * @param token `play` 返回的宿主令牌。
         */
        seek?(playId: number, timeSeconds: number, token?: unknown): void;
        /**
         * 获取当前播放进度秒数（可选能力）。
         * @param playId 播放实例编号。
         * @param token `play` 返回的宿主令牌。
         * @returns 当前秒数。
         */
        getPosition?(playId: number, token?: unknown): number;
        /**
         * 销毁后端并释放底层音频池资源（可选能力）。
         */
        destroy?(): void;
    }
    /**
     * 通用单次播放配置。
     */
    export interface AudioPlayOptions {
        /**
         * 单实例相对音量 `[0, 1]`，默认 `1`。
         */
        volume?: number;
        /**
         * 音高/倍速倍率（`> 0`），默认 `1`。
         */
        pitch?: number;
        /**
         * 立体声声像 `[-1, 1]`，默认 `0`。
         */
        pan?: number;
        /**
         * 是否循环播放，默认 `false`（`playBgm` 默认 `true`）。
         */
        loop?: boolean;
        /**
         * 起始播放偏移秒数，默认 `0`。
         */
        startTimeSeconds?: number;
        /**
         * 渐入时长（秒），默认 `0`。
         */
        fadeInSeconds?: number;
        /**
         * 并发淘汰优先级（数值越大优先级越高，池满时优先保留高优先级实例），默认 `0`。
         */
        priority?: number;
        /**
         * 绑定的业务宿主（如 UI 控制器或场景实体），支持 `stopByOwner(owner)` 批量清理。
         */
        owner?: object | string;
        /**
         * 播放完成或被停止时的回调（传入 `completedNormally` 表示是否自然播放完毕）。
         */
        onComplete?: (completedNormally: boolean) => void;
    }
    /**
     * BGM 播放配置。
     */
    export interface BgmPlayOptions extends AudioPlayOptions {
        /**
         * 若目标 BGM 与当前正在播放的 BGM 相同，是否强制从头重播，默认 `false`（平滑复用当前实例）。
         */
        restartIfSame?: boolean;
        /**
         * 切换 BGM 时的交叉淡入淡出时长（秒）；设置后同时作为旧曲淡出与新曲淡入默认时长。
         */
        crossfadeSeconds?: number;
        /**
         * 旧 BGM 单独指定的淡出时长（秒）；未传时取 `crossfadeSeconds ?? 0`。
         */
        fadeOutSeconds?: number;
    }
    /**
     * 音效（SFX）播放配置。
     */
    export interface SfxPlayOptions extends AudioPlayOptions {
        /**
         * 同一 `assetKey` 最小触发冷却间隔（秒）；未传时使用模块默认 `defaultSfxCooldownSeconds`（传 `0` 可关闭单次节流）。
         */
        minIntervalSeconds?: number;
        /**
         * 同一 `assetKey` 允许同时发声的最大实例数；未传时使用模块默认上限。
         */
        maxSameSoundInstances?: number;
    }
    /**
     * 语音（Voice）播放配置。
     */
    export interface VoicePlayOptions extends AudioPlayOptions {
        /**
         * 播放语音期间是否自动压低 BGM 音量（Ducking），默认 `true`。
         */
        duckBgm?: boolean;
        /**
         * 是否打断当前正在播放的其他语音，默认 `true`。
         */
        interruptPreviousVoice?: boolean;
    }
    /**
     * 音频设置与 `StorageModule` 绑定配置。
     */
    export interface AudioStorageBindingOptions {
        /**
         * 存储键名，默认 `"audio.settings"`。
         */
        storageKey?: string;
        /**
         * 存储作用域（默认全局作用域 `Global`，全账号共享设备音量偏好；也可指定账号级作用域）。
         */
        scope?: StorageScopeInput;
        /**
         * 绑定时是否立即从存储加载已有设置，默认 `true`。
         */
        loadImmediately?: boolean;
    }
    /**
     * 持久化的音频混音偏好数据结构。
     */
    export interface PersistedAudioSettings {
        /**
         * 各通道音量映射。
         */
        volumes: Record<string, number>;
        /**
         * 各通道静音开关映射。
         */
        muted: Record<string, boolean>;
    }
    /**
     * 单个播放实例控制句柄。
     */
    export interface IAudioHandle {
        /**
         * 播放实例唯一编号（被节流或并发丢弃时为 `0`）。
         */
        readonly playId: number;
        /**
         * 音频逻辑键名。
         */
        readonly assetKey: string;
        /**
         * 所属混音通道。
         */
        readonly channel: AudioChannelName;
        /**
         * 当前实例是否仍在播放或异步加载队列中。
         */
        readonly isPlaying: boolean;
        /**
         * 当前实例是否处于暂停状态。
         */
        readonly isPaused: boolean;
        /**
         * 停止该音频实例（可指定淡出秒数）。
         * @param fadeOutSeconds 可选淡出秒数，默认 `0` 立即停止。
         */
        stop(fadeOutSeconds?: number): void;
        /**
         * 暂停该音频实例。
         */
        pause(): void;
        /**
         * 恢复该音频实例。
         */
        resume(): void;
        /**
         * 动态调整该音频实例自身相对音量 `[0, 1]`。
         * @param volume 实例相对音量 `[0, 1]`。
         */
        setVolume(volume: number): void;
        /**
         * 动态调整该音频实例音高倍率。
         * @param pitch 音高倍率（`> 0`）。
         */
        setPitch(pitch: number): void;
    }
    /**
     * 通道状态快照。
     */
    export interface AudioChannelStateSnapshot {
        /**
         * 通道名称。
         */
        readonly channel: string;
        /**
         * 通道设置音量 `[0, 1]`。
         */
        readonly volume: number;
        /**
         * 通道自身是否静音。
         */
        readonly muted: boolean;
        /**
         * 叠加 Master 与焦点状态后的有效总线音量 `[0, 1]`。
         */
        readonly effectiveVolume: number;
        /**
         * 当前活动实例数。
         */
        readonly activeCount: number;
        /**
         * 通道最大并发上限。
         */
        readonly maxInstances: number;
    }
    /**
     * 活动音频实例诊断信息。
     */
    export interface AudioInstanceDiagnosticsInfo {
        /**
         * 播放编号。
         */
        readonly playId: number;
        /**
         * 通道名称。
         */
        readonly channel: string;
        /**
         * 资源键名。
         */
        readonly assetKey: string;
        /**
         * 是否仍在异步加载剪辑中。
         */
        readonly isLoading: boolean;
        /**
         * 是否暂停。
         */
        readonly isPaused: boolean;
        /**
         * 是否循环。
         */
        readonly loop: boolean;
        /**
         * 当前最终合成音量。
         */
        readonly finalVolume: number;
    }
    /**
     * 音频模块运行时诊断快照。
     */
    export interface AudioDiagnosticsSnapshot {
        /**
         * 当前后端名称。
         */
        readonly backendName: string;
        /**
         * 当前活动实例总数。
         */
        readonly activeInstanceCount: number;
        /**
         * 当前正在播放的主 BGM 键名（无则为 `null`）。
         */
        readonly activeBgmKey: string | null;
        /**
         * BGM 历史栈深度。
         */
        readonly bgmStackDepth: number;
        /**
         * 当前应用窗口是否处于焦点激活状态。
         */
        readonly appFocused: boolean;
        /**
         * 当前语音压低 BGM 的实时系数 `[0, 1]`。
         */
        readonly bgmDuckingFactor: number;
        /**
         * 各通道状态快照。
         */
        readonly channels: AudioChannelStateSnapshot[];
        /**
         * 活动实例列表。
         */
        readonly activeInstances: AudioInstanceDiagnosticsInfo[];
    }
    /**
     * 跨引擎音频管理模块公共契约。
     */
    export interface IAudioModule {
        /**
         * 当前音频后端实例。
         */
        readonly backend: IAudioBackend;
        /**
         * 当前活动播放实例总数。
         */
        readonly activeInstanceCount: number;
        /**
         * 当前主 BGM 逻辑键名（未播放时为 `null`）。
         */
        readonly currentBgmKey: string | null;
        /**
         * 注入底层音频播放后端。
         * @param backend 音频后端实现。
         */
        setBackend(backend: IAudioBackend): void;
        /**
         * 绑定 `FLAssetModule` 以自动按引用计数加载与释放音频剪辑资源。
         * @param assetModule 资源模块实例（传 `null` 解绑）。
         * @param defaultBundle 默认音频 Bundle 名称（默认 `"audio"`）。
         * @param defaultAssetType 默认音频剪辑构造函数。
         */
        setAssetModule(assetModule: IFLAssetModule | null, defaultBundle?: string, defaultAssetType?: Constructor<Object>): void;
        /**
         * 绑定 `StorageModule` 实现各通道音量与静音状态自动持久化。
         * @param storageModule 存储模块实例。
         * @param options 存储键与作用域配置。
         */
        bindStorage(storageModule: StorageModule, options?: AudioStorageBindingOptions): void;
        /**
         * 解除与 `StorageModule` 的自动持久化绑定。
         */
        unbindStorage(): void;
        /**
         * 设置指定混音通道音量 `[0, 1]`。
         * @param channel 混音通道名。
         * @param volume 音量值 `[0, 1]`。
         */
        setVolume(channel: AudioChannelName, volume: number): void;
        /**
         * 获取指定混音通道设置音量 `[0, 1]`。
         * @param channel 混音通道名。
         * @returns 通道音量。
         */
        getVolume(channel: AudioChannelName): number;
        /**
         * 设置指定混音通道静音状态。
         * @param channel 混音通道名。
         * @param muted 是否静音。
         */
        setMuted(channel: AudioChannelName, muted: boolean): void;
        /**
         * 获取指定混音通道自身是否静音。
         * @param channel 混音通道名。
         * @returns 静音时返回 `true`。
         */
        isMuted(channel: AudioChannelName): boolean;
        /**
         * 获取指定通道叠加 Master 后的有效总线音量 `[0, 1]`。
         * @param channel 混音通道名。
         * @returns 有效总线音量。
         */
        getEffectiveVolume(channel: AudioChannelName): number;
        /**
         * 播放或交叉淡入切换背景音乐（BGM）。
         * @param source 音频源。
         * @param options BGM 播放与渐变配置。
         * @returns 音频控制句柄。
         */
        playBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle;
        /**
         * 压入临时背景音乐（如进入 Boss 阶段或小玩法），后续可通过 `popBgm` 恢复上一首 BGM。
         * @param source 临时 BGM 音频源。
         * @param options BGM 播放与渐变配置。
         * @returns 音频控制句柄。
         */
        pushBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle;
        /**
         * 弹出当前临时 BGM 并恢复栈顶上一首 BGM；若栈为空则停止当前 BGM。
         * @param crossfadeSeconds 恢复切换时的交叉淡入淡出秒数。
         * @returns 恢复后的 BGM 控制句柄（栈为空时返回 `null`）。
         */
        popBgm(crossfadeSeconds?: number): IAudioHandle | null;
        /**
         * 停止当前背景音乐（同时清空压栈记录）。
         * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
         */
        stopBgm(fadeOutSeconds?: number): void;
        /**
         * 暂停当前背景音乐。
         */
        pauseBgm(): void;
        /**
         * 恢复当前背景音乐。
         */
        resumeBgm(): void;
        /**
         * 播放游戏音效（自动执行同音效冷却节流与并发上限淘汰）。
         * @param source 音频源。
         * @param options 音效配置。
         * @returns 音频控制句柄。
         */
        playSfx(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle;
        /**
         * 播放界面交互音效（走 `AudioChannel.UI` 独立总线）。
         * @param source 音频源。
         * @param options 音效配置。
         * @returns 音频控制句柄。
         */
        playUiSound(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle;
        /**
         * 播放角色语音/配音（默认打断上一条语音并自动平滑压低 BGM 音量）。
         * @param source 音频源。
         * @param options 语音配置。
         * @returns 音频控制句柄。
         */
        playVoice(source: AudioAssetSource, options?: VoicePlayOptions): IAudioHandle;
        /**
         * 停止绑定到指定业务宿主的全部音频实例。
         * @param owner 宿主对象或标识。
         * @returns 停止的实例数量。
         */
        stopByOwner(owner: object | string): number;
        /**
         * 停止指定通道的全部音频实例。
         * @param channel 通道名称。
         * @param fadeOutSeconds 可选淡出秒数。
         * @returns 停止或进入淡出的实例数量。
         */
        stopChannel(channel: AudioChannelName, fadeOutSeconds?: number): number;
        /**
         * 立即停止全部通道音频实例。
         */
        stopAll(): void;
        /**
         * 通知应用前后台焦点状态切换（适配微信小游戏 `onShow/onHide` 与桌面切后台静音恢复）。
         * @param focused 是否处于前台焦点。
         */
        setAppFocused(focused: boolean): void;
        /**
         * 导出音频模块诊断快照。
         * @returns 诊断快照。
         */
        dumpDiagnosticsSnapshot(): AudioDiagnosticsSnapshot;
    }
}
declare module "src/timer/timer-types" {
    import { FlFrameworkException } from "src/base/framework/core/fl-framework-exception";
    /**
     * 定时器取消异常，在 `waitSeconds` 被主动取消或模块销毁时抛出。
     */
    export class TimerCancelledException extends FlFrameworkException {
        /**
         * 被取消的定时器唯一编号。
         */
        readonly timerId: number;
        constructor(timerId: number, message?: string);
    }
    /**
     * 定时器运行模式枚举。
     */
    export enum TimerMode {
        /** 单次延迟触发。 */
        Once = "once",
        /** 固定间隔循环触发（无限或有限次数）。 */
        Interval = "interval",
        /** 每帧触发。 */
        EveryFrame = "every-frame",
        /** 倒计时步进触发。 */
        Countdown = "countdown"
    }
    /**
     * 定时器触发上下文信息。
     */
    export interface TimerTickInfo {
        /**
         * 定时器唯一编号。
         */
        readonly id: number;
        /**
         * 本次触发对应的有效推进时间（秒）。
         */
        readonly deltaSeconds: number;
        /**
         * 自定时器创建以来累计推进的有效时间（秒）。
         */
        readonly elapsedSeconds: number;
        /**
         * 当前已完成触发次数（从 1 开始计数）。
         */
        readonly tickCount: number;
    }
    /**
     * 定时器通用回调签名。
     */
    export type TimerCallback = (info: TimerTickInfo) => void;
    /**
     * 倒计时步进回调签名。
     */
    export type CountdownTickCallback = (remainingSeconds: number, progress: number, info: TimerTickInfo) => void;
    /**
     * 通用定时器创建参数。
     */
    export interface TimerScheduleOptions {
        /**
         * 所属定时器分组名称，默认 `"default"`。
         * 可按分组统一暂停、恢复、缩放倍速或批量清理（如 `"battle"`、`"ui"`）。
         */
        group?: string;
        /**
         * 绑定的宿主对象或业务标识（如 UI 控制器、实体、流程实例）。
         * 宿主销毁时可通过 `cancelByOwner(owner)` 一键清理关联定时器。
         */
        owner?: object | string;
        /**
         * 是否使用不受全局/分组暂停与倍速影响的真实流逝时间（`realElapseSeconds`），默认 `false`。
         */
        useUnscaledTime?: boolean;
        /**
         * 单个定时器独立的时间缩放倍率，默认 `1`（仅在 `useUnscaledTime` 为 `false` 时参与缩放，或直接缩放自身步进）。
         */
        timeScale?: number;
        /**
         * 可选调试标签，便于运行时诊断面板排查慢回调或残留定时器。
         */
        tag?: string;
    }
    /**
     * 间隔循环定时器创建参数。
     */
    export interface TimerIntervalOptions extends TimerScheduleOptions {
        /**
         * 是否在下一帧轮询到来前先立即触发首次回调，默认 `false`。
         */
        immediate?: boolean;
        /**
         * 单帧内最大追帧触发次数上限（防止长卡顿帧引发死亡螺旋），默认 `10`。
         */
        maxTicksPerFrame?: number;
    }
    /**
     * 每帧定时器创建参数。
     */
    export interface TimerEveryFrameOptions extends TimerScheduleOptions {
        /**
         * 可选持续总时长（秒）；达到后自动结束。未传或 `<= 0` 表示持续每帧运行直至手动取消。
         */
        durationSeconds?: number;
        /**
         * 自动达到 `durationSeconds` 正常结束时的完成回调。
         */
        onComplete?: () => void;
    }
    /**
     * 倒计时定时器创建参数。
     */
    export interface TimerCountdownOptions extends TimerScheduleOptions {
        /**
         * 是否在注册时立即同步回调一次初始剩余时间（`progress = 0`），默认 `true`。
         */
        emitInitial?: boolean;
        /**
         * 单帧最大步进次数上限，默认 `10`。
         */
        maxTicksPerFrame?: number;
    }
    /**
     * 异步等待 `waitSeconds` 参数。
     */
    export interface TimerWaitOptions extends TimerScheduleOptions {
        /**
         * 可选外部取消信号（兼容标准 `AbortSignal` 或带 `aborted` / `addEventListener` 的轻量信号对象）。
         */
        signal?: {
            readonly aborted: boolean;
            addEventListener?(type: "abort", listener: () => void, options?: {
                once?: boolean;
            }): void;
            removeEventListener?(type: "abort", listener: () => void): void;
        };
        /**
         * 当定时器被取消时是否静默 `resolve(false)` 而非抛出 `TimerCancelledException`，默认 `false`。
         */
        resolveOnCancel?: boolean;
    }
    /**
     * 轻量定时器控制句柄。
     */
    export interface ITimerHandle {
        /**
         * 定时器唯一编号。
         */
        readonly id: number;
        /**
         * 当前定时器是否仍处于活动状态（未完成且未取消）。
         */
        readonly isActive: boolean;
        /**
         * 当前定时器自身是否处于暂停状态。
         */
        readonly isPaused: boolean;
        /**
         * 暂停该定时器。
         */
        pause(): void;
        /**
         * 恢复该定时器。
         */
        resume(): void;
        /**
         * 取消该定时器。
         * @returns 若取消前仍处于活动状态则返回 `true`。
         */
        cancel(): boolean;
    }
    /**
     * 定时器分组快照信息。
     */
    export interface TimerGroupSnapshot {
        /**
         * 分组名称。
         */
        readonly name: string;
        /**
         * 分组是否暂停。
         */
        readonly isPaused: boolean;
        /**
         * 分组时间倍率。
         */
        readonly timeScale: number;
        /**
         * 分组内当前活动定时器数量。
         */
        readonly activeCount: number;
    }
    /**
     * 单个活动定时器诊断快照。
     */
    export interface TimerEntryDiagnosticsInfo {
        /**
         * 定时器编号。
         */
        readonly id: number;
        /**
         * 定时器模式。
         */
        readonly mode: TimerMode;
        /**
         * 所属分组。
         */
        readonly group: string;
        /**
         * 是否采用非缩放真实时间。
         */
        readonly useUnscaledTime: boolean;
        /**
         * 自身是否暂停。
         */
        readonly isPaused: boolean;
        /**
         * 累计运行秒数。
         */
        readonly elapsedSeconds: number;
        /**
         * 已触发次数。
         */
        readonly tickCount: number;
        /**
         * 调试标签。
         */
        readonly tag?: string;
    }
    /**
     * 定时器模块诊断快照。
     */
    export interface TimerDiagnosticsSnapshot {
        /**
         * 当前活动定时器总数。
         */
        readonly activeCount: number;
        /**
         * 内部空闲池复用节点数。
         */
        readonly pooledNodeCount: number;
        /**
         * 全局是否暂停。
         */
        readonly isPaused: boolean;
        /**
         * 全局时间倍率。
         */
        readonly timeScale: number;
        /**
         * 各分组快照列表。
         */
        readonly groups: TimerGroupSnapshot[];
        /**
         * 当前活动定时器摘要（最多采样前若干条）。
         */
        readonly sampleTimers: TimerEntryDiagnosticsInfo[];
    }
    /**
     * 帧定时器模块公共接口。
     */
    export interface ITimerModule {
        /**
         * 当前活动定时器总数。
         */
        readonly activeCount: number;
        /**
         * 全局是否处于暂停状态。
         */
        readonly isPaused: boolean;
        /**
         * 全局时间倍率。
         */
        timeScale: number;
        /**
         * 暂停全局缩放时钟定时器（不影响 `useUnscaledTime: true` 的定时器）。
         */
        pause(): void;
        /**
         * 恢复全局缩放时钟定时器。
         */
        resume(): void;
        /**
         * 注册单次延迟定时器。
         * @param delaySeconds 延迟秒数（`<= 0` 时在下一帧触发）。
         * @param callback 到期回调。
         * @param options 调度选项。
         * @returns 定时器句柄。
         */
        once(delaySeconds: number, callback: TimerCallback, options?: TimerScheduleOptions): ITimerHandle;
        /**
         * 注册无限循环间隔定时器。
         * @param intervalSeconds 间隔秒数。
         * @param callback 触发回调。
         * @param options 循环调度选项。
         * @returns 定时器句柄。
         */
        loop(intervalSeconds: number, callback: TimerCallback, options?: TimerIntervalOptions): ITimerHandle;
        /**
         * 注册指定次数的循环间隔定时器。
         * @param intervalSeconds 间隔秒数。
         * @param repeatCount 总触发次数（`<= 0` 时不创建活动定时器并返回已完成句柄）。
         * @param callback 触发回调。
         * @param options 循环调度选项。
         * @returns 定时器句柄。
         */
        repeat(intervalSeconds: number, repeatCount: number, callback: TimerCallback, options?: TimerIntervalOptions): ITimerHandle;
        /**
         * 注册每帧回调定时器。
         * @param callback 每帧触发回调。
         * @param options 每帧调度选项。
         * @returns 定时器句柄。
         */
        everyFrame(callback: TimerCallback, options?: TimerEveryFrameOptions): ITimerHandle;
        /**
         * 注册倒计时定时器。
         * @param durationSeconds 倒计时总时长（秒）。
         * @param stepSeconds 每次步进回调间隔（秒，`<= 0` 表示每帧回调）。
         * @param onTick 步进回调，传入剩余秒数与 `[0, 1]` 进度。
         * @param onComplete 倒计时归零完成回调。
         * @param options 倒计时调度选项。
         * @returns 定时器句柄。
         */
        countdown(durationSeconds: number, stepSeconds: number, onTick: CountdownTickCallback, onComplete?: () => void, options?: TimerCountdownOptions): ITimerHandle;
        /**
         * 基于受控帧时钟异步等待指定秒数。
         * @param delaySeconds 等待秒数。
         * @param options 等待与取消配置。
         * @returns 若正常到期返回 `true`；若配置 `resolveOnCancel: true` 且被取消则返回 `false`。
         */
        waitSeconds(delaySeconds: number, options?: TimerWaitOptions): Promise<boolean>;
        /**
         * 按编号取消定时器。
         * @param timerId 定时器编号。
         * @returns 若成功取消活动定时器则返回 `true`。
         */
        cancel(timerId: number): boolean;
        /**
         * 取消绑定到指定宿主对象或标识的全部定时器。
         * @param owner 宿主对象或业务标识。
         * @returns 实际取消的定时器数量。
         */
        cancelByOwner(owner: object | string): number;
        /**
         * 取消指定分组内的全部定时器。
         * @param group 分组名称。
         * @returns 实际取消的定时器数量。
         */
        cancelGroup(group: string): number;
        /**
         * 取消当前全部活动定时器。
         * @returns 实际取消的定时器数量。
         */
        cancelAll(): number;
        /**
         * 暂停指定分组。
         * @param group 分组名称。
         */
        pauseGroup(group: string): void;
        /**
         * 恢复指定分组。
         * @param group 分组名称。
         */
        resumeGroup(group: string): void;
        /**
         * 设置指定分组的时间倍率。
         * @param group 分组名称。
         * @param timeScale 分组时间倍率（`>= 0`）。
         */
        setGroupTimeScale(group: string, timeScale: number): void;
        /**
         * 获取指定分组的时间倍率。
         * @param group 分组名称。
         * @returns 分组时间倍率。
         */
        getGroupTimeScale(group: string): number;
        /**
         * 判断指定分组是否处于暂停状态。
         * @param group 分组名称。
         * @returns 分组暂停时返回 `true`。
         */
        isGroupPaused(group: string): boolean;
        /**
         * 导出运行时诊断快照。
         * @param maxSampleCount 最大采样条目数。
         * @returns 诊断快照。
         */
        dumpDiagnosticsSnapshot(maxSampleCount?: number): TimerDiagnosticsSnapshot;
    }
}
declare module "src/diagnostics/runtime-diagnostics-default-providers" {
    import { IRuntimeDiagnosticsProvider } from "src/diagnostics/i-runtime-diagnostics-provider";
    export function createFrameworkDiagnosticsProvider(): IRuntimeDiagnosticsProvider;
    export function createAssetDiagnosticsProvider(): IRuntimeDiagnosticsProvider;
    export function createUIDiagnosticsProvider(): IRuntimeDiagnosticsProvider;
    export function createEntityDiagnosticsProvider(): IRuntimeDiagnosticsProvider;
    export function createProcedureDiagnosticsProvider(): IRuntimeDiagnosticsProvider;
    export function createNetworkDiagnosticsProvider(): IRuntimeDiagnosticsProvider;
    export function createObjectPoolDiagnosticsProvider(): IRuntimeDiagnosticsProvider;
    export function createTimerDiagnosticsProvider(): IRuntimeDiagnosticsProvider;
    export function createAudioDiagnosticsProvider(): IRuntimeDiagnosticsProvider;
    export function createDefaultRuntimeDiagnosticsProviders(): IRuntimeDiagnosticsProvider[];
}
declare module "src/diagnostics/runtime-memory-sampler" {
    import { RuntimeMemorySnapshot } from "src/diagnostics/runtime-diagnostics-types";
    export function captureRuntimeMemorySnapshot(): RuntimeMemorySnapshot;
}
declare module "src/diagnostics/runtime-diagnostics-module" {
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { IRuntimeDiagnosticsModule } from "src/diagnostics/i-runtime-diagnostics-module";
    import { IRuntimeDiagnosticsProvider } from "src/diagnostics/i-runtime-diagnostics-provider";
    import { RuntimeDiagnosticsCaptureOptions, RuntimeDiagnosticsSnapshot } from "src/diagnostics/runtime-diagnostics-types";
    /**
     * 运行时诊断模块。
     * 负责无副作用采集框架、资源、UI、实体、网络、对象池与内存等运行态快照。
     */
    export class RuntimeDiagnosticsModule extends FLFrameworkModule implements IRuntimeDiagnosticsModule {
        private readonly _providerMap;
        private _sequence;
        private _startTime;
        get providerCount(): number;
        init(): void;
        destroy(): void;
        get needsUpdate(): boolean;
        update(_elapseSeconds: number, _realElapseSec: number): void;
        registerProvider(provider: IRuntimeDiagnosticsProvider): boolean;
        unregisterProvider(providerId: string): boolean;
        getProviderIds(outList?: string[]): string[];
        captureSnapshot(options?: RuntimeDiagnosticsCaptureOptions): RuntimeDiagnosticsSnapshot;
        private createProviderErrorIssue;
    }
}
declare module "src/diagnostics/index" {
    export * from "src/diagnostics/i-runtime-diagnostics-module";
    export * from "src/diagnostics/i-runtime-diagnostics-provider";
    export * from "src/diagnostics/runtime-diagnostics-default-providers";
    export * from "src/diagnostics/runtime-diagnostics-module";
    export * from "src/diagnostics/runtime-diagnostics-types";
    export * from "src/diagnostics/runtime-memory-sampler";
    export type * from "src/diagnostics/runtime-profiler-types";
}
declare module "src/storage/browser-local-storage-backend" {
    import { IStorageBackend, StorageLike } from "src/storage/i-storage-backend";
    /**
     * 浏览器 localStorage 后端参数。
     */
    export interface BrowserLocalStorageBackendOptions {
        /** 显式传入的 localStorage 兼容对象。 */
        storage?: StorageLike | null;
        /** localStorage 不可用时是否回退到内存后端。 */
        fallbackToMemory?: boolean;
    }
    /**
     * 浏览器 localStorage 键值存储后端。
     */
    export class BrowserLocalStorageBackend implements IStorageBackend {
        private readonly _options;
        private readonly _memory;
        constructor(_options?: BrowserLocalStorageBackendOptions);
        /**
         * 读取指定键的字符串值。
         * @param key 完整后端键。
         * @returns 字符串值；不存在时返回 `null`。
         */
        getItem(key: string): string | null;
        /**
         * 写入指定键的字符串值。
         * @param key 完整后端键。
         * @param value 字符串值。
         */
        setItem(key: string, value: string): void;
        /**
         * 删除指定键的存储项。
         * @param key 完整后端键。
         */
        removeItem(key: string): void;
        /**
         * 清空全部存储项。
         */
        clear(): void;
        /**
         * 获取当前存储后端中的全部键名。
         * @returns 完整后端键名数组。
         */
        getAllKeys(): string[];
        private resolveStorage;
        private resolveMemory;
    }
}
declare module "src/storage/hook-storage-backend" {
    import { IStorageBackend } from "src/storage/i-storage-backend";
    /**
     * Hook 存储后端函数集合。
     */
    export interface HookStorageBackendHooks {
        /**
         * 读取字符串值。
         * @param key 完整后端键。
         * @returns 字符串值；不存在时返回 null。
         */
        getItem?(key: string): string | null;
        /**
         * 写入字符串值。
         * @param key 完整后端键。
         * @param value 字符串值。
         */
        setItem?(key: string, value: string): void;
        /**
         * 删除字符串值。
         * @param key 完整后端键。
         */
        removeItem?(key: string): void;
        /**
         * 清空后端。
         */
        clear?(): void;
        /**
         * 枚举全部后端键。
         * @returns 完整后端键列表。
         */
        getAllKeys?(): string[];
    }
    /**
     * Hook 存储后端参数。
     */
    export interface HookStorageBackendOptions {
        /** 后端名称，用于错误提示。 */
        name?: string;
    }
    /**
     * 基于宿主 hook 的键值存储后端。
     */
    export class HookStorageBackend implements IStorageBackend {
        private readonly _hooks;
        private readonly _name;
        constructor(_hooks: HookStorageBackendHooks, options?: HookStorageBackendOptions);
        /**
         * 通过宿主 hook 读取指定键的字符串值。
         * @param key 完整后端键。
         * @returns 字符串值；不存在时返回 `null`。
         */
        getItem(key: string): string | null;
        /**
         * 通过宿主 hook 写入指定键的字符串值。
         * @param key 完整后端键。
         * @param value 字符串值。
         */
        setItem(key: string, value: string): void;
        /**
         * 通过宿主 hook 删除指定键的存储项。
         * @param key 完整后端键。
         */
        removeItem(key: string): void;
        /**
         * 通过宿主 hook 清空全部存储项。
         */
        clear(): void;
        /**
         * 通过宿主 hook 获取全部后端键名。
         * @returns 完整后端键名数组。
         */
        getAllKeys(): string[];
        private ensureHook;
    }
}
declare module "src/storage/resilient-storage-backend" {
    import { IStorageBackend } from "src/storage/i-storage-backend";
    /**
     * 计算 UTF-8 文本或字节的纯 TypeScript SHA-256 十六进制摘要（跨全端零原生依赖）。
     * @param input 待计算摘要的字符串或字节数组。
     * @returns 64 位小写十六进制 SHA-256 摘要字符串。
     */
    export function computeStorageSha256Hex(input: string | Uint8Array): string;
    /**
     * 计算基于 RFC 2104 的纯 TypeScript HMAC-SHA256 十六进制签名。
     * @param secret 签名密钥文本或字节数组。
     * @param message 待签名消息文本或字节数组。
     * @returns 64 位小写十六进制 HMAC-SHA256 签名字符串。
     */
    export function computeStorageHmacSha256Hex(secret: string | Uint8Array, message: string | Uint8Array): string;
    /**
     * 存档完整性校验失败原因类型。
     */
    export type StorageIntegrityFailureReason = "corrupted_envelope" | "signature_mismatch" | "primary_missing_recovered_backup";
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
     * 具备 A/B 双槽防坏档自动自愈与键值绑定 HMAC-SHA256 防篡改能力的装饰器存储后端。
     * 可直接包装任意 `IStorageBackend`（如 Cocos、Godot、Unity、小游戏或浏览器后端）传入 `StorageModule.setBackend(...)`。
     */
    export class ResilientStorageBackend implements IStorageBackend {
        private readonly _inner;
        private readonly _secretBytes;
        private readonly _enableBackup;
        private readonly _backupSuffix;
        private readonly _allowPlaintext;
        private readonly _throwOnUnrecoverable;
        private readonly _onIntegrityFailure?;
        private readonly _now;
        /**
         * 创建高可靠防篡改存储后端包装器。
         * @param inner 底层真实键值存储后端。
         * @param options 双槽备份与签名校验配置。
         */
        constructor(inner: IStorageBackend, options?: ResilientStorageBackendOptions);
        /**
         * 获取被包装的底层存储后端。
         * @returns 底层 `IStorageBackend` 实例。
         */
        get innerBackend(): IStorageBackend;
        /**
         * 读取并校验指定键的值；若主槽损坏或被篡改，自动尝试从健康备份槽自愈恢复。
         * @param key 完整后端键。
         * @returns 校验通过的业务字符串值；不存在或无法恢复时返回 `null`。
         */
        getItem(key: string): string | null;
        /**
         * 将值封装为绑定键名的签名信封写入主槽，并在覆盖前把已验证通过的旧主槽自动轮换至备份槽。
         * @param key 完整后端键。
         * @param value 待保存业务字符串值。
         */
        setItem(key: string, value: string): void;
        /**
         * 同时删除主槽与关联的备份槽。
         * @param key 完整后端键。
         */
        removeItem(key: string): void;
        /**
         * 清空底层存储后端。
         */
        clear(): void;
        /**
         * 枚举全部逻辑存储键（自动过滤并归并备份槽后缀，确保 `StorageModule.clearScope` 完整清理主备双槽）。
         * @returns 去重后的逻辑键名数组。
         */
        getAllKeys(): string[];
        private packEnvelope;
        private verifyRawEnvelope;
        private computeSignature;
        private reportFailure;
    }
}
declare module "src/storage/index" {
    /**
     * 分级本地存储模块公共导出。
     */
    export * from "src/storage/i-storage-backend";
    export * from "src/storage/storage-scope";
    export * from "src/storage/memory-storage-backend";
    export * from "src/storage/browser-local-storage-backend";
    export * from "src/storage/hook-storage-backend";
    export * from "src/storage/resilient-storage-backend";
    export * from "src/storage/storage-module";
}
declare module "src/red-dot/red-dot-key" {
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
    /**
     * 红点树声明结构。
     */
    export type RedDotTreeSchema = {
        readonly [name: string]: RedDotTreeSchema | null | true;
    };
    /**
     * 红点树对象。
     */
    export type RedDotTree<TSchema extends RedDotTreeSchema> = RedDotKey & {
        readonly [K in keyof TSchema]: TSchema[K] extends RedDotTreeSchema ? RedDotTree<TSchema[K]> : RedDotKey;
    };
    /**
     * 创建单个红点 key。
     *
     * @param namespace 红点命名空间。
     * @param path 命名空间内路径。
     * @returns 红点 key 对象。
     */
    export function defineRedDotKey(namespace: string, path: string | readonly string[]): RedDotKey;
    /**
     * 创建声明式红点树。
     *
     * @param namespace 红点命名空间。
     * @param schema 红点树结构。
     * @returns 带对象 key 的红点树。
     */
    export function defineRedDotTree<TSchema extends RedDotTreeSchema>(namespace: string, schema: TSchema): RedDotTree<TSchema>;
    /**
     * 判断值是否为红点 key。
     *
     * @param value 待判断值。
     * @returns 是否为红点 key。
     */
    export function isRedDotKey(value: unknown): value is RedDotKey;
    /**
     * 遍历红点树中的全部 key。
     *
     * @param root 红点树根节点。
     * @returns 红点 key 列表。
     */
    export function collectRedDotKeys(root: RedDotKey): RedDotKey[];
    /**
     * 获取红点父节点 id。
     *
     * @param key 红点 key。
     * @returns 父节点 id；根节点返回 null。
     */
    export function getRedDotParentId(key: RedDotKey): string | null;
    /**
     * 获取红点祖先节点 id 列表。
     *
     * @param key 红点 key。
     * @returns 从父节点到根节点的 id 列表。
     */
    export function getRedDotAncestorIds(key: RedDotKey): string[];
    /**
     * 构建红点 id。
     *
     * @param namespace 红点命名空间。
     * @param segments 路径分段。
     * @returns 稳定红点 id。
     */
    export function buildRedDotId(namespace: string, segments: readonly string[]): string;
}
declare module "src/red-dot/red-dot-types" {
    import { RedDotKey } from "src/red-dot/red-dot-key";
    /**
     * 红点布尔激活态或数值计数类型。
     */
    export type RedDotValue = boolean | number;
    /**
     * 红点父子节点聚合策略类型。
     */
    export type RedDotAggregateMode = "any" | "sum" | "max" | "self";
    /**
     * 红点节点当前运行时状态。
     */
    export interface RedDotState {
        /** 标识节点的对象 key。 */
        readonly key: RedDotKey;
        /** 稳定节点 id，格式为 namespace:path。 */
        readonly id: string;
        /** 节点是否应显示为激活。 */
        readonly active: boolean;
        /** 红点数字数量。 */
        readonly count: number;
        /** 聚合后的原始红点值。 */
        readonly value: RedDotValue;
        /** 单调递增的状态版本。 */
        readonly version: number;
        /** 来自模块时间提供器的时间戳。 */
        readonly updatedAt: number;
        /** 最近一次改变节点的来源。 */
        readonly source: string;
        /** 规则求值失败时记录的最近错误。 */
        readonly error: Error | null;
    }
    /**
     * 注册红点节点时使用的选项。
     */
    export interface RedDotNodeOptions {
        /** 自身值与子节点值的聚合策略。 */
        aggregate?: RedDotAggregateMode;
        /** 节点初始手动值。 */
        initialValue?: RedDotValue;
    }
    /**
     * 传给红点规则求值函数的上下文。
     */
    export interface RedDotEvaluateContext {
        /** 当前正在求值的 key。 */
        readonly key: RedDotKey;
        /** 应用规则结果前的当前状态。 */
        readonly state: RedDotState;
        /** RedDotModule 模块实例。 */
        readonly module: any;
    }
    /**
     * 计算红点值的业务规则。
     */
    export interface RedDotRule {
        /** 目标节点内可选的稳定规则 id。 */
        readonly id?: string;
        /** 可将此规则标脏的数据标签。 */
        readonly tags?: readonly string[];
        /** notifyLogin 是否应刷新此规则。 */
        readonly refreshOnLogin?: boolean;
        /**
         * 计算当前红点值。
         * @param context 红点求值上下文。
         * @returns 红点布尔值或数量。
         */
        evaluate(context: RedDotEvaluateContext): RedDotValue;
    }
    /**
     * 间隔或每日红点刷新计划选项。
     */
    export interface RedDotScheduleOptions {
        /** 唯一刷新计划 id。 */
        readonly id: string;
        /** 计划触发时要标脏的 key。 */
        readonly keys: readonly RedDotKey[];
        /** 可选的间隔触发秒数。 */
        readonly intervalSeconds?: number;
        /** 可选的本地每日触发时间。 */
        readonly dailyAt?: {
            /** 本地小时，范围 0-23。 */
            readonly hour: number;
            /** 本地分钟，范围 0-59。 */
            readonly minute?: number;
            /** 本地秒，范围 0-59。 */
            readonly second?: number;
        };
    }
    /**
     * 首次查看红点规则选项。
     */
    export interface RedDotFirstSeenOptions {
        /** 可刷新首次查看规则的数据标签。 */
        readonly tags?: readonly string[];
        /** notifyLogin 是否应刷新首次查看规则。 */
        readonly refreshOnLogin?: boolean;
        /**
         * 读取功能是否已经被查看。
         * @returns 是否已经查看。
         */
        readSeen(): boolean;
        /**
         * 写入查看标记。
         * @param seen 是否已经查看。
         */
        writeSeen(seen: boolean): void;
    }
    /**
     * registerFirstSeen 返回的控制句柄。
     */
    export interface RedDotFirstSeenHandle {
        /** 将功能标记为已查看并刷新节点。 */
        markSeen(): void;
        /** 重置查看标记并刷新节点。 */
        resetSeen(): void;
        /** 移除底层首次查看规则。 */
        dispose(): void;
    }
    /**
     * 红点状态变更监听回调类型。
     */
    export type RedDotStateListener = (state: RedDotState) => void;
    /**
     * 取消红点订阅的释放函数类型。
     */
    export type RedDotUnsubscribe = () => void;
}
declare module "src/red-dot/red-dot-module" {
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { RedDotFirstSeenHandle, RedDotFirstSeenOptions, RedDotNodeOptions, RedDotRule, RedDotScheduleOptions, RedDotState, RedDotStateListener, RedDotUnsubscribe, RedDotValue } from "src/red-dot/red-dot-types";
    import { RedDotKey } from "src/red-dot/red-dot-key";
    /**
     * 红点状态运行时模块。
     */
    export class RedDotModule extends FLFrameworkModule {
        private _nodes;
        private _dirtyNodeIds;
        private _tagRuleIds;
        private _loginRuleIds;
        private _rules;
        private _schedules;
        private _version;
        private _autoRuleId;
        private _nowProvider;
        /**
         * 更新红点定时器并刷新脏节点。
         *
         * @param elapseSeconds 逻辑帧间隔。
         * @param realElapseSec 真实帧间隔。
         */
        update(elapseSeconds: number, realElapseSec: number): void;
        /**
         * 销毁模块并清空所有红点状态。
         */
        destroy(): void;
        /**
         * 设置当前时间提供器。
         *
         * @param provider 时间戳提供函数。
         */
        setNowProvider(provider: () => number): void;
        /**
         * 注册一棵红点 key 树。
         *
         * @param root 红点树根 key。
         */
        registerTree(root: RedDotKey): void;
        /**
         * 注册单个红点节点。
         *
         * @param key 红点 key。
         * @param options 节点配置。
         */
        registerNode(key: RedDotKey, options?: RedDotNodeOptions): void;
        /**
         * 注册红点规则。
         *
         * @param key 红点 key。
         * @param rule 红点规则。
         * @returns 取消注册函数。
         */
        registerRule(key: RedDotKey, rule: RedDotRule): RedDotUnsubscribe;
        /**
         * 移除指定规则。
         *
         * @param ruleId 规则 id。
         */
        removeRule(ruleId: string): void;
        /**
         * 设置红点手动值。
         *
         * @param key 红点 key。
         * @param value 红点值。
         */
        setValue(key: RedDotKey, value: RedDotValue): void;
        /**
         * 应用服务端推送的红点状态。
         *
         * @param key 红点 key。
         * @param value 服务端红点值。
         */
        applyServerState(key: RedDotKey, value: RedDotValue): void;
        /**
         * 清除红点手动值。
         *
         * @param key 红点 key。
         */
        clearValue(key: RedDotKey): void;
        /**
         * 标记指定红点节点为脏。
         *
         * @param key 红点 key。
         */
        markDirty(key: RedDotKey): void;
        /**
         * 按数据标签标记相关规则节点为脏。
         *
         * @param tag 数据标签。
         */
        markDirtyByTag(tag: string): void;
        /**
         * 触发登录周期刷新。
         */
        notifyLogin(): void;
        /**
         * 注册定时刷新规则。
         *
         * @param options 定时刷新配置。
         * @returns 取消定时刷新函数。
         */
        registerSchedule(options: RedDotScheduleOptions): RedDotUnsubscribe;
        /**
         * 注册首次查看红点规则。
         *
         * @param key 红点 key。
         * @param options 首次查看配置。
         * @returns 首次查看控制句柄。
         */
        registerFirstSeen(key: RedDotKey, options: RedDotFirstSeenOptions): RedDotFirstSeenHandle;
        /**
         * 订阅红点状态变化。
         *
         * @param key 红点 key。
         * @param listener 状态监听器。
         * @param emitImmediately 是否立即推送当前状态。
         * @returns 取消订阅函数。
         */
        bind(key: RedDotKey, listener: RedDotStateListener, emitImmediately?: boolean): RedDotUnsubscribe;
        /**
         * 获取红点状态。
         *
         * @param key 红点 key。
         * @returns 红点状态。
         */
        getState(key: RedDotKey): RedDotState;
        /**
         * 根据 id 解析已注册红点 key。
         *
         * @param id 红点 id。
         * @returns 已注册 key；不存在时返回 null。
         */
        resolveKey(id: string): RedDotKey | null;
        /**
         * 立即刷新所有脏红点节点（按树深度自底向上分层单趟归并，避免祖先节点在同一轮刷新中被重复重算与重复通知）。
         */
        flush(): void;
        private ensureNode;
        private evaluateNodeRules;
        private recomputeNode;
        private notifyNode;
        private safeNotify;
        private updateSchedules;
        private resolveNextDailyTimestamp;
        private createState;
        private toCount;
        private assertRedDotKey;
        private normalizeId;
        private validateTimePart;
    }
}
declare module "src/red-dot/index" {
    export * from "src/red-dot/red-dot-key";
    export * from "src/red-dot/red-dot-types";
    export * from "src/red-dot/red-dot-module";
}
declare module "src/guide/guide-key" {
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
    /**
     * 创建单个引导 key。
     *
     * @param namespace 引导命名空间。
     * @param path 命名空间内路径。
     * @returns 引导 key 对象。
     */
    export function defineGuideKey(namespace: string, path: string | readonly string[]): GuideKey;
    /**
     * 创建声明式引导树。
     *
     * @param namespace 引导命名空间。
     * @param schema 引导树结构。
     * @returns 带对象 key 的引导树。
     */
    export function defineGuideTree<TSchema extends GuideTreeSchema>(namespace: string, schema: TSchema): GuideTree<TSchema>;
    /**
     * 判断值是否为引导 key。
     *
     * @param value 待判断值。
     * @returns 是否为引导 key。
     */
    export function isGuideKey(value: unknown): value is GuideKey;
    /**
     * 遍历引导树中的全部 key。
     *
     * @param root 引导树根节点。
     * @returns 引导 key 列表。
     */
    export function collectGuideKeys(root: GuideKey): GuideKey[];
    /**
     * 构建引导 id。
     *
     * @param namespace 引导命名空间。
     * @param segments 路径分段。
     * @returns 稳定引导 id。
     */
    export function buildGuideId(namespace: string, segments: readonly string[]): string;
}
declare module "src/guide/guide-types" {
    import { GuideKey } from "src/guide/guide-key";
    /**
     * 引导运行状态。
     */
    export type GuideStatus = "idle" | "preparing" | "running" | "waiting" | "paused" | "completed" | "skipped" | "failed";
    /**
     * 引导锁类型。
     */
    export type GuideLockType = "input" | "ui" | "battle" | "camera" | "timeline" | "custom";
    /**
     * 引导执行原因。
     */
    export type GuideFinishReason = "completed" | "skipped" | "failed" | "cancelled";
    /**
     * 引导配置校验问题级别。
     */
    export type GuideValidationSeverity = "error" | "warning";
    /**
     * 引导事件。
     */
    export interface GuideEvent {
        /** 事件类型。 */
        readonly type: string;
        /** 事件负载。 */
        readonly payload?: unknown;
    }
    /**
     * 引导运行上下文。
     */
    export interface GuideRuntimeContext {
        /** 引导模块实例。 */
        readonly module: unknown;
        /** 当前引导流程。 */
        readonly flow: GuideFlow;
        /** 当前引导步骤。 */
        readonly step: GuideStep | null;
        /** 当前引导状态。 */
        readonly state: GuideState;
        /** 触发当前判断的事件。 */
        readonly event?: GuideEvent;
    }
    /**
     * 引导条件。
     *
     * @param context 引导运行上下文。
     * @returns 是否满足条件。
     */
    export type GuideCondition = (context: GuideRuntimeContext) => boolean;
    /**
     * 引导配表条件描述。
     * 可以直接传函数，也可以传策划配置中的条件 id 或带参数的条件对象。
     */
    export type GuideConfigCondition = GuideCondition | string | {
        /** 条件 id，由项目侧条件解析器解释。 */
        readonly id: string;
        /** 条件参数，由项目侧条件解析器解释。 */
        readonly payload?: unknown;
    };
    /**
     * 引导配表条件解析器。
     *
     * @param condition 配表条件描述。
     * @param context 引导运行上下文。
     * @returns 是否满足条件。
     */
    export type GuideConfigConditionResolver = (condition: Exclude<GuideConfigCondition, GuideCondition>, context: GuideRuntimeContext) => boolean;
    /**
     * 引导动作描述。
     */
    export interface GuideAction {
        /** 动作 id，用于调试和宿主侧识别。 */
        readonly id?: string;
        /** 动作类型，例如 dialog、spotlight、moveCamera、timeline、custom。 */
        readonly type: string;
        /** 动作目标，例如 UI 节点、实体 id、镜头锚点或项目自定义目标。 */
        readonly target?: unknown;
        /** 动作参数，由宿主 adapter 解释。 */
        readonly payload?: unknown;
        /** 动作失败时是否继续后续动作。 */
        readonly continueOnError?: boolean;
    }
    /**
     * 引导锁请求。
     */
    export interface GuideLockRequest {
        /** 锁类型。 */
        readonly type: GuideLockType | string;
        /** 锁 id，缺省时使用类型作为 id。 */
        readonly id?: string;
        /** 锁参数，由宿主 adapter 解释。 */
        readonly payload?: unknown;
    }
    /**
     * 引导锁句柄。
     */
    export interface GuideLockHandle {
        /** 释放锁。 */
        release(): void;
    }
    /**
     * 引导步骤。
     */
    export interface GuideStep {
        /** 步骤 key。 */
        readonly key: GuideKey;
        /** 步骤进入条件。 */
        readonly when?: GuideCondition;
        /** 步骤完成条件。 */
        readonly completeWhen?: GuideCondition;
        /** 等待的事件类型。 */
        readonly waitEvent?: string | readonly string[];
        /** 步骤动作列表。 */
        readonly actions?: readonly GuideAction[];
        /** 步骤持有锁。 */
        readonly locks?: readonly GuideLockRequest[];
        /** action 执行后是否自动完成，默认为未设置 waitEvent 和 completeWhen 时自动完成。 */
        readonly autoComplete?: boolean;
    }
    /**
     * 引导流程。
     */
    export interface GuideFlow {
        /** 流程 key。 */
        readonly key: GuideKey;
        /** 流程优先级。 */
        readonly priority?: number;
        /** 流程进入条件。 */
        readonly when?: GuideCondition;
        /** 能触发该流程自动启动的事件类型；为空时作为通用候选流程。 */
        readonly triggerEvents?: readonly string[];
        /** 流程步骤列表。 */
        readonly steps: readonly GuideStep[];
        /** 已完成后是否允许再次运行。 */
        readonly repeatable?: boolean;
    }
    /**
     * 引导 key 配表输入。
     * 字符串和字符串数组会按注册入口传入的 namespace 转换为 GuideKey。
     */
    export type GuideKeyInput = GuideKey | string | readonly string[];
    /**
     * 引导步骤配表行。
     */
    export interface GuideStepConfig {
        /** 步骤 key、路径或路径分段。 */
        readonly key: GuideKeyInput;
        /** 步骤进入条件。 */
        readonly when?: GuideConfigCondition;
        /** 步骤完成条件。 */
        readonly completeWhen?: GuideConfigCondition;
        /** 等待的事件类型。 */
        readonly waitEvent?: string | readonly string[];
        /** 步骤动作列表。 */
        readonly actions?: readonly GuideAction[];
        /** 步骤持有锁。 */
        readonly locks?: readonly GuideLockRequest[];
        /** action 执行后是否自动完成。 */
        readonly autoComplete?: boolean;
    }
    /**
     * 引导流程配表行。
     */
    export interface GuideFlowConfig {
        /** 流程 key、路径或路径分段。 */
        readonly key: GuideKeyInput;
        /** 流程优先级。 */
        readonly priority?: number;
        /** 流程进入条件。 */
        readonly when?: GuideConfigCondition;
        /** 能触发该流程自动启动的事件类型；适合策划配表按事件收窄候选流程。 */
        readonly triggerEvents?: readonly string[];
        /** 流程步骤列表。 */
        readonly steps: readonly GuideStepConfig[];
        /** 已完成后是否允许再次运行。 */
        readonly repeatable?: boolean;
    }
    /**
     * 引导配置校验问题。
     */
    export interface GuideValidationIssue {
        /** 问题级别。 */
        readonly severity: GuideValidationSeverity;
        /** 稳定问题代码。 */
        readonly code: string;
        /** 问题说明。 */
        readonly message: string;
        /** 关联流程 id。 */
        readonly flowKey?: string;
        /** 关联步骤 id。 */
        readonly stepKey?: string;
        /** 关联 action 类型。 */
        readonly actionType?: string;
        /** 关联 condition id。 */
        readonly conditionId?: string;
        /** 关联事件类型。 */
        readonly eventType?: string;
    }
    /**
     * 引导配置校验结果。
     */
    export interface GuideValidationResult {
        /** 是否没有 error 级问题。 */
        readonly valid: boolean;
        /** 校验问题列表。 */
        readonly issues: readonly GuideValidationIssue[];
    }
    /**
     * 引导配置校验选项。
     */
    export interface GuideValidationOptions {
        /** 项目支持的 action type；不传时不校验 action 白名单。 */
        readonly supportedActionTypes?: readonly string[];
        /** 项目支持的 condition id；不传时不校验 condition 白名单。 */
        readonly supportedConditionIds?: readonly string[];
        /** 项目已声明的事件类型；不传时不校验事件白名单。 */
        readonly knownEventTypes?: readonly string[];
        /** 是否要求 flow 显式配置 triggerEvents。 */
        readonly requireTriggerEvents?: boolean;
    }
    /**
     * 引导状态。
     */
    export interface GuideState {
        /** 当前状态。 */
        readonly status: GuideStatus;
        /** 当前流程 key。 */
        readonly flowKey: GuideKey | null;
        /** 当前步骤 key。 */
        readonly stepKey: GuideKey | null;
        /** 当前步骤索引。 */
        readonly stepIndex: number;
        /** 状态版本。 */
        readonly version: number;
        /** 更新时间戳。 */
        readonly updatedAt: number;
        /** 等待事件类型。 */
        readonly waitingFor: readonly string[];
        /** 失败原因。 */
        readonly error: Error | null;
    }
    /**
     * 引导执行结果。
     */
    export interface GuideFlowResult {
        /** 完成原因。 */
        readonly reason: GuideFinishReason;
        /** 流程 key。 */
        readonly flowKey: GuideKey;
        /** 失败原因。 */
        readonly error?: Error;
    }
    /**
     * 引导宿主适配器。
     */
    export interface GuideHostAdapter {
        /**
         * 执行动作。
         *
         * @param action 动作描述。
         * @param context 运行上下文。
         * @returns 同步或异步完成信号。
         */
        executeAction?(action: GuideAction, context: GuideRuntimeContext): void | Promise<void>;
        /**
         * 申请锁。
         *
         * @param lock 锁请求。
         * @param context 运行上下文。
         * @returns 锁句柄。
         */
        acquireLock?(lock: GuideLockRequest, context: GuideRuntimeContext): GuideLockHandle | void;
        /**
         * 流程开始回调。
         *
         * @param context 运行上下文。
         * @returns 同步或异步完成信号。
         */
        onFlowStart?(context: GuideRuntimeContext): void | Promise<void>;
        /**
         * 流程结束回调。
         *
         * @param result 执行结果。
         * @param context 运行上下文。
         * @returns 同步或异步完成信号。
         */
        onFlowFinish?(result: GuideFlowResult, context: GuideRuntimeContext): void | Promise<void>;
        /**
         * 步骤开始回调。
         *
         * @param context 运行上下文。
         * @returns 同步或异步完成信号。
         */
        onStepStart?(context: GuideRuntimeContext): void | Promise<void>;
        /**
         * 步骤结束回调。
         *
         * @param context 运行上下文。
         * @returns 同步或异步完成信号。
         */
        onStepFinish?(context: GuideRuntimeContext): void | Promise<void>;
    }
    /**
     * 引导进度适配器。
     */
    export interface GuideProgressAdapter {
        /**
         * 读取流程是否完成。
         *
         * @param key 流程 key。
         * @returns 是否已完成。
         */
        isFlowCompleted(key: GuideKey): boolean;
        /**
         * 写入流程完成状态。
         *
         * @param key 流程 key。
         * @param completed 是否完成。
         */
        setFlowCompleted(key: GuideKey, completed: boolean): void;
    }
    /**
     * 引导状态监听器。
     *
     * @param state 引导状态。
     */
    export type GuideStateListener = (state: GuideState) => void;
    /**
     * 取消订阅函数。
     */
    export type GuideUnsubscribe = () => void;
}
declare module "src/guide/guide-module" {
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { GuideConfigConditionResolver, GuideEvent, GuideFlow, GuideFlowConfig, GuideFlowResult, GuideHostAdapter, GuideProgressAdapter, GuideState, GuideStateListener, GuideUnsubscribe, GuideValidationOptions, GuideValidationResult } from "src/guide/guide-types";
    import { GuideKey } from "src/guide/guide-key";
    /**
     * 引导运行时模块。
     */
    export class GuideModule extends FLFrameworkModule {
        private _registeredKeys;
        private _flows;
        private _listeners;
        private _hostAdapter;
        private _progressAdapter;
        private _configConditionResolver;
        private _sortedFlowCache;
        private _eventFlowCache;
        private _sortedFlowCacheDirty;
        private _currentFlow;
        private _currentStep;
        private _currentStepIndex;
        private _activeLocks;
        private _running;
        private _activeFlowToken;
        private _activeStepCompletionToken;
        private _isFinishing;
        private _finishResolver;
        private _finishPromise;
        private _pendingEvents;
        private _pendingEventLimit;
        private _drainingPendingEvents;
        private _version;
        private _nowProvider;
        private _state;
        /**
         * 引导模块为事件驱动，不参与每帧轮询。
         * @returns 固定返回 `false`。
         */
        get needsUpdate(): boolean;
        /**
         * 更新引导模块。
         *
         * @param _elapseSeconds 逻辑帧间隔。
         * @param _realElapseSec 真实帧间隔。
         */
        update(_elapseSeconds: number, _realElapseSec: number): void;
        /**
         * 销毁模块并释放所有引导锁。
         */
        destroy(): void;
        /**
         * 设置当前时间提供器。
         *
         * @param provider 时间戳提供函数。
         */
        setNowProvider(provider: () => number): void;
        /**
         * 设置宿主表现适配器。
         *
         * @param adapter 宿主适配器；传 null 可清除适配器。
         */
        setHostAdapter(adapter: GuideHostAdapter | null): void;
        /**
         * 设置引导进度适配器。
         *
         * @param adapter 进度适配器；传 null 可清除适配器。
         */
        setProgressAdapter(adapter: GuideProgressAdapter | null): void;
        /**
         * 设置引导配表条件解析器。
         *
         * @param resolver 条件解析器；传 null 可清除解析器。
         */
        setConfigConditionResolver(resolver: GuideConfigConditionResolver | null): void;
        /**
         * 设置运行中事件队列上限。
         *
         * @param limit 队列容量；0 表示禁用运行中事件缓存。
         */
        setPendingEventLimit(limit: number): void;
        /**
         * 获取当前等待重放的事件数量。
         *
         * @returns pending event 数量。
         */
        getPendingEventCount(): number;
        /**
         * 清空运行中缓存的待重放事件。
         */
        clearPendingEvents(): void;
        /**
         * 注册一棵引导 key 树。
         *
         * @param root 引导树根 key。
         */
        registerTree(root: GuideKey): void;
        /**
         * 注册单个引导 key。
         *
         * @param key 引导 key。
         */
        registerKey(key: GuideKey): void;
        /**
         * 注册引导流程。
         *
         * @param flow 引导流程配置。
         */
        registerFlow(flow: GuideFlow): void;
        /**
         * 从策划配表注册引导流程。
         *
         * @param namespace 引导命名空间。
         * @param config 引导流程配表。
         * @returns 注册后的流程 key。
         */
        registerFlowConfig(namespace: string, config: GuideFlowConfig): GuideKey;
        /**
         * 校验一条策划配表 flow，不注册、不启动、不执行 condition。
         *
         * @param namespace 引导命名空间。
         * @param config 引导流程配表。
         * @param options 校验选项。
         * @returns 校验结果。
         */
        validateFlowConfig(namespace: string, config: GuideFlowConfig, options?: GuideValidationOptions): GuideValidationResult;
        /**
         * 校验当前已注册 flow。
         *
         * @param options 校验选项。
         * @returns 校验结果。
         */
        validateRegisteredFlows(options?: GuideValidationOptions): GuideValidationResult;
        /**
         * 注销引导流程。
         *
         * @param key 引导流程 key。
         */
        unregisterFlow(key: GuideKey): void;
        /**
         * 根据 id 解析已注册引导 key。
         *
         * @param id 引导 id。
         * @returns 已注册 key；不存在时返回 null。
         */
        resolveKey(id: string): GuideKey | null;
        /**
         * 获取当前引导状态。
         *
         * @returns 当前状态快照。
         */
        getState(): GuideState;
        /**
         * 订阅引导状态变化。
         *
         * @param listener 状态监听器。
         * @param emitImmediately 是否立即推送当前状态。
         * @returns 取消订阅函数。
         */
        bind(listener: GuideStateListener, emitImmediately?: boolean): GuideUnsubscribe;
        /**
         * 尝试启动指定或当前可用引导流程。
         *
         * @param key 可选的引导流程 key。
         * @param event 可选的触发事件。
         * @returns 引导结果；没有可启动流程时返回 null。
         */
        tryStart(key?: GuideKey, event?: GuideEvent): Promise<GuideFlowResult | null>;
        /**
         * 启动指定引导流程。
         *
         * @param key 引导流程 key。
         * @param force 是否忽略进度和进入条件强制启动。
         * @param event 可选的触发事件。
         * @returns 引导执行结果。
         */
        start(key: GuideKey, force?: boolean, event?: GuideEvent): Promise<GuideFlowResult>;
        private startFlowInternal;
        /**
         * 通知业务事件并推进等待中的引导。
         *
         * @param type 事件类型。
         * @param payload 事件负载。
         * @returns 被推进的引导结果；没有完成流程时返回 null。
         */
        notifyEvent(type: string, payload?: unknown): Promise<GuideFlowResult | null>;
        /**
         * 手动完成当前步骤。
         *
         * @param event 可选的完成事件。
         * @returns 引导结果；流程未结束时返回 null。
         */
        completeCurrentStep(event?: GuideEvent): Promise<GuideFlowResult | null>;
        /**
         * 跳过当前引导流程。
         *
         * @param markCompleted 是否把流程标记为已完成。
         * @returns 引导结果；没有运行中流程时返回 null。
         */
        skip(markCompleted?: boolean): Promise<GuideFlowResult | null>;
        /**
         * 取消当前引导流程。
         *
         * @returns 引导结果；没有运行中流程时返回 null。
         */
        cancel(): Promise<GuideFlowResult | null>;
        /**
         * 重置指定流程进度。
         *
         * @param key 引导流程 key。
         */
        resetProgress(key: GuideKey): void;
        private advanceToNextStep;
        private enterStep;
        private acquireStepLocks;
        private executeAction;
        private failCurrentFlow;
        private finishCurrentFlow;
        private finishCurrentFlowOnce;
        private getFlow;
        private getFlowOrThrow;
        private findEligibleFlow;
        private queuePendingEvent;
        private schedulePendingEventDrain;
        private drainPendingEvents;
        private getSortedFlows;
        private invalidateFlowCache;
        private validateFlow;
        private createFlowFromConfig;
        private createStepFromConfig;
        private resolveConfigKey;
        private resolveConfigCondition;
        private canFlowStartFromEvent;
        private normalizeTriggerEvents;
        private validateTriggerEvents;
        private validateWaitEvents;
        private validateKnownEvent;
        private validateActions;
        private validateConfigConditionDescriptor;
        private tryResolveConfigKeyId;
        private createValidationResult;
        private tryNormalizeText;
        private createRuntimeContext;
        private shouldWait;
        private getWaitingEvents;
        private isStepWaitingForEvent;
        private safeCallHost;
        private releaseAllLocks;
        private emitState;
        private createState;
        private safeNotify;
        private isCurrentFlowSnapshot;
        private isCurrentStepSnapshot;
        private assertGuideKey;
        private normalizeId;
    }
}
declare module "src/guide/index" {
    export * from "src/guide/guide-key";
    export * from "src/guide/guide-types";
    export * from "src/guide/guide-module";
}
declare module "src/timer/timer-module" {
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { CountdownTickCallback, ITimerHandle, ITimerModule, TimerCallback, TimerCountdownOptions, TimerDiagnosticsSnapshot, TimerEveryFrameOptions, TimerIntervalOptions, TimerScheduleOptions, TimerWaitOptions } from "src/timer/timer-types";
    /**
     * 受控帧驱动定时器模块。
     * 挂载在 `FLFrameworkLaunch.update` 下，支持全局与分组级暂停/倍速缩放、真实时钟模式、宿主作用域批量解绑及每帧零临时分配轮询。
     */
    export class TimerModule extends FLFrameworkModule implements ITimerModule {
        private readonly _activeById;
        private readonly _nodesByOwner;
        private readonly _groups;
        private readonly _nodePool;
        private _head;
        private _tail;
        private _cursorNext;
        private _nextId;
        private _tickEpoch;
        private _isUpdating;
        private _isPaused;
        private _timeScale;
        /**
         * 模块轮询优先级（高于 UIModule/EntityModule/ProcedureModule，保证帧定时回调先于同帧 UI 刷新，且在 shutdown 时晚于业务层销毁）。
         * @returns 模块优先级数值。
         */
        get priority(): number;
        /**
         * 模块诊断标识，供诊断系统松耦合发现。
         * @returns 诊断标识字符串。
         */
        get diagnosticModuleId(): string;
        /**
         * 当前活动定时器总数。
         * @returns 活动定时器数量。
         */
        get activeCount(): number;
        /**
         * 全局缩放时钟是否处于暂停状态。
         * @returns 暂停时返回 `true`。
         */
        get isPaused(): boolean;
        /**
         * 获取全局时间缩放倍率。
         * @returns 当前全局时间倍率。
         */
        get timeScale(): number;
        /**
         * 设置全局时间缩放倍率（`>= 0`）。
         * @param value 目标时间倍率。
         */
        set timeScale(value: number);
        /**
         * 初始化定时器模块。
         */
        init(): void;
        /**
         * 每帧推进全部活动定时器（空队列或常规推进零临时对象分配）。
         * @param elapseSeconds 逻辑流逝时间（秒）。
         * @param realElapseSeconds 真实流逝时间（秒）。
         */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 销毁模块并取消全部未完成定时器。
         */
        destroy(): void;
        /**
         * 暂停全局缩放时钟定时器（不影响 `useUnscaledTime: true` 的定时器）。
         */
        pause(): void;
        /**
         * 恢复全局缩放时钟定时器。
         */
        resume(): void;
        /**
         * 判断指定编号的定时器是否仍处于活动状态。
         * @param timerId 定时器编号。
         * @returns 活动时返回 `true`。
         */
        hasTimer(timerId: number): boolean;
        /**
         * 判断指定编号的定时器自身是否暂停。
         * @param timerId 定时器编号。
         * @returns 暂停时返回 `true`。
         */
        isTimerPaused(timerId: number): boolean;
        /**
         * 暂停指定编号的定时器。
         * @param timerId 定时器编号。
         * @returns 若找到活动定时器则返回 `true`。
         */
        pauseTimer(timerId: number): boolean;
        /**
         * 恢复指定编号的定时器。
         * @param timerId 定时器编号。
         * @returns 若找到活动定时器则返回 `true`。
         */
        resumeTimer(timerId: number): boolean;
        /**
         * 注册单次延迟定时器。
         * @param delaySeconds 延迟秒数（`<= 0` 时在下一帧触发）。
         * @param callback 到期回调。
         * @param options 调度选项。
         * @returns 定时器控制句柄。
         */
        once(delaySeconds: number, callback: TimerCallback, options?: TimerScheduleOptions): ITimerHandle;
        /**
         * 注册无限循环间隔定时器。
         * @param intervalSeconds 间隔秒数（`<= 0` 时每帧触发一次）。
         * @param callback 触发回调。
         * @param options 循环调度选项。
         * @returns 定时器控制句柄。
         */
        loop(intervalSeconds: number, callback: TimerCallback, options?: TimerIntervalOptions): ITimerHandle;
        /**
         * 注册指定次数的循环间隔定时器。
         * @param intervalSeconds 间隔秒数（`<= 0` 时每帧触发一次）。
         * @param repeatCount 总触发次数（`<= 0` 时直接返回非活动句柄）。
         * @param callback 触发回调。
         * @param options 循环调度选项。
         * @returns 定时器控制句柄。
         */
        repeat(intervalSeconds: number, repeatCount: number, callback: TimerCallback, options?: TimerIntervalOptions): ITimerHandle;
        /**
         * 注册每帧回调定时器。
         * @param callback 每帧触发回调。
         * @param options 每帧调度选项。
         * @returns 定时器控制句柄。
         */
        everyFrame(callback: TimerCallback, options?: TimerEveryFrameOptions): ITimerHandle;
        /**
         * 注册倒计时定时器。
         * @param durationSeconds 倒计时总时长（秒）。
         * @param stepSeconds 每次步进回调间隔（秒，`<= 0` 表示每帧回调）。
         * @param onTick 步进回调，传入剩余秒数与 `[0, 1]` 进度。
         * @param onComplete 倒计时归零完成回调。
         * @param options 倒计时调度选项。
         * @returns 定时器控制句柄。
         */
        countdown(durationSeconds: number, stepSeconds: number, onTick: CountdownTickCallback, onComplete?: () => void, options?: TimerCountdownOptions): ITimerHandle;
        /**
         * 基于受控帧时钟异步等待指定秒数。
         * @param delaySeconds 等待秒数。
         * @param options 等待与取消配置。
         * @returns 正常到期时返回 `true`；配置 `resolveOnCancel: true` 且被取消时返回 `false`。
         */
        waitSeconds(delaySeconds: number, options?: TimerWaitOptions): Promise<boolean>;
        /**
         * 按编号取消定时器。
         * @param timerId 定时器编号。
         * @returns 成功取消活动定时器时返回 `true`。
         */
        cancel(timerId: number): boolean;
        /**
         * 取消绑定到指定宿主对象或业务标识的全部定时器。
         * @param owner 宿主对象或标识。
         * @returns 实际取消的定时器数量。
         */
        cancelByOwner(owner: object | string): number;
        /**
         * 取消指定分组内的全部定时器。
         * @param group 分组名称。
         * @returns 实际取消的定时器数量。
         */
        cancelGroup(group: string): number;
        /**
         * 取消当前全部活动定时器。
         * @returns 实际取消的定时器数量。
         */
        cancelAll(): number;
        /**
         * 暂停指定分组。
         * @param group 分组名称。
         */
        pauseGroup(group: string): void;
        /**
         * 恢复指定分组。
         * @param group 分组名称。
         */
        resumeGroup(group: string): void;
        /**
         * 设置指定分组的时间缩放倍率（`>= 0`）。
         * @param group 分组名称。
         * @param timeScale 分组时间倍率。
         */
        setGroupTimeScale(group: string, timeScale: number): void;
        /**
         * 获取指定分组的时间缩放倍率。
         * @param group 分组名称。
         * @returns 分组时间倍率。
         */
        getGroupTimeScale(group: string): number;
        /**
         * 判断指定分组是否处于暂停状态。
         * @param group 分组名称。
         * @returns 分组暂停时返回 `true`。
         */
        isGroupPaused(group: string): boolean;
        /**
         * 导出定时器模块运行时诊断快照。
         * @param maxSampleCount 最大采样活动定时器条数，默认 `16`。
         * @returns 只读诊断快照。
         */
        dumpDiagnosticsSnapshot(maxSampleCount?: number): TimerDiagnosticsSnapshot;
        private stepNode;
        private fireIntervalTick;
        private fireCountdownTick;
        private acquireNode;
        private linkNode;
        private unlinkAndRecycle;
        private allocateTimerId;
        private ensureGroup;
        private normalizeGroupName;
        private sanitizeNonNegative;
        private sanitizeScale;
        private sanitizeMaxTicks;
        private assertCallback;
    }
}
declare module "src/timer/game-clock" {
    /**
     * 星期枚举值（`0` = 周日，`1` = 周一，...，`6` = 周六）。
     */
    export type DayOfWeekIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;
    /**
     * 纯客户端跨日/跨周/跨月结算规则参数。
     * 框架不内置具体游戏的运营刷新点或时区策略，统一由业务侧按需传入。
     */
    export interface ResetScheduleOptions {
        /**
         * 每日结算刷新小时（整数 `0` ~ `23`），默认 `0`（例如凌晨 5 点刷新传 `5`）。
         */
        readonly resetHour?: number;
        /**
         * 每日结算刷新分钟（整数 `0` ~ `59`），默认 `0`。
         */
        readonly resetMinute?: number;
        /**
         * 固定结算时区相对 UTC 的偏移分钟数（例如锁定 `UTC+8` 传 `480`，`UTC+0` 传 `0`）。
         * 未传时默认读取运行设备当前本地时区偏移。
         */
        readonly utcOffsetMinutes?: number;
        /**
         * 每周结算起始星期（`1` 表示周一，`0` 表示周日），默认 `1`（周一）。
         */
        readonly weekStartDay?: DayOfWeekIndex;
    }
    /**
     * 时钟时间源提供器（便于测试环境注入受控时钟）。
     */
    export interface GameClockProviders {
        /**
         * 返回当前挂钟毫秒时间戳（默认 `Date.now`）。
         */
        readonly wallNowMs?: () => number;
        /**
         * 返回单调递增毫秒计时（默认优先使用 `performance.now`，不可用时回退至 `wallNowMs`）。
         */
        readonly monotonicNowMs?: () => number;
    }
    /**
     * 判断两个毫秒时间戳是否处于同一个逻辑结算日内。
     * @param timeMsA 第一个毫秒时间戳。
     * @param timeMsB 第二个毫秒时间戳。
     * @param options 结算刷新点与时区规则。
     * @returns 同一结算日返回 `true`。
     */
    export function isSameResetDay(timeMsA: number, timeMsB: number, options?: ResetScheduleOptions): boolean;
    /**
     * 计算从 `startMs` 到 `endMs` 跨越了多少个每日结算刷新点（若 `endMs < startMs` 则返回负数）。
     * @param startMs 起始毫秒时间戳。
     * @param endMs 结束毫秒时间戳。
     * @param options 结算刷新点与时区规则。
     * @returns 跨越的结算日数量。
     */
    export function getCrossedResetDays(startMs: number, endMs: number, options?: ResetScheduleOptions): number;
    /**
     * 判断两个毫秒时间戳是否处于同一个逻辑结算周内。
     * @param timeMsA 第一个毫秒时间戳。
     * @param timeMsB 第二个毫秒时间戳。
     * @param options 结算刷新点、时区与周起始日规则。
     * @returns 同一结算周返回 `true`。
     */
    export function isSameResetWeek(timeMsA: number, timeMsB: number, options?: ResetScheduleOptions): boolean;
    /**
     * 计算从 `startMs` 到 `endMs` 跨越了多少个每周结算刷新点。
     * @param startMs 起始毫秒时间戳。
     * @param endMs 结束毫秒时间戳。
     * @param options 结算刷新点、时区与周起始日规则。
     * @returns 跨越的结算周数量。
     */
    export function getCrossedResetWeeks(startMs: number, endMs: number, options?: ResetScheduleOptions): number;
    /**
     * 判断两个毫秒时间戳是否处于同一个逻辑结算自然月内（每月 1 日的 `resetHour:resetMinute` 为月界）。
     * @param timeMsA 第一个毫秒时间戳。
     * @param timeMsB 第二个毫秒时间戳。
     * @param options 结算刷新点与时区规则。
     * @returns 同一结算月返回 `true`。
     */
    export function isSameResetMonth(timeMsA: number, timeMsB: number, options?: ResetScheduleOptions): boolean;
    /**
     * 计算自 `fromMs` 起下一次每日结算刷新的精确毫秒时间戳（若 `fromMs` 恰好落在刷新整点，则返回下一天的刷新点）。
     * @param fromMs 基准毫秒时间戳。
     * @param options 结算刷新点与时区规则。
     * @returns 下一次每日刷新毫秒时间戳。
     */
    export function getNextDailyResetMs(fromMs: number, options?: ResetScheduleOptions): number;
    /**
     * 计算距离下一次每日结算刷新的剩余秒数（向上取整至非负秒数，或精确浮点秒数）。
     * @param fromMs 基准毫秒时间戳。
     * @param options 结算刷新点与时区规则。
     * @returns 剩余秒数（浮点数，`>= 0`）。
     */
    export function getSecondsUntilNextDailyReset(fromMs: number, options?: ResetScheduleOptions): number;
    /**
     * 计算自 `fromMs` 起下一次每周结算刷新的精确毫秒时间戳。
     * @param fromMs 基准毫秒时间戳。
     * @param options 结算刷新点、时区与周起始日规则。
     * @returns 下一次每周刷新毫秒时间戳。
     */
    export function getNextWeeklyResetMs(fromMs: number, options?: ResetScheduleOptions): number;
    /**
     * 计算距离下一次每周结算刷新的剩余秒数。
     * @param fromMs 基准毫秒时间戳。
     * @param options 结算刷新点、时区与周起始日规则。
     * @returns 剩余秒数（浮点数，`>= 0`）。
     */
    export function getSecondsUntilNextWeeklyReset(fromMs: number, options?: ResetScheduleOptions): number;
    /**
     * 纯客户端被动基准时钟（不发起任何网络请求）。
     * 默认使用本地时间；若联网项目由业务层被动注入一次基准时间戳（`syncTimeMs`），内部将基于单调时钟锚定推进，防止运行中途修改系统时间导致时间跳变。
     */
    export class GameClock {
        private readonly _wallNowMs;
        private readonly _monotonicNowMs;
        private _defaultSchedule;
        private _syncedBaseTimeMs;
        private _syncedAtMonotonicMs;
        /**
         * 创建客户端游戏时钟实例。
         * @param defaultSchedule 可选默认结算规则。
         * @param providers 可选时钟源注入（用于测试）。
         */
        constructor(defaultSchedule?: ResetScheduleOptions, providers?: GameClockProviders);
        /**
         * 当前是否已注入外部基准时间。
         * @returns 已注入时返回 `true`。
         */
        get isSynced(): boolean;
        /**
         * 获取当前实例的默认结算规则。
         * @returns 默认结算规则。
         */
        get defaultSchedule(): ResetScheduleOptions;
        /**
         * 更新当前实例的默认结算规则。
         * @param schedule 新的默认结算规则。
         */
        setDefaultSchedule(schedule: ResetScheduleOptions): void;
        /**
         * 被动注入外部基准毫秒时间戳（如登录/心跳回包携带的时间戳），并以单调时钟锚定后续流逝时间。
         * @param referenceTimestampMs 外部基准毫秒时间戳。
         */
        syncTimeMs(referenceTimestampMs: number): void;
        /**
         * 被动注入外部基准秒级时间戳。
         * @param referenceTimestampSeconds 外部基准秒级时间戳。
         */
        syncTimeSeconds(referenceTimestampSeconds: number): void;
        /**
         * 清除已注入的基准锚点，恢复使用本地挂钟时间。
         */
        resetSync(): void;
        /**
         * 获取当前毫秒时间戳（若已调用 `syncTimeMs` 则返回单调推进后的基准时间，否则返回本地当前时间）。
         * @returns 当前毫秒时间戳。
         */
        nowMs(): number;
        /**
         * 获取当前秒级时间戳（向下取整）。
         * @returns 当前秒级时间戳。
         */
        nowSeconds(): number;
        /**
         * 判断给定历史时间戳与当前时钟时刻是否处于同一逻辑结算日。
         * @param timestampMs 历史毫秒时间戳。
         * @param overrideOptions 可选覆盖结算规则。
         * @returns 同一结算日返回 `true`。
         */
        isSameResetDayAsNow(timestampMs: number, overrideOptions?: ResetScheduleOptions): boolean;
        /**
         * 计算从给定历史时间戳到当前时钟时刻跨越的结算天数。
         * @param startMs 起始毫秒时间戳。
         * @param overrideOptions 可选覆盖结算规则。
         * @returns 跨越的结算天数。
         */
        getCrossedResetDaysToNow(startMs: number, overrideOptions?: ResetScheduleOptions): number;
        /**
         * 获取自当前时钟时刻起距离下一次每日刷新的剩余秒数。
         * @param overrideOptions 可选覆盖结算规则。
         * @returns 剩余秒数。
         */
        getSecondsUntilDailyReset(overrideOptions?: ResetScheduleOptions): number;
        /**
         * 获取自当前时钟时刻起距离下一次每周刷新的剩余秒数。
         * @param overrideOptions 可选覆盖结算规则。
         * @returns 剩余秒数。
         */
        getSecondsUntilWeeklyReset(overrideOptions?: ResetScheduleOptions): number;
    }
}
declare module "src/timer/index" {
    export * from "src/timer/timer-types";
    export * from "src/timer/timer-module";
    export * from "src/timer/game-clock";
}
declare module "src/audio/null-audio-backend" {
    import { AudioBackendPlayParams, IAudioBackend } from "src/audio/audio-types";
    /**
     * 默认无宿主空音频后端（用于单元测试、无头构建与未绑定引擎音频前的安全回退）。
     */
    export class NullAudioBackend implements IAudioBackend {
        private readonly _voices;
        /**
         * 当前模拟存活的底层发声通道数量。
         * @returns 存活通道数量。
         */
        get activeVoiceCount(): number;
        /**
         * 启动模拟播放。
         * @param params 播放请求参数。
         * @returns 模拟句柄记录。
         */
        play(params: AudioBackendPlayParams): unknown;
        /**
         * 停止模拟播放。
         * @param playId 播放实例编号。
         */
        stop(playId: number): void;
        /**
         * 暂停模拟播放。
         * @param playId 播放实例编号。
         */
        pause(playId: number): void;
        /**
         * 恢复模拟播放。
         * @param playId 播放实例编号。
         */
        resume(playId: number): void;
        /**
         * 更新模拟实例音量。
         * @param playId 播放实例编号。
         * @param volume 合成音量 `[0, 1]`。
         */
        setVolume(playId: number, volume: number): void;
        /**
         * 更新模拟实例音高。
         * @param playId 播放实例编号。
         * @param pitch 音高倍率。
         */
        setPitch(playId: number, pitch: number): void;
        /**
         * 更新模拟实例声像。
         * @param playId 播放实例编号。
         * @param pan 声像 `[-1, 1]`。
         */
        setPan(playId: number, pan: number): void;
        /**
         * 更新模拟播放位置。
         * @param playId 播放实例编号。
         * @param timeSeconds 目标秒数。
         */
        seek(playId: number, timeSeconds: number): void;
        /**
         * 读取模拟实例当前位置。
         * @param playId 播放实例编号。
         * @returns 当前秒数。
         */
        getPosition(playId: number): number;
        /**
         * 读取模拟实例当前实时音量（便于测试断言混音与渐变结果）。
         * @param playId 播放实例编号。
         * @returns 实时合成音量；不存在时返回 `-1`。
         */
        getVoiceVolume(playId: number): number;
        /**
         * 手动触发指定非循环模拟实例自然播放结束（便于测试验证语音 Ducking 恢复与 `onComplete`）。
         * @param playId 播放实例编号。
         * @returns 成功触发时返回 `true`。
         */
        simulateEnded(playId: number): boolean;
        /**
         * 清空全部模拟实例。
         */
        destroy(): void;
    }
}
declare module "src/audio/hook-audio-backend" {
    import { AudioBackendPlayParams, IAudioBackend } from "src/audio/audio-types";
    /**
     * 函数式 Hook 音频后端回调集合（适用于自研类 GodotJS、微信小游戏 `InnerAudioContext` 或自定义原生桥接）。
     */
    export interface HookAudioBackendHooks<TToken = unknown> {
        /**
         * 启动底层音频播放并返回可选宿主句柄。
         * @param params 播放参数。
         * @returns 宿主音频句柄。
         */
        play(params: AudioBackendPlayParams): TToken;
        /**
         * 停止并释放底层音频句柄。
         * @param playId 播放编号。
         * @param token 宿主句柄。
         */
        stop(playId: number, token?: TToken): void;
        /**
         * 暂停底层音频句柄。
         * @param playId 播放编号。
         * @param token 宿主句柄。
         */
        pause?(playId: number, token?: TToken): void;
        /**
         * 恢复底层音频句柄。
         * @param playId 播放编号。
         * @param token 宿主句柄。
         */
        resume?(playId: number, token?: TToken): void;
        /**
         * 设置底层音频句柄实时音量 `[0, 1]`。
         * @param playId 播放编号。
         * @param volume 最终音量 `[0, 1]`。
         * @param token 宿主句柄。
         */
        setVolume(playId: number, volume: number, token?: TToken): void;
        /**
         * 设置底层音频句柄音高倍率（可选）。
         * @param playId 播放编号。
         * @param pitch 音高倍率。
         * @param token 宿主句柄。
         */
        setPitch?(playId: number, pitch: number, token?: TToken): void;
        /**
         * 设置底层音频句柄声像（可选）。
         * @param playId 播放编号。
         * @param pan 声像 `[-1, 1]`。
         * @param token 宿主句柄。
         */
        setPan?(playId: number, pan: number, token?: TToken): void;
        /**
         * 跳转到底层播放进度（可选）。
         * @param playId 播放编号。
         * @param timeSeconds 秒数。
         * @param token 宿主句柄。
         */
        seek?(playId: number, timeSeconds: number, token?: TToken): void;
        /**
         * 读取底层播放进度（可选）。
         * @param playId 播放编号。
         * @param token 宿主句柄。
         * @returns 秒数。
         */
        getPosition?(playId: number, token?: TToken): number;
        /**
         * 销毁宿主音频资源（可选）。
         */
        destroy?(): void;
    }
    /**
     * Hook 音频后端构造参数。
     */
    export interface HookAudioBackendOptions {
        /**
         * 后端诊断显示名称。
         */
        name?: string;
    }
    /**
     * 基于宿主回调函数的通用跨平台音频后端。
     */
    export class HookAudioBackend<TToken = unknown> implements IAudioBackend {
        private readonly _hooks;
        /**
         * 后端诊断名称。
         */
        readonly name: string;
        constructor(_hooks: HookAudioBackendHooks<TToken>, options?: HookAudioBackendOptions);
        /**
         * 调用宿主 `play` hook。
         * @param params 播放参数。
         * @returns 宿主句柄。
         */
        play(params: AudioBackendPlayParams): TToken;
        /**
         * 调用宿主 `stop` hook。
         * @param playId 播放编号。
         * @param token 宿主句柄。
         */
        stop(playId: number, token?: unknown): void;
        /**
         * 调用宿主 `pause` hook。
         * @param playId 播放编号。
         * @param token 宿主句柄。
         */
        pause(playId: number, token?: unknown): void;
        /**
         * 调用宿主 `resume` hook。
         * @param playId 播放编号。
         * @param token 宿主句柄。
         */
        resume(playId: number, token?: unknown): void;
        /**
         * 调用宿主 `setVolume` hook。
         * @param playId 播放编号。
         * @param volume 合成音量 `[0, 1]`。
         * @param token 宿主句柄。
         */
        setVolume(playId: number, volume: number, token?: unknown): void;
        /**
         * 调用宿主 `setPitch` hook。
         * @param playId 播放编号。
         * @param pitch 音高倍率。
         * @param token 宿主句柄。
         */
        setPitch(playId: number, pitch: number, token?: unknown): void;
        /**
         * 调用宿主 `setPan` hook。
         * @param playId 播放编号。
         * @param pan 声像 `[-1, 1]`。
         * @param token 宿主句柄。
         */
        setPan(playId: number, pan: number, token?: unknown): void;
        /**
         * 调用宿主 `seek` hook。
         * @param playId 播放编号。
         * @param timeSeconds 目标秒数。
         * @param token 宿主句柄。
         */
        seek(playId: number, timeSeconds: number, token?: unknown): void;
        /**
         * 调用宿主 `getPosition` hook。
         * @param playId 播放编号。
         * @param token 宿主句柄。
         * @returns 播放位置秒数。
         */
        getPosition(playId: number, token?: unknown): number;
        /**
         * 调用宿主 `destroy` hook。
         */
        destroy(): void;
    }
}
declare module "src/audio/audio-module" {
    import type { Constructor } from "src/base/data-struct/type";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import type { IFLAssetModule } from "src/asset/i-fl-asset-module";
    import type { StorageModule } from "src/storage/storage-module";
    import { AudioAssetSource, AudioChannelName, AudioClipLoader, AudioDiagnosticsSnapshot, AudioPlayOptions, AudioStorageBindingOptions, BgmPlayOptions, IAudioBackend, IAudioHandle, IAudioModule, SfxPlayOptions, VoicePlayOptions } from "src/audio/audio-types";
    /**
     * 跨引擎通用音频管理模块。
     * 提供五路标准混音总线、BGM 交叉淡入淡出与栈恢复、语音自动压低 BGM（Ducking）、SFX 节流与并发淘汰、以及与 `FLAssetModule` / `StorageModule` 的自动协同。
     */
    export class AudioModule extends FLFrameworkModule implements IAudioModule {
        private _backend;
        private _assetModule;
        private _assetScope;
        private _defaultBundle;
        private _defaultAssetType;
        private _useAssetModuleForStringSource;
        private _clipLoader;
        private _storageModule;
        private _storageKey;
        private _storageScope;
        private readonly _channels;
        private readonly _activeInstances;
        private readonly _lastSfxTriggerTime;
        private readonly _bgmStack;
        private _activeBgm;
        private _nextPlayId;
        private _lifecycleEpoch;
        private _clockSeconds;
        private _fadingCount;
        private _duckingVoiceCount;
        private _bgmDuckingFactor;
        private _appFocused;
        private _pauseOnBlur;
        private _defaultSfxCooldownSeconds;
        private _bgmDuckTargetVolume;
        private _bgmDuckAttackSeconds;
        private _bgmDuckReleaseSeconds;
        /**
         * 模块轮询优先级（晚于 UI/Entity 销毁并早于 FLAssetModule 销毁，确保销毁时可安全释放持有的音频资源句柄）。
         * @returns 模块优先级数值。
         */
        get priority(): number;
        /**
         * 模块诊断标识，供诊断系统松耦合发现。
         * @returns 诊断标识字符串。
         */
        get diagnosticModuleId(): string;
        /**
         * 当前底层音频播放后端。
         * @returns 音频后端实例。
         */
        get backend(): IAudioBackend;
        /**
         * 当前活动音频实例总数。
         * @returns 活动实例数。
         */
        get activeInstanceCount(): number;
        /**
         * 当前主背景音乐逻辑键名（未播放时为 `null`）。
         * @returns 当前 BGM 键名或 `null`。
         */
        get currentBgmKey(): string | null;
        /**
         * 获取切入后台时是否自动暂停全部活动音频。
         * @returns 开启时返回 `true`。
         */
        get pauseOnBlur(): boolean;
        /**
         * 设置切入后台时是否自动暂停全部活动音频。
         * @param value 是否自动暂停。
         */
        set pauseOnBlur(value: boolean);
        /**
         * 获取同键名音效的默认触发冷却时间（秒）。
         * @returns 冷却秒数。
         */
        get defaultSfxCooldownSeconds(): number;
        /**
         * 设置同键名音效的默认触发冷却时间（秒，`>= 0`）。
         * @param value 冷却秒数。
         */
        set defaultSfxCooldownSeconds(value: number);
        /**
         * 获取语音播放期间压低 BGM 的目标倍率 `[0, 1]`。
         * @returns Ducking 目标音量倍率。
         */
        get bgmDuckTargetVolume(): number;
        /**
         * 设置语音播放期间压低 BGM 的目标倍率 `[0, 1]`。
         * @param value 目标音量倍率 `[0, 1]`。
         */
        set bgmDuckTargetVolume(value: number);
        /**
         * 初始化音频模块与五路默认混音总线。
         */
        init(): void;
        /**
         * 每帧推进音频渐入渐出与语音 Ducking 包络（无渐变活动时零遍历零分配返回）。
         * @param _elapseSeconds 逻辑帧流逝秒数。
         * @param realElapseSeconds 真实帧流逝秒数（音频渐变默认按真实秒数推进，不受战斗暂停冻结）。
         */
        update(_elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 销毁音频模块，停止全部音频并归还底层与资源模块引用。
         */
        destroy(): void;
        /**
         * 注入底层音频播放后端（切换前自动停止旧后端上的活动实例）。
         * @param backend 音频后端实现。
         */
        setBackend(backend: IAudioBackend): void;
        /**
         * 绑定 `FLAssetModule` 以自动加载与释放音频剪辑资源。
         * @param assetModule 资源模块实例（传 `null` 解绑）。
         * @param defaultBundle 字符串源省略包名时使用的默认 Bundle，默认 `"audio"`。
         * @param defaultAssetType 默认音频剪辑构造函数，默认 `Object`。
         * @param useForStringSource 当播放参数为纯字符串（如 `"bgm/login"` 或 `"audio:bgm/login"`）时是否走 `FLAssetModule` 加载，默认 `true`。
         */
        setAssetModule(assetModule: IFLAssetModule | null, defaultBundle?: string, defaultAssetType?: Constructor<Object>, useForStringSource?: boolean): void;
        /**
         * 设置自定义异步剪辑加载器（优先级高于默认 `FLAssetModule` 加载）。
         * @param loader 自定义加载器（传 `null` 清除）。
         */
        setClipLoader(loader: AudioClipLoader | null): void;
        /**
         * 绑定 `StorageModule` 实现各混音通道音量与静音开关自动持久化。
         * @param storageModule 存储模块实例。
         * @param options 存储键与作用域配置。
         */
        bindStorage(storageModule: StorageModule, options?: AudioStorageBindingOptions): void;
        /**
         * 解除与 `StorageModule` 的持久化绑定。
         */
        unbindStorage(): void;
        /**
         * 设置指定通道的最大并发发声实例上限。
         * @param channel 通道名称。
         * @param maxInstances 最大并发数（`>= 1`）。
         */
        setChannelMaxInstances(channel: AudioChannelName, maxInstances: number): void;
        /**
         * 获取指定通道的最大并发发声实例上限。
         * @param channel 通道名称。
         * @returns 最大并发数。
         */
        getChannelMaxInstances(channel: AudioChannelName): number;
        /**
         * 设置指定混音通道音量 `[0, 1]` 并实时同步活动实例与持久化。
         * @param channel 混音通道名称。
         * @param volume 音量值 `[0, 1]`。
         */
        setVolume(channel: AudioChannelName, volume: number): void;
        /**
         * 获取指定混音通道设置音量 `[0, 1]`。
         * @param channel 混音通道名称。
         * @returns 通道音量。
         */
        getVolume(channel: AudioChannelName): number;
        /**
         * 设置指定混音通道静音状态并实时同步活动实例与持久化。
         * @param channel 混音通道名称。
         * @param muted 是否静音。
         */
        setMuted(channel: AudioChannelName, muted: boolean): void;
        /**
         * 获取指定混音通道自身是否静音。
         * @param channel 混音通道名称。
         * @returns 静音时返回 `true`。
         */
        isMuted(channel: AudioChannelName): boolean;
        /**
         * 获取指定混音通道叠加 Master 与前后台焦点后的有效总线音量 `[0, 1]`。
         * @param channel 混音通道名称。
         * @returns 有效总线音量。
         */
        getEffectiveVolume(channel: AudioChannelName): number;
        /**
         * 播放或交叉淡入切换背景音乐（BGM）。
         * @param source 音频源。
         * @param options BGM 播放配置。
         * @returns 音频控制句柄。
         */
        playBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle;
        /**
         * 压入临时背景音乐（保存当前 BGM 入栈，后续可通过 `popBgm` 恢复）。
         * @param source 临时 BGM 源。
         * @param options BGM 播放配置。
         * @returns 临时 BGM 控制句柄。
         */
        pushBgm(source: AudioAssetSource, options?: BgmPlayOptions): IAudioHandle;
        /**
         * 弹出当前临时 BGM 并恢复栈顶上一首 BGM；若历史栈为空则停止当前 BGM。
         * @param crossfadeSeconds 恢复切换时的交叉淡入淡出秒数，默认 `0`。
         * @returns 恢复后的 BGM 控制句柄；栈为空时返回 `null`。
         */
        popBgm(crossfadeSeconds?: number): IAudioHandle | null;
        /**
         * 停止当前背景音乐并清空 BGM 压栈历史。
         * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
         */
        stopBgm(fadeOutSeconds?: number): void;
        /**
         * 暂停当前背景音乐。
         */
        pauseBgm(): void;
        /**
         * 恢复当前背景音乐。
         */
        resumeBgm(): void;
        /**
         * 播放游戏音效（支持同音效冷却节流、单音效并发上限与通道优先级淘汰）。
         * @param source 音频源。
         * @param options 音效配置。
         * @returns 音频控制句柄。
         */
        playSfx(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle;
        /**
         * 播放界面交互音效（独立 `UI` 通道，支持同音效冷却节流与并发淘汰）。
         * @param source 音频源。
         * @param options 音效配置。
         * @returns 音频控制句柄。
         */
        playUiSound(source: AudioAssetSource, options?: SfxPlayOptions): IAudioHandle;
        /**
         * 播放角色语音/配音（默认打断上一条语音并自动压低 BGM）。
         * @param source 音频源。
         * @param options 语音配置。
         * @returns 音频控制句柄。
         */
        playVoice(source: AudioAssetSource, options?: VoicePlayOptions): IAudioHandle;
        /**
         * 在任意自定义或标准通道播放音频。
         * @param channel 目标混音通道。
         * @param source 音频源。
         * @param options 播放配置。
         * @returns 音频控制句柄。
         */
        play(channel: AudioChannelName, source: AudioAssetSource, options?: AudioPlayOptions): IAudioHandle;
        /**
         * 判断指定播放编号是否仍处于活动状态。
         * @param playId 播放实例编号。
         * @returns 活动时返回 `true`。
         */
        isPlaying(playId: number): boolean;
        /**
         * 判断指定播放编号是否处于暂停状态。
         * @param playId 播放实例编号。
         * @returns 暂停时返回 `true`。
         */
        isInstancePaused(playId: number): boolean;
        /**
         * 停止指定播放编号的音频实例。
         * @param playId 播放实例编号。
         * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
         * @returns 命中活动实例时返回 `true`。
         */
        stop(playId: number, fadeOutSeconds?: number): boolean;
        /**
         * 暂停指定播放编号的音频实例。
         * @param playId 播放实例编号。
         * @returns 命中活动实例时返回 `true`。
         */
        pause(playId: number): boolean;
        /**
         * 恢复指定播放编号的音频实例。
         * @param playId 播放实例编号。
         * @returns 命中活动实例时返回 `true`。
         */
        resume(playId: number): boolean;
        /**
         * 动态修改指定播放实例的自身相对音量 `[0, 1]`。
         * @param playId 播放实例编号。
         * @param volume 相对音量 `[0, 1]`。
         * @returns 命中活动实例时返回 `true`。
         */
        setInstanceVolume(playId: number, volume: number): boolean;
        /**
         * 动态修改指定播放实例的音高倍率。
         * @param playId 播放实例编号。
         * @param pitch 音高倍率（`> 0`）。
         * @returns 命中活动实例时返回 `true`。
         */
        setInstancePitch(playId: number, pitch: number): boolean;
        /**
         * 停止绑定到指定业务宿主对象的全部音频实例。
         * @param owner 业务宿主对象或标识。
         * @returns 停止的实例数量。
         */
        stopByOwner(owner: object | string): number;
        /**
         * 停止指定通道的全部活动音频实例。
         * @param channel 混音通道名称。
         * @param fadeOutSeconds 可选淡出秒数，默认 `0`。
         * @returns 受影响的实例数量。
         */
        stopChannel(channel: AudioChannelName, fadeOutSeconds?: number): number;
        /**
         * 立即停止所有通道的全部音频实例并清空 BGM 栈。
         */
        stopAll(): void;
        /**
         * 通知应用前后台焦点状态（失焦时自动暂停活动实例，恢复焦点时仅恢复因失焦被暂停的实例，不误恢复用户手动暂停的音频）。
         * @param focused 是否处于前台焦点。
         */
        setAppFocused(focused: boolean): void;
        /**
         * 导出音频模块运行时诊断快照。
         * @returns 诊断快照。
         */
        dumpDiagnosticsSnapshot(): AudioDiagnosticsSnapshot;
        private playThrottledSound;
        private spawnInstance;
        private loadClipAsync;
        private loadFromAssetModuleAsync;
        private startBackendPlayback;
        private startFade;
        private stopInstanceImmediate;
        private finalizeInstance;
        private selectEvictionVictim;
        private computeInstanceFinalVolume;
        private applyInstanceVolume;
        private refreshChannelVolumes;
        private loadSettingsFromStorage;
        private persistSettingsToStorage;
        private resolveAssetKey;
        private resolveBundleAndPath;
        private initDefaultChannels;
        private registerDefaultChannel;
        private ensureChannel;
        private normalizeChannelName;
        private allocatePlayId;
        private clamp01;
        private clampNonNegative;
    }
}
declare module "src/audio/index" {
    export * from "src/audio/audio-types";
    export * from "src/audio/null-audio-backend";
    export * from "src/audio/hook-audio-backend";
    export * from "src/audio/audio-module";
}
declare module "src/helper/fl-i-zip-helper" {
    /**
     * 跨平台 `Blob` 兼容结构化契约。
     */
    export interface FLZipBlobLike {
        /** 字节长度。 */
        readonly size: number;
        /** MIME 类型。 */
        readonly type: string;
    }
    /**
     * 跨平台可读字节流最小契约（兼容 Node `ReadableStream` 且不依赖 `@types/node`）。
     */
    export interface FLZipReadableStreamLike {
        /**
         * 注册流事件回调。
         * @param event 事件名称。
         * @param listener 事件监听器。
         * @returns 当前流实例。
         */
        on?(event: string, listener: (...args: any[]) => void): this;
        /**
         * 暂停读取。
         * @returns 当前流实例。
         */
        pause?(): this;
        /**
         * 恢复读取。
         * @returns 当前流实例。
         */
        resume?(): this;
    }
    /**
     * ZIP 输入数据类型映射表。
     */
    export interface FLZipInputByType {
        /** Base64 数据。 */
        base64: string;
        /** 字符串数据。 */
        string: string;
        /** 文本数据。 */
        text: string;
        /** 二进制字符串数据。 */
        binarystring: string;
        /** 字节数组数据。 */
        array: number[];
        /** Uint8Array 数据。 */
        uint8array: Uint8Array;
        /** ArrayBuffer 数据。 */
        arraybuffer: ArrayBuffer;
        /** Blob 数据。 */
        blob: FLZipBlobLike;
        /** 流数据。 */
        stream: FLZipReadableStreamLike;
    }
    /**
     * ZIP 输出数据类型映射表。
     */
    export interface FLZipOutputByType {
        /** Base64 数据。 */
        base64: string;
        /** 字符串数据。 */
        string: string;
        /** 文本数据。 */
        text: string;
        /** 二进制字符串数据。 */
        binarystring: string;
        /** 字节数组数据。 */
        array: number[];
        /** Uint8Array 数据。 */
        uint8array: Uint8Array;
        /** ArrayBuffer 数据。 */
        arraybuffer: ArrayBuffer;
        /** Blob 数据。 */
        blob: FLZipBlobLike;
        /** NodeBuffer / Uint8Array 兼容字节缓冲。 */
        nodebuffer: Uint8Array;
    }
    export type FLZipInputType = keyof FLZipInputByType;
    export type FLZipOutputType = keyof FLZipOutputByType;
    /**
     * ZIP 压缩与解压辅助器接口。
     */
    export interface IFLZipHelper {
        /**
         * 将一组文件打包压缩到目标路径。
         * @param filePaths 待压缩文件路径数组。
         * @param zipPath 输出 ZIP 路径。
         * @returns 压缩是否成功。
         */
        zip(filePaths: string[], zipPath: string): Promise<boolean>;
        /**
         * 解压 ZIP 二进制缓冲并按指定输出类型返回文件内容表。
         * @param buffer ZIP 字节缓冲。
         * @param dataType 目标输出数据类型。
         * @param onProgress 单文件解压完成回调。
         * @param unzipFiles 可选仅需解压的文件名白名单。
         * @returns 文件名到解压数据的映射表。
         */
        unzip<T extends FLZipOutputType>(buffer: ArrayBuffer, dataType: T, onProgress?: (fileName: string, data: FLZipOutputByType[T]) => void, unzipFiles?: string[]): Promise<{
            [key: string]: FLZipOutputByType[T];
        }>;
    }
}
declare module "src/helper/fl-zip" {
    import { FLZipOutputByType, FLZipOutputType, IFLZipHelper } from "src/helper/fl-i-zip-helper";
    export class FLZip {
        private static _zipHelper;
        static setZipHelper(zipHelper: IFLZipHelper): void;
        /**
         * 解压文件
         * @param buffer 文件二进制流
         * @param onProgress 文件解压进度处理函数
         * @param dataType 解压的数据类型
         * @param unzipFiles 解压的文件列表
         */
        static unzip<T extends FLZipOutputType>(buffer: ArrayBuffer, dataType: T, onProgress?: (fileName: string, data: FLZipOutputByType[T]) => void, unzipFiles?: string[]): Promise<{
            [key: string]: FLZipOutputByType[T];
        }>;
    }
}
declare module "src/helper/index" {
    export * from "src/helper/fl-i-zip-helper";
    export * from "src/helper/fl-zip";
}
declare module "src/task/task-status" {
    export const enum TaskStatus {
        /**
         * 空闲。
         */
        Free = 0,
        /**
         * 等待中。
         */
        Waiting = 1,
        /**
         * 运行中。
         */
        Running = 2,
        /**
         * 已完成。
         */
        Completed = 3,
        /**
         * 失败。
         */
        Failed = 4,
        /**
         * 已取消。
         */
        Canceled = 5
    }
}
declare module "src/task/task-base" {
    import { IReference } from "src/base/reference-pool/i-reference";
    import { TaskStatus } from "src/task/task-status";
    export abstract class TaskBase implements IReference {
        /**
         * 默认优先级。
         */
        readonly defaultPriority = 0;
        /**
         * 任务优先级。
         */
        private _priority;
        /**
         * 唯一序列号。
         */
        private _serialId;
        private _status;
        private _userData;
        constructor();
        /**
         * 获取任务序列号。
         */
        get serialId(): number;
        /**
         * 获取任务状态。
         */
        get status(): TaskStatus;
        /**
         * 获取任务优先级。
         */
        get priority(): number;
        /**
         * 获取任务用户数据。
         */
        get userData(): Object | null;
        set userData(value: Object | null);
        /**
         * 获取任务用户数据并转换为指定类型。
         * @returns 用户数据。
         */
        getUserData<T>(): T;
        /**
         * 初始化任务。
         * @param serialId 任务序列号。
         * @param priority 任务优先级。
         */
        init(serialId: number, priority?: number): void;
        clear(): void;
        /**
         * 任务创建时调用。
         */
        onCreated(): void;
        /**
         * 任务开始时调用。
         */
        onStarted(): void;
        /**
         * 任务更新时调用。
         * @param elapseSeconds 逻辑流逝时间。
         * @param realElapseSeconds 真实流逝时间。
         */
        onUpdate(elapseSeconds: number, realElapseSeconds: number): void;
        /**
         * 任务完成时调用。
         * @param reason 完成原因。
         */
        onCompleted(reason: string): void;
        /**
         * 任务失败时调用。
         * @param reason 失败原因。
         */
        onFailure(reason: string): void;
        /**
         * 任务取消时调用。
         * @param reason 取消原因。
         */
        onCancel(reason: string): void;
    }
}
declare module "src/task/i-task-module" {
    import { Constructor } from "src/base/data-struct/type";
    import { TaskBase } from "src/task/task-base";
    /**
     * 任务模块接口。
     */
    export interface ITaskModule {
        /**
         * 获取当前任务数量。
         * @returns 当前任务数量。
         */
        get count(): number;
        /**
         * 创建任务实例。
         * @param task 任务类型构造函数。
         * @param priority 任务优先级。
         * @returns 创建后的任务实例。
         */
        createTask<T extends TaskBase>(task: Constructor<T>, priority?: number): T;
        /**
         * 取消指定序列号对应的任务。
         * @param serialId 任务序列号。
         * @param reason 取消原因。
         * @returns 是否取消成功。
         */
        cancelTask(serialId: number, reason?: string): boolean;
        /**
         * 取消指定任务实例。
         * @param task 任务实例。
         * @param reason 取消原因。
         * @returns 是否取消成功。
         */
        cancelTask(task: TaskBase, reason?: string): boolean;
        /**
         * 取消当前所有可取消的任务。
         * @param reason 取消原因，可选。
         */
        cancelAllTasks(reason?: string): void;
        /**
         * 取消当前所有可取消的任务。
         * @param reason 取消原因，可选。
         * @deprecated 请尽快使用 `cancelAllTasks`，此方法仅用于兼容旧拼写。
         */
        cancleAllTasks(reason?: string): void;
    }
}
declare module "src/task/task-module" {
    import { Constructor } from "src/base/data-struct/type";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { ITaskModule } from "src/task/i-task-module";
    import { TaskBase } from "src/task/task-base";
    /**
     * 任务管理模块。
     * 负责创建、轮询、取消和销毁运行中的任务实例。
     */
    export class TaskManager extends FLFrameworkModule implements ITaskModule {
        private readonly _taskList;
        private _serial;
        constructor();
        /**
         * 获取当前正在管理的任务数量。
         * @returns 当前任务数量。
         */
        get count(): number;
        /**
         * 更新任务管理器。
         * @param elapseSeconds 逻辑流逝时间，单位秒。
         * @param realElapseSec 真实流逝时间，单位秒。
         */
        update(elapseSeconds: number, realElapseSec: number): void;
        /**
         * 销毁任务模块并释放所有任务。
         */
        destroy(): void;
        /**
         * 创建任务。
         * @param taskType 任务类型构造函数。
         * @param priority 任务优先级。
         * @returns 创建后的任务实例。
         */
        createTask<T extends TaskBase>(taskType: Constructor<T>, priority?: number): T;
        cancelTask(serialId: number, reason?: string): boolean;
        cancelTask(task: TaskBase, reason?: string): boolean;
        /**
         * 取消所有当前任务。
         * @param reason 取消原因，可选。
         */
        cancelAllTasks(reason?: string): void;
        /**
         * 取消所有当前任务。
         * @param reason 取消原因，可选。
         * @deprecated 请尽快使用 `cancelAllTasks`，此方法仅用于兼容旧拼写。
         */
        cancleAllTasks(reason?: string): void;
        /**
         * 初始化任务模块内部状态。
         */
        init(): void;
    }
}
declare module "src/base/task-pool/start-task-status" {
    export const enum StartTaskStatus {
        /**
         * 可以立刻处理完成此任务。
         */
        Done = 0,
        /**
         * 可以继续处理此任务。
         */
        CanResume = 1,
        /**
         * 不能继续处理此任务，需等待其它任务执行完成。
         */
        HasToWait = 2,
        /**
         * 不能继续处理此任务，出现未知错误。
         */
        UnknownError = 3
    }
}
declare module "src/base/task-pool/task-base" {
    import { IReference } from "src/base/reference-pool/i-reference";
    export abstract class TaskBase implements IReference {
        /**任务默认优先级。 */
        readonly defaultPriority = 0;
        private _priority;
        private _serialId;
        private _isDone;
        constructor();
        /**
         * 任务是否完成。
         */
        get isDone(): boolean;
        set isDone(value: boolean);
        /**
         * 获取任务的优先级。
         */
        get priority(): number;
        /**
         * 获取任务的序列号。
         */
        get serialId(): number;
        /**
         * 获取任务的描述信息。
         */
        abstract get description(): string;
        /**
         * 初始化任务。
         * @param serialId 任务的序列号。
         * @param priority 任务的优先级。
         */
        init(serialId: number, priority: number): void;
        /**
         * 清理任务。
         */
        clear(): void;
    }
}
declare module "src/base/task-pool/i-task-agent" {
    import { StartTaskStatus } from "src/base/task-pool/start-task-status";
    import { TaskBase } from "src/base/task-pool/task-base";
    /**
     * taskagent接口。
     */
    export interface ITaskAgent<T extends TaskBase> {
        /**
* 获取task。
* @returns 结果对象。
*/
        get task(): T;
        /**
* 执行init。
*/
        init(): void;
        /**
* 更新操作。
* @param elapseSeconds 逻辑流逝秒数。
* @param realElapseSeconds 真实流逝秒数。
*/
        update(elapseSeconds: number, realElapseSeconds: number): void;
        /**
* 执行shutdown。
*/
        shutdown(): void;
        /**
* 启动操作。
* @param task task。
* @returns 结果对象。
*/
        start(task: T): StartTaskStatus;
        /**
* 执行reset。
*/
        reset(): void;
    }
}
declare module "src/base/task-pool/task-info-status" {
    export const enum TaskInfoStatus {
        /**
         * 默认状态
         */
        Todo = 0,
        /**
         * 运行中
         */
        Doing = 1,
        /**
         * 完成
         */
        Complete = 3
    }
}
declare module "src/base/task-pool/task-info" {
    import { TaskInfoStatus } from "src/base/task-pool/task-info-status";
    export class TaskInfo {
        private readonly _serialId;
        private readonly _Ppriority;
        private readonly _status;
        private readonly _description;
        /**
         *
         * @param serialId 序列化id，待用
         * @param priority 优先级
         * @param status 任务状态
         * @param description 描述
         */
        constructor(serialId: number, priority: number, status: TaskInfoStatus, description: string);
        /**
         * 序列化id
         */
        get serialId(): number;
        /**
         * 优先级
         */
        get priority(): number;
        /**
         * 状态
         */
        get status(): TaskInfoStatus;
        /**
         * 描述
         */
        get description(): string;
    }
}
declare module "src/base/task-pool/task-pool" {
    import { ITaskAgent } from "src/base/task-pool/i-task-agent";
    import { TaskBase } from "src/base/task-pool/task-base";
    import { TaskInfo } from "src/base/task-pool/task-info";
    export class TaskPool<T extends TaskBase> {
        private readonly _freeAgentStack;
        private readonly _workingAgentList;
        private readonly _waitingTaskList;
        private _paused;
        constructor();
        get paused(): boolean;
        set paused(value: boolean);
        /** 获取空闲代理数量。 */
        get freeAgentCount(): number;
        /** 获取正在处理的代理数量。 */
        get workingAgentCount(): number;
        /** 获取代理总数量。 */
        get totalAgentCount(): number;
        /** 获取等待处理的任务数量。 */
        get waitingTaskCount(): number;
        /**
         * 任务池轮询。
         * @param elapseSeconds 逻辑流逝时间，以秒为单位。
         * @param realElapseSeconds 真实流逝时间，以秒为单位。
         */
        update(elapseSeconds: number, realElapseSeconds: number): void;
        shutdown(): void;
        /**
         * 添加任务代理。
         * @param agent 任务代理。
         */
        addAgent(agent: ITaskAgent<T>): void;
        /**
         * 添加任务（按优先级降序排列，高优先级在队首，同优先级保持 FIFO）。
         * @param task 任务实例。
         */
        addTask(task: T): void;
        /**
         * 移除任务。
         * @param serialId 要移除任务的序列编号。
         * @returns 是否移除任务成功。
         */
        removeTask(serialId: number): boolean;
        removeAllTasks(): void;
        /**
         * 获取所有任务信息列表。
         * @param results 传递复用数组以减少 GC。
         */
        getAllTaskInfoList(results?: TaskInfo[]): TaskInfo[];
        private processRunningTasks;
        private processWaitingTasks;
    }
}
declare module "src/task/task-infra" {
    export { FLAsyncTask } from "src/base/fl-async-task-queue/fl-async-task";
    export { FLAsyncTaskQueue, FLAsyncTaskData, FLAsyncTaskExecuteMode } from "src/base/fl-async-task-queue/fl-async-task-queue";
    export type { FLAsyncTaskCancellationToken, FLAsyncTaskProgressor, FLAsyncTaskRunner } from "src/base/fl-async-task-queue/fl-async-task-queue";
    export { FLAsyncTaskBase, FLAsyncTaskChain } from "src/base/fl-async-task-queue/fl-async-task-base";
    export { TaskPool } from "src/base/task-pool/task-pool";
    export { TaskBase as AgentTaskBase } from "src/base/task-pool/task-base";
    export { ITaskAgent } from "src/base/task-pool/i-task-agent";
    export { StartTaskStatus } from "src/base/task-pool/start-task-status";
    export { TaskInfo } from "src/base/task-pool/task-info";
    export { TaskInfoStatus } from "src/base/task-pool/task-info-status";
}
declare module "src/task/index" {
    export * from "src/task/i-task-module";
    export * from "src/task/task-base";
    export * from "src/task/task-status";
    export * from "src/task/task-module";
    export * from "src/task/task-infra";
}
declare module "src/fl-framework-core" {
    export * from "src/base/index";
    export * from "src/util/queue";
    export * from "src/util/stack";
    export * from "src/util/linked-list";
    export * from "src/util/uuid-generator";
    export * from "src/util/utf8-codec";
    export * from "src/util/disposable-group";
    export * as fsm from "src/fsm/index";
    export * as event from "src/event/index";
    export * as asset from "src/asset/index";
    export * as objectPool from "src/object-pool/index";
    export * as ui from "src/ui/index";
    export * as entity from "src/entity/index";
    export * as Entity from "src/entity/index";
    export * as procedure from "src/procedure/index";
    export * as http from "src/http/index";
    export * as net from "src/network/index";
    export * as localization from "src/localization/index";
    export * as diagnostics from "src/diagnostics/index";
    export * as storage from "src/storage/index";
    export * as redDot from "src/red-dot/index";
    export * as guide from "src/guide/index";
    export * as timer from "src/timer/index";
    export * as audio from "src/audio/index";
    export * as helper from "src/helper/index";
    export * as task from "src/task/index";
    export * as taskInfra from "src/task/task-infra";
    export { FsmModule } from "src/fsm/fsm-module";
    export { ProcedureModule } from "src/procedure/procedure-module";
    export { RuntimeDiagnosticsModule } from "src/diagnostics/runtime-diagnostics-module";
    export { StorageModule } from "src/storage/storage-module";
    export { RedDotModule } from "src/red-dot/red-dot-module";
    export { GuideModule } from "src/guide/guide-module";
    export { TimerModule } from "src/timer/timer-module";
    export { GameClock } from "src/timer/game-clock";
    export { AudioModule } from "src/audio/audio-module";
    export { VirtualListController, calculateVirtualListRange } from "src/ui/virtual-list";
    export { UIKind, UILayerName, UINavigationIntent, UIDuplicateOpenPolicy, getUILayerGroupName, parseUILayerName } from "src/ui/ui-show-config";
    export type { VirtualListDataSource, VirtualListItemKey, VirtualListItemView, VirtualListRange, VirtualListRenderFrame, VirtualListScrollTargetOptions, VirtualListViewport } from "src/ui/virtual-list";
}
/**
 * 模拟 C# 的 KeyValuePair 结构
 * 特点：
 * 1. 不可变类型
 * 2. 强类型约束
 * 3. 值相等性比较
 * 4. 解构支持
 */
declare class KeyValuePair<TKey, TValue> {
    readonly key: TKey;
    readonly value: TValue;
    constructor(key: TKey, value: TValue);
    toString(): string;
    equals(other: KeyValuePair<TKey, TValue>): boolean;
    deconstruct(): [TKey, TValue];
    static create<TKey, TValue>(key: TKey, value: TValue): KeyValuePair<TKey, TValue>;
    static fromTuple<TKey, TValue>(tuple: [TKey, TValue]): KeyValuePair<TKey, TValue>;
    static fromObject<T extends Record<string, any>>(obj: T): KeyValuePair<keyof T, T[keyof T]>;
}
/**
 * key值pair接口。
 */
interface KeyValuePair<TKey, TValue> {
    /**
* 执行map。
* @param selector selector。
* @returns 结果对象。
*/
    map<TResult>(selector: (kvp: KeyValuePair<TKey, TValue>) => TResult): TResult;
    /**
* 执行tokey值pair。
* @returns 结果对象。
*/
    toKeyValuePair(): {
        Key: TKey;
        Value: TValue;
    };
}
declare module "src/base/decorator/fl-decorator" {
    /**
     * 确保子类重写方法在执行期间调用了父类同名方法（兼容 ES2022 词法 `super` 解析与异常安全恢复）。
     * @param target 子类原型对象。
     * @param methodName 方法名。
     * @param descriptor 属性描述符。
     */
    export function CheckSuperCall(target: Object, methodName: string, descriptor: PropertyDescriptor): void;
}
declare module "src/base/framework/core/fl-framework-action" {
    /**
     * 框架function
     */
    export type FLFrameworkAction<T extends any[] = []> = (...args: {
        [K in keyof T]: T[K];
    }) => void;
}
declare module "src/base/framework/core/fl-framework-func" {
    export type FLFrameworkFunc<T extends any[] = never[], TResult = any> = (...args: {
        [K in keyof T]: T[K];
    }) => TResult;
}
declare module "src/datatable/datatable-types" {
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
    export function composeDataTableKey(...parts: readonly DataTableIndexKey[]): string;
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
        getTable<TTargetRow extends object = Record<string, unknown>, TTargetKey extends DataTablePrimaryKey = DataTablePrimaryKey>(name: string): IDataTable<TTargetRow, TTargetKey> | undefined;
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
        readonly groupIndexes?: Readonly<Record<string, (row: TRow) => DataTableIndexKey | readonly DataTableIndexKey[] | null | undefined>>;
        /** 跨表外键完整性约束列表。 */
        readonly foreignKeys?: readonly DataTableForeignKeyRule<TRow>[];
        /** 自定义单行数据合法性校验器，返回错误消息字符串或字符串数组表示校验失败。 */
        readonly validateRow?: (row: TRow, context: DataTableValidationContext) => string | readonly string[] | null | undefined | void;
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
    export type DataTableLoader<TRow> = (tableName: string) => DataTablePayload<TRow> | Promise<DataTablePayload<TRow>>;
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
    export type DataTableReloadListener<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = DataTablePrimaryKey> = (event: DataTableReloadEvent<TRow, TKey>) => void;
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
        registerTable<TRow extends object, TKey extends DataTablePrimaryKey = number>(schema: DataTableSchema<TRow, TKey>, payload: DataTablePayload<TRow>): IDataTable<TRow, TKey>;
        /**
         * 注册配置表懒加载/异步加载器（后续通过 `loadTableAsync` 或 `preloadTablesAsync` 触发装载）。
         * @param schema 配置表结构与索引定义。
         * @param loader 数据加载函数。
         */
        registerLoader<TRow extends object, TKey extends DataTablePrimaryKey = number>(schema: DataTableSchema<TRow, TKey>, loader: DataTableLoader<TRow>): void;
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
        getTable<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(name: string): IDataTable<TRow, TKey> | undefined;
        /**
         * 获取已装载的配置表实例；未装载时抛出明确异常。
         * @param name 配置表名称。
         * @returns 配置表实例。
         */
        getTableOrThrow<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(name: string): IDataTable<TRow, TKey>;
        /**
         * 跨模块快捷查询指定配置表的单行记录（`O(1)`）。
         * @param tableName 配置表名称。
         * @param key 主键值。
         * @returns 命中行记录；表未加载或主键不存在时返回 `undefined`。
         */
        getRow<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(tableName: string, key: TKey): TRow | undefined;
        /**
         * 跨模块快捷查询指定配置表的单行记录；未命中时抛出异常（`O(1)`）。
         * @param tableName 配置表名称。
         * @param key 主键值。
         * @returns 命中行记录。
         */
        getRowOrThrow<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(tableName: string, key: TKey): TRow;
        /**
         * 异步加载指定配置表（并发重复调用自动复用同一个进行中的 Promise）。
         * @param name 配置表名称。
         * @param forceReload 是否强制重新执行加载器刷新表数据（默认 `false`）。
         * @returns 装载完成的配置表实例。
         */
        loadTableAsync<TRow extends object = Record<string, unknown>, TKey extends DataTablePrimaryKey = number>(name: string, forceReload?: boolean): Promise<IDataTable<TRow, TKey>>;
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
        applyHotPatch(patches: Readonly<Record<string, DataTablePayload<Record<string, unknown>>>> | ReadonlyMap<string, DataTablePayload<Record<string, unknown>>>, options?: DataTableHotPatchOptions): readonly string[];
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
}
declare module "src/datatable/data-table" {
    import { DataTableIndexKey, DataTablePayload, DataTablePrimaryKey, DataTableReloadListener, DataTableSchema, IDataTable } from "src/datatable/datatable-types";
    /**
     * 解析配置表输入载荷，统一归一化为行数组与版本号。
     * @param tableName 配置表名称（用于错误定位）。
     * @param payload 输入载荷（行数组、带版本包装或 JSON 文本）。
     * @param versionOverride 可选显式覆盖版本号。
     * @returns 归一化后的行数组与版本号。
     */
    export function normalizeDataTablePayload<TRow extends object>(tableName: string, payload: DataTablePayload<TRow>, versionOverride?: string): {
        readonly rows: readonly TRow[];
        readonly version: string;
    };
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
    export function buildDataTableSnapshot<TRow extends object, TKey extends DataTablePrimaryKey>(schema: DataTableSchema<TRow, TKey>, payload: DataTablePayload<TRow>, versionOverride?: string): BuiltDataTableSnapshot<TRow, TKey>;
    /**
     * 高性能强类型只读配置表实现（主键、唯一索引与分组索引均为严格 `O(1)`，顺序遍历与空分组未命中均为 `0 B/op`）。
     */
    export class DataTable<TRow extends object, TKey extends DataTablePrimaryKey = number> implements IDataTable<TRow, TKey> {
        private readonly _schema;
        private _rows;
        private _keys;
        private _primaryMap;
        private _uniqueIndexes;
        private _groupIndexes;
        private _version;
        private _revision;
        private readonly _reloadListeners;
        /**
         * 创建并初始化只读配置表。
         * @param schema 配置表结构定义。
         * @param payload 初始数据载荷或预构建快照。
         */
        constructor(schema: DataTableSchema<TRow, TKey>, payload: DataTablePayload<TRow> | BuiltDataTableSnapshot<TRow, TKey>);
        /**
         * 配置表名称。
         * @returns 表名称字符串。
         */
        get name(): string;
        /**
         * 当前数据版本号。
         * @returns 版本号字符串。
         */
        get version(): string;
        /**
         * 当前数据修订号。
         * @returns 递增修订号。
         */
        get revision(): number;
        /**
         * 当前配置表总行数。
         * @returns 行记录数量。
         */
        get size(): number;
        /**
         * 只读紧凑行数组。
         * @returns 冻结的行数组。
         */
        get rows(): readonly TRow[];
        /**
         * 配置表结构定义。
         * @returns Schema 对象。
         */
        get schema(): DataTableSchema<TRow, TKey>;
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
         * 按主键查询单行记录；未命中时抛出异常（`O(1)`）。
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
         * 通过预声明的分组二级索引查询匹配行集合（`O(1)`，未命中返回共享空冻结数组，零分配）。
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
         * 筛选所有满足条件的行记录（可传入 `outResults` 复用数组实现零临时分配）。
         * @param predicate 匹配断言。
         * @param outResults 可选复用输出数组。
         * @returns 匹配行数组。
         */
        filter(predicate: (row: TRow, index: number) => boolean, outResults?: TRow[]): TRow[];
        /**
         * 原子替换整张表的行数据并重建全部索引。
         * @param payload 新配置表数据载荷。
         * @param versionOverride 可选覆盖版本号。
         */
        replaceRows(payload: DataTablePayload<TRow>, versionOverride?: string): void;
        /**
         * 提交已预构建并校验通过的内部快照（供 `DataTableModule.applyHotPatch` 事务调用）。
         * @internal
         * @param snapshot 预构建快照。
         */
        commitSnapshot(snapshot: BuiltDataTableSnapshot<TRow, TKey>): void;
        /**
         * 监听当前配置表的热替换事件。
         * @param listener 监听回调。
         * @returns 幂等取消监听函数。
         */
        onReload(listener: DataTableReloadListener<TRow, TKey>): () => void;
        /**
         * 清空热重载监听器（模块卸载时调用）。
         * @internal
         */
        clearListeners(): void;
    }
}
declare module "src/datatable/data-table-module" {
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { DataTableHotPatchOptions, DataTableLoader, DataTablePayload, DataTablePrimaryKey, DataTableReloadListener, DataTableSchema, DataTableValidationReport, IDataTable, IDataTableModule } from "src/datatable/datatable-types";
    type AnyRow = Record<string, unknown>;
    /**
     * 跨引擎静态配置表管理模块（支持 `O(1)` 主键/唯一/分组索引、并发去重懒加载、启动期跨表外键完整性校验及事务性热替换）。
     * 通过按需子路径 `fl-framework/datatable` 引入，配合 `FLFrameworkLaunch.getModule(DataTableModule)` 使用。
     */
    export class DataTableModule extends FLFrameworkModule implements IDataTableModule {
        private readonly _tables;
        private readonly _schemas;
        private readonly _loaders;
        private readonly _inFlightLoads;
        private readonly _globalReloadListeners;
        private readonly _tableDisposers;
        /**
         * 创建配置表管理模块实例。
         */
        constructor();
        /**
         * 模块轮询与销毁优先级（高于业务实体与 UI，确保配表晚于业务层销毁）。
         * @returns 模块优先级数值。
         */
        get priority(): number;
        /**
         * 运行时诊断模块标识。
         * @returns 诊断标识 `"datatable"`。
         */
        get diagnosticModuleId(): string;
        /**
         * 当前已加载就绪的配置表数量。
         * @returns 已装载配置表数量。
         */
        get loadedTableCount(): number;
        /**
         * 当前已注册（含懒加载未就绪）的配置表总数。
         * @returns 已注册配置表总数。
         */
        get registeredTableCount(): number;
        /**
         * 静态配置表模块无需每帧轮询。
         * @returns 固定返回 `false`。
         */
        get needsUpdate(): boolean;
        /**
         * 帧轮询（静态配置表无每帧开销，保持空操作）。
         * @param _elapseSeconds 逻辑流逝秒数。
         * @param _realElapseSeconds 真实流逝秒数。
         */
        update(_elapseSeconds: number, _realElapseSeconds: number): void;
        /**
         * 销毁配置表模块并释放全部缓存引用。
         */
        destroy(): void;
        /**
         * 同步注册并立即装载一张配置表（若同名表已装载，则以新载荷原子更新其行与索引）。
         * @param schema 配置表结构与索引定义。
         * @param payload 行数据载荷。
         * @returns 已装载就绪的配置表实例。
         */
        registerTable<TRow extends object, TKey extends DataTablePrimaryKey = number>(schema: DataTableSchema<TRow, TKey>, payload: DataTablePayload<TRow>): IDataTable<TRow, TKey>;
        /**
         * 注册配置表懒加载/异步加载器。
         * @param schema 配置表结构与索引定义。
         * @param loader 数据加载函数。
         */
        registerLoader<TRow extends object, TKey extends DataTablePrimaryKey = number>(schema: DataTableSchema<TRow, TKey>, loader: DataTableLoader<TRow>): void;
        /**
         * 判断指定配置表是否已注册。
         * @param name 配置表名称。
         * @returns 已注册时返回 `true`。
         */
        hasTable(name: string): boolean;
        /**
         * 判断指定配置表是否已完成数据装载。
         * @param name 配置表名称。
         * @returns 已装载时返回 `true`。
         */
        isTableLoaded(name: string): boolean;
        /**
         * 获取已装载的配置表实例。
         * @param name 配置表名称。
         * @returns 配置表实例；未装载时返回 `undefined`。
         */
        getTable<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(name: string): IDataTable<TRow, TKey> | undefined;
        /**
         * 获取已装载的配置表实例；未装载时抛出明确异常。
         * @param name 配置表名称。
         * @returns 配置表实例。
         */
        getTableOrThrow<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(name: string): IDataTable<TRow, TKey>;
        /**
         * 跨模块快捷查询指定配置表的单行记录（`O(1)`）。
         * @param tableName 配置表名称。
         * @param key 主键值。
         * @returns 命中行记录；未命中返回 `undefined`。
         */
        getRow<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(tableName: string, key: TKey): TRow | undefined;
        /**
         * 跨模块快捷查询指定配置表的单行记录；未命中时抛出异常（`O(1)`）。
         * @param tableName 配置表名称。
         * @param key 主键值。
         * @returns 命中行记录。
         */
        getRowOrThrow<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(tableName: string, key: TKey): TRow;
        /**
         * 异步加载指定配置表（并发重复请求自动合并复用同一个 Promise）。
         * @param name 配置表名称。
         * @param forceReload 是否强制重新拉取刷新（默认 `false`）。
         * @returns 装载完成的配置表实例。
         */
        loadTableAsync<TRow extends object = AnyRow, TKey extends DataTablePrimaryKey = number>(name: string, forceReload?: boolean): Promise<IDataTable<TRow, TKey>>;
        /**
         * 批量并发预加载多张配置表（省略 `names` 时加载全部已注册加载器但尚未就绪的配置表）。
         * @param names 待加载的配置表名称列表。
         * @returns 已装载的配置表数组。
         */
        preloadTablesAsync(names?: readonly string[]): Promise<readonly IDataTable<AnyRow, DataTablePrimaryKey>[]>;
        /**
         * 对已装载的配置表执行跨表外键与自定义行规则校验。
         * @param names 指定校验的表名列表；省略时校验全部已装载配置表。
         * @returns 完整性校验报告。
         */
        validateAll(names?: readonly string[]): DataTableValidationReport;
        /**
         * 对已装载的配置表执行完整性校验；若存在任何错误则直接抛出异常。
         * @param names 指定校验的表名列表；省略时校验全部已装载配置表。
         * @returns 通过校验时的完整性报告。
         */
        validateAllOrThrow(names?: readonly string[]): DataTableValidationReport;
        /**
         * 事务性批量应用热更新配置表补丁：先构建影子表并执行跨表校验，全部合法后再一次性原子提交。
         * @param patches 表名到新数据载荷的映射对象或 `Map`。
         * @param options 热补丁选项。
         * @returns 本次成功热替换的配置表名称列表。
         */
        applyHotPatch(patches: Readonly<Record<string, DataTablePayload<AnyRow>>> | ReadonlyMap<string, DataTablePayload<AnyRow>>, options?: DataTableHotPatchOptions): readonly string[];
        /**
         * 监听任意配置表的热重载事件。
         * @param listener 监听回调。
         * @returns 幂等取消监听函数。
         */
        onTableReload(listener: DataTableReloadListener): () => void;
        /**
         * 卸载指定配置表并清理其监听引用。
         * @param name 配置表名称。
         * @returns 若曾装载并成功卸载则返回 `true`。
         */
        unloadTable(name: string): boolean;
        /**
         * 清空全部已装载配置表与注册信息。
         */
        clearAll(): void;
        private validateAndStoreSchema;
        private attachLoadedTable;
        private emitGlobalReload;
        private runValidationAgainstMap;
    }
}
declare module "src/datatable/index" {
    export * from "src/datatable/datatable-types";
    export * from "src/datatable/data-table";
    export * from "src/datatable/data-table-module";
}
declare module "src/diagnostics/runtime-command-registry" {
    /**
     * 调试命令执行上下文。
     */
    export interface RuntimeCommandContext {
        /**
         * 原始命令行输入字符串。
         */
        readonly rawInput: string;
        /**
         * 解析出的主命令名（小写归一化前后的实际注册名）。
         */
        readonly commandName: string;
        /**
         * 解析出的参数列表（已剥离引号与转义字符）。
         */
        readonly args: readonly string[];
        /**
         * 向调试命令输出缓冲区追加一行文本。
         * @param line 输出文本。
         */
        print(line: string): void;
    }
    /**
     * 调试命令处理函数类型（支持同步或异步返回可选摘要行）。
     */
    export type RuntimeCommandHandler = (args: readonly string[], context: RuntimeCommandContext) => string | void | Promise<string | void>;
    /**
     * 调试命令注册定义。
     */
    export interface RuntimeCommandDefinition {
        /**
         * 命令主键名（忽略大小写匹配，不可包含空白字符）。
         */
        readonly name: string;
        /**
         * 可选命令短别名列表。
         */
        readonly aliases?: readonly string[];
        /**
         * 命令用途简述。
         */
        readonly description?: string;
        /**
         * 命令参数用法示例（如 `"add_item <itemId> [count]"`）。
         */
        readonly usage?: string;
        /**
         * 可选真机面板快捷一键触发预设命令列表（例如 `["add_item 1001 10"]`）。
         */
        readonly presets?: readonly string[];
        /**
         * 命令执行回调。
         */
        readonly handler: RuntimeCommandHandler;
    }
    /**
     * 调试命令执行结果快照。
     */
    export interface RuntimeCommandExecutionResult {
        /**
         * 是否找到并执行了对应命令。
         */
        readonly handled: boolean;
        /**
         * 命令是否执行成功（未抛出异常）。
         */
        readonly success: boolean;
        /**
         * 解析出的命令名称。
         */
        readonly commandName: string;
        /**
         * 原始输入文本。
         */
        readonly rawInput: string;
        /**
         * 本次执行产生的全部输出行。
         */
        readonly outputLines: readonly string[];
        /**
         * 单行状态摘要消息。
         */
        readonly message: string;
    }
    /**
     * 命令注册表配置项。
     */
    export interface RuntimeCommandRegistryOptions {
        /**
         * 最大保留输入历史条数（默认 `50`）。
         */
        readonly maxHistory?: number;
        /**
         * 最大保留输出日志行数（默认 `200`）。
         */
        readonly maxOutputLines?: number;
        /**
         * 是否注册框架基础诊断指令（`help` / `clear` / `modules` / `lowmem`，默认 `true`）。
         */
        readonly registerBuiltIns?: boolean;
    }
    /**
     * 解析命令行字符串为词元数组（支持双引号 `"..."`、单引号 `'...'` 与反斜杠 `\` 转义）。
     * @param input 原始命令行文本。
     * @returns 词元数组。
     */
    export function parseRuntimeCommandLine(input: string): string[];
    /**
     * 面向开发/测试期的纯客户端调试命令注册与执行容器（位于 `fl-framework/profiler` 子包，正式生产包不引入时零体积开销）。
     * 框架仅提供命令行解析、补全建议、输出缓冲与基础框架级自检指令，不包含任何具体业务命令。
     */
    export class RuntimeCommandRegistry {
        private readonly _commands;
        private readonly _aliasToPrimary;
        private readonly _history;
        private readonly _outputLines;
        private readonly _outputListeners;
        private readonly _maxHistory;
        private readonly _maxOutputLines;
        private readonly _enableBuiltIns;
        /**
         * 创建调试命令注册表。
         * @param options 容量与内置命令开关配置。
         */
        constructor(options?: RuntimeCommandRegistryOptions);
        /**
         * 当前已注册的主命令数量。
         */
        get commandCount(): number;
        /**
         * 获取已执行的命令输入历史（只读拷贝）。
         */
        get history(): readonly string[];
        /**
         * 获取当前命令台输出缓冲区行列表（只读拷贝）。
         */
        get outputLines(): readonly string[];
        /**
         * 获取全部已注册命令定义列表（按名称升序排列）。
         */
        listCommands(): readonly RuntimeCommandDefinition[];
        /**
         * 判断指定命令名或别名是否已注册。
         * @param nameOrAlias 命令名或别名。
         */
        hasCommand(nameOrAlias: string): boolean;
        /**
         * 注册或覆盖一条调试命令，返回幂等取消注册函数。
         * @param definition 命令定义。
         * @returns 取消注册函数。
         */
        register(definition: RuntimeCommandDefinition): () => void;
        /**
         * 按命令名取消注册。
         * @param name 命令名称。
         * @returns 存在并成功移除时返回 `true`。
         */
        unregister(name: string): boolean;
        /**
         * 按前缀获取命令自动补全候选列表（含命令名与别名）。
         * @param prefix 输入前缀。
         * @returns 匹配的命令名列表。
         */
        getSuggestions(prefix?: string): readonly string[];
        /**
         * 监听命令输出新增行。
         * @param listener 监听回调。
         * @returns 取消监听函数。
         */
        onOutput(listener: (line: string) => void): () => void;
        /**
         * 同步执行命令行字符串（若命中异步命令，将在后台完成追加输出并在当前返回执行中提示）。
         * @param input 命令行字符串。
         * @returns 命令执行结果。
         */
        execute(input: string): RuntimeCommandExecutionResult;
        /**
         * 异步执行命令行字符串（支持等待返回 `Promise` 的异步调试命令执行完毕）。
         * @param input 命令行字符串。
         * @returns 完整执行结果。
         */
        executeAsync(input: string): Promise<RuntimeCommandExecutionResult>;
        /**
         * 清空输出缓冲区。
         */
        clearOutput(): void;
        /**
         * 清空命令历史。
         */
        clearHistory(): void;
        /**
         * 重置命令注册表至初始状态（清理业务命令、历史与输出，重新恢复基础内置命令）。
         */
        reset(): void;
        private normalizeName;
        private resolvePrimaryKey;
        private recordHistory;
        private appendOutput;
        private installBuiltInCommands;
    }
}
declare module "src/diagnostics/runtime-profiler-default-sinks" {
    import { IRuntimeProfilerDiagnosticBundleSink, RuntimeProfilerDiagnosticBundle, RuntimeProfilerDiagnosticBundleDispatchResult, RuntimeProfilerDiagnosticBundleSinkKind, RuntimeProfilerMetadataValue } from "src/diagnostics/runtime-profiler-types";
    /** Runtime Profiler 内存诊断包 sink 配置。 */
    export interface RuntimeProfilerMemoryDiagnosticBundleSinkOptions {
        /** sink 稳定 id。 */
        readonly id?: string;
        /** 是否启用该 sink。 */
        readonly enabled?: boolean;
        /** 最多保留的诊断包数量。 */
        readonly maxBundles?: number;
    }
    /** Runtime Profiler 文件载荷诊断包 sink 配置。 */
    export interface RuntimeProfilerFileDiagnosticBundleSinkOptions {
        /** sink 稳定 id。 */
        readonly id?: string;
        /** 是否启用该 sink。 */
        readonly enabled?: boolean;
        /** 最多保留的文件载荷数量。 */
        readonly maxPayloads?: number;
        /** 建议文件名前缀。 */
        readonly filenamePrefix?: string;
        /** 建议文件扩展名。 */
        readonly extension?: string;
        /** 文件 MIME 类型。 */
        readonly mimeType?: string;
        /** 是否输出缩进后的 JSON。 */
        readonly prettyJson?: boolean;
        /** 自定义时钟，主要用于测试。 */
        readonly clock?: () => number;
        /** 自定义文件名生成器。 */
        readonly filenameFactory?: (bundle: RuntimeProfilerDiagnosticBundle, createdAt: number) => string;
    }
    /** Runtime Profiler 诊断包文件载荷。 */
    export interface RuntimeProfilerDiagnosticBundleFilePayload {
        /** 诊断包 id。 */
        readonly bundleId: string;
        /** 建议文件名。 */
        readonly filename: string;
        /** 文件 MIME 类型。 */
        readonly mimeType: string;
        /** 文件文本内容。 */
        readonly text: string;
        /** UTF-8 字节数。 */
        readonly sizeBytes: number;
        /** 创建时间戳，单位毫秒。 */
        readonly createdAt: number;
    }
    /** Runtime Profiler 远程队列诊断包 sink 配置。 */
    export interface RuntimeProfilerRemoteQueuedDiagnosticBundleSinkOptions {
        /** sink 稳定 id。 */
        readonly id?: string;
        /** 是否启用该 sink。 */
        readonly enabled?: boolean;
        /** 远程上报端点或业务通道名。 */
        readonly endpoint?: string;
        /** 最多保留的待上传诊断包数量。 */
        readonly maxQueueSize?: number;
        /** 是否输出缩进后的 JSON。 */
        readonly prettyJson?: boolean;
        /** 自定义时钟，主要用于测试。 */
        readonly clock?: () => number;
        /** 队列项附带的业务元数据。 */
        readonly metadata?: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
    }
    /** Runtime Profiler 远程队列项。 */
    export interface RuntimeProfilerRemoteQueuedDiagnosticBundle {
        /** 队列内递增序号。 */
        readonly sequence: number;
        /** 入队时间戳，单位毫秒。 */
        readonly queuedAt: number;
        /** 远程上报端点或业务通道名。 */
        readonly endpoint?: string;
        /** 诊断包。 */
        readonly bundle: RuntimeProfilerDiagnosticBundle;
        /** 可直接上传的 JSON 文本。 */
        readonly text: string;
        /** UTF-8 字节数。 */
        readonly sizeBytes: number;
        /** 队列项附带的业务元数据。 */
        readonly metadata: Readonly<Record<string, RuntimeProfilerMetadataValue>>;
    }
    /** 默认诊断包 sink 套件配置。 */
    export interface RuntimeProfilerDefaultDiagnosticBundleSinksOptions {
        /** 内存 sink 配置；传 false 可禁用创建。 */
        readonly memory?: RuntimeProfilerMemoryDiagnosticBundleSinkOptions | false;
        /** 文件载荷 sink 配置；传 false 可禁用创建。 */
        readonly file?: RuntimeProfilerFileDiagnosticBundleSinkOptions | false;
        /** 远程队列 sink 配置；传 false 可禁用创建。 */
        readonly remoteQueue?: RuntimeProfilerRemoteQueuedDiagnosticBundleSinkOptions | false;
    }
    /** 默认诊断包 sink 套件。 */
    export interface RuntimeProfilerDefaultDiagnosticBundleSinks {
        /** 内存 sink。 */
        readonly memory?: RuntimeProfilerMemoryDiagnosticBundleSink;
        /** 文件载荷 sink。 */
        readonly file?: RuntimeProfilerFileDiagnosticBundleSink;
        /** 远程队列 sink。 */
        readonly remoteQueue?: RuntimeProfilerRemoteQueuedDiagnosticBundleSink;
        /** 所有已创建 sink。 */
        readonly all: readonly IRuntimeProfilerDiagnosticBundleSink[];
    }
    /** 可注册诊断包 sink 的对象。 */
    export interface IRuntimeProfilerDiagnosticBundleSinkRegistry {
        /**
         * 注册诊断包 sink。
         * @param sink 诊断包 sink。
         */
        addDiagnosticBundleSink(sink: IRuntimeProfilerDiagnosticBundleSink): void;
    }
    /** Runtime Profiler 内存诊断包 sink。 */
    export class RuntimeProfilerMemoryDiagnosticBundleSink implements IRuntimeProfilerDiagnosticBundleSink {
        readonly id: string;
        readonly kind: RuntimeProfilerDiagnosticBundleSinkKind;
        readonly enabled: boolean;
        private readonly _maxBundles;
        private readonly _bundles;
        constructor(options?: RuntimeProfilerMemoryDiagnosticBundleSinkOptions);
        dispatchDiagnosticBundle(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleDispatchResult;
        getBundles(): readonly RuntimeProfilerDiagnosticBundle[];
        getLatestBundle(): RuntimeProfilerDiagnosticBundle | null;
        getBundle(bundleId: string): RuntimeProfilerDiagnosticBundle | null;
        getBundleCount(): number;
        clearBundles(): void;
    }
    /** Runtime Profiler 文件载荷诊断包 sink。 */
    export class RuntimeProfilerFileDiagnosticBundleSink implements IRuntimeProfilerDiagnosticBundleSink {
        readonly id: string;
        readonly kind: RuntimeProfilerDiagnosticBundleSinkKind;
        readonly enabled: boolean;
        private readonly _maxPayloads;
        private readonly _filenamePrefix;
        private readonly _extension;
        private readonly _mimeType;
        private readonly _prettyJson;
        private readonly _clock;
        private readonly _filenameFactory?;
        private readonly _payloads;
        constructor(options?: RuntimeProfilerFileDiagnosticBundleSinkOptions);
        dispatchDiagnosticBundle(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleDispatchResult;
        createPayload(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleFilePayload;
        getPayloads(): readonly RuntimeProfilerDiagnosticBundleFilePayload[];
        getLatestPayload(): RuntimeProfilerDiagnosticBundleFilePayload | null;
        getPayloadCount(): number;
        clearPayloads(): void;
        private createDefaultFilename;
    }
    /** Runtime Profiler 远程队列诊断包 sink。 */
    export class RuntimeProfilerRemoteQueuedDiagnosticBundleSink implements IRuntimeProfilerDiagnosticBundleSink {
        readonly id: string;
        readonly kind: RuntimeProfilerDiagnosticBundleSinkKind;
        readonly enabled: boolean;
        private readonly _endpoint?;
        private readonly _maxQueueSize;
        private readonly _prettyJson;
        private readonly _clock;
        private readonly _metadata;
        private readonly _queue;
        private _sequence;
        constructor(options?: RuntimeProfilerRemoteQueuedDiagnosticBundleSinkOptions);
        dispatchDiagnosticBundle(bundle: RuntimeProfilerDiagnosticBundle): RuntimeProfilerDiagnosticBundleDispatchResult;
        getQueue(): readonly RuntimeProfilerRemoteQueuedDiagnosticBundle[];
        peekQueue(): RuntimeProfilerRemoteQueuedDiagnosticBundle | null;
        dequeue(): RuntimeProfilerRemoteQueuedDiagnosticBundle | null;
        removeQueuedItem(sequence: number): boolean;
        getQueueLength(): number;
        clearQueue(): void;
    }
    /**
     * 创建默认诊断包 sink 套件。
     * @param options 默认 sink 套件配置。
     * @returns 默认诊断包 sink 套件。
     */
    export function createRuntimeProfilerDefaultDiagnosticBundleSinks(options?: RuntimeProfilerDefaultDiagnosticBundleSinksOptions): RuntimeProfilerDefaultDiagnosticBundleSinks;
    /**
     * 创建并注册默认诊断包 sink 套件。
     * @param registry 可注册诊断包 sink 的对象，通常是 RuntimeProfilerModule。
     * @param options 默认 sink 套件配置。
     * @returns 已创建并注册的默认诊断包 sink 套件。
     */
    export function registerRuntimeProfilerDefaultDiagnosticBundleSinks(registry: IRuntimeProfilerDiagnosticBundleSinkRegistry, options?: RuntimeProfilerDefaultDiagnosticBundleSinksOptions): RuntimeProfilerDefaultDiagnosticBundleSinks;
}
declare module "src/diagnostics/runtime-profiler-inspector-view" {
    import { RuntimeProfilerHealthSeverity, RuntimeProfilerInspectorAction, RuntimeProfilerInspectorEntry, RuntimeProfilerInspectorOptions, RuntimeProfilerInspectorPanel, RuntimeProfilerInspectorSnapshot, RuntimeProfilerInspectorVisual } from "src/diagnostics/runtime-profiler-types";
    /** Runtime Profiler Inspector 详情过滤模式。 */
    export type RuntimeProfilerInspectorViewFilter = "all" | "warning" | "error";
    /** Runtime Profiler Inspector 视图模型构建选项。 */
    export interface RuntimeProfilerInspectorViewOptions {
        /** 选中的 inspector panel id；不存在时回退到第一个 panel。 */
        readonly panelId?: string;
        /** 当前详情页索引，从 0 开始。 */
        readonly pageIndex?: number;
        /** 每页详情行数，作用于过滤和换行后的可渲染行。 */
        readonly pageSize?: number;
        /** 大小写不敏感的详情文本搜索条件。 */
        readonly searchText?: string;
        /** 按 warning/error 语义过滤详情行。 */
        readonly filter?: RuntimeProfilerInspectorViewFilter;
        /** 内置文本换行使用的显示列宽。 */
        readonly wrapColumn?: number;
        /** 是否在详情行前包含 panel 标题、摘要和指标。 */
        readonly includePanelHeader?: boolean;
    }
    /** RuntimeProfilerModule.captureInspectorView() 的采集与视图模型合并选项。 */
    export interface RuntimeProfilerInspectorViewCaptureOptions extends RuntimeProfilerInspectorOptions, RuntimeProfilerInspectorViewOptions {
    }
    /** Runtime Profiler Inspector panel 导航项。 */
    export interface RuntimeProfilerInspectorViewTab {
        /** Panel 稳定 id。 */
        readonly id: string;
        /** Panel 标题。 */
        readonly title: string;
        /** UI 导航显示文本。 */
        readonly label: string;
        /** 是否为当前选中 panel。 */
        readonly selected: boolean;
        /** Panel 当前健康状态。 */
        readonly severity: RuntimeProfilerHealthSeverity;
        /** Panel 关联告警数量。 */
        readonly alertCount: number;
        /** Panel 关联诊断问题数量。 */
        readonly issueCount: number;
        /** Panel 指标条目数量。 */
        readonly entryCount: number;
        /** Panel 原始详情行数量。 */
        readonly lineCount: number;
        /** Panel 可视化对象数量。 */
        readonly visualCount: number;
        /** Panel 可执行动作数量。 */
        readonly actionCount: number;
    }
    /** 当前选中 Inspector panel 的分页详情内容。 */
    export interface RuntimeProfilerInspectorViewPage {
        /** 当前页索引，从 0 开始。 */
        readonly pageIndex: number;
        /** 每页可渲染行数。 */
        readonly pageSize: number;
        /** 总页数，至少为 1。 */
        readonly pageCount: number;
        /** 过滤前原始详情行数量。 */
        readonly totalLineCount: number;
        /** 搜索和过滤后命中的原始行数量。 */
        readonly matchedLineCount: number;
        /** 命中行经过换行后的可渲染行数量。 */
        readonly renderedLineCount: number;
        /** 当前页实际显示行数量。 */
        readonly visibleLineCount: number;
        /** 当前页起始行号，从 1 开始；无行时为 0。 */
        readonly startLine: number;
        /** 当前页结束行号。 */
        readonly endLine: number;
        /** 当前页之前隐藏的可渲染行数量。 */
        readonly hiddenBefore: number;
        /** 当前页之后隐藏的可渲染行数量。 */
        readonly hiddenAfter: number;
        /** 是否存在上一页。 */
        readonly hasPreviousPage: boolean;
        /** 是否存在下一页。 */
        readonly hasNextPage: boolean;
        /** 当前页可直接渲染的文本行。 */
        readonly lines: readonly string[];
        /** 给 UI 展示的分页提示文本。 */
        readonly hint: string;
    }
    /** 面向 Cocos/Godot/Unity 运行时 UI 的跨引擎 Inspector 视图模型。 */
    export interface RuntimeProfilerInspectorViewSnapshot {
        /** Inspector 标题。 */
        readonly title: string;
        /** Inspector 快照序号。 */
        readonly sequence: number;
        /** 视图模型对应的采集时间戳，单位毫秒。 */
        readonly capturedAt: number;
        /** Inspector 总体健康状态。 */
        readonly severity: RuntimeProfilerHealthSeverity;
        /** Inspector panel 总数。 */
        readonly panelCount: number;
        /** 当前选中 panel id；没有 panel 时为 null。 */
        readonly selectedPanelId: string | null;
        /** 当前选中 panel 的结构化快照；没有 panel 时为 null。 */
        readonly selectedPanel: RuntimeProfilerInspectorPanel | null;
        /** 导航项列表。 */
        readonly tabs: readonly RuntimeProfilerInspectorViewTab[];
        /** 当前 panel 指标条目。 */
        readonly entries: readonly RuntimeProfilerInspectorEntry[];
        /** 当前 panel 可视化数据。 */
        readonly visuals: readonly RuntimeProfilerInspectorVisual[];
        /** 当前 panel 可执行动作。 */
        readonly actions: readonly RuntimeProfilerInspectorAction[];
        /** 当前 panel 推荐过滤提示。 */
        readonly filterHints: readonly string[];
        /** 当前 panel 推荐搜索提示。 */
        readonly searchHints: readonly string[];
        /** 当前 panel 分页详情。 */
        readonly page: RuntimeProfilerInspectorViewPage;
        /** 当前 panel 可复制文本。 */
        readonly copyText: string;
        /** 没有命中内容或没有 panel 时的空状态提示。 */
        readonly emptyMessage: string;
    }
    /** 按 id 查找 Inspector panel；不存在时回退到第一个可用 panel。 */
    export function findRuntimeProfilerInspectorPanel(inspector: RuntimeProfilerInspectorSnapshot, panelId?: string): RuntimeProfilerInspectorPanel | null;
    /** 从 Inspector 快照构建跨引擎可用的分页视图模型。 */
    export function createRuntimeProfilerInspectorView(inspector: RuntimeProfilerInspectorSnapshot, options?: RuntimeProfilerInspectorViewOptions): RuntimeProfilerInspectorViewSnapshot;
}
declare module "src/diagnostics/runtime-profiler-module" {
    import { RuntimeProfilerTraceSink } from "src/base/fl-runtime-profiler-trace";
    import { FLFrameworkModule } from "src/base/framework/fl-framework-module";
    import { FLLogEntry, IFLLogSink } from "src/base/fl-logger";
    import { RuntimeCommandDefinition, RuntimeCommandExecutionResult, RuntimeCommandRegistry } from "src/diagnostics/runtime-command-registry";
    import { RuntimeProfilerInspectorViewCaptureOptions, RuntimeProfilerInspectorViewSnapshot } from "src/diagnostics/runtime-profiler-inspector-view";
    import { IRuntimeProfilerHostAdapter, RuntimeProfilerActionExecutionRequest, RuntimeProfilerActionExecutionResult, IRuntimeProfilerRenderSampler, IRuntimeProfilerMemorySampler, RuntimeProfilerCaptureOptions, RuntimeProfilerControlSnapshot, RuntimeProfilerControlValue, RuntimeProfilerIncidentLifecycleState, RuntimeProfilerIncidentStatus, RuntimeProfilerInspectorOptions, RuntimeProfilerInspectorSnapshot, RuntimeProfilerCounter, RuntimeProfilerDiagnosticBundle, RuntimeProfilerDiagnosticBundleDispatchOptions, RuntimeProfilerDiagnosticBundleDispatchSummary, RuntimeProfilerDiagnosticBundleOptions, RuntimeProfilerEnvironmentInfo, IRuntimeProfilerDiagnosticBundleSink, RuntimeProfilerLogQueryOptions, RuntimeProfilerMonitorOptions, RuntimeProfilerMonitorSettings, RuntimeProfilerOptions, RuntimeProfilerReport, RuntimeProfilerReportOptions, RuntimeProfilerRenderStats, RuntimeProfilerResourceAttribution, RuntimeProfilerResourceAttributionInput, RuntimeProfilerResourceQueryOptions, RuntimeProfilerSettings, RuntimeProfilerSnapshot, RuntimeProfilerTimelineEvent, RuntimeProfilerTimelineEventInput, RuntimeProfilerTimelineQueryOptions } from "src/diagnostics/runtime-profiler-types";
    /**
     * 运行时 Profiler 模块。
     * 聚合帧时间采样、慢帧统计、内存摘要、诊断快照和移动端日志缓冲。
     */
    export class RuntimeProfilerModule extends FLFrameworkModule implements IFLLogSink, RuntimeProfilerTraceSink {
        private _settings;
        private _hostAdapter;
        private _renderSampler;
        private _memorySampler;
        private readonly _frameSamples;
        private readonly _trendSamples;
        private readonly _logs;
        private readonly _timelineEvents;
        private readonly _resourceAttributions;
        private readonly _diagnosticBundleSinks;
        private readonly _commandRegistry;
        private readonly _ruleTrendValues;
        private readonly _incidentLifecycleMap;
        private _sequence;
        private _timelineSequence;
        private _lastUpdateSampleAt;
        private _cachedEnvironmentInfo;
        private _snapshotCaptureCount;
        private _snapshotCaptureTotalMs;
        private _snapshotCaptureMaxMs;
        private _snapshotCaptureLastMs;
        private _bundleBuildCount;
        private _bundleBuildTotalMs;
        private _bundleBuildMaxMs;
        private _bundleBuildLastMs;
        private _bundleDispatchCount;
        private _bundleDispatchTotalMs;
        private _bundleDispatchMaxMs;
        private _bundleDispatchLastMs;
        private _frameSamplesRecorded;
        private _frameSamplesSkipped;
        private _frameSamplesThrottled;
        private _logEntriesSkipped;
        private _timelineEventsSkipped;
        private _resourceAttributionsSkipped;
        private _dispatchesBlocked;
        private _lastPolicyReason;
        private _startTime;
        init(): void;
        destroy(): void;
        update(elapseSeconds: number, realElapseSec: number): void;
        setIncidentStatus(id: string, status: RuntimeProfilerIncidentStatus, note?: string): RuntimeProfilerIncidentLifecycleState;
        acknowledgeIncident(id: string, note?: string): RuntimeProfilerIncidentLifecycleState;
        muteIncident(id: string, note?: string): RuntimeProfilerIncidentLifecycleState;
        resolveIncident(id: string, note?: string): RuntimeProfilerIncidentLifecycleState;
        getIncidentLifecycleStates(): RuntimeProfilerIncidentLifecycleState[];
        /**
         * 更新 Profiler 配置。
         * @param options 配置项。
         */
        configure(options: RuntimeProfilerOptions): void;
        /**
         * 更新专业 profiler 监控配置。
         * @param options 监控配置；传空对象会保留当前配置。
         * @returns 当前生效的 profiler 配置。
         */
        configureMonitor(options?: RuntimeProfilerMonitorOptions): RuntimeProfilerSettings;
        /**
         * 获取当前专业 profiler 监控配置。
         * @returns 当前生效的监控配置。
         */
        getMonitorOptions(): RuntimeProfilerMonitorSettings;
        /**
         * 设置跨引擎 profiler 宿主 adapter。
         * @param adapter 宿主 adapter；传入 null 可清除宿主扩展。
         */
        setHostAdapter(adapter: IRuntimeProfilerHostAdapter | null): void;
        /**
         * 注册诊断包分发 sink。
         * @param sink 业务、adapter 或测试提供的诊断包接收器。
         */
        addDiagnosticBundleSink(sink: IRuntimeProfilerDiagnosticBundleSink): void;
        /**
         * 移除诊断包分发 sink。
         * @param id sink id。
         * @returns 是否移除了已注册 sink。
         */
        removeDiagnosticBundleSink(id: string): boolean;
        /**
         * 清空全部诊断包分发 sink。
         */
        clearDiagnosticBundleSinks(): void;
        /**
         * 获取当前注册的诊断包分发 sink id。
         */
        getDiagnosticBundleSinkIds(): readonly string[];
        /**
         * 采集当前 profiler 控制面板快照。
         * @returns 可被运行时 UI、远程诊断或引擎示例直接展示的控制项。
         */
        captureControlSnapshot(): RuntimeProfilerControlSnapshot;
        /**
         * 设置引擎渲染采样器。
         * @param sampler 渲染采样器；传入 null 可禁用渲染统计。
         */
        setRenderSampler(sampler: IRuntimeProfilerRenderSampler | null): void;
        /**
         * 设置宿主内存采样器。
         * @param sampler 内存采样器；传入 null 可禁用宿主内存统计。
         */
        setMemorySampler(sampler: IRuntimeProfilerMemorySampler | null): void;
        /**
         * 通过统一 action execution 协议执行 profiler 动作。
         * @param request 动作执行请求。
         * @returns 动作执行结果。
         */
        executeInspectorAction(request: RuntimeProfilerActionExecutionRequest): RuntimeProfilerActionExecutionResult;
        /**
         * 更新指定 control item 的值。
         * @param controlKey 控制项 key。
         * @param value 新值。
         * @returns 动作执行结果。
         */
        updateControlValue(controlKey: string, value: RuntimeProfilerControlValue): RuntimeProfilerActionExecutionResult;
        /**
         * 获取内置调试命令注册表实例。
         */
        get commands(): RuntimeCommandRegistry;
        /**
         * 注册一条开发/测试期调试命令，返回幂等取消注册函数。
         * @param definition 命令定义。
         * @returns 取消注册闭包。
         */
        registerCommand(definition: RuntimeCommandDefinition): () => void;
        /**
         * 按名称或别名移除已注册调试命令。
         * @param name 命令名称。
         * @returns 移除成功时返回 `true`。
         */
        unregisterCommand(name: string): boolean;
        /**
         * 执行调试命令行字符串。
         * @param commandLine 命令行输入文本。
         * @returns 命令执行结果。
         */
        executeCommand(commandLine: string): RuntimeCommandExecutionResult;
        /**
         * 异步执行调试命令行字符串（等待异步命令完成）。
         * @param commandLine 命令行输入文本。
         * @returns 命令执行结果。
         */
        executeCommandAsync(commandLine: string): Promise<RuntimeCommandExecutionResult>;
        /**
         * 获取调试命令前缀补全候选列表。
         * @param prefix 输入前缀。
         * @returns 匹配的命令名数组。
         */
        getCommandSuggestions(prefix?: string): readonly string[];
        /**
         * 清空调试命令面板输出记录。
         */
        clearCommandOutput(): void;
        /**
         * 按名称查找渲染计数器。
         * @param source Profiler 快照或渲染统计。
         * @param name 计数器稳定名称。
         * @returns 匹配的计数器；不存在时返回 null。
         */
        static findRenderCounter(source: RuntimeProfilerSnapshot | RuntimeProfilerRenderStats, name: string): RuntimeProfilerCounter | null;
        /**
         * 记录一帧耗时。
         * @param deltaSeconds 帧间隔，单位秒。
         */
        recordFrame(deltaSeconds: number): void;
        private recordFrameSample;
        /**
         * 接收 `FLLogger` 旁路日志。
         * @param entry 日志条目。
         */
        log(entry: FLLogEntry): void;
        /**
         * 查询最近日志。
         * @param options 查询条件。
         */
        getRecentLogs(options?: RuntimeProfilerLogQueryOptions): FLLogEntry[];
        /**
         * 清空日志缓冲。
         */
        clearLogs(): void;
        /**
         * 记录运行时 Timeline 事件。
         * @param input Timeline 事件输入。
         * @returns 已写入的事件；输入无效时返回 null。
         */
        recordTimelineEvent(input: RuntimeProfilerTimelineEventInput): RuntimeProfilerTimelineEvent | null;
        /**
         * 查询 Timeline 事件。
         * @param options 查询参数。
         */
        getTimelineEvents(options?: RuntimeProfilerTimelineQueryOptions): RuntimeProfilerTimelineEvent[];
        /**
         * 清空 Timeline 事件。
         */
        clearTimelineEvents(): void;
        /**
         * 写入或更新资源归因记录。
         * @param input 资源归因输入。
         * @returns 已写入的资源归因记录；输入无效时返回 null。
         */
        upsertResourceAttribution(input: RuntimeProfilerResourceAttributionInput): RuntimeProfilerResourceAttribution | null;
        /**
         * 删除资源归因记录。
         * @param id 资源归因 id。
         */
        removeResourceAttribution(id: string): boolean;
        /**
         * 查询资源归因记录。
         * @param options 查询参数。
         */
        getResourceAttributions(options?: RuntimeProfilerResourceQueryOptions): RuntimeProfilerResourceAttribution[];
        /**
         * 清空资源归因记录。
         */
        clearResourceAttributions(): void;
        /**
         * 采集当前 Profiler 快照。
         * @param options 采集选项。
         */
        captureSnapshot(options?: RuntimeProfilerCaptureOptions): RuntimeProfilerSnapshot;
        /**
         * 创建一份可导出的 Profiler 诊断报告。
         * @param options 报告导出选项。
         * @returns 结构化报告和纯文本报告。
         */
        createReport(options?: RuntimeProfilerReportOptions): RuntimeProfilerReport;
        /**
         * 导出一份纯文本 Profiler 诊断报告。
         * @param options 报告导出选项。
         * @returns 可复制或上传的纯文本报告。
         */
        exportReportText(options?: RuntimeProfilerReportOptions): string;
        /**
         * 采集一份面向运行时调试面板的 Inspector 快照。
         * @param options Inspector 采集选项。
         * @returns 可直接供跨引擎调试 UI 渲染的 Inspector 快照。
         */
        captureInspectorSnapshot(options?: RuntimeProfilerInspectorOptions): RuntimeProfilerInspectorSnapshot;
        /**
         * 采集一份可直接交给跨引擎运行时 UI 消费的 inspector view model。
         * @param options Inspector 采集与 view-model 分页、过滤、搜索配置。
         * @returns 可渲染的 inspector view model。
         */
        captureInspectorView(options?: RuntimeProfilerInspectorViewCaptureOptions): RuntimeProfilerInspectorViewSnapshot;
        /**
         * 导出一份纯文本 Runtime Inspector 报告。
         * @param options Inspector 采集选项。
         * @returns 可复制或上传的纯文本 Inspector 报告。
         */
        exportInspectorText(options?: RuntimeProfilerInspectorOptions): string;
        /**
         * 采集宿主环境信息。
         * @returns 可进入诊断包的宿主环境快照。
         */
        captureEnvironmentInfo(): RuntimeProfilerEnvironmentInfo;
        /**
         * 创建跨引擎运行诊断包。
         * @param options 诊断包采集选项。
         * @returns 适合玩家反馈、QA 附件或远程上报的结构化诊断包。
         */
        createDiagnosticBundle(options?: RuntimeProfilerDiagnosticBundleOptions): RuntimeProfilerDiagnosticBundle;
        /**
         * 导出跨引擎运行诊断包 JSON。
         * @param options 诊断包采集选项。
         * @returns 可复制、上传或作为玩家反馈附件的 JSON 字符串。
         */
        exportDiagnosticBundleJson(options?: RuntimeProfilerDiagnosticBundleOptions): string;
        /**
         * 生成并分发诊断包到已注册 sink。
         * @param options 诊断包采集与分发选项。
         * @returns 分发摘要，可用于 UI、日志、远程调试或测试断言。
         */
        dispatchDiagnosticBundle(options?: RuntimeProfilerDiagnosticBundleDispatchOptions): RuntimeProfilerDiagnosticBundleDispatchSummary;
        private createFinalDiagnosticBundleDispatchSummary;
        private executeBuiltInInspectorAction;
        private dispatchDiagnosticBundleToSink;
        private createDiagnosticBundleDispatchSummary;
        private normalizeDiagnosticBundleSinkIds;
        private executeControlMutation;
        private normalizeControlMutationValue;
        private applyControlMutation;
        private createActionExecutionResult;
        private findInspectorAction;
        private resolveActionKindFromId;
        private readHighResolutionNowMs;
        private readHighResolutionElapsedMs;
        private recordFramePolicySkip;
        private resetSelfMetrics;
        private recordSnapshotCaptureOverhead;
        private recordBundleBuildOverhead;
        private recordBundleDispatchOverhead;
        private captureSelfMetricsSnapshot;
        private shouldSampleUpdate;
        private isProfilerCollectionEnabled;
        private isProfilerBlockedByRelease;
        private createProfilerDisabledReason;
        private resolveCurrentBuildType;
        private isReleaseBuildType;
        private captureDiagnosticsSnapshot;
        private createDefaultEnvironmentInfo;
        private mergeEnvironmentInfo;
        private cloneEnvironmentInfo;
        private captureRenderStats;
        private captureMemoryStats;
        private createProfilerDisabledRenderStats;
        private createProfilerDisabledMemoryStats;
        private createRenderMemorySnapshot;
        private mergeMemorySnapshots;
        private normalizeMemorySnapshot;
        private buildFrameStats;
        private filterLogs;
        private sanitizeLogPayload;
        private sanitizeLogText;
        private sanitizeDiagnosticBundle;
        private sanitizeDiagnosticValue;
        private sanitizeDiagnosticText;
        private shouldRedactDiagnosticField;
        private buildLogSummary;
        private createEmptyLogSummary;
        private filterTimelineEvents;
        private buildTimelineSummary;
        private createEmptyTimelineSummary;
        private filterResourceAttributions;
        private buildResourceSummary;
        private createEmptyResourceSummary;
        private evaluateRuleResults;
        private buildRuntimeProfilerIncidents;
        private applyIncidentLifecycle;
        private markInspectorIncidentsExported;
        private markIncidentExported;
        private cloneIncidentLifecycleState;
        private isIncidentStatus;
        private traceIncidentLifecycle;
        private buildRuleIncidentEvidence;
        private resolveIncidentKindFromRule;
        private resolveIncidentKindFromSource;
        private resolveIncidentPanelIds;
        private resolveIncidentSourcePanelId;
        private resolveIncidentRecommendedActions;
        private normalizeIncidentIdPart;
        private buildInspectorPanels;
        private buildOverviewInspectorPanel;
        private buildCommandsInspectorPanel;
        private buildIncidentsInspectorPanel;
        private buildControlInspectorPanel;
        private buildProfilerSelfInspectorPanel;
        private buildRulesInspectorPanel;
        private buildPerformanceInspectorPanel;
        private buildMemoryInspectorPanel;
        private buildResourcesInspectorPanel;
        private buildTimelineInspectorPanel;
        private buildLogsInspectorPanel;
        private buildDiagnosticsInspectorPanel;
        private buildIssuesInspectorPanel;
        private createDefaultInspectorActions;
        private createControlItem;
        private buildRulesTableVisual;
        private buildPerformanceVisuals;
        private buildMemoryVisuals;
        private buildResourceGraphVisual;
        private buildResourceTableVisual;
        private buildTimelineTableVisual;
        private buildLogListVisual;
        private buildLogSearchHints;
        private createChartSeries;
        private createChartPoint;
        private resolveResourceNodeSeverity;
        private createInspectorPanel;
        private cloneInspectorVisual;
        private formatInspectorText;
        private summarizeInspectorData;
        private summarizeFrameworkInspectorData;
        private summarizeAssetInspectorData;
        private summarizeUIInspectorData;
        private summarizeEntityInspectorData;
        private summarizeProcedureInspectorData;
        private summarizeNetworkInspectorData;
        private summarizeObjectPoolInspectorData;
        private summarizeGenericInspectorData;
        private summarizeInspectorArrayItem;
        private readRecordArray;
        private readTextArray;
        private readNumber;
        private readText;
        private readBoolean;
        private formatBoolean;
        private formatSeconds;
        private buildDiagnosticBundleSummaryLines;
        private normalizeOptionalText;
        private normalizeTags;
        private cloneMetadata;
        private evaluateHighValueRule;
        private evaluateLowValueRule;
        private createRuleResult;
        private countSectionIssues;
        private countDiagnosticsSectionIssues;
        private resolveRuleGrowth;
        private resolveTrendEvidence;
        private getSustainedTrendWarmupDetail;
        private formatRuleTrendEvidence;
        private readSectionNumber;
        private readDiagnosticsSectionNumber;
        private findDiagnosticsSection;
        private findDiagnosticsSectionById;
        private readNumberFromData;
        private normalizeMetricName;
        private toFiniteNumber;
        private resolveInspectorSeverity;
        private resolveInspectorSeverityFromAlerts;
        private resolveIssueSeverity;
        private compareSeverityRank;
        private getSeverityRank;
        private mergeSeverity;
        private formatInspectorValue;
        private asRecord;
        private stringifyCompact;
        private truncateText;
        private buildReportSummaryLines;
        private formatMemoryReportLine;
        private addResourceGroupSummary;
        private timelineEventMatchesSearch;
        private resourceAttributionMatchesSearch;
        private recordTrendSample;
        private buildHealthSummary;
        private resolveGpuMemoryBytes;
        private resolveMemoryGrowthBytes;
        private formatBytes;
        private formatCount;
        private formatDuration;
        private trimFrameSamples;
        private trimTrendSamples;
        private trimLogs;
        private trimTimelineEvents;
        private trimResourceAttributions;
        private cloneTimelineEvent;
        private cloneResourceAttribution;
        private resolveTimestamp;
        private resolveOptionalNonNegativeNumber;
        private sumOptionalNumbers;
        private resolvePositiveInteger;
        private resolvePositiveNumber;
        private resolveNonNegativeNumber;
        private resolveHealthThresholds;
        private resolveMonitorSettings;
        private resolveRuleThresholds;
        private createSettingsSnapshot;
        private cloneMonitorSettings;
        private static createDefaultSettings;
        private static createDefaultHealthThresholds;
        private static createDefaultMonitorSettings;
        private static createDefaultRuleThresholds;
    }
}
declare module "adapter/common/asset-address-resolver" {
    /**
     * 支持的资源地址操作类型。
     */
    export type AssetAddressOperation = "asset" | "prefab" | "bundle";
    /**
     * 资源地址解析请求。
     */
    export interface AssetAddressRequest {
        /** 调用方传入的逻辑包名。 */
        bundleName: string;
        /** 调用方传入的逻辑资源名或资源路径。 */
        assetName: string;
        /** 当前地址解析操作类型。 */
        operation: AssetAddressOperation;
    }
    /**
     * 标准化后的资源地址结果。
     */
    export interface ResolvedAssetAddress {
        /** 标准化后的逻辑包名。 */
        packageName: string;
        /** 标准化后的逻辑资源路径。 */
        assetPath: string;
        /** 统一逻辑地址，格式为 `packageName/assetPath`。 */
        logicalAddress: string;
        /** 统一缓存键，格式为 `packageName_assetPath`。 */
        cacheKey: string;
        /** 请求中的原始包名。 */
        sourceBundleName: string;
        /** 请求中的原始资源名。 */
        sourceAssetName: string;
        /** 当前地址解析操作类型。 */
        operation: AssetAddressOperation;
    }
    /**
     * 资源地址解析器约定。
     */
    export interface IAssetAddressResolver<TAddress extends ResolvedAssetAddress = ResolvedAssetAddress> {
        /**
         * 解析逻辑资源地址。
         * @param request 地址解析请求。
         * @returns 返回标准化地址对象。
         */
        resolve(request: AssetAddressRequest): TAddress;
    }
    /**
     * 通用逻辑地址解析器配置。
     */
    export interface LogicalAssetAddressResolverOptions {
        /** 未显式传入包名时使用的默认包名。 */
        defaultPackageName?: string;
    }
    /**
     * 通用逻辑资源地址解析器。
     */
    export class LogicalAssetAddressResolver implements IAssetAddressResolver {
        private readonly _defaultPackageName;
        constructor(options?: LogicalAssetAddressResolverOptions);
        /**
         * 解析调用方传入的逻辑资源地址。
         * @param request 地址解析请求。
         * @returns 标准化后的地址结果。
         */
        resolve(request: AssetAddressRequest): ResolvedAssetAddress;
    }
    /**
     * 标准化逻辑包名。
     * @param bundleName 原始包名。
     * @param defaultPackageName 默认包名。
     * @returns 标准化后的包名。
     */
    export function normalizePackageName(bundleName: string | null | undefined, defaultPackageName?: string): string;
    /**
     * 标准化资源路径。
     * @param assetName 原始资源名或路径。
     * @returns 标准化后的资源路径。
     */
    export function normalizeAssetPath(assetName: string | null | undefined): string;
    /**
     * 构建统一逻辑地址。
     * @param packageName 逻辑包名。
     * @param assetPath 逻辑资源路径。
     * @returns 逻辑地址字符串。
     */
    export function createLogicalAddress(packageName: string, assetPath: string): string;
    /**
     * 构建统一缓存键。
     * @param packageName 逻辑包名。
     * @param assetPath 逻辑资源路径。
     * @returns 缓存键字符串。
     */
    export function createAssetCacheKey(packageName: string, assetPath: string): string;
}
declare module "adapter/godot/entity/godot-entity" {
    import * as fl from "src/fl-framework-core";
    /**
     * Godot 实体底层句柄约定。
     */
    export interface GodotEntityHandle {
        /**
         * 设置宿主节点显隐。
         * @param visible 是否显示宿主节点。
         */
        setVisible?(visible: boolean): void;
        /**
         * 重设宿主父节点。
         * @param parent 新的父节点；传入 `null` 表示解除父子关系。
         */
        reparent?(parent: Object | null): void;
        /**
         * 设置宿主节点位置。
         * @param position Godot Vector2、Vector3 或项目侧兼容的位置对象。
         */
        setPosition?(position: Object): void;
        /**
         * 设置宿主节点旋转。
         * @param rotation Godot 旋转数值或项目侧兼容的旋转对象。
         */
        setRotation?(rotation: number | Object): void;
        /**
         * 设置宿主节点缩放。
         * @param scale Godot Vector2、Vector3 或项目侧兼容的缩放对象。
         */
        setScale?(scale: Object): void;
        /**
         * 设置宿主节点整体变换。
         * @param transform Godot Transform 或项目侧兼容的变换对象。
         */
        setTransform?(transform: Object): void;
        /**
         * 设置宿主节点渲染层级。
         * @param zIndex Godot CanvasItem z_index 值。
         */
        setZIndex?(zIndex: number): void;
        /**
         * 设置宿主节点调制颜色。
         * @param modulate Godot Color 或项目侧兼容的颜色对象。
         */
        setModulate?(modulate: Object): void;
        /**
         * 播放宿主节点或子节点 AnimationPlayer 动画。
         * @param animationName 动画名称。
         * @param options 动画播放选项。
         */
        playAnimation?(animationName: string, options?: Object): void;
        /**
         * 停止宿主节点或子节点 AnimationPlayer 动画。
         * @param animationName 动画名称；默认实现可忽略。
         */
        stopAnimation?(animationName?: string): void;
        /**
         * 播放项目侧约定的 Tween。
         * @param tweenName Tween 名称。
         * @param state Tween 初始状态或参数。
         */
        playTween?(tweenName: string, state?: Object): void;
        /**
         * 向宿主节点发送表现提示。
         * @param cueName 提示名称。
         * @param payload 提示参数。
         */
        emitCue?(cueName: string, payload?: Object): void;
        /**
         * 批量同步宿主节点状态。
         * @param state 需要同步到宿主节点的状态对象。
         */
        applyState?(state: Object): void;
        /**
         * 销毁或释放宿主节点。
         */
        dispose?(): void;
    }
    /**
     * Godot 默认实体实现。
     * 当项目未提供自定义 entityFactory 时，框架会回退到该实现。
     */
    export class GodotEntity implements fl.Entity.IEntity {
        private readonly _handle;
        private _entityId;
        private _bundleName;
        private _entityAssetName;
        private _entityGroup;
        /**
         * 创建默认 Godot 实体。
         * @param _handle 宿主实体句柄。
         * @param initialBundleName 初始资源包名称。
         */
        constructor(_handle: GodotEntityHandle, initialBundleName?: string);
        /**
         * 注入运行时创建上下文中的逻辑包名。
         * @param bundleName 逻辑包名。
         */
        setRuntimeBundleName(bundleName?: string | null): void;
        get id(): number;
        get bundleName(): string;
        get entityAssetName(): string;
        get handle(): Object;
        get entityGroup(): fl.Entity.IEntityGroup;
        onInit(entityId: number, entityAssetName: string, entityGroup: fl.Entity.IEntityGroup, isNewInstance: boolean, userData: Object): void;
        onRecycle(): void;
        onShow(userData?: Object): void;
        onHide(isShutdown: boolean, userData: Object): void;
        onAttached(childEntity: fl.Entity.IEntity, userData: Object): void;
        onDetached(childEntity: fl.Entity.IEntity, userData: Object): void;
        onAttachTo(parentEntity: fl.Entity.IEntity, userData: Object): void;
        onDetachFrom(parentEntity: fl.Entity.IEntity, userData: Object): void;
        onUpdate(elapseSeconds: number, realElapseSeconds: number): void;
    }
}
declare module "adapter/godot/ui/godot-ui-ctrl" {
    import * as fl from "src/fl-framework-core";
    /**
     * Godot UI 控制器底层句柄约定。
     */
    export interface GodotUIHandle {
        /**
         * 设置宿主节点显隐。
         * @param visible 是否显示宿主节点。
         */
        setVisible?(visible: boolean): void;
        /**
         * 重设宿主父节点。
         * @param parent 新的父节点；传入 `null` 表示解除父子关系。
         */
        reparent?(parent: Object | null): void;
        /**
         * 设置宿主显示深度。
         * @param depth 最终显示深度值。
         */
        setDepth?(depth: number): void;
        /**
         * 设置宿主输入消费策略（`true` 拦截下层鼠标/触控点击，`false` 穿透）。
         * @param consume 是否拦截输入。
         */
        setConsumeInput?(consume: boolean): void;
        /**
         * 销毁或释放宿主节点。
         */
        dispose?(): void;
    }
    /**
     * Godot 默认 UI 控制器实现。
     * 对齐 `CocosUICtrl` 的运行时创建上下文持有、输入穿透策略应用以及模态遮蔽/重度特效挂起生命周期钩子。
     */
    export class GodotUICtrl implements fl.ui.IUICtrl {
        private readonly _handle;
        private _uiid;
        private _assetName;
        private _group;
        private _pauseCoveredUICtrl;
        private _depthInGroup;
        private _createContext;
        /**
         * 创建默认 Godot UI 控制器。
         * @param _handle 宿主侧 UI 句柄。
         */
        constructor(_handle: GodotUIHandle);
        get UIID(): number;
        get uiCtrlAssetName(): string;
        get uiHandler(): Object;
        get uiGroup(): fl.ui.IUIGroup;
        get depthInGroup(): number;
        get pauseCoverdUICtrl(): boolean;
        get pauseCoveredUICtrl(): boolean;
        /**
         * 框架解析出的受保护运行时创建上下文（供业务子类读取）。
         */
        protected get createContext(): fl.ui.IUICtrlCreateContext | null;
        /**
         * 提供给宿主侧集成（如 `resolveGodotUIClosePolicy`）使用的只读运行时创建上下文。
         */
        get runtimeCreateContext(): fl.ui.IUICtrlCreateContext | null;
        /**
         * 绑定运行时创建上下文。
         * @param context 已解析的运行时创建上下文。
         */
        setCreateContext(context?: fl.ui.IUICtrlCreateContext): void;
        onInit(UIID: number, uiCtrlAssetName: string, uiGroup: fl.ui.IUIGroup, pauseCoverdUiCtrl: boolean, isNewInstance: boolean, userData: Object): void;
        onShow(userData?: Object): void;
        onRecycle(): void;
        onClose(isShutdown: boolean, userData?: Object): void;
        onPause(): void;
        onResume(): void;
        onCover(): void;
        onUncover(): void;
        onActive(userData?: Object): void;
        onUpdate(elapseSeconds: number, realElapseSec: number): void;
        onDepthChanged(uiGroupDepth: number, depthInGroup: number): void;
        /**
         * 当界面被上层模态弹窗遮蔽时触发（供子类覆写）。
         * @param modalUI 上层模态界面。
         */
        onCoveredByModal(modalUI: fl.ui.IUICtrl): void;
        /**
         * 当上层模态弹窗解除遮蔽时触发（供子类覆写）。
         * @param modalUI 刚关闭或隐藏的上层模态界面。
         */
        onUncoveredByModal(modalUI: fl.ui.IUICtrl): void;
        /**
         * 模态策略要求挂起下层重度粒子/Shader/相机特效时触发（供子类覆写）。
         */
        suspendHeavyEffects(): void;
        /**
         * 模态策略恢复下层重度特效时触发（供子类覆写）。
         */
        resumeHeavyEffects(): void;
        private applyInputConsumePolicy;
    }
}
declare module "adapter/godot/runtime/godot-host-registry" {
    /**
     * 纯 TypeScript 结构化的 Godot 整数兼容类型（同时兼容 GodotJS `number` 与 Godot 4 GDExtension `number | bigint`）。
     */
    export type GodotHostIntLike = number | bigint;
    /**
     * 纯 TypeScript 结构化的 Godot 节点最小契约（同时兼容官方 GodotJS `Node`、GDExtension `JsBradge` 绑定与纯单元测试对象）。
     */
    export interface GodotHostNodeLike {
        /** 节点名称（兼容 `string` 与 `StringName` 对象）。 */
        name?: string | Object;
        /** 节点可见性。 */
        visible?: boolean;
        /** 下划线风格 2D 渲染深度。 */
        z_index?: GodotHostIntLike;
        /** 驼峰风格 2D 渲染深度。 */
        zIndex?: GodotHostIntLike;
        /** 节点位置。 */
        position?: Object;
        /** 节点旋转。 */
        rotation?: number | Object;
        /** 节点缩放。 */
        scale?: Object;
        /** 节点变换矩阵。 */
        transform?: Object;
        /** 节点调制颜色。 */
        modulate?: Object;
        /**
         * 添加子节点（下划线风格）。
         * @param node 子节点。
         * @param args 可选宿主扩展参数。
         */
        add_child?(node: any, ...args: any[]): void;
        /**
         * 添加子节点（驼峰风格）。
         * @param node 子节点。
         * @param args 可选宿主扩展参数。
         */
        addChild?(node: any, ...args: any[]): void;
        /**
         * 移除子节点（下划线风格）。
         * @param node 子节点。
         */
        remove_child?(node: any): void;
        /**
         * 移除子节点（驼峰风格）。
         * @param node 子节点。
         */
        removeChild?(node: any): void;
        /**
         * 调整子节点顺序（下划线风格）。
         * @param node 子节点。
         * @param toIndex 目标索引。
         */
        move_child?(node: any, toIndex: number): void;
        /**
         * 调整子节点顺序（驼峰风格）。
         * @param node 子节点。
         * @param toIndex 目标索引。
         */
        moveChild?(node: any, toIndex: number): void;
        /**
         * 获取父节点（下划线风格）。
         * @returns 父节点或 `null`。
         */
        get_parent?(): GodotHostNodeLike | null;
        /**
         * 获取父节点（驼峰风格）。
         * @returns 父节点或 `null`。
         */
        getParent?(): GodotHostNodeLike | null;
        /**
         * 获取子节点数量（下划线风格）。
         * @param includeInternal 是否包含内部节点。
         * @returns 子节点数。
         */
        get_child_count?(includeInternal?: boolean): GodotHostIntLike;
        /**
         * 获取子节点数量（驼峰风格）。
         * @param includeInternal 是否包含内部节点。
         * @returns 子节点数。
         */
        getChildCount?(includeInternal?: boolean): GodotHostIntLike;
        /**
         * 按索引获取子节点（下划线风格）。
         * @param index 子节点索引。
         * @param includeInternal 是否包含内部节点。
         * @returns 子节点或 `null`。
         */
        get_child?(index: number, includeInternal?: boolean): GodotHostNodeLike | null;
        /**
         * 按索引获取子节点（驼峰风格）。
         * @param index 子节点索引。
         * @param includeInternal 是否包含内部节点。
         * @returns 子节点或 `null`。
         */
        getChild?(index: number, includeInternal?: boolean): GodotHostNodeLike | null;
        /**
         * 按路径安全获取节点（下划线风格）。
         * @param path 节点路径。
         * @returns 节点或 `null`。
         */
        get_node_or_null?(path: any): GodotHostNodeLike | null;
        /**
         * 按路径安全获取节点（驼峰风格）。
         * @param path 节点路径。
         * @returns 节点或 `null`。
         */
        getNodeOrNull?(path: any): GodotHostNodeLike | null;
        /**
         * 查找匹配名称的子节点（下划线风格）。
         * @param pattern 匹配模式。
         * @param recursive 是否递归查找。
         * @param owned 是否仅限拥有节点。
         * @returns 匹配节点或 `null`。
         */
        find_child?(pattern: string, recursive?: boolean, owned?: boolean): GodotHostNodeLike | null;
        /**
         * 查找匹配名称的子节点（驼峰风格）。
         * @param pattern 匹配模式。
         * @param recursive 是否递归查找。
         * @param owned 是否仅限拥有节点。
         * @returns 匹配节点或 `null`。
         */
        findChild?(pattern: string, recursive?: boolean, owned?: boolean): GodotHostNodeLike | null;
        /**
         * 派发 Godot 信号（下划线风格）。
         * @param signal 信号名。
         * @param args 信号参数。
         * @returns 派发状态或返回值。
         */
        emit_signal?(signal: any, ...args: any[]): unknown;
        /**
         * 派发 Godot 信号（驼峰风格）。
         * @param signal 信号名。
         * @param args 信号参数。
         * @returns 派发状态或返回值。
         */
        emitSignal?(signal: any, ...args: any[]): unknown;
        /**
         * 连接信号监听器。
         * @param signal 信号名。
         * @param listener 回调函数。
         * @param args 可选标志参数。
         * @returns 连接状态或返回值。
         */
        connect?(signal: any, listener: any, ...args: any[]): unknown;
        /**
         * 断开信号监听器。
         * @param signal 信号名。
         * @param listener 回调函数。
         * @returns 断开状态或返回值。
         */
        disconnect?(signal: any, listener: any): unknown;
        /**
         * 将节点加入帧末安全销毁队列（下划线风格）。
         */
        queue_free?(): void;
        /**
         * 将节点加入帧末安全销毁队列（驼峰风格）。
         */
        queueFree?(): void;
        /**
         * 判断节点是否已处于待销毁状态（下划线风格）。
         * @returns 已标记销毁时返回 `true`。
         */
        is_queued_for_deletion?(): boolean;
        /**
         * 判断节点是否已处于待销毁状态（驼峰风格）。
         * @returns 已标记销毁时返回 `true`。
         */
        isQueuedForDeletion?(): boolean;
    }
    /**
     * 纯 TypeScript 结构化的 Godot `Control` 契约。
     */
    export interface GodotHostControlLike extends GodotHostNodeLike {
        /** 控件尺寸对象。 */
        size?: Object;
        /** 下划线风格鼠标事件过滤模式。 */
        mouse_filter?: GodotHostIntLike;
        /** 驼峰风格鼠标事件过滤模式。 */
        mouseFilter?: GodotHostIntLike;
        /** 左锚点（下划线）。 */
        anchor_left?: number;
        /** 上锚点（下划线）。 */
        anchor_top?: number;
        /** 右锚点（下划线）。 */
        anchor_right?: number;
        /** 下锚点（下划线）。 */
        anchor_bottom?: number;
        /** 左偏移（下划线）。 */
        offset_left?: number;
        /** 上偏移（下划线）。 */
        offset_top?: number;
        /** 右偏移（下划线）。 */
        offset_right?: number;
        /** 下偏移（下划线）。 */
        offset_bottom?: number;
        /** 水平扩展方向（下划线）。 */
        grow_horizontal?: GodotHostIntLike;
        /** 垂直扩展方向（下划线）。 */
        grow_vertical?: GodotHostIntLike;
        /** 水平扩展方向（驼峰）。 */
        growHorizontal?: GodotHostIntLike;
        /** 垂直扩展方向（驼峰）。 */
        growVertical?: GodotHostIntLike;
    }
    /**
     * 纯 TypeScript 结构化的 Godot `ColorRect` 契约。
     */
    export interface GodotHostColorRectLike extends GodotHostControlLike {
        /** 矩形填充颜色。 */
        color?: Object;
    }
    /**
     * 纯 TypeScript 结构化的 Godot `PackedScene` 契约。
     */
    export interface GodotHostPackedSceneLike {
        /**
         * 检查场景资源是否可实例化（下划线风格）。
         * @returns 可实例化时返回 `true`。
         */
        can_instantiate?(): boolean;
        /**
         * 检查场景资源是否可实例化（驼峰风格）。
         * @returns 可实例化时返回 `true`。
         */
        canInstantiate?(): boolean;
        /**
         * 实例化场景根节点。
         * @returns 新节点实例。
         */
        instantiate?(): unknown;
    }
    /**
     * Godot `ResourceLoader` 多线程加载状态常量（对应 Godot 4 `ResourceLoader.ThreadLoadStatus`）。
     */
    export enum GodotThreadLoadStatus {
        InvalidResource = 0,
        InProgress = 1,
        Failed = 2,
        Loaded = 3
    }
    /**
     * 纯 JS 层的 Godot 资源加载宿主契约（兼容官方 GodotJS 与自研类 GodotJS 运行时，支持同步 `load` 与异步多线程 `load_threaded_*`）。
     */
    export interface GodotResourceLoaderHost {
        /**
         * 检查资源是否存在（可选；支持 `exists` 或 `has_cached` / `hasCached`）。
         * @param path 资源路径。
         * @param typeHint 可选资源类型提示。
         * @returns 是否存在。
         */
        exists?(path: string, typeHint?: string): boolean;
        /**
         * 检查资源是否已缓存（可选兼容方法）。
         * @param path 资源路径。
         * @returns 是否存在缓存。
         */
        has_cached?(path: string): boolean;
        /**
         * 驼峰风格的缓存检查兼容方法。
         * @param path 资源路径。
         * @returns 是否存在缓存。
         */
        hasCached?(path: string): boolean;
        /**
         * 同步或桥接加载 Godot 资源对象。
         * @param path 资源路径。
         * @param typeHint 可选资源类型提示。
         * @param cacheMode 可选缓存策略枚举值。
         * @returns 加载出的资源对象或 `null`。
         */
        load<T = Object>(path: string, typeHint?: string, cacheMode?: number): T | null;
        /**
         * 发起后台多线程资源加载请求（Godot `ResourceLoader.load_threaded_request`）。
         * @param path 资源路径。
         * @param typeHint 可选资源类型提示。
         * @param useSubThreads 是否使用多子线程。
         * @param cacheMode 可选缓存策略枚举值。
         * @returns Godot 错误码（`0` 表示成功）。
         */
        load_threaded_request?(path: string, typeHint?: string, useSubThreads?: boolean, cacheMode?: number): number;
        /**
         * 驼峰风格的后台多线程资源加载请求方法。
         * @param path 资源路径。
         * @param typeHint 可选资源类型提示。
         * @param useSubThreads 是否使用多子线程。
         * @param cacheMode 可选缓存策略枚举值。
         * @returns Godot 错误码（`0` 表示成功）。
         */
        loadThreadedRequest?(path: string, typeHint?: string, useSubThreads?: boolean, cacheMode?: number): number;
        /**
         * 查询后台多线程资源加载状态与进度（Godot `ResourceLoader.load_threaded_get_status`）。
         * @param path 资源路径。
         * @param progress 可选单元素进度输出数组 `[0..1]`。
         * @returns 线程加载状态枚举值。
         */
        load_threaded_get_status?(path: string, progress?: number[]): number;
        /**
         * 驼峰风格的后台多线程资源加载状态查询方法。
         * @param path 资源路径。
         * @param progress 可选单元素进度输出数组 `[0..1]`。
         * @returns 线程加载状态枚举值。
         */
        loadThreadedGetStatus?(path: string, progress?: number[]): number;
        /**
         * 获取已完成后台加载的资源实例（Godot `ResourceLoader.load_threaded_get`）。
         * @param path 资源路径。
         * @returns 加载出的资源对象或 `null`。
         */
        load_threaded_get?<T = Object>(path: string): T | null;
        /**
         * 驼峰风格的后台加载结果提取方法。
         * @param path 资源路径。
         * @returns 加载出的资源对象或 `null`。
         */
        loadThreadedGet?<T = Object>(path: string): T | null;
    }
    /**
     * 纯 JS 层的 Godot UI 遮罩宿主能力契约。
     */
    export interface GodotMaskHostBindings {
        /**
         * 创建遮罩节点工厂（未提供时回退使用 `ColorRect` 构造器）。
         */
        createMaskNode?: (nodeName: string) => GodotHostColorRectLike;
        /**
         * 可选的 `ColorRect` 构造函数（用于复用已有遮罩节点判定与默认创建）。
         */
        ColorRect?: new (...args: any[]) => GodotHostColorRectLike;
        /**
         * 创建颜色对象的工厂函数（未提供时回退使用 `Color` 构造器或 `{ r, g, b, a }` 纯对象）。
         */
        createColor?: (r: number, g: number, b: number, a: number) => Object;
        /**
         * 可选的 `Color` 构造函数。
         */
        Color?: new (r: number, g: number, b: number, a: number) => Object;
        /**
         * 拦截鼠标输入的枚举值（Godot `MOUSE_FILTER_STOP` 默认值为 `0`）。
         */
        mouseFilterStop?: number;
        /**
         * 忽略鼠标输入的枚举值（Godot `MOUSE_FILTER_IGNORE` 默认值为 `2`）。
         */
        mouseFilterIgnore?: number;
    }
    /**
     * Godot 适配层纯 JS 宿主全局绑定配置。
     * 允许项目在未知或自定义的 JS 暴露方式下（如 `globalThis`、自定义模块名、驼峰/下划线 API）一次性完成注入，
     * 框架包自身不包含任何顶层运行时或声明层 `import ... from "godot"`。
     */
    export interface GodotHostBindings extends GodotMaskHostBindings {
        /**
         * 资源加载器宿主对象。
         */
        resourceLoader?: GodotResourceLoaderHost;
        /**
         * 可选的 `AudioStreamPlayer` 节点创建工厂（供 `GodotAudioBackend` 池化使用）。
         */
        createAudioPlayer?: (nodeName: string) => Object;
        /**
         * 可选的 `AudioStreamPlayer` 构造函数（供 `GodotAudioBackend` 池化使用）。
         */
        AudioStreamPlayer?: new () => Object;
    }
    /**
     * 配置全局 Godot JS 宿主绑定（传 `null` 清空显式配置）。
     * @param bindings 宿主绑定对象或 `null`。
     */
    export function configureGodotHostBindings(bindings: GodotHostBindings | null): void;
    /**
     * 读取当前显式配置的 Godot JS 宿主绑定。
     * @returns 当前宿主绑定快照或 `null`。
     */
    export function getGodotHostBindings(): GodotHostBindings | null;
    /**
     * 按“显式参数 > configureGodotHostBindings > globalThis > 动态 CJS require('godot')”顺序惰性解析 ResourceLoader。
     * @param explicit 显式传入的资源加载器。
     * @returns 可用的 `GodotResourceLoaderHost`。
     */
    export function resolveGodotResourceLoader(explicit?: GodotResourceLoaderHost): GodotResourceLoaderHost;
    /**
     * 惰性解析 UI 遮罩所需的节点构造、颜色构造与鼠标过滤常量。
     * @param explicit 显式传入的遮罩宿主配置。
     * @returns 归一化后的遮罩宿主能力集。
     */
    export function resolveGodotMaskHost(explicit?: GodotMaskHostBindings): Required<Pick<GodotMaskHostBindings, "mouseFilterStop" | "mouseFilterIgnore">> & GodotMaskHostBindings;
    /**
     * 按“显式参数 > configureGodotHostBindings > globalThis > 动态 CJS require('godot')”顺序惰性解析 `AudioStreamPlayer` 创建工厂。
     * @param explicit 显式传入的播放器工厂或构造函数配置。
     * @returns 可用的播放器节点创建函数。
     */
    export function resolveGodotAudioPlayerFactory<TPlayer extends {
        name?: string | Object;
    } = {
        name?: string | Object;
    }>(explicit?: {
        createPlayer?: (nodeName: string) => TPlayer;
        AudioStreamPlayer?: new () => TPlayer;
    }): (nodeName: string) => TPlayer;
}
declare module "adapter/godot/runtime/godot-native-node-handle" {
    import { GodotEntityHandle } from "adapter/godot/entity/godot-entity";
    import { GodotUIHandle } from "adapter/godot/ui/godot-ui-ctrl";
    import { GodotHostNodeLike } from "adapter/godot/runtime/godot-host-registry";
    const GODOT_NATIVE_NODE_HANDLE_FLAG = "__flFrameworkGodotNativeNodeHandle";
    /**
     * Godot 原生节点句柄配置。
     */
    export interface GodotNativeNodeHandleOptions {
        /**
         * `dispose` 调用时的释放策略。
         */
        disposeMode?: "queue_free" | "detach";
    }
    /**
     * Default handle that lets framework UI and Entity helpers manipulate Godot Nodes.
     * Supports both snake_case (GodotJS) and camelCase (custom JS bindings) node APIs without importing `"godot"` at runtime or type level.
     */
    export class GodotNativeNodeHandle implements GodotUIHandle, GodotEntityHandle {
        readonly node: GodotHostNodeLike;
        private readonly _options;
        private readonly [GODOT_NATIVE_NODE_HANDLE_FLAG];
        /**
         * Creates a native Godot node handle.
         * @param node The Godot node controlled by the framework.
         * @param _options Handle behavior options.
         */
        constructor(node: GodotHostNodeLike, _options?: GodotNativeNodeHandleOptions);
        /**
         * Raw Godot node alias for host code that prefers explicit naming.
         */
        get rawNode(): GodotHostNodeLike;
        setVisible(visible: boolean): void;
        reparent(parent: Object | null): void;
        setDepth(depth: number): void;
        setConsumeInput(consume: boolean): void;
        setPosition(position: Object): void;
        setRotation(rotation: number | Object): void;
        setScale(scale: Object): void;
        setTransform(transform: Object): void;
        setZIndex(zIndex: number): void;
        setModulate(modulate: Object): void;
        playAnimation(animationName: string, options?: Object): void;
        stopAnimation(_animationName?: string): void;
        playTween(tweenName: string, state?: Object): void;
        emitCue(cueName: string, payload?: Object): void;
        applyState(state: Object): void;
        dispose(): void;
        private resolveAnimationPlayer;
    }
    /**
     * Checks whether an object is the default native Godot handle.
     * @param value Object to check.
     * @returns Whether the object is a `GodotNativeNodeHandle`.
     */
    export function isGodotNativeNodeHandle(value: unknown): value is GodotNativeNodeHandle;
    /**
     * Checks whether an object behaves like a Godot Node (snake_case or camelCase).
     * @param value Object to check.
     * @returns Whether the object exposes the minimal Node API used by the adapter.
     */
    export function isGodotNodeLike(value: unknown): value is GodotHostNodeLike;
    /**
     * Resolves a Godot Node from a raw node, native handle, or custom wrapper.
     * @param value Value to resolve.
     * @returns The resolved Godot Node, or `null` when none is available.
     */
    export function resolveGodotNode(value: Object | null | undefined): GodotHostNodeLike | null;
    /**
     * Reparents a Godot Node using the engine's parent-child API (snake_case or camelCase).
     * @param node Node to move.
     * @param parent Target parent, or `null` to detach.
     */
    export function reparentGodotNode(node: GodotHostNodeLike, parent: GodotHostNodeLike | null): void;
    /**
     * Instantiates a Godot PackedScene or wraps an existing Godot Node.
     * @param asset PackedScene, Node, or wrapper with a resolvable node.
     * @returns A framework handle for the instantiated Godot node.
     */
    export function instantiateGodotNativeNode(asset: Object): GodotNativeNodeHandle;
    /**
     * Releases either the default Godot handle or a raw Godot Node.
     * @param value Handle or node to release.
     * @returns Whether a native Godot node was released.
     */
    export function disposeGodotNativeNodeLike(value: Object | null | undefined): boolean;
    /**
     * Synchronizes a Godot node's sibling index under its parent according to `__flSortOrder` so Control hit-testing matches visual `z_index`.
     * @param node Target Godot node.
     * @param sortOrder Target sort order.
     */
    export function syncGodotSiblingOrderBySortDepth(node: GodotHostNodeLike, sortOrder: number): void;
}
declare module "adapter/godot/asset/godot-asset-helper" {
    import * as fl from "src/fl-framework-core";
    import { AssetAddressOperation, IAssetAddressResolver, ResolvedAssetAddress } from "adapter/common/asset-address-resolver";
    /**
     * Godot 侧解析后的资源地址。
     */
    export interface GodotResolvedAssetAddress extends ResolvedAssetAddress {
        /**
         * Godot 侧可直接使用的资源键，例如 `res://...` 路径。
         */
        resourceKey: string;
    }
    /**
     * Godot 资源地址解析器。
     */
    export type GodotAssetAddressResolver = IAssetAddressResolver<GodotResolvedAssetAddress>;
    /**
     * Godot 节点级资源绑定选项。
     */
    export interface GodotNodeAssetBindingOptions {
        /** 同一节点上的逻辑槽位名（同一槽位重复绑定会自动释放旧租约），默认 `"default"`。 */
        slot?: string;
        /** 可选显式指定外部作用域；不传则使用该节点专属作用域。 */
        scope?: fl.asset.IAssetScope | string | null;
    }
    /**
     * Godot 资源桥接接口。
     */
    export interface GodotAssetBridge {
        /**
         * 加载普通资源。
         * @param address 解析后的资源地址。
         * @param assetType 资源类型。
         * @param onProgress 可选加载进度回调 `[0, 1]`。
         * @returns 资源对象。
         */
        loadAsset<T>(address: GodotResolvedAssetAddress, assetType: fl.Constructor<T>, onProgress?: (progress: number) => void): Promise<T>;
        /**
         * 加载场景或预制体资源。
         * @param address 解析后的资源地址。
         * @param onProgress 可选加载进度回调 `[0, 1]`。
         * @returns 资源对象。
         */
        loadPrefab(address: GodotResolvedAssetAddress, onProgress?: (progress: number) => void): Promise<Object>;
        /**
         * 加载资源包或资源分组。
         * @param address 解析后的资源地址。
         * @returns 资源包对象。
         */
        loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T>;
        /**
         * 加载远程资源。
         * @param url 远程 URL。
         * @param ext 扩展参数。
         * @returns 远程资源对象。
         */
        loadRemote<T>(url: string, ext?: Object): Promise<T>;
    }
    /**
     * Godot 资源桥接钩子集合。
     * 项目侧如果不想单独实现完整类，也可以只按需注入部分方法。
     */
    export interface GodotAssetBridgeHooks {
        /**
         * 加载普通资源。
         * @param address 解析后的资源地址。
         * @param assetType 资源类型。
         * @param onProgress 可选加载进度回调。
         * @returns 资源对象。
         */
        loadAsset?<T>(address: GodotResolvedAssetAddress, assetType: fl.Constructor<T>, onProgress?: (progress: number) => void): Promise<T>;
        /**
         * 加载场景或预制体资源。
         * @param address 解析后的资源地址。
         * @param onProgress 可选加载进度回调。
         * @returns 场景或预制体对象。
         */
        loadPrefab?(address: GodotResolvedAssetAddress, onProgress?: (progress: number) => void): Promise<Object>;
        /**
         * 加载资源包或资源分组。
         * @param address 解析后的资源地址。
         * @returns 分组对象。
         */
        loadBundle?<T>(address: GodotResolvedAssetAddress): Promise<T>;
        /**
         * 加载远程资源。
         * @param url 远程 URL。
         * @param ext 扩展参数。
         * @returns 远程资源对象。
         */
        loadRemote?<T>(url: string, ext?: Object): Promise<T>;
    }
    /**
     * Godot 缺失资源桥接实现时的上下文。
     */
    export interface GodotMissingAssetBridgeContext {
        /**
         * 当前资源操作类型。
         */
        operation: AssetAddressOperation | "remote";
        /**
         * 解析后的资源地址。
         * 远程资源操作时为空。
         */
        address?: GodotResolvedAssetAddress;
        /**
         * 远程资源地址。
         */
        url?: string;
    }
    /**
     * Godot 缺失资源桥接实现时的错误消息工厂。
     */
    export type GodotMissingAssetBridgeMessageFactory = (context: GodotMissingAssetBridgeContext) => string | Error;
    /**
     * Godot 资源辅助器初始化参数。
     */
    export interface GodotAssetHelperOptions {
        /**
         * Godot 资源桥接实现。
         * 既可以传完整桥接对象，也可以传部分钩子集合。
         */
        bridge?: GodotAssetBridge | GodotAssetBridgeHooks;
        /**
         * 统一资源语义解析器。
         */
        addressResolver?: GodotAssetAddressResolver;
        /**
         * 可选绑定的资源模块实例（用于支持 `bindNodeAssetScope` 与 `assignAssetToNode`）。
         */
        assetModule?: fl.asset.IFLAssetModule | null;
        /**
         * 缺失桥接实现时的错误消息工厂。
         */
        missingBridgeMessageFactory?: GodotMissingAssetBridgeMessageFactory;
    }
    /** Godot 默认资源地址解析器参数。 */
    export interface DefaultGodotAssetAddressResolverOptions {
        /**
         * 是否从资源路径中移除重复的包名前缀。
         * `bundleName: "entity", assetName: "entity/hero"` resolves to `entity/hero`.
         */
        stripPackagePrefixFromAssetPath?: boolean;
    }
    /**
     * Godot 默认资源地址解析器。
     */
    export class DefaultGodotAssetAddressResolver implements GodotAssetAddressResolver {
        private readonly _options;
        private readonly _logicalAddressResolver;
        constructor(_options?: DefaultGodotAssetAddressResolverOptions);
        resolve(request: {
            bundleName: string;
            assetName: string;
            operation: AssetAddressOperation;
        }): GodotResolvedAssetAddress;
        private normalizeResolvedAddress;
    }
    /**
     * Godot 可配置资源桥接适配器。
     * 用于把部分桥接钩子补齐为完整 `GodotAssetBridge`。
     */
    export class ConfigurableGodotAssetBridge implements GodotAssetBridge {
        private readonly _hooks;
        private readonly _missingBridgeMessageFactory?;
        constructor(_hooks?: GodotAssetBridgeHooks, _missingBridgeMessageFactory?: GodotMissingAssetBridgeMessageFactory | undefined);
        loadAsset<T>(address: GodotResolvedAssetAddress, assetType: fl.Constructor<T>, onProgress?: (progress: number) => void): Promise<T>;
        loadPrefab(address: GodotResolvedAssetAddress, onProgress?: (progress: number) => void): Promise<Object>;
        loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T>;
        loadRemote<T>(url: string, ext?: Object): Promise<T>;
        private createMissingBridgeError;
    }
    export class GodotAssetHelper implements fl.asset.IFLLoadAssetAgentHelper {
        private readonly _updateEventHandler;
        private readonly _loadCompleteEventHandler;
        private readonly _errorEventHandler;
        private readonly _bridge;
        private readonly _addressResolver;
        private _assetModule;
        private _nodeBindingMap;
        constructor(options?: GodotAssetHelperOptions | GodotAssetBridge);
        LoadAssetAgentHelperUpdate: fl.FLEventHandlerType<fl.asset.event.LoadAssetAgentHelperUpdateEventArgs>;
        LoadAssetAgentHelperLoadComplete: fl.FLEventHandlerType<fl.asset.event.LoadAssetAgentHelperLoadCompleteEventArgs>;
        LoadAssetAgentHelperError: fl.FLEventHandlerType<fl.asset.event.LoadAssetAgentHelperErrorEventArgs>;
        /**
         * 绑定框架资源模块，以启用节点级作用域与租约自动释放能力。
         * @param assetModule 资源模块实例。
         */
        bindAssetModule(assetModule: fl.asset.IFLAssetModule | null): void;
        /**
         * 获取或创建绑定在目标 Godot 节点上的专属资源作用域。
         * 仅在节点真正销毁（`predelete` 或 `tree_exited` 且 `is_queued_for_deletion()` 为真）时自动释放，
         * 普通对象池回收触发的 `remove_child` 不会误释放节点绑定的资源。
         * @param nodeOrHandle Godot 节点或句柄。
         * @param autoCreate 未绑定时是否自动创建，默认 `true`。
         * @returns 节点专属作用域或 `null`。
         */
        bindNodeAssetScope(nodeOrHandle: Object, autoCreate?: boolean): fl.asset.IAssetScope | null;
        /**
         * 主动释放节点绑定的全部资源租约并销毁其专属作用域。
         * @param nodeOrHandle Godot 节点或句柄。
         * @returns 本次是否存在可释放的租约或作用域。
         */
        disposeNodeAssetScope(nodeOrHandle: Object): boolean;
        /**
         * 将已加载资源绑定到指定 Godot 节点槽位（同槽位重复赋值自动释放旧租约）。
         * @param assetOrKey 资源实例或资源键；传 `null` 清空该槽位。
         * @param nodeOrHandle Godot 节点或句柄。
         * @param options 槽位与作用域选项。
         * @returns 资源持有句柄或 `null`。
         */
        assignAssetToNode<T extends Object = Object>(assetOrKey: T | string | null, nodeOrHandle: Object, options?: GodotNodeAssetBindingOptions): fl.asset.IAssetLease<T> | null;
        loadAsset<T>(bundleName: string, assetName: string, assetType: fl.Constructor<T>, loadAssetCallback: fl.asset.type.FLLoadCompleteCallback): void;
        loadAssetAsync<T>(bundleName: string, assetName: string, assetType: fl.Constructor<T>): Promise<fl.asset.FLAssetHandle<T>>;
        loadPrefab(bundleName: string, assetName: string, loadAssetCallback: fl.asset.type.FLLoadCompleteCallback): void;
        loadPrefabAsync(bundleName: string, assetName: string): Promise<fl.asset.FLAssetHandle>;
        loadRemote<T>(url: string, loadAssetCallback: fl.asset.type.FLLoadCompleteCallback, ext?: Object): void;
        loadRemoteAsync<T>(url: string, ext?: Object): Promise<T>;
        loadBundle(bundleName: string, loadAssetCallback: fl.asset.type.FLLoadCompleteCallback): void;
        loadBundleAsync<T>(bundleName: string): Promise<T>;
        private resolveAddress;
        private resolveBridge;
        private wrapAssetLoad;
        private requireAssetModule;
        private resolveBindingTarget;
        private ensureNodeBinding;
        private emitUpdate;
        private emitLoadComplete;
        private emitError;
        private mapStatus;
        private formatError;
        private withDuration;
        private isBridge;
    }
}
declare module "adapter/godot/asset/godot-asset-release-backend" {
    import * as fl from "src/fl-framework-core";
    /**
     * Godot 资源释放桥接接口。
     * 用于把框架层 retain/release 行为映射到 Godot 宿主实现。
     */
    export interface GodotAssetReleaseBridge {
        /**
         * 当资源逻辑引用从 `0 -> 1` 时执行的宿主 retain。
         * @param asset 原生资源对象。
         */
        retainAsset(asset: Object): void;
        /**
         * 当资源逻辑引用从 `1 -> 0` 时执行的宿主 release。
         * @param asset 原生资源对象。
         */
        releaseAsset(asset: Object): void;
        /**
         * 当 bundle 逻辑引用从 `0 -> 1` 时执行的宿主 retain。
         * @param bundleName bundle 名称。
         * @param bundle 原生 bundle 对象。
         */
        retainBundle(bundleName: string, bundle: Object): void;
        /**
         * 当 bundle 逻辑引用从 `1 -> 0` 时执行的宿主 release。
         * @param bundleName bundle 名称。
         * @param bundle 原生 bundle 对象。
         */
        releaseBundle(bundleName: string, bundle: Object): void;
    }
    /**
     * Godot 资源释放桥接钩子集合。
     * 项目侧可以按需只实现部分释放行为。
     */
    export interface GodotAssetReleaseBridgeHooks {
        /**
         * 资源 retain 钩子。
         * @param asset 原生资源对象。
         */
        retainAsset?(asset: Object): void;
        /**
         * 资源 release 钩子。
         * @param asset 原生资源对象。
         */
        releaseAsset?(asset: Object): void;
        /**
         * Bundle retain 钩子。
         * @param bundleName bundle 名称。
         * @param bundle 原生 bundle 对象。
         */
        retainBundle?(bundleName: string, bundle: Object): void;
        /**
         * Bundle release 钩子。
         * @param bundleName bundle 名称。
         * @param bundle 原生 bundle 对象。
         */
        releaseBundle?(bundleName: string, bundle: Object): void;
    }
    /**
     * Godot 资源释放后端初始化参数。
     */
    export interface GodotAssetReleaseBackendOptions {
        /**
         * Godot 宿主释放桥接。
         * 既可以传完整桥接对象，也可以只传部分钩子。
         */
        bridge?: GodotAssetReleaseBridge | GodotAssetReleaseBridgeHooks;
    }
    /**
     * Godot 资源释放后端。
     * 用于把框架 ownership 生命周期映射到 Godot 宿主实现。
     */
    export class GodotAssetReleaseBackend implements fl.asset.IAssetReleaseBackend {
        private readonly _bridge;
        /**
         * 创建 Godot 资源释放后端。
         * @param options 释放桥接配置。
         */
        constructor(options?: GodotAssetReleaseBackendOptions | GodotAssetReleaseBridge);
        /**
         * 触发 Godot 侧资源 retain。
         * @param asset 原生资源对象。
         */
        retainAsset(asset: Object): void;
        /**
         * 触发 Godot 侧资源 release。
         * @param asset 原生资源对象。
         */
        releaseAsset(asset: Object): void;
        /**
         * 触发 Godot 侧 bundle retain。
         * @param bundleName bundle 名称。
         * @param bundle 原生 bundle 对象。
         */
        retainBundle(bundleName: string, bundle: Object): void;
        /**
         * 触发 Godot 侧 bundle release。
         * @param bundleName bundle 名称。
         * @param bundle 原生 bundle 对象。
         */
        releaseBundle(bundleName: string, bundle: Object): void;
        private isBridge;
    }
}
declare module "adapter/godot/asset/godot-resource-loader-asset-bridge" {
    import * as fl from "src/fl-framework-core";
    import { GodotResourceLoaderHost } from "adapter/godot/runtime/godot-host-registry";
    import { GodotAssetBridge, GodotResolvedAssetAddress } from "adapter/godot/asset/godot-asset-helper";
    /**
     * Resolves a Godot type hint for a framework resource request.
     */
    export type GodotResourceTypeHintResolver = <T>(address: GodotResolvedAssetAddress, assetType?: fl.Constructor<T>) => string | undefined;
    /**
     * Loads a logical Godot bundle or resource group.
     */
    export type GodotResourceLoaderBundleResolver = <T>(address: GodotResolvedAssetAddress) => T | Promise<T>;
    /**
     * Loads a remote resource through project-owned Godot networking nodes.
     */
    export type GodotResourceLoaderRemoteLoader = <T>(url: string, ext?: Object) => T | Promise<T>;
    /**
     * Godot 默认 ResourceLoader 资源桥接配置。
     */
    export interface GodotResourceLoaderAssetBridgeOptions {
        /**
         * 可选注入的纯 JS `ResourceLoader` 宿主对象；未传时通过 `resolveGodotResourceLoader` 惰性解析。
         */
        resourceLoader?: GodotResourceLoaderHost;
        /**
         * `loadAsset` 默认使用的 Godot 类型提示。
         */
        defaultTypeHint?: string;
        /**
         * `loadPrefab` 使用的 Godot 类型提示，默认是 `PackedScene`。
         */
        prefabTypeHint?: string;
        /**
         * 默认 `loadBundle` 回退逻辑使用的 Godot 类型提示。
         */
        bundleTypeHint?: string;
        /**
         * Godot ResourceLoader 缓存模式枚举值（例如 `CACHE_MODE_IGNORE=0`、`CACHE_MODE_REUSE=1`、`CACHE_MODE_REPLACE=2`）。
         */
        cacheMode?: number;
        /**
         * 可选的动态 Godot 类型提示解析器。
         */
        typeHintResolver?: GodotResourceTypeHintResolver;
        /**
         * 可选的项目自定义 bundle 解析器。
         */
        bundleResolver?: GodotResourceLoaderBundleResolver;
        /**
         * 可选的项目自定义远程资源加载器。
         */
        remoteLoader?: GodotResourceLoaderRemoteLoader;
        /**
         * 是否在 `load` 前调用 `exists` / `has_cached` 做存在性校验。
         */
        validateExists?: boolean;
        /**
         * 是否优先使用 Godot 4 后台多线程加载（`load_threaded_request` + `load_threaded_get_status` 异步轮询 + `load_threaded_get`）。
         * 开启后可避免大场景/大贴图在 Steam PC 主线程同步反序列化引发掉帧或音频爆音；若宿主未暴露多线程接口则自动无缝回退至同步 `load`。
         */
        useThreadedLoad?: boolean;
        /**
         * 传给 `load_threaded_request` 的 `use_sub_threads` 参数，默认 `false`（Godot 官方推荐常规单后台线程加载稳定性更高）。
         */
        useSubThreads?: boolean;
        /**
         * 后台多线程加载状态轮询间隔毫秒数，默认 `16`。
         */
        threadedPollIntervalMs?: number;
        /**
         * 可选自定义轮询调度器（用于无 `setTimeout` 的精简 JS 宿主或测试帧驱动）。
         */
        schedulePoll?: (callback: () => void, delayMs: number) => void;
    }
    /**
     * Default Godot asset bridge backed by an injected or ambient JS `ResourceLoader` (zero `"godot"` module dependency).
     * Supports both synchronous `load` and non-blocking `load_threaded_request` polling with progress callbacks.
     */
    export class GodotResourceLoaderAssetBridge implements GodotAssetBridge {
        private readonly _options;
        private readonly _inflightThreadedJobs;
        /**
         * Creates a ResourceLoader-backed asset bridge.
         * @param _options Bridge options.
         */
        constructor(_options?: GodotResourceLoaderAssetBridgeOptions);
        loadAsset<T>(address: GodotResolvedAssetAddress, assetType: fl.Constructor<T>, onProgress?: (progress: number) => void): Promise<T>;
        loadPrefab(address: GodotResolvedAssetAddress, onProgress?: (progress: number) => void): Promise<Object>;
        loadBundle<T>(address: GodotResolvedAssetAddress): Promise<T>;
        loadRemote<T>(url: string, ext?: Object): Promise<T>;
        private loadResourceAsync;
        private loadThreadedResource;
        private loadWithCacheMode;
        private resolveTypeHint;
    }
}
declare module "adapter/godot/entity/godot-entity-group-helper" {
    import * as fl from "src/fl-framework-core";
    /** Godot entity group host-root mapping. */
    export type GodotEntityGroupRootMap = Record<string, Object>;
    /**
     * Exposes Godot host roots to framework entity groups.
     */
    export class GodotEntityGroupHelper implements fl.Entity.IEntityGroupHelper {
        readonly hostRoot?: Object | undefined;
        readonly hostRoots: GodotEntityGroupRootMap;
        constructor(hostRoot?: Object | undefined, hostRoots?: GodotEntityGroupRootMap);
        /**
         * Resolves a host root by logical entity group name.
         * @param groupName Entity group name.
         * @returns The group-specific root, or the default root when no mapping exists.
         */
        getHostRoot(groupName?: string): Object | undefined;
    }
}
declare module "adapter/godot/ui/godot-ui-group-helper" {
    import * as fl from "src/fl-framework-core";
    /**
     * Godot UI 分组帮助器构造参数。
     */
    export interface GodotUIGroupHelperOptions {
        /**
         * 宿主侧 UI 分组根对象。
         * 例如 CanvasLayer、Control 根节点或项目自定义包装节点。
         */
        hostRoot?: Object;
        /**
         * UI 深度变更回调。
         * 项目可以在这里把框架深度映射到 CanvasLayer 层级、节点顺序等宿主能力。
         * @param depth 目标深度值。
         * @param hostRoot 宿主侧 UI 分组根对象。
         */
        setDepth?: (depth: number, hostRoot?: Object) => void;
        /**
         * 当未传入自定义 `setDepth` 时，是否自动对 `CanvasLayer.layer` 或节点 `z_index` + 子节点序同步分组深度（默认 `true`）。
         */
        applyDefaultDepth?: boolean;
    }
    /**
     * Godot UI 分组帮助器。
     * 若传入自定义 `setDepth` 则调用自定义回调；否则默认将分组深度自动同步至 `CanvasLayer.layer` 或 `Control.z_index` 与父节点子序。
     */
    export class GodotUIGroupHelper implements fl.ui.IUIGroupHelper {
        private readonly _setDepthHandler?;
        private readonly _applyDefaultDepth;
        private _depth;
        /**
         * 宿主侧 UI 分组根对象。
         */
        readonly hostRoot?: Object;
        /**
         * 创建 Godot UI 分组帮助器。
         * @param options 宿主根对象或构造参数。
         */
        constructor(options?: Object | GodotUIGroupHelperOptions);
        /**
         * 设置分组深度。
         * @param depth 分组深度。
         */
        setDepth(depth: number): void;
        /**
         * 当前缓存的分组深度。
         */
        get depth(): number;
        /**
         * 判断入参是否为构造参数对象。
         * @param value 待判断参数。
         * @returns 是否为配置对象。
         */
        private isOptions;
    }
}
declare module "adapter/godot/bootstrap/godot-framework-bootstrap" {
    import * as fl from "src/fl-framework-core";
    import { IBootstrappedRuntimeProfiler } from "src/base/fl-runtime-profiler-trace";
    import { GodotAssetReleaseBackendOptions } from "adapter/godot/asset/godot-asset-release-backend";
    import { GodotHostBindings } from "adapter/godot/runtime/godot-host-registry";
    import { GodotUIGroupHelperOptions } from "adapter/godot/ui/godot-ui-group-helper";
    /**
     * Godot 适配层绑定参数。
     * 只负责把项目侧实现的资源、UI、Entity、网络传输、HTTP 与本地化桥接能力装配到 fl-framework。
     */
    export interface GodotFrameworkAdapterOptions {
        /** 资源加载辅助器实现。 */
        assetHelper: fl.asset.IFLLoadAssetAgentHelper;
        /** UI 控制器辅助器实现。 */
        uiCtrlHelper: fl.ui.IUICtrlHelper;
        /** 实体辅助器实现。 */
        entityHelper: fl.Entity.IEntityHelper;
        /** 可选的纯 JS Godot 引擎宿主绑定（适用于自研类 GodotJS 或无 `import "godot"` 环境）。 */
        hostBindings?: GodotHostBindings;
        /** 本地化辅助器实现。 */
        localizationHelper?: fl.localization.ILocalizationHelper;
        /**
         * 资源释放后端实例。
         * 传入 `null` 表示显式禁用默认 Godot 释放后端。
         */
        assetReleaseBackend?: fl.asset.IAssetReleaseBackend | null;
        /** 未直接传入 `assetReleaseBackend` 时，用于创建默认 Godot 释放后端的参数。 */
        assetReleaseBackendOptions?: GodotAssetReleaseBackendOptions;
        /** 分级本地存储后端。 */
        storageBackend?: fl.storage.IStorageBackend;
        /** 可选音频宿主播放后端（如 `GodotAudioBackend` 或自定义 `HookAudioBackend`）。 */
        audioBackend?: fl.audio.IAudioBackend;
        /** 是否自动将 `AudioModule` 音量/静音偏好绑定到 `StorageModule` 持久化，默认 `false`。 */
        bindAudioStorage?: boolean | fl.audio.AudioStorageBindingOptions;
        /** 可选跨宿主 HTTP 传输后端（用于注入小游戏 `wx.request` 或 Godot HTTP 桥接）。 */
        httpTransportBackend?: fl.http.IHttpTransportBackend;
        /** 可选全局默认网络 Socket 工厂（用于注入 GodotJS WebSocket / TCP / KCP 或小游戏 Socket）。 */
        networkSocketFactory?: fl.net.NetSocketFactory;
    }
    /** Godot 实体分组启动描述。 */
    export interface GodotEntityGroupBootstrapOptions {
        /** 实体分组名称。 */
        name: string;
        /** 当前实体分组宿主根节点。 */
        root?: Object;
        /** 当前实体分组自定义辅助器。 */
        helper?: fl.Entity.IEntityGroupHelper;
        /** 实体实例对象池自动释放间隔。 */
        instanceAutoReleaseInterval?: number;
        /** 实体实例对象池容量。 */
        instanceCapacity?: number;
        /** 实体实例对象池过期时间。 */
        instanceExpireTime?: number;
        /** 实体实例对象池优先级。 */
        instancePriority?: number;
    }
    /**
     * Godot 一键 bootstrap 参数。
     * 在 helper 绑定基础上，补齐商业 UI 五层、实体分组、可选按需 RuntimeProfiler 与可选网络通道。
     */
    export interface GodotFrameworkBootstrapOptions<TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler> extends GodotFrameworkAdapterOptions {
        /** 兼容旧版的 UI 根，等同于 PageRoot。 */
        uiRoot?: Object;
        /** Page 层宿主根。 */
        pageRoot?: Object;
        /** HUD 层宿主根。未传时复用 PageRoot。 */
        hudRoot?: Object;
        /** Popup 层宿主根。未传时复用 PageRoot。 */
        popupRoot?: Object;
        /** Overlay 层宿主根。未传时复用 PopupRoot。 */
        overlayRoot?: Object;
        /** Toast 层宿主根。未传时复用 OverlayRoot。 */
        toastRoot?: Object;
        /** 兼容旧版的默认 UI 分组名称，等同于 Page 分组。 */
        uiGroupName?: string;
        /** Page 分组名称。 */
        pageGroupName?: string;
        /** HUD 分组名称。 */
        hudGroupName?: string;
        /** Popup 分组名称。 */
        popupGroupName?: string;
        /** Overlay 分组名称。 */
        overlayGroupName?: string;
        /** Toast 分组名称。 */
        toastGroupName?: string;
        /** Entity 分组名称。 */
        entityGroupName?: string;
        /** 兼容旧版的 Page 分组 helper。 */
        uiGroupHelper?: fl.ui.IUIGroupHelper;
        /** Page 分组 helper。 */
        pageGroupHelper?: fl.ui.IUIGroupHelper;
        /** HUD 分组 helper。 */
        hudGroupHelper?: fl.ui.IUIGroupHelper;
        /** Popup 分组 helper。 */
        popupGroupHelper?: fl.ui.IUIGroupHelper;
        /** Overlay 分组 helper。 */
        overlayGroupHelper?: fl.ui.IUIGroupHelper;
        /** Toast 分组 helper。 */
        toastGroupHelper?: fl.ui.IUIGroupHelper;
        /** 兼容旧版的 Page 分组构造参数。 */
        uiGroupOptions?: Object | GodotUIGroupHelperOptions;
        /** Page 分组构造参数。 */
        pageGroupOptions?: Object | GodotUIGroupHelperOptions;
        /** HUD 分组构造参数。 */
        hudGroupOptions?: Object | GodotUIGroupHelperOptions;
        /** Popup 分组构造参数。 */
        popupGroupOptions?: Object | GodotUIGroupHelperOptions;
        /** Overlay 分组构造参数。 */
        overlayGroupOptions?: Object | GodotUIGroupHelperOptions;
        /** Toast 分组构造参数。 */
        toastGroupOptions?: Object | GodotUIGroupHelperOptions;
        /** Entity 分组 helper。未传时使用 `GodotEntityGroupHelper`。 */
        entityGroupHelper?: fl.Entity.IEntityGroupHelper;
        /** 默认实体分组宿主根对象。 */
        entityGroupRoot?: Object;
        /** Entity 分组列表。未传时使用兼容旧版的单默认分组。 */
        entityGroups?: GodotEntityGroupBootstrapOptions[];
        /** 网络通道辅助器。未传时不自动创建网络通道。 */
        networkChannelHelper?: fl.net.INetChannelHelper;
        /** 网络通道编号。 */
        networkChannelId?: number;
        /** RPC 超时时间，单位毫秒。 */
        networkRpcTimeout?: number;
        /** 网络通道底层传输配置（支持 `"packet"` / `"stream"` 粘包拆包模式及通道级 `socketFactory`）。 */
        networkChannelOptions?: fl.net.NetChannelCreateOptions;
        /**
         * 可选按需挂载的 RuntimeProfiler 实例或工厂（来自 `fl-framework/profiler`）。
         * 小游戏精简包未加载 `fl-framework/profiler` 时保持为 `null`，避免把重型调试器打进首包。
         */
        profilerModule?: TProfiler | (() => TProfiler | null) | false | null;
        /** 实体对象池自动释放间隔。 */
        entityInstanceAutoReleaseInterval?: number;
        /** 实体对象池容量。 */
        entityInstanceCapacity?: number;
        /** 实体对象池过期时间。 */
        entityInstanceExpireTime?: number;
        /** 实体对象池优先级。 */
        entityInstancePriority?: number;
    }
    /** Godot bootstrap 完成后的框架上下文。 */
    export interface GodotFrameworkContext<TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler> {
        /** 资源模块。 */
        assetModule: fl.asset.FLAssetModule;
        /** 对象池模块。 */
        objectPoolModule: fl.objectPool.FLObjectPoolModule;
        /** UI 模块。 */
        uiModule: fl.ui.UIModule;
        /** 实体模块。 */
        entityModule: fl.Entity.EntityModule;
        /** 网络模块。 */
        networkModule: fl.net.NetworkModule;
        /** HTTP 模块。 */
        httpModule: fl.http.HttpModule;
        /**
         * 按需挂载的 RuntimeProfiler 模块；在未引入 `fl-framework/profiler` 的精简构建中为 `null`。
         */
        profilerModule: TProfiler | null;
        /** 分级本地存储模块。 */
        storageModule: fl.storage.StorageModule;
        /** 受控帧定时器模块。 */
        timerModule: fl.timer.TimerModule;
        /** 跨引擎音频管理模块。 */
        audioModule: fl.audio.AudioModule;
    }
    /**
     * Godot 运行时框架驱动器。
     * 用于把 bootstrap / update / shutdown 封装成统一生命周期入口。
     */
    export class GodotFrameworkDriver<TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler> {
        private _context;
        /** 当前驱动器持有的框架上下文。 */
        get context(): GodotFrameworkContext<TProfiler> | null;
        /** 是否已经完成 bootstrap。 */
        get hasBootstrapped(): boolean;
        /**
         * 启动 Godot 版本框架。
         * @param options Godot bootstrap 参数。
         * @returns 启动后的框架上下文。
         */
        bootstrap(options: GodotFrameworkBootstrapOptions<TProfiler>): GodotFrameworkContext<TProfiler>;
        /**
         * 驱动框架更新。
         * @param elapseSeconds 逻辑流逝时间，单位秒。
         * @param realElapseSeconds 真实流逝时间，单位秒；未传时等于 `elapseSeconds`。
         */
        update(elapseSeconds: number, realElapseSeconds?: number): void;
        /** 关闭框架并清空驱动器上下文。 */
        shutdown(): void;
    }
    /**
     * 绑定 Godot 适配层辅助器到框架模块。
     * 该接口只负责宿主桥接装配，不负责 UI 分组、实体分组或网络通道创建。
     * @param options Godot 宿主桥接参数。
     */
    export function bindGodotFrameworkAdapters(options: GodotFrameworkAdapterOptions): void;
    /**
     * 使用 Godot 适配层一键完成框架启动与模块装配。
     * @param options Godot bootstrap 参数。
     * @returns 启动后的模块上下文。
     */
    export function bootstrapGodotFramework<TProfiler extends IBootstrappedRuntimeProfiler = IBootstrappedRuntimeProfiler>(options: GodotFrameworkBootstrapOptions<TProfiler>): GodotFrameworkContext<TProfiler>;
}
declare module "adapter/godot/entity/godot-entity-helper" {
    import * as fl from "src/fl-framework-core";
    import { GodotEntityHandle } from "adapter/godot/entity/godot-entity";
    /**
     * Godot 实体预制体配置。
     */
    export interface GodotEntityPrefabConfig extends fl.Entity.IEntityPrefabLoadConfig {
        /**
         * 自定义实体创建工厂。
         * @param handle 宿主实体句柄。
         * @param entityGroup 实体分组。
         * @param userData 创建实体时传入的业务参数。
         * @returns 自定义实体实例。
         */
        entityFactory?: (handle: GodotEntityHandle, entityGroup: fl.Entity.IEntityGroup, userData: Object) => fl.Entity.IEntity;
    }
    /**
     * Godot 实体预制体注册表。
     */
    export type GodotEntityPrefabRegistry = Record<string, GodotEntityPrefabConfig>;
    /**
     * Godot 实体帮助器。
     * 负责实体配置查询、宿主实例化与默认父节点挂接。
     */
    export class GodotEntityHelper implements fl.Entity.IEntityHelper {
        private readonly _registry;
        private readonly _instantiate;
        /**
         * 创建 Godot 实体帮助器。
         * @param _registry 实体预制体注册表。
         * @param _instantiate 宿主实体实例化函数。
         */
        constructor(_registry: GodotEntityPrefabRegistry, _instantiate?: (entityAsset: Object) => GodotEntityHandle);
        instantiateEntity(entityAsset: Object): Object;
        createEntity(entityInstance: Object, entityGroup: fl.Entity.IEntityGroup, userData: Object, context?: fl.Entity.IEntityCreateContext): fl.Entity.IEntity;
        releaseEntity(entityAsset: Object, entityInstance: Object): void;
        getConfigByAssetName(assetName: string): GodotEntityPrefabConfig;
    }
}
declare module "adapter/godot/network/godot-network-bootstrap" {
    import * as fl from "src/fl-framework-core";
    /**
     * 创建 Godot 运行时使用的网络通道。
     * @param channelId 通道编号。
     * @param helper 通道帮助器。
     * @param rpcTimeout RPC 超时时间，单位毫秒。
     * @param options 可选底层传输配置（如注入 GodotJS WebSocket / TCP / KCP `socketFactory` 或启用 `"stream"` 分帧模式）。
     * @returns 已注册到 `NetworkModule` 的网络通道。
     */
    export function createGodotNetworkChannel(channelId: number, helper: fl.net.INetChannelHelper, rpcTimeout?: number, options?: fl.net.NetChannelCreateOptions): fl.net.INetChannel;
}
declare module "adapter/common/json-network-codec" {
    import { net } from "src/fl-framework-core";
    /**
     * 基于 JSON 协议的网络适配器通用数据包结构。
     */
    export interface JsonNetworkPacket {
        /** 消息协议号。 */
        cmd: number;
        /** 消息语义类型。 */
        type: net.NetMessageType;
        /** 消息序号，`0` 表示非 RPC。 */
        seq: number;
        /** 兼容旧协议的 RPC 调用标识。 */
        rpcCallId: number;
        /** 二进制消息体。 */
        payload: Uint8Array;
        /** 可选业务错误码。 */
        errorCode?: number;
        /** 可选业务错误消息。 */
        errorMessage?: string | null;
    }
    /**
     * 将标准数据包序列化为底层可发送的二进制数据。
     * @param packet 标准数据包。
     * @returns 序列化后的二进制数据。
     */
    export function packetToJsonArrayBuffer(packet: JsonNetworkPacket): ArrayBuffer;
    /**
     * JSON 数据包编解码公共基类。
     */
    export abstract class JsonNetworkCodecBase<TPacket extends JsonNetworkPacket> {
        private readonly _unsupportedPayloadMessage;
        constructor(_unsupportedPayloadMessage: string);
        /**
         * 将框架请求对象编码为标准数据包。
         * @param request 框架请求对象。
         * @returns 标准数据包。
         */
        encode(request: net.adapter.NetRequestObject): TPacket;
        /**
         * 将底层原始数据解码为标准数据包。
         * @param data 底层原始数据。
         * @returns 标准数据包。
         */
        decode(data: net.NetDataType): TPacket;
        /**
         * 将标准数据包中的消息体解析为响应对象。
         * @param packet 标准数据包。
         * @returns 解析后的响应对象。
         */
        parseBody(packet: TPacket): net.IResponseMessage;
        /**
         * 将标准数据包序列化为底层可发送的二进制数据。
         * @param packet 标准数据包。
         * @returns 序列化后的二进制数据。
         */
        packetToArrayBuffer(packet: TPacket): ArrayBuffer;
        /**
         * 创建适配器侧使用的数据包对象。
         * @param packet 通用标准数据包。
         * @returns 适配器数据包对象。
         */
        protected abstract createPacket(packet: JsonNetworkPacket): TPacket;
        /**
         * 将支持的底层负载类型统一转换为 `Uint8Array`。
         * @param data 底层原始数据。
         * @returns 标准二进制负载。
         */
        protected toUint8Array(data: net.NetDataType): Uint8Array;
    }
}
declare module "adapter/godot/network/godot-network-channel-helper" {
    import * as fl from "src/fl-framework-core";
    import { JsonNetworkCodecBase, JsonNetworkPacket } from "adapter/common/json-network-codec";
    /**
     * Godot 网络编解码后的标准数据包结构。
     */
    export interface GodotEncodedPacket {
        /** 消息协议号。 */
        cmd: number;
        /** 消息语义类型。 */
        type: fl.net.NetMessageType;
        /** 消息序号，`0` 表示非 RPC。 */
        seq: number;
        /** RPC 调用唯一标识。 */
        rpcCallId: number;
        /** 消息体二进制载荷。 */
        payload: Uint8Array;
        /** 业务错误码，可选。 */
        errorCode?: number;
        /** 业务错误消息，可选。 */
        errorMessage?: string | null;
    }
    /**
     * Godot 网络编解码器契约。
     */
    export interface GodotNetworkCodec {
        /**
         * 将请求对象编码为底层传输数据包。
         * @param request 框架内部网络请求对象。
         * @returns 编码后的数据包。
         */
        encode(request: fl.net.adapter.NetRequestObject): GodotEncodedPacket;
        /**
         * 将底层传输数据解码为标准数据包。
         * @param data 网络底层收到的原始数据。
         * @returns 解码后的数据包。
         */
        decode(data: fl.net.NetDataType): GodotEncodedPacket;
        /**
         * 解析数据包消息体为框架可识别的响应对象。
         * @param packet 已完成头部解析的数据包。
         * @returns 业务响应对象或通用字典对象。
         */
        parseBody(packet: GodotEncodedPacket): fl.net.IResponseMessage | Record<string, unknown>;
    }
    /**
     * Godot 网络通道帮助器。
     * 负责把 Godot 项目自定义网络载荷接入框架统一的通道收发流程。
     */
    export class GodotNetworkChannelHelper extends fl.net.adapter.BaseNetworkChannelHelper {
        private readonly codec;
        /**
         * 创建 Godot 网络通道帮助器。
         * @param codec Godot 编解码器，默认使用 JSON 版本。
         */
        constructor(codec?: GodotNetworkCodec);
        get binaryType(): fl.net.NetBinaryType;
        init(channel: fl.net.INetChannel): void;
        prepareConnect(): void;
    }
    /**
     * Godot JSON 网络编解码器。
     * 适合项目侧先以 JSON 包装统一消息头，再逐步替换为宿主原生协议桥接。
     */
    export class GodotJsonNetworkCodec extends JsonNetworkCodecBase<GodotEncodedPacket> implements GodotNetworkCodec {
        constructor();
        protected createPacket(packet: JsonNetworkPacket): GodotEncodedPacket;
    }
}
declare module "adapter/godot/ui/godot-ui-ctrl-helper" {
    import * as fl from "src/fl-framework-core";
    import { GodotUIHandle } from "adapter/godot/ui/godot-ui-ctrl";
    /**
     * Godot UI 打开配置注册表。
     */
    export interface GodotUIShowConfigRegistry {
        /**
         * UI 配置，以 UIID 为 key。
         */
        [uiid: number]: fl.ui.UIShowConfig & {
            /**
             * 自定义 UI 控制器工厂。
             * @param handle 宿主 UI 句柄。
             * @param uiGroup UI 分组。
             * @param userData 打开 UI 时传入的数据。
             * @returns 自定义 UI 控制器实例。
             */
            ctrlFactory?: (handle: GodotUIHandle, uiGroup: fl.ui.IUIGroup, userData: Object) => fl.ui.IUICtrl;
        };
    }
    /**
     * Godot UI 控制器帮助器。
     * 负责 UI 配置查询、宿主实例化与默认父节点挂接。
     */
    export class GodotUICtrlHelper implements fl.ui.IUICtrlHelper {
        private readonly _registry;
        private readonly _instantiate;
        /**
         * 创建 Godot UI 控制器帮助器。
         * @param _registry UI 打开配置注册表。
         * @param _instantiate UI 宿主实例化函数。
         */
        constructor(_registry: GodotUIShowConfigRegistry, _instantiate?: (uiCtrlAsset: Object) => GodotUIHandle);
        instantiateUICtrl(uiCtrlAsset: Object): Object;
        createUICtrl(uiCtrlInstance: Object, uiGroup: fl.ui.IUIGroup, userData: Object, context?: fl.ui.IUICtrlCreateContext): fl.ui.IUICtrl;
        releaseUICtrl(uiCtrlAsset: Object, uiCtrlInstance: Object): void;
        getUICtrlShowConfig(UIID: number): fl.ui.UIShowConfig;
        /**
         * 根据 prefab 路径反查 UIID。
         * @param assetPath prefab 逻辑路径。
         * @returns 匹配到的 UIID，未命中时返回 `0`。
         */
        private findUIIDByAssetPath;
        /**
         * 从用户数据中解析 prefab 逻辑名。
         * @param userData 打开 UI 传入的业务参数。
         * @returns prefab 路径或资产名。
         */
        private resolveAssetName;
    }
}
declare module "adapter/godot/ui/godot-ui-mask-helper" {
    import { ui } from "src/fl-framework-core";
    import { GodotHostColorRectLike, GodotHostControlLike, GodotHostNodeLike, GodotMaskHostBindings } from "adapter/godot/runtime/godot-host-registry";
    /**
     * Ensures a standard Godot mask node exists below a UI root without requiring a `"godot"` import.
     * @param root UI root node.
     * @param nodeName Mask node name.
     * @param hostBindings Optional pure-JS mask host bindings.
     * @returns Existing or newly-created mask node.
     */
    export function ensureGodotMaskNode<TMask extends GodotHostColorRectLike = GodotHostColorRectLike>(root: GodotHostNodeLike, nodeName?: string, hostBindings?: GodotMaskHostBindings): TMask;
    /**
     * Applies standard mask visual and input blocking behavior.
     * @param maskNode Mask control.
     * @param maskPolicy Framework mask policy.
     * @param referenceNode Optional node used for sizing hints.
     * @param hostBindings Optional pure-JS mask host bindings.
     */
    export function applyGodotMaskVisual(maskNode: GodotHostControlLike, maskPolicy?: ui.UIMaskPolicy, referenceNode?: GodotHostControlLike | null, hostBindings?: GodotMaskHostBindings): void;
    /**
     * Binds or clears close-on-mask-tap behavior.
     * @param maskNode Mask control.
     * @param handler Close callback.
     * @param closePolicy Framework close policy.
     * @param maskPolicy Framework mask policy.
     */
    export function bindGodotMaskClose(maskNode: GodotHostControlLike, handler: (() => void) | null, closePolicy?: ui.UIClosePolicy, maskPolicy?: ui.UIMaskPolicy): void;
}
declare module "adapter/godot/ui/godot-ui-close-helper" {
    import { ui } from "src/fl-framework-core";
    /**
     * Godot 输入触发的顶层 UI 关闭来源（支持键盘 ESC、移动端返回键、手柄 B/East 取消键 `ui_cancel`）。
     */
    export type GodotUIInputCloseTrigger = "back" | "escape" | "cancel";
    /**
     * 供宿主层扫描的 Godot UI 显示配置表。
     */
    export type GodotUICloseConfigRegistry = Record<number, Pick<ui.UIShowConfig, "closePolicy"> | undefined>;
    /**
     * Godot 默认商业分层顶层扫描顺序（从最高层到最低层）。
     */
    export const DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER: readonly string[];
    /**
     * 顶层可关闭 Godot UI 命中结果。
     */
    export interface GodotTopmostResponsiveUIResult {
        /** 命中的 UI 分组名。 */
        groupName: string;
        /** 命中的顶层 UI 控制器。 */
        uiCtrl: ui.IUICtrl;
        /** 实际命中的关闭策略。 */
        closePolicy?: ui.UIClosePolicy;
    }
    /**
     * 解析某个 Godot UI 当前实际生效的关闭策略。
     * 优先读取控制器挂载的运行时创建上下文，其次回退到静态配置表。
     * @param uiCtrl 目标 UI 控制器。
     * @param uiConfigRegistry 可选静态配置表。
     * @returns 归一化关闭策略副本。
     */
    export function resolveGodotUIClosePolicy(uiCtrl: ui.IUICtrl, uiConfigRegistry?: GodotUICloseConfigRegistry): ui.UIClosePolicy | undefined;
    /**
     * 按分组扫描顺序查找当前最上层且响应该输入触发源的 Godot UI。
     * @param options 查找参数。
     * @returns 命中结果；未命中时返回 `null`。
     */
    export function findTopmostResponsiveGodotUI(options: {
        uiModule: Pick<ui.IUIModule, "hasUIGroup" | "getUIGroup">;
        groupScanOrder?: readonly string[];
        trigger: GodotUIInputCloseTrigger;
        uiConfigRegistry?: GodotUICloseConfigRegistry;
    }): GodotTopmostResponsiveUIResult | null;
    /**
     * 关闭当前最上层且响应该输入触发源（ESC / 返回键 / 手柄取消键）的 Godot UI。
     * @param options 关闭参数。
     * @returns 是否成功命中并触发关闭。
     */
    export function closeTopmostResponsiveGodotUI(options: {
        uiModule: Pick<ui.IUIModule, "hasUIGroup" | "getUIGroup" | "closeUICtrl">;
        groupScanOrder?: readonly string[];
        trigger: GodotUIInputCloseTrigger;
        uiConfigRegistry?: GodotUICloseConfigRegistry;
        closeUserData?: Object;
    }): boolean;
}
declare module "adapter/godot/storage/godot-storage-backend" {
    import * as fl from "src/fl-framework-core";
    /**
     * Godot 存储桥接 hook 集合。
     */
    export type GodotStorageBackendHooks = fl.storage.HookStorageBackendHooks;
    /**
     * Godot 存储后端参数。
     */
    export interface GodotStorageBackendOptions {
        /** 后端名称，用于错误提示。 */
        name?: string;
    }
    /**
     * 基于项目侧 Godot hook 的键值存储后端。
     */
    export class GodotStorageBackend extends fl.storage.HookStorageBackend {
        constructor(hooks: GodotStorageBackendHooks, options?: GodotStorageBackendOptions);
    }
}
declare module "adapter/godot/audio/godot-audio-backend" {
    import * as fl from "src/fl-framework-core";
    import { GodotResourceLoaderHost } from "adapter/godot/runtime/godot-host-registry";
    /**
     * 纯 JS 层的 Godot `AudioStreamPlayer` 鸭子类型契约（兼容官方 GodotJS 下划线风格与自研类 GodotJS 驼峰风格）。
     */
    export interface GodotAudioStreamPlayerLike {
        /** 节点名称（兼容 `string` 与 `StringName` 对象）。 */
        name?: string | Object;
        /** 音频流资源对象。 */
        stream?: Object | null;
        /** 分贝音量（Godot 默认 `volume_db`，静音底噪 `-80` dB，`0` dB 为单位增益）。 */
        volume_db?: number;
        /** 驼峰风格分贝音量兼容字段。 */
        volumeDb?: number;
        /** 音高倍率（Godot `pitch_scale`）。 */
        pitch_scale?: number;
        /** 驼峰风格音高倍率兼容字段。 */
        pitchScale?: number;
        /** 暂停状态（Godot `stream_paused`）。 */
        stream_paused?: boolean;
        /** 驼峰风格暂停状态兼容字段。 */
        streamPaused?: boolean;
        /** Godot 音频总线名（兼容 `string` 与 `StringName` 对象）。 */
        bus?: string | Object;
        /** 播放结束信号对象（支持 `.connect(cb)` / `.disconnect(cb)`）。 */
        finished?: {
            connect?(callback: any, ...args: any[]): unknown;
            disconnect?(callback: any): unknown;
            is_connected?(callback: any): boolean;
            isConnected?(callback: any): boolean;
        };
        /**
         * 连接 Godot 节点信号（兼容 GDExtension `Object.connect("finished", cb)`）。
         * @param signal 信号名。
         * @param listener 回调函数。
         * @param args 可选标志参数。
         * @returns 连接状态或返回值。
         */
        connect?(signal: any, listener: any, ...args: any[]): unknown;
        /**
         * 断开 Godot 节点信号（兼容 GDExtension `Object.disconnect("finished", cb)`）。
         * @param signal 信号名。
         * @param listener 回调函数。
         * @returns 断开状态或返回值。
         */
        disconnect?(signal: any, listener: any): unknown;
        /**
         * 启动播放。
         * @param fromPosition 起始播放秒数。
         */
        play?(fromPosition?: number): void;
        /** 停止播放。 */
        stop?(): void;
        /**
         * 跳转播放秒数。
         * @param toPosition 目标播放秒数。
         */
        seek?(toPosition: number): void;
        /**
         * 获取当前播放秒数（下划线风格）。
         * @returns 当前播放秒数。
         */
        get_playback_position?(): number;
        /**
         * 获取当前播放秒数（驼峰风格）。
         * @returns 当前播放秒数。
         */
        getPlaybackPosition?(): number;
        /** 销毁节点（下划线风格）。 */
        queue_free?(): void;
        /** 销毁节点（驼峰风格）。 */
        queueFree?(): void;
    }
    /**
     * 纯 JS 层的 Godot 父挂载节点契约。
     */
    export interface GodotAudioParentNodeLike {
        /**
         * 添加子节点（下划线风格）。
         * @param child 子节点对象。
         * @param args 可选宿主扩展参数。
         */
        add_child?(child: any, ...args: any[]): void;
        /**
         * 添加子节点（驼峰风格）。
         * @param child 子节点对象。
         * @param args 可选宿主扩展参数。
         */
        addChild?(child: any, ...args: any[]): void;
        /**
         * 移除子节点（下划线风格）。
         * @param child 子节点对象。
         */
        remove_child?(child: any): void;
        /**
         * 移除子节点（驼峰风格）。
         * @param child 子节点对象。
         */
        removeChild?(child: any): void;
    }
    /**
     * Godot 函数式音频桥接 Hook 类型别名。
     */
    export type GodotAudioBackendHooks<TToken = unknown> = fl.audio.HookAudioBackendHooks<TToken>;
    /**
     * Godot `AudioStreamPlayer` 池化后端构造配置。
     */
    export interface GodotAudioPlayerBackendOptions {
        /**
         * 挂载池化 `AudioStreamPlayer` 节点的宿主父节点（可选）。
         */
        hostRoot?: GodotAudioParentNodeLike;
        /**
         * 创建 `AudioStreamPlayer` 节点的工厂函数；未传时通过 `resolveGodotAudioPlayerFactory` 从宿主注册表解析。
         */
        createPlayer?: (nodeName: string) => GodotAudioStreamPlayerLike;
        /**
         * 可选 `AudioStreamPlayer` 构造函数。
         */
        AudioStreamPlayer?: new () => GodotAudioStreamPlayerLike;
        /**
         * 当 `params.clip` 未由 `FLAssetModule` 预加载提供时，用于按 `assetKey` 同步加载音频流的 `ResourceLoader`。
         */
        resourceLoader?: GodotResourceLoaderHost | null;
        /**
         * 空闲池最大缓存 `AudioStreamPlayer` 数量，默认 `16`。
         */
        maxIdlePlayers?: number;
        /**
         * 通道名到 Godot `AudioServer` 总线名的可选映射函数。
         */
        resolveBusName?: (channel: fl.audio.AudioChannelName) => string | undefined;
        /**
         * 线性音量 `[0, 1]` 转分贝（dB）的自定义转换函数（默认 `<= 0.0001` 映射为 `-80` dB，其余为 `20 * log10(volume)`）。
         */
        linearToDb?: (linearVolume: number) => number;
    }
    /**
     * 将 `[0, 1]` 线性音量转换为 Godot `volume_db` 分贝值。
     * @param linear 线性音量 `[0, 1]`。
     * @returns 对应的分贝值 `[-80, 0]`。
     */
    export function godotLinearToDb(linear: number): number;
    /**
     * 纯 JS 注入式 Godot 音频后端（零顶层 `import "godot"`，兼容官方 GodotJS 与自研类 GodotJS 运行时）。
     * 既支持直接传入自定义函数 `hooks`，也支持基于 `AudioStreamPlayer` 自动池化复用。
     */
    export class GodotAudioBackend implements fl.audio.IAudioBackend {
        /**
         * 后端诊断名称。
         */
        readonly name = "GodotAudioBackend";
        private readonly _hookDelegate;
        private readonly _options;
        private readonly _idlePlayers;
        private readonly _activeVoices;
        private _createdCounter;
        constructor(optionsOrHooks?: GodotAudioPlayerBackendOptions | GodotAudioBackendHooks);
        /**
         * 当前空闲池中的 `AudioStreamPlayer` 节点数。
         * @returns 空闲播放器数量。
         */
        get idlePlayerCount(): number;
        /**
         * 启动音频播放。
         * @param params 播放参数。
         * @returns 内部播放令牌。
         */
        play(params: fl.audio.AudioBackendPlayParams): unknown;
        /**
         * 停止指定音频实例并回收到播放器池。
         * @param playId 播放编号。
         * @param token 播放令牌。
         */
        stop(playId: number, token?: unknown): void;
        /**
         * 暂停指定音频实例。
         * @param playId 播放编号。
         * @param token 播放令牌。
         */
        pause(playId: number, token?: unknown): void;
        /**
         * 恢复指定音频实例。
         * @param playId 播放编号。
         * @param token 播放令牌。
         */
        resume(playId: number, token?: unknown): void;
        /**
         * 更新指定音频实例音量 `[0, 1]`（自动转换为分贝 `volume_db`）。
         * @param playId 播放编号。
         * @param volume 线性音量 `[0, 1]`。
         * @param token 播放令牌。
         */
        setVolume(playId: number, volume: number, token?: unknown): void;
        /**
         * 更新指定音频实例音高倍率。
         * @param playId 播放编号。
         * @param pitch 音高倍率。
         * @param token 播放令牌。
         */
        setPitch(playId: number, pitch: number, token?: unknown): void;
        /**
         * 跳转到指定播放进度秒数。
         * @param playId 播放编号。
         * @param timeSeconds 目标秒数。
         * @param token 播放令牌。
         */
        seek(playId: number, timeSeconds: number, token?: unknown): void;
        /**
         * 获取当前播放位置秒数。
         * @param playId 播放编号。
         * @param token 播放令牌。
         * @returns 当前播放秒数。
         */
        getPosition(playId: number, token?: unknown): number;
        /**
         * 销毁后端并释放全部池化 `AudioStreamPlayer` 节点。
         */
        destroy(): void;
        private resolveStream;
        private acquirePlayer;
        private releaseVoice;
        private destroyPlayerNode;
        private applyVolumeDb;
        private applyPitch;
        private applyPaused;
    }
}
declare module "adapter/godot/ui/godot-virtual-list-adapter" {
    import { VirtualListController, VirtualListDataSource, VirtualListRenderFrame, VirtualListViewport } from "src/ui/virtual-list";
    /**
     * Godot 虚拟列表宿主桥接，项目侧通常用 ScrollContainer 加行节点复用实现。
     */
    export interface GodotVirtualListBridge<T> {
        /** 写入框架计算出的可见帧。 */
        /**
         * 写入框架计算出的可见帧。
         * @param frame 本帧需要在 Godot 侧复用渲染的列表帧。
         */
        setVirtualList?(frame: VirtualListRenderFrame<T>): void;
        /** 读取当前滚动偏移。 */
        /**
         * 读取当前滚动偏移。
         * @returns 当前 ScrollContainer 的滚动偏移。
         */
        getScrollOffset?(): number;
        /** 读取当前可视区域尺寸。 */
        /**
         * 读取当前可视区域尺寸。
         * @returns 当前虚拟列表可视区域高度或宽度。
         */
        getViewportSize?(): number;
    }
    /**
     * Godot 虚拟列表绑定结果。
     */
    export interface GodotVirtualListBinding<T> {
        /** 跨引擎虚拟列表控制器。 */
        readonly controller: VirtualListController<T>;
        /** 更新数据源。 */
        /**
         * 更新数据源。
         * @param source 新的虚拟列表数据源。
         */
        setDataSource(source: VirtualListDataSource<T>): void;
        /** 按指定视口渲染一帧。 */
        /**
         * 按指定视口渲染一帧。
         * @param viewport 当前 Godot 列表视口状态。
         * @returns 本帧可见数据帧。
         */
        render(viewport: Omit<VirtualListViewport, "itemCount">): VirtualListRenderFrame<T>;
        /** 从 Godot 宿主读取滚动状态并渲染一帧。 */
        /**
         * 从 Godot 宿主读取滚动状态并渲染一帧。
         * @param defaultViewport 除滚动偏移和可视尺寸之外的默认视口参数。
         * @returns 本帧可见数据帧。
         */
        renderFromBridge(defaultViewport: Omit<VirtualListViewport, "itemCount" | "scrollOffset" | "viewportSize">): VirtualListRenderFrame<T>;
    }
    export function bindGodotVirtualList<T>(bridge: GodotVirtualListBridge<T>, source: VirtualListDataSource<T>): GodotVirtualListBinding<T>;
}
declare module "adapter/godot/index" {
    import { asset, audio, entity, Entity, http, net, objectPool, storage, timer, ui } from "src/fl-framework-core";
    import { LogicalAssetAddressResolver } from "adapter/common/asset-address-resolver";
    import { GodotAssetAddressResolver, GodotAssetBridge, GodotAssetBridgeHooks, GodotAssetHelperOptions, GodotNodeAssetBindingOptions, DefaultGodotAssetAddressResolverOptions, GodotMissingAssetBridgeContext, GodotMissingAssetBridgeMessageFactory, GodotResolvedAssetAddress } from "adapter/godot/asset/godot-asset-helper";
    import { GodotAssetReleaseBackendOptions, GodotAssetReleaseBridge, GodotAssetReleaseBridgeHooks } from "adapter/godot/asset/godot-asset-release-backend";
    import type { GodotResourceLoaderAssetBridgeOptions, GodotResourceLoaderBundleResolver, GodotResourceLoaderRemoteLoader, GodotResourceTypeHintResolver } from "adapter/godot/asset/godot-resource-loader-asset-bridge";
    import { bindGodotFrameworkAdapters, bootstrapGodotFramework, GodotFrameworkAdapterOptions, GodotFrameworkBootstrapOptions, GodotEntityGroupBootstrapOptions, GodotFrameworkContext } from "adapter/godot/bootstrap/godot-framework-bootstrap";
    import { GodotEntityHandle } from "adapter/godot/entity/godot-entity";
    import { GodotEntityPrefabConfig, GodotEntityPrefabRegistry } from "adapter/godot/entity/godot-entity-helper";
    import { createGodotNetworkChannel } from "adapter/godot/network/godot-network-bootstrap";
    import { GodotEncodedPacket, GodotNetworkCodec } from "adapter/godot/network/godot-network-channel-helper";
    import { GodotUIHandle } from "adapter/godot/ui/godot-ui-ctrl";
    import { GodotUIShowConfigRegistry } from "adapter/godot/ui/godot-ui-ctrl-helper";
    import { GodotUIGroupHelperOptions } from "adapter/godot/ui/godot-ui-group-helper";
    import { applyGodotMaskVisual, bindGodotMaskClose, ensureGodotMaskNode } from "adapter/godot/ui/godot-ui-mask-helper";
    import { closeTopmostResponsiveGodotUI, DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER, findTopmostResponsiveGodotUI, GodotTopmostResponsiveUIResult, GodotUICloseConfigRegistry, GodotUIInputCloseTrigger, resolveGodotUIClosePolicy } from "adapter/godot/ui/godot-ui-close-helper";
    import { GodotStorageBackendHooks, GodotStorageBackendOptions } from "adapter/godot/storage/godot-storage-backend";
    import type { GodotAudioBackendHooks, GodotAudioParentNodeLike, GodotAudioPlayerBackendOptions, GodotAudioStreamPlayerLike } from "adapter/godot/audio/godot-audio-backend";
    import { configureGodotHostBindings, getGodotHostBindings, GodotHostBindings, GodotHostColorRectLike, GodotHostControlLike, GodotHostNodeLike, GodotHostPackedSceneLike, GodotMaskHostBindings, GodotResourceLoaderHost } from "adapter/godot/runtime/godot-host-registry";
    import type { GodotNativeNodeHandleOptions } from "adapter/godot/runtime/godot-native-node-handle";
    /**
     * Godot 适配器函数门面。
     * 汇总宿主桥接装配、UI 遮罩与顶层返回键关闭助手等可直接调用的桥接函数。
     */
    export const godotAdapter: {
        bindGodotFrameworkAdapters: typeof bindGodotFrameworkAdapters;
        bootstrapGodotFramework: typeof bootstrapGodotFramework;
        createGodotNetworkChannel: typeof createGodotNetworkChannel;
        configureGodotHostBindings: typeof configureGodotHostBindings;
        getGodotHostBindings: typeof getGodotHostBindings;
        ensureGodotMaskNode: typeof ensureGodotMaskNode;
        applyGodotMaskVisual: typeof applyGodotMaskVisual;
        bindGodotMaskClose: typeof bindGodotMaskClose;
        resolveGodotUIClosePolicy: typeof resolveGodotUIClosePolicy;
        findTopmostResponsiveGodotUI: typeof findTopmostResponsiveGodotUI;
        closeTopmostResponsiveGodotUI: typeof closeTopmostResponsiveGodotUI;
    };
    export { LogicalAssetAddressResolver, DEFAULT_GODOT_UI_CLOSE_SCAN_ORDER };
    export type { GodotResolvedAssetAddress, GodotAssetAddressResolver, GodotAssetBridge, GodotAssetBridgeHooks, GodotNodeAssetBindingOptions, GodotMissingAssetBridgeContext, GodotMissingAssetBridgeMessageFactory, GodotAssetHelperOptions, DefaultGodotAssetAddressResolverOptions, GodotAssetReleaseBridge, GodotAssetReleaseBridgeHooks, GodotAssetReleaseBackendOptions, GodotResourceLoaderAssetBridgeOptions, GodotResourceLoaderBundleResolver, GodotResourceLoaderRemoteLoader, GodotResourceTypeHintResolver, GodotFrameworkAdapterOptions, GodotFrameworkBootstrapOptions, GodotEntityGroupBootstrapOptions, GodotFrameworkContext, GodotHostBindings, GodotHostNodeLike, GodotHostControlLike, GodotHostColorRectLike, GodotHostPackedSceneLike, GodotMaskHostBindings, GodotResourceLoaderHost, GodotNativeNodeHandleOptions, GodotEntityHandle, GodotEntityPrefabConfig, GodotEntityPrefabRegistry, GodotEncodedPacket, GodotNetworkCodec, GodotUIHandle, GodotUIShowConfigRegistry, GodotUIGroupHelperOptions, GodotUIInputCloseTrigger, GodotUICloseConfigRegistry, GodotTopmostResponsiveUIResult, GodotStorageBackendHooks, GodotStorageBackendOptions, GodotAudioBackendHooks, GodotAudioParentNodeLike, GodotAudioPlayerBackendOptions, GodotAudioStreamPlayerLike };
    export { asset, audio, objectPool, ui, entity, Entity, net, http, storage, timer };
    export * from "adapter/godot/bootstrap/godot-framework-bootstrap";
    export * from "adapter/godot/asset/godot-asset-helper";
    export * from "adapter/godot/asset/godot-asset-release-backend";
    export * from "adapter/godot/asset/godot-resource-loader-asset-bridge";
    export * from "adapter/godot/runtime/godot-host-registry";
    export * from "adapter/godot/runtime/godot-native-node-handle";
    export * from "adapter/godot/ui/godot-ui-ctrl";
    export * from "adapter/godot/ui/godot-ui-ctrl-helper";
    export * from "adapter/godot/ui/godot-ui-group-helper";
    export * from "adapter/godot/ui/godot-ui-mask-helper";
    export * from "adapter/godot/ui/godot-ui-close-helper";
    export * from "adapter/godot/ui/godot-virtual-list-adapter";
    export * from "adapter/godot/entity/godot-entity";
    export * from "adapter/godot/entity/godot-entity-helper";
    export * from "adapter/godot/entity/godot-entity-group-helper";
    export * from "adapter/godot/network/godot-network-channel-helper";
    export * from "adapter/godot/network/godot-network-bootstrap";
    export * from "adapter/godot/storage/godot-storage-backend";
    export * from "adapter/godot/audio/godot-audio-backend";
    export * from "adapter/common/asset-address-resolver";
}
declare module "src/entries/fl-framework.godot" {
    export * from "src/fl-framework-core";
    export * from "adapter/godot/index";
}
declare module "src/entries/subpaths/fl-framework.datatable" {
    export * as datatable from "src/datatable/index";
    export * from "src/datatable/index";
}
declare module "src/entries/subpaths/fl-framework.profiler" {
    import { RuntimeProfilerModule } from "src/diagnostics/runtime-profiler-module";
    /**
     * 按需获取或安装 `RuntimeProfilerModule` 单例。
     * 可直接传入 `bootstrapCocosFramework({ profilerModule: installRuntimeProfiler })` 或 `bootstrapGodotFramework({ profilerModule: installRuntimeProfiler })`。
     * @returns `RuntimeProfilerModule` 实例。
     */
    export function installRuntimeProfiler(): RuntimeProfilerModule;
    /**
     * 启用或关闭全局默认 RuntimeProfiler 启动挂载钩子。
     * 开启后，`bootstrapCocosFramework` 与 `bootstrapGodotFramework` 在未显式传 `profilerModule: null` 时会自动挂载 `RuntimeProfilerModule`。
     * @param enabled 是否启用，默认 `true`。
     */
    export function enableRuntimeProfilerBootstrap(enabled?: boolean): void;
    export * from "src/diagnostics/runtime-command-registry";
    export * from "src/diagnostics/runtime-profiler-module";
    export * from "src/diagnostics/runtime-profiler-inspector-view";
    export * from "src/diagnostics/runtime-profiler-default-sinks";
    export * from "src/diagnostics/runtime-profiler-types";
}
declare module "src/mvvm/i-mvvm-type" {
    export { observable, action, computed, makeObservable, autorun, IReactionDisposer, runInAction, isObservable, ObservableMap, ObservableSet, reaction, observe, Lambda, isComputed, isAction, toJS, } from 'src/mvvm/mobx/mobx';
    /**
     * 类型工具：获取数组元素类型
     * @template T 数组类型
     */
    export type ArrayElementType<T> = T extends (infer U)[] ? U : never;
    /**
     * mvvmconfig接口。
     */
    export interface MVVMConfig<M extends object, T extends keyof M> {
        /**
* 浅层模式。
*/
        shallow?: boolean;
        /**
* 批量更新。
*/
        batchUpdates?: boolean;
        /**
* 监听数组元素。
*/
        observeArrayElements?: boolean;
        /**
* 优化属性跟踪。
*/
        optimizePropertyTracking?: boolean;
        /**
* 启用智能提示。
*/
        enableIntelliSense?: boolean;
        /**
* 挑选属性列表。
*/
        pickProperties?: (model: M) => Partial<M>;
        /**
* 过滤属性。
*/
        filterProperty?: (key: keyof M, value: M[keyof M]) => boolean;
        /**
* 调试模式。
*/
        debugMode?: boolean;
        /**
* 调试深度。
*/
        debugDepth?: number;
        /**
* raw值caching。
*/
        rawValueCaching?: boolean;
        /**
* 启用update类型check。
*/
        enableUpdateTypeCheck?: boolean;
    }
    /**
     * mvvminstance接口。
     */
    export interface MVVMInstance<M extends object, T extends keyof M> {
        /**
* 跟踪模型。
*/
        trackedModel: Partial<M>;
        /**
* 订阅操作。
* @param property property。
* @param callback 回调函数。
* @param context context。
* @param options options。
* @returns 结果对象。
*/
        subscribe<K extends T>(property: K, callback: (newValue: M[K], oldValue: M[K]) => void, context?: any, options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: M[K], oldValue: M[K]) => boolean;
        }): () => void;
        /**
* 订阅数组element。
* @param arrayKey 数组数据key。
* @param index index。
* @param callback 回调函数。
* @param context context。
* @param options options。
* @returns 结果对象。
*/
        subscribeArrayElement<K extends T, V extends ArrayElementType<M[K]>>(arrayKey: K, index: number, callback: (newValue: V, oldValue: V) => void, context?: any, options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        }): () => void;
        /**
* 订阅computed。
* @param computedFn computedfn。
* @param callback 回调函数。
* @param context context。
* @param options options。
* @returns 结果对象。
*/
        subscribeComputed<V>(computedFn: () => V, callback: (newValue: V, oldValue: V) => void, context?: any, options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        }): () => void;
        /**
* 更新模型。
* @param updates updates。
*/
        updateModel(updates: Partial<Pick<M, T>>): void;
        /**
* 更新属性。
* @param property property。
* @param value 文本值。
*/
        updateProperty<K extends T>(property: K, value: M[K]): void;
        /**
* 执行toraw。
* @param value 文本值。
* @returns 结果对象。
*/
        toRaw<V>(value: V): V;
        /**
* 执行torawshallow。
* @param value 文本值。
* @returns 结果对象。
*/
        toRawShallow<V>(value: V): V;
        /**
* 获取raw值。
* @param property property。
* @returns 结果对象。
*/
        getRawValue<K extends T>(property: K): M[K];
        /**
* 获取raw值shallow。
* @param property property。
* @returns 结果对象。
*/
        getRawValueShallow<K extends T>(property: K): M[K];
        /**
* 获取raw模型。
* @returns 结果对象。
*/
        getRawModel(): M;
        /**
* 获取raw模型shallow。
* @returns 结果对象。
*/
        getRawModelShallow(): M;
        /**
* 执行unsubscribebycontext。
* @param context context。
*/
        unSubscribeByContext(context: any): void;
        /**
* 执行unsubscribeby属性。
* @param property property。
*/
        unSubscribeByProperty<K extends T>(property: K): void;
        /**
* 执行unsubscribebycontextand属性。
* @param context context。
* @param property property。
*/
        unSubscribeByContextAndProperty(context: any, property: T): void;
        /**
* 执行unsubscribeall。
*/
        unSubscribeAll(): void;
        /**
* 销毁操作。
*/
        destroy(): void;
        /**
* 执行log模型。
*/
        logModel(): void;
        /**
* 执行integratedevtools。
*/
        integrateDevTools(): void;
    }
}
declare module "src/mvvm/mvvm" {
    import { MVVMConfig, MVVMInstance, ArrayElementType } from "src/mvvm/i-mvvm-type";
    import { ObservableMap, ObservableSet } from 'src/mvvm/mobx/mobx';
    /**
     * MVVM 核心类
     * @template M 模型类型
     * @template T 被追踪的属性集合
     */
    export class MVVM<M extends object, T extends keyof M = keyof M> implements MVVMInstance<M, T> {
        private config;
        private _trackedModel;
        private readonly _trackedKeySet;
        private readonly _applySingleSync;
        private readonly _applyModelSync;
        private readonly _flushPendingBatchAction;
        private readonly _boundFlushBatchTimer;
        private _disposers;
        private _batchQueue;
        private _pendingModelUpdates;
        private _batchTimeout;
        private _contextSubscriptions;
        private _propertySubscriptions;
        private _arrayElementObservers;
        private _valueCache;
        private _computedIdCounter;
        /**
         * 记录订阅与上下文/属性索引的映射关系。
         * @param key 订阅键。
         * @param disposer 订阅释放函数。
         * @param context 可选上下文。
         */
        private _trackSubscription;
        /**
         * 释放单个订阅并清理对应索引。
         * @param disposer 订阅释放函数。
         * @param key 订阅键。
         * @param context 可选上下文。
         */
        private _disposeSubscription;
        /**
         * 创建一个 MVVM 实例
         * @param model 数据模型
         * @param config 配置选项
         */
        constructor(model: M, config?: MVVMConfig<M, T>);
        /**
         * 获取追踪模型实例
         */
        get trackedModel(): Partial<M>;
        /**
         * 创建追踪模型
         * @private
         * @param model 原始模型
         * @returns 追踪模型
         */
        private _createTrackedModel;
        /**
         * 使模型对象可观察
         * @private
         * @template T 对象类型
         * @param obj 要观察的对象
         * @returns 可观察对象
         */
        private _makeObservable;
        /**
         * 自动观察数组元素
         * @private
         */
        private _autoObserveArrayElements;
        /**
         * 观察数组元素
         * @private
         * @param arrayKey 数组属性名
         * @param array 数组实例
         */
        private _observeArrayElements;
        /**
         * 观察单个数组元素
         * @private
         * @param arrayKey 数组属性名
         * @param index 元素索引
         * @param item 元素值
        */
        private _observeArrayElement;
        /**
         * 清理数组元素的观察器
         * @private
         * @param arrayKey
         * @param index
         */
        private _cleanupArrayElementObserver;
        /**
         * 更新模型数据（只允许更新被追踪的属性）
         * @param updates 要更新的属性（只包含被追踪的属性）
        */
        updateModel(updates: Partial<Pick<M, T>>): void;
        /**
         * 更新单个模型属性（高效方式）
         * @template K 属性类型
         * @param property 要更新的属性名
         * @param value 新的属性值
         */
        updateProperty<K extends T>(property: K, value: M[K]): void;
        /**
         * 检查单个更新属性是否有效
         * @private
         * @template K 属性类型
         * @param property 属性名
         * @param value 属性值
         */
        private _checkSingleProperty;
        /**
         * 检查更新属性是否有效
         * @private
         * @param updates 要更新的属性
         */
        private _checkUpdateProperties;
        private _scheduleBatchFlush;
        /**
         * 批量更新处理
         * @private
         * @param updateFn 更新函数
         * @param key 更新键值
         */
        private _batchUpdate;
        /**
         * 将响应式值转换为原始值（深度转换）
         * @template V 值类型
         * @param value 响应式值
         * @returns 原始值
         */
        toRaw<V>(value: V): V;
        /**
         * 将响应式值转换为原始值（浅转换）
         * @template V 值类型
         * @param value 响应式值
         * @returns 原始值（仅转换第一层）
         */
        toRawShallow<V>(value: V): V;
        /**
         * 获取属性的原始值（深度转换）
         * @template K 属性类型
         * @param property 属性名
         * @returns 属性的原始值
         */
        getRawValue<K extends T>(property: K): M[K];
        /**
         * 获取属性的原始值（浅转换）
         * @template K 属性类型
         * @param property 属性名
         * @returns 属性的原始值（仅转换第一层）
         */
        getRawValueShallow<K extends T>(property: K): M[K];
        /**
         * 获取整个模型的原始值（深度转换）
         * @returns 模型的原始值
         */
        getRawModel(): M;
        /**
         * 获取整个模型的原始值（浅转换）
         * @returns 模型的原始值（仅转换第一层）
         */
        getRawModelShallow(): M;
        /**
         * 订阅模型数据属性变化
         * @param property 要订阅的属性
         * @param callback 变化回调
         * @param context 上下文对象（用于分组订阅）
         * @param options 订阅选项
         * @returns 取消订阅函数
         */
        subscribe<K extends T>(property: K, callback: (newValue: M[K], oldValue: M[K]) => void, context?: any, options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: M[K], oldValue: M[K]) => boolean;
        }): () => void;
        /**
         * 智能提示检查（开发环境）
         * @private
         * @param property 属性名
         */
        private _intelliSenseCheck;
        /**
         * 订阅数组元素变化
         * @param arrayKey 数组属性名
         * @param index 元素索引
         * @param callback 变化回调
         * @param context 上下文对象（用于分组订阅）
         * @param options 订阅选项
         * @returns 取消订阅函数
         */
        subscribeArrayElement<K extends T, V extends ArrayElementType<M[K]>>(arrayKey: K, index: number, callback: (newValue: V, oldValue: V) => void, context?: any, options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        }): () => void;
        /**
         * 订阅计算属性
         * @param computedFn 计算函数
         * @param callback 变化回调
         * @param context 上下文对象（用于分组订阅）
         * @param options 订阅选项
         * @returns 取消订阅函数
         */
        subscribeComputed<V>(computedFn: () => V, callback: (newValue: V, oldValue: V) => void, context?: any, options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        }): () => void;
        /**
         * 取消特定上下文的所有订阅
         * @param context 上下文对象
         */
        unSubscribeByContext(context: any): void;
        /**
         * 取消特定属性的所有订阅
         * @template K 属性类型
         * @param property 属性名
         */
        unSubscribeByProperty<K extends T>(property: K): void;
        /**
         * 取消特定上下文和属性的订阅
         * @param context 上下文对象
         * @param property 属性名
         */
        unSubscribeByContextAndProperty(context: any, property: T): void;
        /**
         * 取消所有订阅
         */
        unSubscribeAll(): void;
        /**
         * 销毁 MVVM 实例，清理所有资源
         */
        destroy(): void;
        /**
         * 调试日志方法
         * @private
         * @param value 要记录的值
         * @param depth 递归深度
         * @returns 调试友好的值
         */
        private _debugLog;
        /**
         * 输出模型状态到控制台
         */
        logModel(): void;
        /**
         * 集成浏览器开发者工具
         */
        integrateDevTools(): void;
    }
    /**
     * 创建优化的 MVVM 实例
     * @template M 模型类型
     * @template T 被追踪的属性集合
     * @param model 数据模型
     * @param config 配置选项
     * @returns MVVM 实例
     */
    export function createMVVM<M extends object, T extends keyof M = keyof M>(model: M, config?: MVVMConfig<M, T>): MVVMInstance<M, T>;
    /**
     * 类型守卫：检查是否为 MVVM 实例
     * @param obj 任意对象
     * @returns 是否为 MVVM 实例
     */
    export function isMVVM(obj: any): obj is MVVM<any>;
    /**
     * 类型守卫：检查是否为可观察对象
     * @param obj 任意对象
     * @returns 是否为可观察对象
     */
    export function isObservableObject(obj: any): boolean;
    /**
     * 创建高性能的可观察数组
     * @template T 数组元素类型
     * @param initial 初始数组
     * @returns 可观察数组
     */
    export function observableArray<T>(initial?: T[]): T[];
    /**
     * 创建高性能的可观察 Map
     * @template K 键类型
     * @template V 值类型
     * @param initial 初始 Map
     * @returns 可观察 Map
     */
    export function observableMap<K, V>(initial?: Map<K, V> | [K, V][]): ObservableMap<K, V>;
    /**
     * 创建高性能的可观察 Set
     * @template T 集合元素类型
     * @param initial 初始 Set
     * @returns 可观察 Set
     */
    export function observableSet<T>(initial?: Set<T> | T[]): ObservableSet<T>;
}
declare module "src/mvvm/i-mvvm-config" {
    /**
     * mvvmconfig接口。
     */
    export interface IMVVMConfig {
        /**
* 浅层模式。
*/
        shallow?: boolean;
        /**
* 批量更新。
*/
        batchUpdates?: boolean;
        /**
* 监听数组元素。
*/
        observeArrayElements?: boolean;
    }
}
declare module "src/mvvm/mvvm-data-base" {
    import { MVVMInstance } from "src/mvvm/i-mvvm-type";
    type MVVMDataBaseMethodKeys = "pickProperties" | "ensureMVVM" | "subscribe" | "set" | "patch" | "updateProperty" | "updateModel" | "toRaw" | "unSubscribeByContext" | "unSubscribeByContextAndProperty" | "destroy";
    export type MVVMDataFields<TSelf> = Omit<TSelf, MVVMDataBaseMethodKeys>;
    /**
     * `MVVMDataBase` 构造与响应式行为选项。
     */
    export interface MVVMDataBaseOptions {
        /**
         * 是否开启异步批量合并更新（默认 `true`；设为 `false` 时在当前调用栈同步执行 `runInAction` 立即通知视图，适合 60Hz 主循环与纯逻辑单测）。
         */
        batchUpdates?: boolean;
        /**
         * 是否仅对顶层属性做浅层追踪（默认 `false`）。
         */
        shallow?: boolean;
        /**
         * 是否自动深度追踪数组元素变更（默认 `false`）。
         */
        observeArrayElements?: boolean;
    }
    /**
     * `MVVMDataBase.subscribe` 订阅选项。
     */
    export interface MVVMDataSubscribeOptions<TValue> {
        /** 是否在订阅时立即触发一次回调。 */
        fireImmediately?: boolean;
        /** 节流毫秒数。 */
        throttle?: number;
        /** 自定义相等比较器。 */
        compare?: (newValue: TValue, oldValue: TValue) => boolean;
    }
    export abstract class MVVMDataBase {
        protected _mvvm: MVVMInstance<any, any> | null;
        private readonly _mvvmOptions;
        /**
         * pick数据model属性
         * @param model 模型实例
         */
        protected abstract pickProperties(model: this): Record<string, unknown>;
        /**
         * 创建响应式数据模型基类实例。
         * @param options 可选响应式配置（例如 `{ batchUpdates: false }` 开启同帧同步通知）。
         */
        constructor(options?: MVVMDataBaseOptions);
        /**
         * 获取或惰性初始化内部 MVVM 实例（确保子类属性已完成赋值，且绑定当前实例上下文）。
         */
        protected ensureMVVM(): MVVMInstance<any, any>;
        /**
         * 订阅属性变化
         * @param property 属性名
         * @param callback 回调函数
         * @param context 上下文
         * @param options 选项
         * @returns 取消订阅函数
         */
        subscribe<K extends keyof MVVMDataFields<this> & string>(property: K, callback: (newValue: MVVMDataFields<this>[K], oldValue: MVVMDataFields<this>[K]) => void, context?: any, options?: MVVMDataSubscribeOptions<MVVMDataFields<this>[K]>): () => void;
        /**
         * 取消特定上下文的所有订阅
         * @param context 上下文对象
         */
        unSubscribeByContext(context: any): void;
        /**
         * 取消特定上下文和属性的订阅
         * @param property 属性名
         * @param context 上下文对象
         */
        unSubscribeByContextAndProperty<K extends keyof MVVMDataFields<this> & string>(property: K, context: any): void;
        /**
         * 同时更新当前实例自身字段与内部响应式追踪模型（确保业务层直接读取 `store.xxx` 与视图订阅保持严格一致）。
         * @param updates 待合并的字段子集。
         */
        patch(updates: Partial<MVVMDataFields<this>>): void;
        /**
         * 同时更新当前实例单个字段与内部响应式追踪属性。
         * @param property 要更新的属性名。
         * @param value 新的属性值。
         */
        set<K extends keyof MVVMDataFields<this> & string>(property: K, value: MVVMDataFields<this>[K]): void;
        /**
         * 更新模型
         * @param updates 模型更新对象
         */
        updateModel(updates: Partial<MVVMDataFields<this>>): void;
        /**
         * 更新单个模型属性（高效方式）
         * @template K 属性类型
         * @param property 要更新的属性名
         * @param value 新的属性值
         */
        updateProperty<K extends keyof MVVMDataFields<this> & string>(property: K, value: MVVMDataFields<this>[K]): void;
        /**
         * 将响应式值转换为原始值（深度转换）
         * @template V 值类型
         * @param value 响应式值
         * @returns 原始值
         */
        toRaw<V>(value: V): V;
        /**
         * 销毁当前数据模型绑定的全部响应式订阅与缓存。
         */
        destroy(): void;
    }
}
declare module "src/mvvm/mvvm-view-binder" {
    import { DisposableEntry } from "src/util/disposable-group";
    import { MVVMDataBase, MVVMDataFields, MVVMDataSubscribeOptions } from "src/mvvm/mvvm-data-base";
    /**
     * 具备文本属性的目标控件契约（兼容 Cocos `Label.string`、Godot `Label.text`/`Button.text` 与 Unity `TMP_Text.text`）。
     */
    export interface MVVMTextTargetLike {
        /** 通用文本字段（Godot / Unity / Web）。 */
        text?: string;
        /** Cocos `Label` / `RichText` 文本字段。 */
        string?: string;
    }
    /**
     * 具备显隐属性的目标节点契约（兼容 Godot `CanvasItem.visible` 与 Cocos `Node.active`）。
     */
    export interface MVVMVisibleTargetLike {
        /** Godot / 通用可见性字段。 */
        visible?: boolean;
        /** Cocos 节点激活字段。 */
        active?: boolean;
    }
    /**
     * 具备禁用或可交互属性的目标按钮契约（兼容 Godot `BaseButton.disabled` 与 Cocos/Unity `Button.interactable`）。
     */
    export interface MVVMDisabledTargetLike {
        /** 禁用态字段（`true` 表示禁用）。 */
        disabled?: boolean;
        /** 可交互态字段（`false` 表示禁用）。 */
        interactable?: boolean;
    }
    /**
     * 跨引擎声明式 UI <-> `MVVMDataBase` 绑定器。
     * 统一收集属性监听、格式化映射以及附加的事件/定时器释放句柄，在界面关闭（`onClose`）或热重载时一键安全清理。
     */
    export class MVVMViewBinder {
        private readonly _context;
        private readonly _disposables;
        private readonly _models;
        /**
         * 创建声明式视图绑定器。
         * @param context 可选绑定上下文标识对象（默认自动创建独立上下文令牌）。
         */
        constructor(context?: object);
        /**
         * 当前已托管的绑定与释放条目总数。
         */
        get count(): number;
        /**
         * 附加任意外部可释放句柄（如 `eventModule.subscribe(...)` 或 `timerModule.every(...)`），随本绑定器一并释放。
         * @param entry 可释放条目。
         * @returns 原样返回传入的 `entry`。
         */
        add<T extends DisposableEntry>(entry: T): T;
        /**
         * 监听 `MVVMDataBase` 指定字段并在变化时触发回调。
         * @param model 数据模型实例。
         * @param property 字段名。
         * @param callback 变化回调。
         * @param optionsOrFireImmediately 布尔值（控制 `fireImmediately`，默认 `true`）或完整订阅选项。
         * @returns 单条解绑函数。
         */
        watch<M extends MVVMDataBase, K extends keyof MVVMDataFields<M> & string>(model: M, property: K, callback: (value: MVVMDataFields<M>[K], oldValue: MVVMDataFields<M>[K]) => void, optionsOrFireImmediately?: boolean | MVVMDataSubscribeOptions<MVVMDataFields<M>[K]>): () => void;
        /**
         * 将模型字段单向绑定到文本控件（自动识别 `target.text` 或 Cocos `target.string`）或自定义赋值函数。
         * @param target 文本控件或 `(text: string) => void` 回调。
         * @param model 数据模型实例。
         * @param property 字段名。
         * @param formatter 可选纯视图层文本格式化函数。
         * @returns 单条解绑函数。
         */
        bindText<M extends MVVMDataBase, K extends keyof MVVMDataFields<M> & string>(target: MVVMTextTargetLike | ((text: string) => void), model: M, property: K, formatter?: (value: MVVMDataFields<M>[K]) => string): () => void;
        /**
         * 将模型字段单向绑定到节点显隐状态（自动识别 `target.visible` 或 Cocos `target.active`）或自定义赋值函数。
         * @param target 节点对象或 `(visible: boolean) => void` 回调。
         * @param model 数据模型实例。
         * @param property 字段名。
         * @param predicate 可选布尔转换谓词（默认 `Boolean(value)`）。
         * @returns 单条解绑函数。
         */
        bindVisible<M extends MVVMDataBase, K extends keyof MVVMDataFields<M> & string>(target: MVVMVisibleTargetLike | ((visible: boolean) => void), model: M, property: K, predicate?: (value: MVVMDataFields<M>[K]) => boolean): () => void;
        /**
         * 将模型字段单向绑定到按钮禁用状态（自动识别 Godot `target.disabled` 与 Cocos/Unity `target.interactable`）。
         * @param target 按钮对象或 `(disabled: boolean) => void` 回调。
         * @param model 数据模型实例。
         * @param property 字段名。
         * @param predicate 返回 `true` 时禁用按钮的谓词函数。
         * @returns 单条解绑函数。
         */
        bindDisabled<M extends MVVMDataBase, K extends keyof MVVMDataFields<M> & string>(target: MVVMDisabledTargetLike | ((disabled: boolean) => void), model: M, property: K, predicate: (value: MVVMDataFields<M>[K]) => boolean): () => void;
        /**
         * 释放全部已注册的视图绑定、附加句柄及模型上下文索引，清空后可在池化界面的下次打开时继续复用。
         */
        dispose(): void;
        /**
         * `dispose()` 的语义别名。
         */
        clear(): void;
    }
}
declare module "src/mvvm/index" {
    export * from "src/mvvm/mvvm";
    export * from "src/mvvm/i-mvvm-config";
    export * from "src/mvvm/i-mvvm-type";
    export * from "src/mvvm/mvvm-data-base";
    export * from "src/mvvm/mvvm-view-binder";
    export { DisposableGroup, type DisposableEntry, type ICancelableObject, type IDisposableObject } from "src/util/disposable-group";
}
declare module "src/network/extensions/protobuf/protobuf-message-send-handler" {
    import { BaseMessageSendHandler } from "src/network/impl/handler/base-message-send-handler";
    import { NetRequestObject } from "src/network/adapter/index";
    import { NetSendStream } from "src/network/adapter/index";
    /**
     * protobuf 消息发送处理器。
     * 负责将消息体补齐为框架约定的 protobuf 包头格式。
     *
     * 当前包头仍保持旧项目兼容语义：
     * - RPC 序号统一写入包头中的 `rpcCallId` 位置
     * - 框架内部继续把它视为 `sequence` 的兼容别名
     */
    export class ProtobufMessageSendHandler extends BaseMessageSendHandler {
        constructor();
        handler(sendStream: NetSendStream, request: NetRequestObject): boolean;
        private toUint8Array;
    }
}
declare module "src/network/extensions/protobuf/protobuf-message-receive-header-handler" {
    import { NetDataType } from "src/network/enum/net-enum";
    import { BaseMessageReceiveHeaderHandler } from "src/network/impl/handler/base-message-receive-header-handler";
    export class ProtobufMessageReceiveHeaderHandler extends BaseMessageReceiveHeaderHandler {
        constructor();
        handler(data: NetDataType): boolean;
        private toUint8Array;
    }
}
declare module "src/network/extensions/protobuf/protobuf-message-receive-body-handler" {
    import { NetDataType } from "src/network/enum/net-enum";
    import { BaseMessageReceiveBodyHandler } from "src/network/impl/handler/base-message-receive-body-handler";
    import { NetResponseObject } from "src/network/adapter/index";
    /**
     * protobuf 消息体接收处理器。
     * 负责把已解码的 protobuf 消息体挂载到响应对象上。
     */
    export class ProtobufMessageReceiveBodyHandler extends BaseMessageReceiveBodyHandler {
        handler(data: NetDataType, messageObject: NetResponseObject): boolean;
    }
}
declare module "src/network/extensions/protobuf/protobuf-reflection-runtime" {
    import * as protobuf from "protobufjs/light";
    /**
     * 为 `protobufjs/light` 安装零 `Function()` / 零 `eval()` 的纯闭包反射编解码内核。
     * 完全对齐 `protobufjs` 标准 wire 协议（标量、64 位 Long、Enum、嵌套消息、repeated packed/unpacked、map、oneof、required 校验与 wrappers），
     * 确保微信/抖音小游戏平台运行与代码安全提审 100% 通过。
     * @param pb `protobufjs` 命名空间对象。
     */
    export function installProtobufReflectionRuntime(pb?: typeof protobuf): void;
}
declare module "src/network/extensions/protobuf/protobuf-network-channel-helper" {
    import * as protobufjs from "protobufjs/light";
    import { BaseNetworkChannelHelper } from "src/network/adapter/index";
    import { NetBinaryType, NetDataType } from "src/network/enum/net-enum";
    import { NetMessageType } from "src/network/enum/net-message-type";
    import { INetChannel } from "src/network/interface/i-net-channel";
    import { NetRequestObject } from "src/network/adapter/index";
    import { NetResponseObject } from "src/network/adapter/index";
    import { NetSendStream } from "src/network/adapter/index";
    /**
     * Protobuf 网络通道辅助器。
     * 负责在 protobuf 消息定义和框架网络通道之间建立命令号、消息类型与消息体的映射关系。
     *
     * 当前默认兼容 Cocos 项目常见的 `MessageEnum + CMD_XXX_RQ/RS/PUSH` 命名规则，
     * 并继续兼容旧包头里的 `rpcCallId` 字段。
     */
    export class ProtobufNetworkChannelHelper extends BaseNetworkChannelHelper {
        private readonly _lookupMap;
        private readonly _messageNameToCmdMap;
        private readonly _cmdToMessageNameMap;
        private readonly _cmdMetaMap;
        private _isInit;
        get binaryType(): NetBinaryType;
        init(channel: INetChannel): void;
        prepareConnect(): void;
        /**
         * 初始化 protobuf 协议描述。
         * @param pbJson protobufjs 可识别的 JSON namespace 描述对象。
         */
        initProtocol(pbJson: protobufjs.INamespace): void;
        serializeMessage(sendStream: NetSendStream, request: NetRequestObject): boolean;
        deserializeMessageHeader(data: NetDataType): boolean;
        deserializeMessageBody(data: NetDataType, responseObject: NetResponseObject): boolean;
        /**
         * 根据消息枚举名查询对应命令号。
         * @param key protobuf 中定义的消息枚举名。
         * @returns 对应命令号；未初始化或不存在时返回 `0`。
         */
        getMessageCmd(key: string): number;
        /**
         * 根据命令号推导 protobuf 消息类型名。
         * @param cmd 消息命令号。
         * @param isResponse 是否按响应消息规则推导。
         * @returns protobuf 消息类型名；未找到时返回空字符串。
         */
        getMessageNameByCmd(cmd: number, isResponse?: boolean): string;
        /**
         * 根据命令号查询原始消息枚举名。
         * @param cmd 消息命令号。
         * @returns `MessageEnum` 中定义的枚举名；未找到时返回空字符串。
         */
        getMessageEnumNameByCmd(cmd: number): string;
        /**
         * 根据消息枚举名称推导 protobuf 消息类型名。
         *
         * 默认规则：
         * - `CMD_CREATE_ACTOR_RQ -> CreateActorRq`
         * - `CMD_CREATE_ACTOR_RQ` 的响应类型推导为 `CreateActorRs`
         * - `CMD_XXX_PUSH` 推导为 `Sync...Rs`
         *
         * @param key 枚举项名称。
         * @param isResponse 是否按响应消息规则推导。
         * @returns protobuf 消息类型名。
         */
        getMessageNameByCmdEnum(key: string, isResponse?: boolean): string;
        /**
         * 根据 protobuf 命令号和序号推导接收消息语义。
         * 兼容当前项目的生成规则：
         * - `CMD_XXX_PUSH -> Push`
         * - 非 push 且 `sequence > 0` 时视为 `Response`
         * - 其余情况回退为 `Unknown`，交由上层继续判断
         *
         * @param cmd 消息命令号。
         * @param sequence 消息序号。
         * @returns 推导后的消息语义类型。
         */
        resolveReceiveMessageType(cmd: number, sequence: number): NetMessageType;
        /**
         * 判断消息枚举名是否为服务端推送。
         * @param enumName `MessageEnum` 中定义的枚举名。
         * @returns 是否是以 `_PUSH` 结尾的推送消息。
         */
        isPushMessageEnum(enumName: string): boolean;
        private getMessageType;
        private toUint8Array;
    }
}
declare module "src/network/extensions/protobuf/index" {
    export * from "src/network/extensions/protobuf/protobuf-message-send-handler";
    export * from "src/network/extensions/protobuf/protobuf-message-receive-header-handler";
    export * from "src/network/extensions/protobuf/protobuf-message-receive-body-handler";
    export * from "src/network/extensions/protobuf/protobuf-network-channel-helper";
    export * from "src/network/extensions/protobuf/protobuf-reflection-runtime";
}
declare module "src/entries/subpaths/fl-framework.full" {
    export * from "src/fl-framework-core";
    export * as mvvm from "src/mvvm/index";
    export * as protobuf from "src/network/extensions/protobuf/index";
    export * as datatable from "src/datatable/index";
    export * from "src/entries/subpaths/fl-framework.profiler";
}
declare module "src/hot-update/hot-update-speed-tracker" {
    /**
     * 热更新实时网速与预计剩余时间采样快照。
     */
    export interface HotUpdateSpeedSampleResult {
        /**
         * 滑动窗口实时下载速度（字节/秒，四舍五入整数）。
         */
        readonly bytesPerSecond: number;
        /**
         * 本次会话平均下载速度（字节/秒，不含断点续传已落盘历史字节）。
         */
        readonly averageBytesPerSecond: number;
        /**
         * 预计剩余下载秒数；剩余字节为 `0` 时返回 `0`，速度为 `0` 无法估算时返回 `null`。
         */
        readonly etaSeconds: number | null;
    }
    /**
     * 滑动窗口配置项。
     */
    export interface HotUpdateSpeedTrackerOptions {
        /**
         * 环形采样缓冲容量（默认 `16`）。
         */
        readonly maxSamples?: number;
        /**
         * 计算瞬时网速的最大滑动时间窗口毫秒数（默认 `3000` 毫秒）。
         */
        readonly windowMs?: number;
    }
    /**
     * 零堆分配的热更新滑动窗口网速与剩余时间（ETA）统计器。
     * 自动扣除断点续传已存在于本地的基线字节，避免续传启动瞬间出现虚高网速。
     */
    export class HotUpdateSpeedTracker {
        private readonly _capacity;
        private readonly _windowMs;
        private readonly _sampleBytes;
        private readonly _sampleTimes;
        private _head;
        private _count;
        private _started;
        private _hasProgressSample;
        private _sessionStartMs;
        private _baselineBytes;
        private _lastObservedBytes;
        /**
         * 创建滑动窗口网速统计器。
         * @param options 窗口大小与容量配置。
         */
        constructor(options?: HotUpdateSpeedTrackerOptions);
        /**
         * 重置统计器状态（在开始新一轮下载会话时调用）。
         * @param nowMs 当前毫秒时间戳。
         */
        reset(nowMs?: number): void;
        /**
         * 记录断点续传本地命中跳过的文件字节（计入基线，不计入实时网络带宽）。
         * @param cachedTotalBytes 当前累计已跳过的本地缓存字节数。
         * @param totalBytes 总目标字节数。
         * @param nowMs 当前毫秒时间戳。
         * @returns 当前网速与 ETA 快照。
         */
        recordResumedBaseline(cachedTotalBytes: number, totalBytes: number, nowMs?: number): HotUpdateSpeedSampleResult;
        /**
         * 采样最新累计已下载字节数并计算瞬时网速、平均网速与预计剩余秒数。
         * @param downloadedBytes 当前总已就绪字节数。
         * @param totalBytes 本次更新总字节数。
         * @param nowMs 当前毫秒时间戳。
         * @param isResumingFirstSample 若当前采样来自续传恢复首包，将其增量为基线处理。
         * @returns 网速与 ETA 计算结果。
         */
        sample(downloadedBytes: number, totalBytes: number, nowMs?: number, isResumingFirstSample?: boolean): HotUpdateSpeedSampleResult;
        private pushSample;
    }
    /**
     * 将字节每秒网速格式化为适合热更进度条展示的可读文本（如 `"2.45 MB/s"`、`"512 KB/s"`）。
     * @param bytesPerSecond 字节每秒数值。
     * @returns 可读网速字符串。
     */
    export function formatHotUpdateSpeed(bytesPerSecond: number): string;
    /**
     * 将预计剩余秒数格式化为 `MM:SS` 或 `HH:MM:SS` 文本；未知时返回 `"--:--"`。
     * @param etaSeconds 预计剩余秒数。
     * @returns 格式化倒计时字符串。
     */
    export function formatHotUpdateEta(etaSeconds: number | null | undefined): string;
}
declare module "src/hot-update/hot-update-types" {
    export type HotUpdateStatus = "unsupported" | "idle" | "checking" | "up_to_date" | "update_available" | "downloading" | "candidate_ready" | "activating" | "active_pending_health" | "active_healthy" | "download_failed" | "rolling_back" | "failed";
    export type HotUpdatePhase = "check_version" | "download_manifest" | "download_assets" | "retry_failed_assets" | "verify" | "activate" | "rollback";
    export type HotUpdateVersionStatus = "embedded" | "candidate" | "ready" | "active" | "previous" | "broken";
    export type HotUpdateVersionHealth = "unknown" | "pending" | "healthy" | "broken";
    export type HotUpdateReleasePhase = "disabled" | "preload" | "activate" | "force_activate" | "rollback" | "rollback_to_embedded";
    export type HotUpdateReleaseGateAction = "skipped" | "unsupported" | "up_to_date" | "preloaded" | "activated" | "waiting_for_download" | "rolled_back";
    export type HotUpdateRuntimeApplyReason = "activate" | "rollback" | "rollback_to_embedded";
    /**
     * 运行时应用热更新版本的上下文。
     */
    export interface HotUpdateRuntimeApplyContext {
        /** 本次应用动作的来源。 */
        readonly reason: HotUpdateRuntimeApplyReason;
    }
    /**
     * 热更新进度快照。
     */
    export interface HotUpdateProgress {
        /** 当前热更新阶段。 */
        readonly phase: HotUpdatePhase;
        /** 已下载文件数量。 */
        readonly downloadedFiles: number;
        /** 需要下载的总文件数量。 */
        readonly totalFiles: number;
        /** 已下载字节数。 */
        readonly downloadedBytes: number;
        /** 需要下载的总字节数。 */
        readonly totalBytes: number;
        /** 按文件数量计算的进度，范围为 0 到 1。 */
        readonly percentByFile: number;
        /** 按字节数计算的进度，范围为 0 到 1。 */
        readonly percentByBytes: number;
        /** 当前正在处理的资源标识。 */
        readonly currentAssetId: string;
        /** 估算下载速度，单位为字节每秒。 */
        readonly speedBytesPerSecond: number;
        /** 实时下载网速别名（字节每秒，与 `speedBytesPerSecond` 同步）。 */
        readonly bytesPerSecond?: number;
        /** 本次下载会话平均网速（字节每秒，不含续传历史缓存字节）。 */
        readonly averageBytesPerSecond?: number;
        /** 估算剩余秒数，无法估算时为 null。 */
        readonly estimatedRemainingSeconds: number | null;
        /** 估算剩余秒数别名（与 `estimatedRemainingSeconds` 同步）。 */
        readonly etaSeconds?: number | null;
        /** 当前下载是否正在恢复未完成任务。 */
        readonly isResuming: boolean;
        /** 当前失败资源重试次数。 */
        readonly retryCount: number;
    }
    /**
     * 热更新 manifest 中的资源条目。
     */
    export interface HotUpdateManifestAsset {
        /** 资源 md5 或等价 hash。 */
        readonly md5?: string;
        /** 资源相对路径。 */
        readonly path: string;
        /** 资源是否为压缩包。 */
        readonly compressed?: boolean;
        /** 资源字节大小。 */
        readonly size?: number;
        /** 底层下载状态码。 */
        readonly downloadState?: number;
    }
    /**
     * 热更新 manifest 元信息。
     */
    export interface HotUpdateManifestInfo {
        /** 应用标识。 */
        readonly appId?: string;
        /** 渠道标识。 */
        readonly channel?: string;
        /** manifest 版本号。 */
        readonly version: string;
        /** 框架生成或业务提供的版本槽编号。 */
        readonly versionId?: string | null;
        /** manifest 内容 hash。 */
        readonly manifestHash?: string;
        /** 当前资源包对应的原生包版本。 */
        readonly nativeVersion?: string;
        /** 允许更新的最小原生包版本。 */
        readonly minNativeVersion?: string;
        /** 允许更新的最大原生包版本。 */
        readonly maxNativeVersion?: string;
        /** 当前资源包对应的引擎版本。 */
        readonly engineVersion?: string;
        /** 构建流水线编号。 */
        readonly buildId?: string;
        /** 是否要求强制更新。 */
        readonly forceUpdate?: boolean;
        /** 是否允许作为预更新版本下载。 */
        readonly preloadAllowed?: boolean;
        /** 是否允许回滚到该版本。 */
        readonly rollbackAllowed?: boolean;
        /** 需要下载的总文件数量。 */
        readonly totalFiles?: number;
        /** 需要下载的总字节数。 */
        readonly totalBytes?: number;
        /** 激活该版本需要应用的搜索路径。 */
        readonly searchPaths?: readonly string[];
        /** 底层 manifest 原始对象。 */
        readonly raw?: unknown;
    }
    /**
     * 热更新检查请求。
     */
    export interface HotUpdateCheckRequest {
        /** 应用标识。 */
        readonly appId: string;
        /** 渠道标识。 */
        readonly channel: string;
        /** 当前本地资源版本。 */
        readonly localVersion?: string;
        /** 当前原生包版本。 */
        readonly nativeVersion?: string;
        /** 当前引擎版本。 */
        readonly engineVersion?: string;
    }
    /**
     * 热更新检查结果。
     */
    export interface HotUpdateCheckResult {
        /** 当前运行时是否支持热更新。 */
        readonly supported: boolean;
        /** 是否存在可下载的新版本。 */
        readonly hasUpdate: boolean;
        /** 当前本地资源版本。 */
        readonly localVersion: string;
        /** 远端资源版本，不存在时为 null。 */
        readonly remoteVersion: string | null;
        /** 远端版本槽编号，不存在时为 null。 */
        readonly remoteVersionId: string | null;
        /** 需要下载的总文件数量。 */
        readonly totalFiles: number;
        /** 需要下载的总字节数。 */
        readonly totalBytes: number;
        /** 远端是否要求强制更新。 */
        readonly forceUpdate: boolean;
        /** 远端是否允许预下载。 */
        readonly preloadAllowed: boolean;
        /** 远端 manifest 元信息。 */
        readonly manifest?: HotUpdateManifestInfo;
        /** 远端 version.manifest 下发的发布门控。 */
        readonly releaseGate?: HotUpdateReleaseGate;
        /** 底层检查结果原始对象。 */
        readonly raw?: unknown;
    }
    /**
     * 热更新下载请求。
     */
    export interface HotUpdateDownloadRequest {
        /** 下载模式。 */
        readonly mode: "preload" | "activate" | "resume";
        /** 本次下载写入的版本槽编号。 */
        readonly versionId: string;
        /** 关联的检查结果。 */
        readonly checkResult?: HotUpdateCheckResult | null;
    }
    /**
     * 热更新下载结果。
     */
    export interface HotUpdateDownloadResult {
        /** 下载完成的版本槽编号。 */
        readonly versionId: string;
        /** 下载完成的资源版本号。 */
        readonly version: string;
        /** 下载完成的 manifest hash。 */
        readonly manifestHash: string;
        /** 需要下载的总文件数量。 */
        readonly totalFiles: number;
        /** 需要下载的总字节数。 */
        readonly totalBytes: number;
        /** 已下载文件数量。 */
        readonly downloadedFiles: number;
        /** 已下载字节数。 */
        readonly downloadedBytes: number;
        /** 激活该版本需要应用的搜索路径。 */
        readonly searchPaths: readonly string[];
        /** 本次下载是否恢复了未完成任务。 */
        readonly resumed: boolean;
        /** 最终仍失败的资源标识列表。 */
        readonly failedAssets: readonly string[];
        /** 下载完成后的 manifest 元信息。 */
        readonly manifest?: HotUpdateManifestInfo;
        /** 底层下载结果原始对象。 */
        readonly raw?: unknown;
    }
    /**
     * 热更新激活结果。
     */
    export interface HotUpdateActivationResult {
        /** 激活后的版本槽编号。 */
        readonly activeVersionId: string;
        /** 激活前的版本槽编号。 */
        readonly previousVersionId: string | null;
        /** 本次激活是否需要重启。 */
        readonly restartRequired: boolean;
    }
    /**
     * 热更新激活选项。
     */
    export interface HotUpdateActivationOptions {
        /** 是否立即把版本搜索路径应用到当前运行时。 */
        readonly applyRuntime?: boolean;
        /** 是否在激活后立即触发重启。 */
        readonly restart?: boolean;
    }
    /**
     * 热更新回滚结果。
     */
    export interface HotUpdateRollbackResult {
        /** 回滚后的版本槽编号，回到内置包时为 null。 */
        readonly activeVersionId: string | null;
        /** 被回滚的版本槽编号。 */
        readonly rolledBackFrom: string | null;
        /** 是否已回到内置包资源。 */
        readonly embedded: boolean;
        /** 本次回滚是否需要重启。 */
        readonly restartRequired: boolean;
    }
    /**
     * 服务端发布门控。
     */
    export interface HotUpdateReleaseGate {
        /** 发布门控编号，用于客户端记录一次性门控是否已处理。 */
        readonly id?: string;
        /** 发布阶段。 */
        readonly phase: HotUpdateReleasePhase;
        /** 目标资源版本号。 */
        readonly targetVersion?: string;
        /** 目标本地版本槽编号。 */
        readonly targetVersionId?: string;
        /** 门控适用的当前资源版本号列表；为空时表示不限制。 */
        readonly appliesToVersions?: readonly string[];
        /** 门控适用的当前本地版本槽编号列表；为空时表示不限制。 */
        readonly appliesToVersionIds?: readonly string[];
        /** 是否只允许同一客户端执行一次，需要配合 id 使用。 */
        readonly once?: boolean;
        /** 激活阶段目标版本未下载时，是否允许立即下载再激活。 */
        readonly allowDownloadOnActivate?: boolean;
        /** 下载阶段是否优先恢复未完成任务。 */
        readonly resumeDownload?: boolean;
    }
    /**
     * 发布门控执行结果。
     */
    export interface HotUpdateReleaseGateResult {
        /** 输入发布阶段。 */
        readonly phase: HotUpdateReleasePhase;
        /** 实际执行动作。 */
        readonly action: HotUpdateReleaseGateAction;
        /** 目标资源版本号。 */
        readonly targetVersion: string | null;
        /** 目标本地版本槽编号。 */
        readonly targetVersionId: string | null;
        /** 热更新检查结果。 */
        readonly checkResult?: HotUpdateCheckResult;
        /** 下载结果。 */
        readonly downloadResult?: HotUpdateDownloadResult;
        /** 激活结果。 */
        readonly activationResult?: HotUpdateActivationResult;
        /** 回滚结果。 */
        readonly rollbackResult?: HotUpdateRollbackResult;
        /** 可记录或展示的结果说明。 */
        readonly message: string;
    }
    /**
     * 热更新版本槽信息。
     */
    export interface HotUpdateVersionInfo {
        /** 版本槽编号。 */
        readonly versionId: string;
        /** 资源版本号。 */
        readonly version: string;
        /** 版本槽状态。 */
        readonly status: HotUpdateVersionStatus;
        /** 渠道标识。 */
        readonly channel: string;
        /** 对应原生包版本。 */
        readonly nativeVersion: string | null;
        /** 对应引擎版本。 */
        readonly engineVersion: string | null;
        /** manifest 哈希。 */
        readonly manifestHash: string;
        /** 总文件数量。 */
        readonly totalFiles: number;
        /** 总字节数。 */
        readonly totalBytes: number;
        /** 已下载文件数量。 */
        readonly downloadedFiles: number;
        /** 已下载字节数。 */
        readonly downloadedBytes: number;
        /** 激活该版本需要应用的搜索路径。 */
        readonly searchPaths: readonly string[];
        /** 版本槽创建时间戳。 */
        readonly createdAt: number;
        /** 版本槽激活时间戳。 */
        readonly activatedAt: number | null;
        /** 版本槽最近使用时间戳。 */
        readonly lastUsedAt: number | null;
        /** 版本健康状态。 */
        readonly health: HotUpdateVersionHealth;
    }
    /**
     * 当前激活热更新状态。
     */
    export interface HotUpdateActiveState {
        /** 当前激活版本槽编号。 */
        readonly activeVersionId: string | null;
        /** 上一个激活版本槽编号。 */
        readonly previousVersionId: string | null;
        /** 当前版本激活时间戳。 */
        readonly activatedAt: number | null;
        /** 当前版本是否等待健康确认。 */
        readonly requiresHealthCheck: boolean;
        /** 等待健康确认期间已经启动的次数。 */
        readonly pendingHealthBoots: number;
        /** 当前激活版本搜索路径。 */
        readonly searchPaths: readonly string[];
    }
    /**
     * 热更新错误信息。
     */
    export interface HotUpdateErrorInfo {
        /** 错误发生后的服务状态。 */
        readonly status: HotUpdateStatus;
        /** 错误发生的热更新阶段。 */
        readonly phase?: HotUpdatePhase;
        /** 可展示或记录的错误信息。 */
        readonly message: string;
        /** 关联资源标识。 */
        readonly assetId?: string;
        /** 底层错误码。 */
        readonly code?: string | number;
        /** Curl easy 错误码。 */
        readonly curleCode?: number;
        /** Curl multi 错误码。 */
        readonly curlmCode?: number;
        /** 原始异常对象。 */
        readonly cause?: unknown;
    }
    export type HotUpdateStatusHandler = (status: HotUpdateStatus, previousStatus: HotUpdateStatus) => void;
    export type HotUpdateProgressHandler = (progress: HotUpdateProgress) => void;
    export type HotUpdateErrorHandler = (error: HotUpdateErrorInfo) => void;
    export type HotUpdateProgressReporter = (progress: HotUpdateProgress) => void;
    /**
     * 引擎热更新后端协议。
     */
    export interface HotUpdateBackend {
        /**
         * 检查远端是否存在可用更新。
         * @param request 检查请求。
         * @returns 检查结果。
         */
        checkForUpdate(request: HotUpdateCheckRequest): Promise<HotUpdateCheckResult>;
        /**
         * 下载热更新资源。
         * @param request 下载请求。
         * @param reportProgress 进度上报函数。
         * @returns 下载结果。
         */
        downloadUpdate(request: HotUpdateDownloadRequest, reportProgress: HotUpdateProgressReporter): Promise<HotUpdateDownloadResult>;
        /**
         * 恢复未完成的下载。
         * @param request 下载请求。
         * @param reportProgress 进度上报函数。
         * @returns 下载结果。
         */
        resumeUpdate?(request: HotUpdateDownloadRequest, reportProgress: HotUpdateProgressReporter): Promise<HotUpdateDownloadResult>;
        /**
         * 将指定版本应用到当前运行时。
         * @param version 版本槽信息。
         * @param context 应用上下文。
         * @returns 应用完成结果。
         */
        applyVersion?(version: HotUpdateVersionInfo, context: HotUpdateRuntimeApplyContext): Promise<void> | void;
        /**
         * 回退到内置包资源。
         * @param context 应用上下文。
         * @returns 回退完成结果。
         */
        rollbackToEmbedded?(context: HotUpdateRuntimeApplyContext): Promise<void> | void;
        /**
         * 释放后端资源。
         */
        dispose?(): void;
    }
    /**
     * 热更新版本槽存储协议。
     */
    export interface HotUpdateVersionStore {
        /**
         * 读取当前激活状态。
         * @returns 当前激活状态。
         */
        getActiveState(): Promise<HotUpdateActiveState | null>;
        /**
         * 写入当前激活状态。
         * @param state 激活状态。
         */
        writeActiveState(state: HotUpdateActiveState): Promise<void>;
        /**
         * 清空当前激活状态。
         */
        clearActiveState(): Promise<void>;
        /**
         * 列出全部版本槽。
         * @returns 版本槽列表。
         */
        listVersions(): Promise<HotUpdateVersionInfo[]>;
        /**
         * 读取指定版本槽。
         * @param versionId 版本槽编号。
         * @returns 版本槽信息。
         */
        getVersion(versionId: string): Promise<HotUpdateVersionInfo | null>;
        /**
         * 保存版本槽信息。
         * @param version 版本槽信息。
         */
        saveVersion(version: HotUpdateVersionInfo): Promise<void>;
        /**
         * 删除指定版本槽。
         * @param versionId 版本槽编号。
         * @returns 是否删除成功。
         */
        deleteVersion?(versionId: string): Promise<boolean>;
    }
    /**
     * 启动前热更新搜索路径应用结果。
     */
    export interface HotUpdateBootResult {
        /** 是否应用了热更新搜索路径。 */
        readonly applied: boolean;
        /** 应用的激活版本槽编号。 */
        readonly activeVersionId: string | null;
        /** 本次应用的搜索路径。 */
        readonly searchPaths: readonly string[];
        /** 启动阶段是否触发自动回滚。 */
        readonly rolledBack: boolean;
        /** 未应用时的原因。 */
        readonly reason?: string;
    }
}
declare module "src/hot-update/fl-hot-update-service" {
    import { HotUpdateActivationResult, HotUpdateActivationOptions, HotUpdateBackend, HotUpdateCheckResult, HotUpdateDownloadResult, HotUpdateErrorHandler, HotUpdateProgressHandler, HotUpdateReleaseGate, HotUpdateReleaseGateResult, HotUpdateRollbackResult, HotUpdateStatus, HotUpdateStatusHandler, HotUpdateVersionInfo, HotUpdateVersionStore } from "src/hot-update/hot-update-types";
    /**
     * 框架热更新服务配置。
     */
    export interface FLHotUpdateServiceOptions {
        /** 应用标识。 */
        readonly appId: string;
        /** 渠道标识。 */
        readonly channel: string;
        /** 引擎后端实现。 */
        readonly backend: HotUpdateBackend;
        /** 版本槽存储实现。 */
        readonly versionStore: HotUpdateVersionStore;
        /** 当前内置或本地资源版本。 */
        readonly localVersion?: string;
        /** 当前原生包版本。 */
        readonly nativeVersion?: string;
        /** 当前引擎版本。 */
        readonly engineVersion?: string;
        /** 激活或回滚后触发重启的回调。 */
        readonly restart?: () => void | Promise<void>;
        /** 当前时间提供器，主要用于测试。 */
        readonly now?: () => number;
    }
    export class FLHotUpdateService {
        private readonly _appId;
        private readonly _channel;
        private readonly _backend;
        private readonly _versionStore;
        private readonly _localVersion?;
        private readonly _nativeVersion?;
        private readonly _engineVersion?;
        private readonly _restart?;
        private readonly _now;
        private readonly _statusHandlers;
        private readonly _progressHandlers;
        private readonly _errorHandlers;
        private readonly _speedTracker;
        private _status;
        private _lastCheckResult;
        private _lastProgressTracePercent;
        constructor(options: FLHotUpdateServiceOptions);
        get status(): HotUpdateStatus;
        checkForUpdate(): Promise<HotUpdateCheckResult>;
        preDownload(): Promise<HotUpdateDownloadResult>;
        downloadAndActivate(): Promise<HotUpdateActivationResult>;
        activate(versionId: string, options?: HotUpdateActivationOptions): Promise<HotUpdateActivationResult>;
        activateLatestReady(): Promise<HotUpdateActivationResult>;
        rollback(): Promise<HotUpdateRollbackResult>;
        rollbackTo(versionId: string): Promise<HotUpdateRollbackResult>;
        rollbackToEmbedded(): Promise<HotUpdateRollbackResult>;
        resume(): Promise<HotUpdateDownloadResult>;
        executeReleaseGate(gate: HotUpdateReleaseGate): Promise<HotUpdateReleaseGateResult>;
        markActiveVersionHealthy(): Promise<void>;
        listVersions(): Promise<HotUpdateVersionInfo[]>;
        getActiveVersion(): Promise<HotUpdateVersionInfo | null>;
        getLatestReadyVersion(): Promise<HotUpdateVersionInfo | null>;
        private resolveFallbackPreviousVersionId;
        onStatusChanged(handler: HotUpdateStatusHandler): () => void;
        onProgress(handler: HotUpdateProgressHandler): () => void;
        onError(handler: HotUpdateErrorHandler): () => void;
        dispose(): void;
        private createCheckRequest;
        private evaluateReleaseGateBeforeExecute;
        private resolveCurrentReleaseGateVersion;
        private releaseGateAppliesToCurrentVersion;
        private isReleaseGateTargetAlreadyActive;
        private executePreloadGate;
        private executeActivateGate;
        private executeRollbackGate;
        private executeRollbackToEmbeddedGate;
        private findReleaseGateVersion;
        private checkResultMatchesGate;
        private createReleaseGateResult;
        private requireUpdateCheck;
        private requireVersion;
        private createVersionInfo;
        private resolveDownloadVersionId;
        private sanitizeVersionId;
        private invokeRestart;
        private setStatus;
        private emitProgress;
        private handleFailure;
        private traceProgress;
        private traceTimeline;
        private formatError;
    }
}
declare module "src/hot-update/manifest-file-hot-update-engine" {
    import type { HotUpdateActiveState, HotUpdateBackend, HotUpdateBootResult, HotUpdateCheckRequest, HotUpdateCheckResult, HotUpdateDownloadRequest, HotUpdateDownloadResult, HotUpdateManifestAsset, HotUpdateProgressReporter, HotUpdateReleaseGate, HotUpdateRuntimeApplyContext, HotUpdateVersionInfo, HotUpdateVersionStore } from "src/hot-update/hot-update-types";
    /**
     * 计算字节数组的纯 JS MD5 十六进制摘要（零外部依赖、预计算常量表）。
     * @param bytes 待计算摘要的字节视图。
     * @returns 32 位小写十六进制 MD5 字符串。
     */
    export function computeHotUpdateMd5Hex(bytes: Uint8Array): string;
    /**
     * 规范化热更新正斜杠路径（保留 `user://`、`res://` 等协议头与盘符）。
     * @param input 原始路径。
     * @returns 规范化后的路径。
     */
    export function normalizeHotUpdatePath(input: string): string;
    /**
     * 拼接热更新路径片段。
     * @param segments 路径片段列表。
     * @returns 拼接后的规范化路径。
     */
    export function joinHotUpdatePath(...segments: readonly string[]): string;
    /**
     * 跨引擎热更新虚拟文件系统协议（可对接 Godot `FileAccess`/`DirAccess`、Unity `System.IO` 或内存测试桩）。
     */
    export interface HotUpdateVirtualFileSystem {
        /**
         * 获取引擎默认可写根目录（如 Godot `user://`、Unity `Application.persistentDataPath`）。
         * @returns 可写根目录路径。
         */
        getWritableRoot(): string;
        /**
         * 判断文件是否存在。
         * @param filePath 文件路径。
         * @returns 存在时返回 `true`。
         */
        fileExists(filePath: string): boolean;
        /**
         * 判断目录是否存在。
         * @param dirPath 目录路径。
         * @returns 存在时返回 `true`。
         */
        directoryExists(dirPath: string): boolean;
        /**
         * 递归确保目录存在。
         * @param dirPath 目录路径。
         * @returns 创建成功或已存在时返回 `true`。
         */
        ensureDirectory(dirPath: string): boolean;
        /**
         * 读取 UTF-8 文本文件。
         * @param filePath 文件路径。
         * @returns 文本内容；读取失败时返回 `null`。
         */
        readText(filePath: string): string | null;
        /**
         * 写入 UTF-8 文本文件。
         * @param filePath 文件路径。
         * @param content 文本内容。
         * @returns 写入成功返回 `true`。
         */
        writeText(filePath: string, content: string): boolean;
        /**
         * 读取二进制文件字节。
         * @param filePath 文件路径。
         * @returns 字节视图；读取失败时返回 `null`。
         */
        readBytes(filePath: string): Uint8Array | null;
        /**
         * 写入二进制文件字节。
         * @param filePath 文件路径。
         * @param data 字节数据。
         * @returns 写入成功返回 `true`。
         */
        writeBytes(filePath: string, data: Uint8Array): boolean;
        /**
         * 删除单个文件。
         * @param filePath 文件路径。
         * @returns 删除成功或文件不存在时返回 `true`。
         */
        removeFile(filePath: string): boolean;
        /**
         * 递归删除目录及其全部内容。
         * @param dirPath 目录路径。
         * @returns 删除成功或目录不存在时返回 `true`。
         */
        removeDirectory(dirPath: string): boolean;
        /**
         * 可选原子重命名目录或文件（不支持时引擎会自动回退为递归拷贝后清理源目录）。
         * @param fromPath 原路径。
         * @param toPath 目标路径。
         * @returns 重命名成功返回 `true`。
         */
        rename?(fromPath: string, toPath: string): boolean;
        /**
         * 列出指定目录下的直接子目录名称列表。
         * @param dirPath 父目录路径。
         * @returns 子目录名称数组。
         */
        listSubdirectories?(dirPath: string): readonly string[];
    }
    /**
     * 纯内存热更新虚拟文件系统（供无头测试、编辑器预览及沙盒环境开箱使用）。
     */
    export class InMemoryHotUpdateFileSystem implements HotUpdateVirtualFileSystem {
        private readonly _writableRoot;
        private readonly _files;
        private readonly _dirs;
        /**
         * 创建纯内存热更新文件系统。
         * @param writableRoot 模拟可写根路径（默认 `"mem://writable"`）。
         */
        constructor(writableRoot?: string);
        /**
         * 获取模拟可写根目录。
         * @returns 根目录路径。
         */
        getWritableRoot(): string;
        /**
         * 判断内存文件是否存在。
         * @param filePath 文件路径。
         * @returns 存在时返回 `true`。
         */
        fileExists(filePath: string): boolean;
        /**
         * 判断内存目录是否存在。
         * @param dirPath 目录路径。
         * @returns 存在时返回 `true`。
         */
        directoryExists(dirPath: string): boolean;
        /**
         * 递归创建内存目录。
         * @param dirPath 目录路径。
         * @returns 始终返回 `true`。
         */
        ensureDirectory(dirPath: string): boolean;
        /**
         * 读取 UTF-8 文本文件。
         * @param filePath 文件路径。
         * @returns 文本字符串或 `null`。
         */
        readText(filePath: string): string | null;
        /**
         * 写入 UTF-8 文本文件。
         * @param filePath 文件路径。
         * @param content 文本内容。
         * @returns 写入成功返回 `true`。
         */
        writeText(filePath: string, content: string): boolean;
        /**
         * 读取文件字节拷贝。
         * @param filePath 文件路径。
         * @returns 字节数组或 `null`。
         */
        readBytes(filePath: string): Uint8Array | null;
        /**
         * 写入文件字节拷贝。
         * @param filePath 文件路径。
         * @param data 字节视图。
         * @returns 始终返回 `true`。
         */
        writeBytes(filePath: string, data: Uint8Array): boolean;
        /**
         * 删除单个内存文件。
         * @param filePath 文件路径。
         * @returns 始终返回 `true`。
         */
        removeFile(filePath: string): boolean;
        /**
         * 递归删除目录及其下所有文件与子目录。
         * @param dirPath 目录路径。
         * @returns 始终返回 `true`。
         */
        removeDirectory(dirPath: string): boolean;
        /**
         * 原子重命名内存目录或文件。
         * @param fromPath 原路径。
         * @param toPath 目标路径。
         * @returns 成功时返回 `true`。
         */
        rename(fromPath: string, toPath: string): boolean;
        /**
         * 列出指定路径的直接子目录名称。
         * @param dirPath 目录路径。
         * @returns 子目录名称列表。
         */
        listSubdirectories(dirPath: string): readonly string[];
    }
    /**
     * 热更新 HTTP 下载请求。
     */
    export interface ManifestFileDownloadRequest {
        /** 完整请求 URL。 */
        readonly url: string;
        /** 期望响应体类型。 */
        readonly responseType: "text" | "bytes";
        /** 超时时间（毫秒）。 */
        readonly timeoutMs: number;
        /** 可选单文件字节进度回调。 */
        readonly onProgress?: (downloadedBytes: number, totalBytes: number) => void;
    }
    /**
     * 热更新 HTTP 下载响应。
     */
    export interface ManifestFileDownloadResponse {
        /** HTTP 状态码（200~299 视为成功）。 */
        readonly status: number;
        /** 文本响应内容（当 `responseType === "text"` 时提供）。 */
        readonly text?: string;
        /** 二进制响应内容（当 `responseType === "bytes"` 时提供）。 */
        readonly bytes?: Uint8Array;
    }
    /**
     * 跨引擎热更新 HTTP 下载器接口。
     */
    export interface HotUpdateHttpDownloader {
        /**
         * 执行单个清单或资源文件的 HTTP GET 下载。
         * @param request 下载请求参数。
         * @returns 下载响应对象。
         */
        download(request: ManifestFileDownloadRequest): Promise<ManifestFileDownloadResponse>;
    }
    /**
     * 宿主最小 `fetch` 响应结构契约。
     */
    interface MinimalFetchResponse {
        /** HTTP 状态码。 */
        readonly status: number;
        /**
         * 读取响应体文本。
         * @returns 文本 Promise。
         */
        text(): Promise<string>;
        /**
         * 读取响应体字节缓冲。
         * @returns `ArrayBuffer` Promise。
         */
        arrayBuffer(): Promise<ArrayBuffer>;
    }
    type MinimalFetchFn = (url: string, init?: Record<string, unknown>) => Promise<MinimalFetchResponse>;
    /**
     * 基于宿主 `globalThis.fetch` 的默认热更新 HTTP 下载器（零全局 DOM 类型污染）。
     */
    export class FetchHotUpdateDownloader implements HotUpdateHttpDownloader {
        private readonly _fetchFn;
        /**
         * 创建下载器实例。
         * @param customFetch 可选显式注入的 `fetch` 实现。
         */
        constructor(customFetch?: MinimalFetchFn);
        /**
         * 下载指定热更新 URL。
         * @param request 下载请求。
         * @returns HTTP 响应数据。
         */
        download(request: ManifestFileDownloadRequest): Promise<ManifestFileDownloadResponse>;
    }
    /**
     * 虚拟文件系统版本槽持久化配置。
     */
    export interface VirtualFileHotUpdateStoreOptions {
        /** 应用标识。 */
        readonly appId: string;
        /** 渠道标识。 */
        readonly channel: string;
        /** 虚拟文件系统实现。 */
        readonly fs: HotUpdateVirtualFileSystem;
        /** 自定义热更新存储根目录；不传时默认使用 `<writableRoot>/fl-framework-hot-update/<appId>/<channel>`。 */
        readonly storageRoot?: string;
    }
    /**
     * 跨引擎虚拟文件热更新版本槽存储实现（统一管理 `active.json`、`history.json` 与 `slots/<versionId>`）。
     */
    export class VirtualFileHotUpdateVersionStore implements HotUpdateVersionStore {
        private readonly _fs;
        private readonly _rootPath;
        /**
         * 创建版本槽存储实例。
         * @param options 存储配置。
         */
        constructor(options: VirtualFileHotUpdateStoreOptions);
        /**
         * 获取虚拟文件系统实例。
         * @returns 文件系统适配器。
         */
        get fs(): HotUpdateVirtualFileSystem;
        /**
         * 热更新存储根目录。
         * @returns 根目录路径。
         */
        get rootPath(): string;
        /**
         * 版本槽父目录路径。
         * @returns `slots` 目录路径。
         */
        get slotsRootPath(): string;
        /**
         * 当前激活状态文件路径。
         * @returns `active.json` 路径。
         */
        get activeStatePath(): string;
        /**
         * 版本历史索引文件路径。
         * @returns `history.json` 路径。
         */
        get historyPath(): string;
        /**
         * 解析指定版本槽根目录。
         * @param versionId 版本槽编号。
         * @returns 版本槽目录路径。
         */
        resolveSlotRoot(versionId: string): string;
        /**
         * 解析指定版本槽元数据文件路径。
         * @param versionId 版本槽编号。
         * @returns `state.json` 路径。
         */
        resolveSlotStatePath(versionId: string): string;
        /**
         * 解析指定版本槽本地 manifest 路径。
         * @param versionId 版本槽编号。
         * @returns `project.manifest.json` 路径。
         */
        resolveSlotManifestPath(versionId: string): string;
        /**
         * 读取当前激活状态（异步接口）。
         * @returns 激活状态或 `null`。
         */
        getActiveState(): Promise<HotUpdateActiveState | null>;
        /**
         * 写入当前激活状态（异步接口）。
         * @param state 激活状态。
         */
        writeActiveState(state: HotUpdateActiveState): Promise<void>;
        /**
         * 清空当前激活状态（异步接口）。
         */
        clearActiveState(): Promise<void>;
        /**
         * 列出全部已保存版本槽（异步接口）。
         * @returns 按创建时间升序排列的版本槽列表。
         */
        listVersions(): Promise<HotUpdateVersionInfo[]>;
        /**
         * 获取单个版本槽信息（异步接口）。
         * @param versionId 版本槽编号。
         * @returns 版本槽信息或 `null`。
         */
        getVersion(versionId: string): Promise<HotUpdateVersionInfo | null>;
        /**
         * 保存版本槽信息（异步接口）。
         * @param version 版本槽信息。
         */
        saveVersion(version: HotUpdateVersionInfo): Promise<void>;
        /**
         * 删除指定版本槽目录及索引（异步接口）。
         * @param versionId 版本槽编号。
         * @returns 删除成功返回 `true`。
         */
        deleteVersion(versionId: string): Promise<boolean>;
        /**
         * 同步读取当前激活状态（供启动前 `applyBoot` 同步挂载资源包使用）。
         * @returns 激活状态或 `null`。
         */
        readActiveStateSync(): HotUpdateActiveState | null;
        /**
         * 同步写入当前激活状态。
         * @param state 激活状态。
         */
        writeActiveStateSync(state: HotUpdateActiveState): void;
        /**
         * 同步清除当前激活状态文件。
         */
        clearActiveStateSync(): void;
        /**
         * 同步读取指定版本槽信息。
         * @param versionId 版本槽编号。
         * @returns 版本槽信息或 `null`。
         */
        readVersionSync(versionId: string): HotUpdateVersionInfo | null;
        /**
         * 同步保存版本槽信息并更新历史列表。
         * @param version 版本槽信息。
         */
        writeVersionSync(version: HotUpdateVersionInfo): void;
        /**
         * 同步列出所有已记录版本槽。
         * @returns 按创建时间升序排列的版本槽数组。
         */
        listVersionsSync(): HotUpdateVersionInfo[];
        private readHistoryIds;
        private addVersionToHistory;
        private removeVersionFromHistory;
        private readJson;
        private writeJson;
    }
    /**
     * 启动期健康计数与自动故障回滚选项。
     */
    export interface HotUpdateBootStateOptions {
        /** 是否允许健康检查超限时自动回滚至上一健康版本或内置包（默认 `true`）。 */
        readonly allowAutoRollback?: boolean;
        /** 等待业务调用 `confirmBootHealth()` 的最大连续启动次数（默认 `2`）。 */
        readonly maxPendingHealthBoots?: number;
    }
    /**
     * 同步执行启动期热更新版本健康门控、自动坏包回滚并触发宿主路径挂载。
     * @param store 版本槽存储实例。
     * @param options 启动门控选项。
     * @param applyPaths 宿主引擎挂载搜索路径或资源包的回调。
     * @returns 启动挂载结果。
     */
    export function applyHotUpdateBootState(store: VirtualFileHotUpdateVersionStore, options: HotUpdateBootStateOptions, applyPaths: (activeVersionId: string, searchPaths: readonly string[], version: HotUpdateVersionInfo | null) => void): HotUpdateBootResult;
    /**
     * 远端 JSON 热更清单结构（兼容 Cocos / Godot / Unity 统一流水线产物）。
     */
    export interface ParsedRemoteHotUpdateManifest {
        /** 资源版本号。 */
        readonly version: string;
        /** 可选显式版本槽编号。 */
        readonly versionId?: string;
        /** 应用标识。 */
        readonly appId?: string;
        /** 渠道标识。 */
        readonly channel?: string;
        /** 远端包根下载地址（省略时使用 `remotePackageUrl` 或清单所在目录）。 */
        readonly packageUrl?: string;
        /** 远端完整清单 URL。 */
        readonly remoteManifestUrl?: string;
        /** 远端轻量版本清单 URL。 */
        readonly remoteVersionUrl?: string;
        /** 最小允许原生包版本。 */
        readonly minNativeVersion?: string;
        /** 最大允许原生包版本。 */
        readonly maxNativeVersion?: string;
        /** 对应原生包版本。 */
        readonly nativeVersion?: string;
        /** 对应引擎版本。 */
        readonly engineVersion?: string;
        /** 是否要求整包强更。 */
        readonly forceUpdate?: boolean;
        /** 是否允许静默预下载。 */
        readonly preloadAllowed?: boolean;
        /** 是否允许回滚至该版本。 */
        readonly rollbackAllowed?: boolean;
        /** 服务端下发的发布门控指令。 */
        readonly releaseGate?: HotUpdateReleaseGate;
        /** 自定义搜索路径（相对版本槽目录）。 */
        readonly searchPaths?: readonly string[];
        /** 资源条目映射（`assetKey -> { path?, md5?, size?, compressed? }`）。 */
        readonly assets?: Readonly<Record<string, Partial<HotUpdateManifestAsset>>>;
    }
    /**
     * 跨引擎通用清单差分与断点续传文件热更后端配置。
     */
    export interface ManifestFileHotUpdateBackendOptions {
        /** 版本槽存储实例。 */
        readonly versionStore: VirtualFileHotUpdateVersionStore;
        /** 远端 `project.manifest` 地址（完整清单 URL）。 */
        readonly remoteManifestUrl: string;
        /** 可选远端轻量 `version.manifest` 地址（若提供则先拉轻量版本再按需拉完整清单）。 */
        readonly remoteVersionUrl?: string;
        /** 可选远端资源文件根 URL（默认取 `manifest.packageUrl` 或 `remoteManifestUrl` 所在目录）。 */
        readonly remotePackageUrl?: string;
        /** 当前内置包资源版本号（默认 `"1.0.0"`）。 */
        readonly embeddedVersion?: string;
        /** 可选内置包随包清单 JSON 文本或对象（用于首次增量比对跳过未变大文件）。 */
        readonly embeddedManifest?: string | ParsedRemoteHotUpdateManifest;
        /** HTTP 下载器实现（默认使用 `FetchHotUpdateDownloader`）。 */
        readonly downloader?: HotUpdateHttpDownloader;
        /** 单请求超时毫秒数（默认 `15000`）。 */
        readonly requestTimeoutMs?: number;
        /** 单个资源下载失败最大重试次数（默认 `2`）。 */
        readonly maxAssetRetries?: number;
        /** 断点状态落盘间隔文件数（默认 `16`）。 */
        readonly checkpointIntervalFiles?: number;
        /** 断点状态落盘间隔毫秒数（默认 `500`）。 */
        readonly checkpointIntervalMs?: number;
        /** 运行时立即应用指定版本槽的宿主钩子（如 Godot 挂载 `.pck`、Unity 更新脚本搜索路径）。 */
        readonly onApplyVersion?: (version: HotUpdateVersionInfo, context: HotUpdateRuntimeApplyContext, store: VirtualFileHotUpdateVersionStore) => Promise<void> | void;
        /** 运行时回退至内置包资源的宿主钩子。 */
        readonly onRollbackToEmbedded?: (context: HotUpdateRuntimeApplyContext, store: VirtualFileHotUpdateVersionStore) => Promise<void> | void;
    }
    /**
     * 跨引擎清单差分、MD5 强校验与节流断点续传热更后端（供 Godot、Unity 与通用文件宿主共用）。
     */
    export class ManifestFileHotUpdateBackend implements HotUpdateBackend {
        private readonly _store;
        private readonly _remoteManifestUrl;
        private readonly _remoteVersionUrl;
        private readonly _remotePackageUrl;
        private readonly _embeddedVersion;
        private readonly _embeddedManifest;
        private readonly _downloader;
        private readonly _timeoutMs;
        private readonly _maxRetries;
        private readonly _checkpointFiles;
        private readonly _checkpointMs;
        private readonly _onApplyVersion?;
        private readonly _onRollbackToEmbedded?;
        private _lastPlan;
        /**
         * 创建通用清单文件热更新后端。
         * @param options 后端配置。
         */
        constructor(options: ManifestFileHotUpdateBackendOptions);
        /**
         * 检查远端清单并计算与当前本地版本的差分更新计划。
         * @param request 检查请求。
         * @returns 热更新检查结果。
         */
        checkForUpdate(request: HotUpdateCheckRequest): Promise<HotUpdateCheckResult>;
        /**
         * 执行差分下载、断点续传、MD5 强校验与临时槽原子提交。
         * @param request 下载请求。
         * @param reportProgress 进度上报回调。
         * @returns 下载结果。
         */
        downloadUpdate(request: HotUpdateDownloadRequest, reportProgress: HotUpdateProgressReporter): Promise<HotUpdateDownloadResult>;
        /**
         * 恢复未完成的断点续传下载任务。
         * @param request 下载请求。
         * @param reportProgress 进度上报回调。
         * @returns 下载结果。
         */
        resumeUpdate(request: HotUpdateDownloadRequest, reportProgress: HotUpdateProgressReporter): Promise<HotUpdateDownloadResult>;
        /**
         * 将激活版本立即应用到宿主运行时。
         * @param version 目标版本槽信息。
         * @param context 应用原因上下文。
         */
        applyVersion(version: HotUpdateVersionInfo, context: HotUpdateRuntimeApplyContext): Promise<void>;
        /**
         * 回退到内置包资源并通知宿主清理热更覆盖层。
         * @param context 应用原因上下文。
         */
        rollbackToEmbedded(context: HotUpdateRuntimeApplyContext): Promise<void>;
        /**
         * 释放缓存的差分计划引用。
         */
        dispose(): void;
        private fetchText;
        private resolveLocalBaseline;
        private buildDifferentialPlan;
        private readCheckpoint;
    }
    /**
     * 比较两个语义化版本号（如 `"1.3.1"` vs `"1.4.0"`）。
     * @param left 左版本号。
     * @param right 右版本号。
     * @returns `left > right` 返回 `1`，相等返回 `0`，小于返回 `-1`。
     */
    export function compareSemanticVersions(left: string, right: string): number;
}
declare module "adapter/godot/hot-update/godot-hot-update-fs" {
    import { HotUpdateVirtualFileSystem } from "src/hot-update/manifest-file-hot-update-engine";
    /**
     * Godot `FileAccess` 实例最小结构化契约（零全局 `godot` 模块类型污染）。
     */
    export interface GodotFileAccessHandleLike {
        /**
         * 写入文本内容。
         * @param content 文本内容。
         * @returns 可选布尔写入状态。
         */
        store_string?(content: string): boolean | void;
        /**
         * 写入二进制缓冲。
         * @param buffer 字节数组。
         * @returns 可选布尔写入状态。
         */
        store_buffer?(buffer: Uint8Array): boolean | void;
        /**
         * 刷新缓冲区。
         */
        flush?(): void;
        /**
         * 关闭文件句柄。
         */
        close?(): void;
    }
    /**
     * Godot 4 热更新宿主桥接契约（兼容 GodotJS `FileAccess` / `DirAccess` / `ProjectSettings` 与单元测试模拟桩）。
     */
    export interface GodotHotUpdateHostLike {
        /** Godot `FileAccess` 静态接口。 */
        readonly FileAccess?: {
            /**
             * 判断文件是否存在。
             * @param path 文件路径（如 `user://...`）。
             * @returns 存在时返回 `true`。
             */
            file_exists(path: string): boolean;
            /**
             * 读取 UTF-8 文本文件。
             * @param path 文件路径。
             * @returns 文件文本。
             */
            get_file_as_string(path: string): string;
            /**
             * 读取文件字节数组。
             * @param path 文件路径。
             * @returns 字节数组或 `ArrayBuffer`。
             */
            get_file_as_bytes(path: string): Uint8Array | ArrayBuffer | ArrayLike<number>;
            /**
             * 以指定模式打开文件句柄（`2 = WRITE`）。
             * @param path 文件路径。
             * @param modeFlags 打开模式常量。
             * @returns 文件句柄或 `null`。
             */
            open(path: string, modeFlags: number): GodotFileAccessHandleLike | null | undefined;
            /** 可选写入模式枚举值（默认 `2`）。 */
            readonly ModeFlags?: {
                readonly WRITE?: number;
            };
        };
        /** Godot `DirAccess` 静态接口。 */
        readonly DirAccess?: {
            /**
             * 判断目录是否存在。
             * @param path 目录路径。
             * @returns 存在时返回 `true`。
             */
            dir_exists_absolute(path: string): boolean;
            /**
             * 递归创建目录（返回 `0` / `0n` 表示 `OK`）。
             * @param path 目录路径。
             * @returns Godot `Error` 状态码或布尔值。
             */
            make_dir_recursive_absolute(path: string): number | bigint | boolean | void;
            /**
             * 删除单个文件或空目录（返回 `0` / `0n` 表示 `OK`）。
             * @param path 目标路径。
             * @returns Godot `Error` 状态码或布尔值。
             */
            remove_absolute(path: string): number | bigint | boolean | void;
            /**
             * 重命名文件或目录（返回 `0` / `0n` 表示 `OK`）。
             * @param fromPath 原路径。
             * @param toPath 新路径。
             * @returns Godot `Error` 状态码或布尔值。
             */
            rename_absolute?(fromPath: string, toPath: string): number | bigint | boolean | void;
            /**
             * 列出目录下的直接子目录名称。
             * @param path 目录路径。
             * @returns 子目录名称集合。
             */
            get_directories_at?(path: string): ArrayLike<string>;
            /**
             * 列出目录下的直接文件名称。
             * @param path 目录路径。
             * @returns 文件名称集合。
             */
            get_files_at?(path: string): ArrayLike<string>;
        };
        /** Godot `ProjectSettings` 单例接口。 */
        readonly ProjectSettings?: {
            /**
             * 动态挂载 `.pck` 或 `.zip` 资源包到 `res://` 虚拟文件系统。
             * @param pack 资源包路径（如 `user://.../patch.pck`）。
             * @param replaceFiles 是否覆盖已有同名 `res://` 资源（默认 `true`）。
             * @param offset 包字节偏移（默认 `0`）。
             * @returns 挂载成功返回 `true`。
             */
            load_resource_pack(pack: string, replaceFiles?: boolean, offset?: number): boolean;
            /**
             * 将 `user://` 或 `res://` 路径转换为操作系统原生绝对路径。
             * @param path Godot 虚拟路径。
             * @returns 原生路径字符串。
             */
            globalize_path?(path: string): string;
        };
    }
    /**
     * 自动探测当前运行时的 Godot 热更新宿主命名空间。
     * @param explicitHost 可选显式注入宿主。
     * @returns 解析到的宿主对象或 `null`。
     */
    export function resolveGodotHotUpdateHost(explicitHost?: GodotHotUpdateHostLike | null): GodotHotUpdateHostLike | null;
    /**
     * 基于 Godot 4 `FileAccess` / `DirAccess` 的 `user://` 热更新虚拟文件系统实现。
     */
    export class GodotHotUpdateFileSystem implements HotUpdateVirtualFileSystem {
        private readonly _host;
        private readonly _writableRoot;
        /**
         * 创建 Godot 热更新文件系统适配器。
         * @param host 可选显式注入的 Godot 宿主桥接对象。
         * @param writableRoot 默认可写根目录（默认 `"user://"`）。
         */
        constructor(host?: GodotHotUpdateHostLike | null, writableRoot?: string);
        /**
         * 获取 Godot 默认可写根目录（`user://`）。
         * @returns 可写根目录字符串。
         */
        getWritableRoot(): string;
        /**
         * 判断文件是否存在。
         * @param filePath 文件路径。
         * @returns 存在时返回 `true`。
         */
        fileExists(filePath: string): boolean;
        /**
         * 判断目录是否存在。
         * @param dirPath 目录路径。
         * @returns 存在时返回 `true`。
         */
        directoryExists(dirPath: string): boolean;
        /**
         * 递归确保目录存在。
         * @param dirPath 目录路径。
         * @returns 成功或已存在返回 `true`。
         */
        ensureDirectory(dirPath: string): boolean;
        /**
         * 读取 UTF-8 文本文件。
         * @param filePath 文件路径。
         * @returns 文件文本或 `null`。
         */
        readText(filePath: string): string | null;
        /**
         * 写入 UTF-8 文本文件。
         * @param filePath 文件路径。
         * @param content 文本内容。
         * @returns 写入成功返回 `true`。
         */
        writeText(filePath: string, content: string): boolean;
        /**
         * 读取二进制文件字节。
         * @param filePath 文件路径。
         * @returns `Uint8Array` 或 `null`。
         */
        readBytes(filePath: string): Uint8Array | null;
        /**
         * 写入二进制文件字节。
         * @param filePath 文件路径。
         * @param data 字节视图。
         * @returns 写入成功返回 `true`。
         */
        writeBytes(filePath: string, data: Uint8Array): boolean;
        /**
         * 删除单个文件。
         * @param filePath 文件路径。
         * @returns 删除成功或文件不存在时返回 `true`。
         */
        removeFile(filePath: string): boolean;
        /**
         * 递归删除目录及其全部内容。
         * @param dirPath 目录路径。
         * @returns 删除成功返回 `true`。
         */
        removeDirectory(dirPath: string): boolean;
        /**
         * 重命名目录或文件（若底层跨区不支持则回退为递归拷贝加删除）。
         * @param fromPath 原路径。
         * @param toPath 目标路径。
         * @returns 成功返回 `true`。
         */
        rename(fromPath: string, toPath: string): boolean;
        /**
         * 列出指定目录下的直接子目录名称。
         * @param dirPath 父目录路径。
         * @returns 子目录名称列表。
         */
        listSubdirectories(dirPath: string): readonly string[];
        private ensureParentDir;
        private copyDirectoryFallback;
    }
}
declare module "adapter/godot/hot-update/godot-hot-update-service" {
    import { FLHotUpdateService, FLHotUpdateServiceOptions } from "src/hot-update/fl-hot-update-service";
    import type { HotUpdateBootResult, HotUpdateRuntimeApplyContext } from "src/hot-update/hot-update-types";
    import { HotUpdateBootStateOptions, HotUpdateHttpDownloader, HotUpdateVirtualFileSystem, ParsedRemoteHotUpdateManifest } from "src/hot-update/manifest-file-hot-update-engine";
    import { GodotHotUpdateHostLike } from "adapter/godot/hot-update/godot-hot-update-fs";
    /**
     * Godot 热更新运行时当前挂载快照。
     */
    export interface GodotHotUpdateRuntimeSnapshot {
        /** 当前生效的热更新版本槽编号；未挂载时为 `null`。 */
        readonly activeVersionId: string | null;
        /** 当前生效的覆盖搜索路径（按优先级排列）。 */
        readonly searchPaths: readonly string[];
        /** 本次会话已通过 `ProjectSettings.load_resource_pack` 挂载的 `.pck` / `.zip` 路径列表。 */
        readonly mountedResourcePacks: readonly string[];
        /** 当前激活版本中包含的热更新脚本相对路径列表（`.js` / `.mjs` / `.cjs`）。 */
        readonly activeScriptFiles: readonly string[];
    }
    /**
     * Godot 启动前热更新应用配置。
     */
    export interface GodotHotUpdateBootOptions extends HotUpdateBootStateOptions {
        /** 应用标识。 */
        readonly appId: string;
        /** 渠道标识。 */
        readonly channel: string;
        /** 自定义热更新存储根目录（默认 `user://fl-framework-hot-update/<appId>/<channel>`）。 */
        readonly storageRoot?: string;
        /** 可选显式注入的虚拟文件系统（测试或自定义存储层使用）。 */
        readonly fs?: HotUpdateVirtualFileSystem;
        /** 可选显式注入的 Godot 宿主桥接对象。 */
        readonly godotHost?: GodotHotUpdateHostLike | null;
        /** 挂载 `.pck` 时是否覆盖已有同名 `res://` 文件（默认 `true`）。 */
        readonly replacePackFiles?: boolean;
        /** 检测到版本内含更新的 JS/MJS 脚本时的回调。 */
        readonly onScriptsMounted?: (scriptPaths: readonly string[], versionId: string) => void;
    }
    /**
     * Godot 启动前热更新应用结果。
     */
    export interface GodotHotUpdateBootResult extends HotUpdateBootResult {
        /** 本次启动实际成功挂载的 `.pck` / `.zip` 资源包列表。 */
        readonly mountedPacks: readonly string[];
        /** 本次激活版本中包含的热更脚本路径列表。 */
        readonly activeScriptFiles: readonly string[];
    }
    /**
     * 创建 Godot 热更新服务的完整参数。
     */
    export interface GodotHotUpdateOptions extends GodotHotUpdateBootOptions, Omit<FLHotUpdateServiceOptions, "backend" | "versionStore"> {
        /** 远端完整 `project.manifest` URL。 */
        readonly remoteManifestUrl: string;
        /** 可选远端轻量 `version.manifest` URL。 */
        readonly remoteVersionUrl?: string;
        /** 可选远端资源包下载根 URL。 */
        readonly remotePackageUrl?: string;
        /** 内置包资源版本号（默认 `"1.0.0"`）。 */
        readonly embeddedVersion?: string;
        /** 可选内置包随包清单（用于首次差分跳过未变资源）。 */
        readonly embeddedManifest?: string | ParsedRemoteHotUpdateManifest;
        /** 自定义 HTTP 下载器。 */
        readonly downloader?: HotUpdateHttpDownloader;
        /** 请求超时毫秒数（默认 `15000`）。 */
        readonly requestTimeoutMs?: number;
        /** 单资源失败重试次数（默认 `2`）。 */
        readonly maxAssetRetries?: number;
        /** 激活后是否默认需要重启 GodotJS 虚拟机（当更新含脚本文件时可配合 `onRestartRequired` 使用）。 */
        readonly onApplyRuntimeHook?: (snapshot: GodotHotUpdateRuntimeSnapshot, context: HotUpdateRuntimeApplyContext) => Promise<void> | void;
    }
    /**
     * 获取当前 Godot 热更新覆盖层运行时状态快照。
     * @returns 当前运行时快照。
     */
    export function getGodotHotUpdateRuntimeState(): GodotHotUpdateRuntimeSnapshot;
    /**
     * 解析逻辑相对路径在当前 Godot 热更覆盖层中的优先实际路径（命中 `user://` 热更槽文件时优先返回热更路径，否则返回 `res://` 路径）。
     * @param relativeAssetPath 逻辑相对路径（如 `"scripts/godotjs/app.js"` 或 `"res://config/item.json"`）。
     * @param explicitFs 可选显式文件系统。
     * @returns 优先命中的热更路径或默认 `res://` 路径。
     */
    export function resolveGodotHotUpdateOverlayPath(relativeAssetPath: string, explicitFs?: HotUpdateVirtualFileSystem | null): string;
    /**
     * 在 Godot 主场景与 GodotJS 业务脚本启动前同步执行热更健康检查、坏包自动回滚及 `.pck` 资源包挂载。
     * @param options Godot 启动前热更新配置。
     * @returns 启动挂载结果。
     */
    export function applyGodotHotUpdateBoot(options: GodotHotUpdateBootOptions): GodotHotUpdateBootResult;
    /**
     * 创建开箱即用的 Godot 热更新服务（内置清单差分、节流断点续传、`.pck` 自动挂载与脚本覆盖路由）。
     * @param options Godot 热更新服务配置。
     * @returns `FLHotUpdateService` 实例。
     */
    export function createGodotHotUpdateService(options: GodotHotUpdateOptions): FLHotUpdateService;
}
declare module "src/hot-update/index" {
    export * from "src/hot-update/hot-update-types";
    export * from "src/hot-update/hot-update-speed-tracker";
    export * from "src/hot-update/fl-hot-update-service";
    export * from "src/hot-update/manifest-file-hot-update-engine";
}
declare module "adapter/godot/hot-update/index" {
    export * from "adapter/godot/hot-update/godot-hot-update-fs";
    export * from "adapter/godot/hot-update/godot-hot-update-service";
}
declare module "src/entries/subpaths/fl-framework.hot-update.godot" {
    import { applyGodotHotUpdateBoot, createGodotHotUpdateService, getGodotHotUpdateRuntimeState, resolveGodotHotUpdateOverlayPath } from "adapter/godot/hot-update/godot-hot-update-service";
    /**
     * Godot 热更新桥接函数门面。
     */
    export const godotHotUpdateAdapter: {
        applyGodotHotUpdateBoot: typeof applyGodotHotUpdateBoot;
        createGodotHotUpdateService: typeof createGodotHotUpdateService;
        getGodotHotUpdateRuntimeState: typeof getGodotHotUpdateRuntimeState;
        resolveGodotHotUpdateOverlayPath: typeof resolveGodotHotUpdateOverlayPath;
    };
    export * as hotUpdate from "src/hot-update/index";
    export * from "src/hot-update/index";
    export * from "adapter/godot/hot-update/index";
}
declare module "adapter/minigame/minigame-types" {
    /**
     * 小游戏 HTTP 请求成功回调载荷。
     */
    export interface MiniGameRequestSuccessResult {
        /** 响应数据（文本、JSON 对象或 `ArrayBuffer`）。 */
        data: unknown;
        /** HTTP 状态码（如 200、404、500）。 */
        statusCode: number;
        /** 响应头键值表。 */
        header?: Record<string, unknown>;
        /** 错误或状态描述文本。 */
        errMsg?: string;
    }
    /**
     * 小游戏通用失败回调载荷。
     */
    export interface MiniGameFailResult {
        /** 平台错误描述文本。 */
        errMsg?: string;
        /** 可选平台错误码。 */
        errno?: number;
    }
    /**
     * 小游戏 HTTP 请求参数契约（兼容 `wx.request` / `tt.request`）。
     */
    export interface MiniGameRequestOptions {
        /** 请求 URL。 */
        url: string;
        /** 请求方法。 */
        method?: string;
        /** 请求负载数据。 */
        data?: unknown;
        /** 请求头键值表。 */
        header?: Record<string, string>;
        /** 超时时间（毫秒）。 */
        timeout?: number;
        /** 响应文本解析格式（`"json"` 或 `"其他"`）。 */
        dataType?: string;
        /** 响应内容载体类型（`"text"` 或 `"arraybuffer"`）。 */
        responseType?: "text" | "arraybuffer";
        /** 请求完成成功回调。 */
        success?: (res: MiniGameRequestSuccessResult) => void;
        /** 请求失败回调。 */
        fail?: (err: MiniGameFailResult) => void;
    }
    /**
     * 小游戏在途 HTTP 请求任务句柄。
     */
    export interface MiniGameRequestTask {
        /**
         * 中止当前在途请求。
         */
        abort?(): void;
    }
    /**
     * 小游戏 `connectSocket` 参数契约。
     */
    export interface MiniGameSocketConnectOptions {
        /** WebSocket 目标地址（`wss://...`）。 */
        url: string;
        /** 可选子协议数组。 */
        protocols?: string[];
        /** 显式要求创建独立多实例 `SocketTask`（兼容支付宝/部分宿主多连接开关）。 */
        multiple?: boolean;
        /** 接口调用失败回调。 */
        fail?: (err: MiniGameFailResult) => void;
    }
    /**
     * 小游戏 `SocketTask.send` 参数契约。
     */
    export interface MiniGameSocketSendOptions {
        /** 待发送的字符串或 `ArrayBuffer`。 */
        data: string | ArrayBuffer;
        /** 发送失败回调。 */
        fail?: (err: MiniGameFailResult) => void;
    }
    /**
     * 小游戏 `SocketTask.close` 参数契约。
     */
    export interface MiniGameSocketCloseOptions {
        /** WebSocket 标准关闭码，默认 `1000`。 */
        code?: number;
        /** 关闭原因描述。 */
        reason?: string;
    }
    /**
     * 小游戏独立 WebSocket 连接句柄契约（`wx.connectSocket` 返回值）。
     */
    export interface MiniGameSocketTask {
        /**
         * 发送帧数据。
         * @param options 发送参数。
         */
        send(options: MiniGameSocketSendOptions): void;
        /**
         * 关闭当前连接。
         * @param options 可选关闭码与原因。
         */
        close(options?: MiniGameSocketCloseOptions): void;
        /**
         * 监听连接握手完成事件。
         * @param listener 连接打开回调。
         */
        onOpen(listener: (res?: unknown) => void): void;
        /**
         * 监听下行数据包到达事件。
         * @param listener 消息接收回调。
         */
        onMessage(listener: (res: {
            data: string | ArrayBuffer;
        }) => void): void;
        /**
         * 监听连接关闭事件。
         * @param listener 连接关闭回调。
         */
        onClose(listener: (res?: {
            code?: number;
            reason?: string;
        }) => void): void;
        /**
         * 监听连接错误事件。
         * @param listener 错误回调。
         */
        onError(listener: (err?: MiniGameFailResult) => void): void;
    }
    /**
     * 小游戏同步存储元信息（`getStorageInfoSync` 返回值）。
     */
    export interface MiniGameStorageInfo {
        /** 当前已持久化的全部键名列表。 */
        keys: string[];
        /** 当前已占用空间（KB）。 */
        currentSize?: number;
        /** 存储容量上限（KB）。 */
        limitSize?: number;
    }
    /**
     * 小游戏系统内存告警载荷（`onMemoryWarning` 回调参数）。
     */
    export interface MiniGameMemoryWarningResult {
        /** 告警等级（Android 常见 `5` / `10` / `15`；iOS 无等级时为 `undefined`）。 */
        level?: number;
    }
    /**
     * 微信 / 抖音 / 快手 / 渠道小游戏跨宿主最小 API 契约（零外部平台 d.ts 依赖）。
     */
    export interface MiniGameHost {
        /**
         * 发起 HTTPS 网络请求。
         * @param options 请求配置。
         * @returns 可取消的请求任务句柄。
         */
        request?(options: MiniGameRequestOptions): MiniGameRequestTask | void;
        /**
         * 创建独立 WebSocket 连接实例。
         * @param options 连接参数。
         * @returns 独立 `SocketTask` 实例。
         */
        connectSocket?(options: MiniGameSocketConnectOptions): MiniGameSocketTask;
        /**
         * 同步读取本地存储键值。
         * @param key 键名。
         * @returns 存储值（不存在时通常返回 `""` 或 `undefined`）。
         */
        getStorageSync?(key: string): unknown;
        /**
         * 同步写入本地存储键值。
         * @param key 键名。
         * @param data 待存储数据。
         */
        setStorageSync?(key: string, data: unknown): void;
        /**
         * 同步移除单个本地存储键。
         * @param key 键名。
         */
        removeStorageSync?(key: string): void;
        /**
         * 同步清空全部本地存储。
         */
        clearStorageSync?(): void;
        /**
         * 同步读取本地存储全量键列表与容量信息。
         * @returns 存储统计信息。
         */
        getStorageInfoSync?(): MiniGameStorageInfo;
        /**
         * 监听小游戏切回前台事件。
         * @param listener 前台恢复回调。
         */
        onShow?(listener: (res?: unknown) => void): void;
        /**
         * 取消监听小游戏切回前台事件。
         * @param listener 前台恢复回调。
         */
        offShow?(listener: (res?: unknown) => void): void;
        /**
         * 监听小游戏退至后台事件。
         * @param listener 后台挂起回调。
         */
        onHide?(listener: () => void): void;
        /**
         * 取消监听小游戏退至后台事件。
         * @param listener 后台挂起回调。
         */
        offHide?(listener: () => void): void;
        /**
         * 监听系统音频中断开始（如来电、闹钟、激励视频广告弹出）。
         * @param listener 中断开始回调。
         */
        onAudioInterruptionBegin?(listener: () => void): void;
        /**
         * 取消监听系统音频中断开始。
         * @param listener 中断开始回调。
         */
        offAudioInterruptionBegin?(listener: () => void): void;
        /**
         * 监听系统音频中断结束。
         * @param listener 中断结束回调。
         */
        onAudioInterruptionEnd?(listener: () => void): void;
        /**
         * 取消监听系统音频中断结束。
         * @param listener 中断结束回调。
         */
        offAudioInterruptionEnd?(listener: () => void): void;
        /**
         * 监听系统低内存告警事件。
         * @param listener 内存告警回调。
         */
        onMemoryWarning?(listener: (res?: MiniGameMemoryWarningResult) => void): void;
        /**
         * 取消监听系统低内存告警事件。
         * @param listener 内存告警回调。
         */
        offMemoryWarning?(listener: (res?: MiniGameMemoryWarningResult) => void): void;
    }
    /**
     * 按“显式注入 > `globalThis.wx` > `globalThis.tt` > `globalThis.ks` > `globalThis.qg`”顺序解析小游戏全局宿主对象。
     * @param explicit 可选显式传入的小游戏宿主对象。
     * @returns 小游戏宿主对象；未检测到时返回 `null`。
     */
    export function tryResolveMiniGameHost(explicit?: MiniGameHost | null): MiniGameHost | null;
    /**
     * 解析小游戏宿主对象，若当前环境不存在任何小游戏宿主则抛出明确异常。
     * @param explicit 可选显式传入的小游戏宿主对象。
     * @returns 可用的小游戏宿主对象。
     */
    export function resolveMiniGameHost(explicit?: MiniGameHost | null): MiniGameHost;
}
declare module "adapter/minigame/http/minigame-http-transport-backend" {
    import * as fl from "src/fl-framework-core";
    import { MiniGameHost } from "adapter/minigame/minigame-types";
    /**
     * 小游戏 HTTP 传输后端配置。
     */
    export interface MiniGameHttpTransportOptions {
        /** 可选显式注入的小游戏宿主对象（如 `wx` 或 `tt`）；未传时自动探测全局宿主。 */
        host?: MiniGameHost | null;
    }
    /**
     * 基于微信/抖音小游戏 `wx.request` / `tt.request` 的 HTTP 传输后端实现。
     * 支持 `RequestTask.abort()` 取消在途请求、JSON 自动解析回退以及超时/中断错误码精确映射。
     */
    export class MiniGameHttpTransportBackend implements fl.http.IHttpTransportBackend {
        private readonly _options;
        constructor(_options?: MiniGameHttpTransportOptions);
        /**
         * 发送单次小游戏 HTTP 请求。
         * @param request 归一化请求描述。
         * @returns 支持取消的传输执行句柄。
         */
        send(request: fl.http.HttpTransportRequest): fl.http.HttpTransportExecution;
    }
}
declare module "adapter/minigame/network/minigame-net-socket" {
    import * as fl from "src/fl-framework-core";
    import { MiniGameHost } from "adapter/minigame/minigame-types";
    /**
     * 小游戏 WebSocket `SocketTask` 工厂配置。
     */
    export interface MiniGameSocketOptions {
        /** 可选显式注入的小游戏宿主对象（如 `wx` 或 `tt`）。 */
        host?: MiniGameHost | null;
    }
    /**
     * 基于微信/抖音小游戏独立 `SocketTask` 的网络传输实现。
     * 支持多通道并发连接（不污染全局单连接回调），并自动将 `Uint8Array` 视图安全切片为紧凑 `ArrayBuffer`。
     */
    export class MiniGameNetSocket implements fl.net.INetSocket {
        private readonly _address;
        private readonly _protocols?;
        private readonly _options;
        private _socketTask;
        private _isConnected;
        private _isDisposed;
        private _onOpen;
        private _onMessage;
        private _onClose;
        private _onError;
        constructor(_address: string, _protocols?: string | string[] | undefined, _options?: MiniGameSocketOptions);
        /** 当前底层连接是否处于已建立状态。 */
        get isConnected(): boolean;
        /**
         * 初始化底层事件回调。
         * @param onOpen 连接打开回调。
         * @param onMessage 消息接收回调。
         * @param onClose 连接关闭回调。
         * @param onError 连接错误回调。
         */
        initHandler(onOpen?: (data: unknown) => void, onMessage?: (data: unknown) => void, onClose?: (data: unknown) => void, onError?: (data: unknown) => void): void;
        /**
         * 初始化二进制接收格式（小游戏 `SocketTask` 原生直接派发 `ArrayBuffer`）。
         * @param _binaryType 二进制类型提示。
         */
        initBinaryType(_binaryType?: unknown): void;
        /**
         * 发起异步 WebSocket 连接。
         * @returns 握手成功返回 `true`，失败返回 `false`。
         */
        connectAsync(): Promise<boolean>;
        /**
         * 发送字符串或二进制消息帧。
         * @param data 待发送数据。
         */
        send(data: fl.net.NetDataType): void;
        /**
         * 主动关闭当前 `SocketTask`。
         */
        close(): void;
        /**
         * 销毁连接对象并解绑全部上层处理器。
         */
        shutDown(): void;
    }
    /**
     * 创建可直接注入 `NetworkModule.setSocketFactory` 的小游戏 `SocketTask` 工厂函数。
     * @param options 可选宿主配置。
     * @returns `NetSocketFactory` 工厂函数。
     */
    export function createMiniGameSocketFactory(options?: MiniGameSocketOptions): fl.net.NetSocketFactory;
}
declare module "adapter/minigame/storage/minigame-storage-backend" {
    import * as fl from "src/fl-framework-core";
    import { MiniGameHost } from "adapter/minigame/minigame-types";
    /**
     * 小游戏同步存储后端初始化参数。
     */
    export interface MiniGameStorageBackendOptions {
        /** 可选显式注入的小游戏宿主对象（如 `wx` 或 `tt`）。 */
        host?: MiniGameHost | null;
        /** 当宿主存储 API 不可用时是否回退到内存存储，默认 `true`。 */
        fallbackToMemory?: boolean;
    }
    /**
     * 基于微信/抖音小游戏 `getStorageSync` / `setStorageSync` / `getStorageInfoSync().keys` 的存储后端。
     * 彻底解决小游戏模拟 `localStorage` 缺少 `key(i)` 导致 `StorageModule.clearScope()` 无法遍历键列表的问题。
     */
    export class MiniGameStorageBackend implements fl.storage.IStorageBackend {
        private readonly _options;
        private readonly _memoryFallback;
        constructor(_options?: MiniGameStorageBackendOptions);
        /**
         * 读取指定键的字符串值。
         * @param key 完整存储键。
         * @returns 字符串值，不存在时返回 `null`。
         */
        getItem(key: string): string | null;
        /**
         * 写入指定键的字符串值。
         * @param key 完整存储键。
         * @param value 待存储文本。
         */
        setItem(key: string, value: string): void;
        /**
         * 删除指定键。
         * @param key 完整存储键。
         */
        removeItem(key: string): void;
        /**
         * 清空全部存储内容。
         */
        clear(): void;
        /**
         * 获取当前小游戏存储中的全部键名列表。
         * @returns 全部键名数组。
         */
        getAllKeys(): string[];
        private readHostKeys;
        private resolveValidHost;
        private resolveMemory;
    }
}
declare module "adapter/minigame/lifecycle/minigame-lifecycle-binder" {
    import * as fl from "src/fl-framework-core";
    import { MiniGameHost } from "adapter/minigame/minigame-types";
    /**
     * 小游戏系统生命周期与低内存协同绑定配置。
     */
    export interface MiniGameLifecycleOptions {
        /** 可选显式注入的小游戏宿主对象（如 `wx` 或 `tt`）。 */
        host?: MiniGameHost | null;
        /** 可选关联的音频模块（不传则自动查询已注册的 `AudioModule`）。 */
        audioModule?: fl.audio.IAudioModule | null;
        /** 可选关联的定时器模块（配合 `pauseTimersOnHide` 使用）。 */
        timerModule?: fl.timer.ITimerModule | null;
        /** 可选关联的资源模块（在收到系统 `onMemoryWarning` 时自动执行低内存清理）。 */
        assetModule?: fl.asset.IFLAssetModule | null;
        /** 退至后台（`onHide`）时是否自动暂停 `TimerModule` 并在切回前台时恢复，默认 `false`。 */
        pauseTimersOnHide?: boolean;
        /** 收到系统低内存告警时是否自动调用 `FLAssetModule.runLowMemoryCleanup`，默认 `true`。 */
        cleanupAssetsOnMemoryWarning?: boolean;
        /** 判定为严重内存告警（`"critical"`）的系统告警阈值，默认 `15`（Android `TRIM_MEMORY_RUNNING_CRITICAL`）。 */
        criticalMemoryWarningLevel?: number;
        /** 可选业务侧前台恢复附加回调。 */
        onShow?: (res?: unknown) => void;
        /** 可选业务侧后台挂起附加回调。 */
        onHide?: () => void;
        /** 可选业务侧低内存告警附加回调。 */
        onMemoryWarning?: (level: fl.asset.AssetLowMemoryLevel, rawLevel?: number) => void;
    }
    /**
     * 小游戏系统生命周期监听订阅句柄。
     */
    export interface MiniGameLifecycleSubscription {
        /**
         * 解绑全部已注册的小游戏生命周期与内存告警回调。
         */
        dispose(): void;
    }
    /**
     * 将微信/抖音小游戏前后台切换、系统音频打断（来电/激励广告）及低内存告警自动桥接到框架模块。
     * @param options 生命周期桥接参数。
     * @returns 可解绑的订阅句柄。
     */
    export function bindMiniGameLifecycle(options?: MiniGameLifecycleOptions): MiniGameLifecycleSubscription;
}
declare module "adapter/minigame/bootstrap/minigame-adapter-bootstrap" {
    import { MiniGameLifecycleOptions, MiniGameLifecycleSubscription } from "adapter/minigame/lifecycle/minigame-lifecycle-binder";
    import { MiniGameHost } from "adapter/minigame/minigame-types";
    /**
     * 一键装配微信/抖音小游戏跨宿主薄适配层的配置项。
     */
    export interface MiniGameAdapterBootstrapOptions {
        /** 可选显式传入的小游戏宿主对象（如 `wx` 或 `tt`）；未传时自动探测全局宿主。 */
        host?: MiniGameHost | null;
        /** 是否将 `MiniGameHttpTransportBackend` 注入到 `HttpModule`，默认 `true`。 */
        bindHttp?: boolean;
        /** 是否将独立 `SocketTask` 工厂注入到 `NetworkModule`，默认 `true`。 */
        bindNetworkSocket?: boolean;
        /** 是否将 `MiniGameStorageBackend` 注入到 `StorageModule`，默认 `true`。 */
        bindStorage?: boolean;
        /** 是否自动绑定前后台焦点、音频中断恢复与低内存清理生命周期，默认 `true`。 */
        bindLifecycle?: boolean | Omit<MiniGameLifecycleOptions, "host">;
    }
    /**
     * 小游戏适配层一键安装返回句柄。
     */
    export interface MiniGameAdapterBootstrapHandle {
        /** 本次是否成功检测到小游戏宿主并完成挂载。 */
        readonly installed: boolean;
        /** 检测到的宿主对象或 `null`。 */
        readonly host: MiniGameHost | null;
        /** 生命周期监听订阅句柄。 */
        readonly lifecycle: MiniGameLifecycleSubscription | null;
        /**
         * 解绑小游戏系统生命周期监听。
         */
        dispose(): void;
    }
    /**
     * 按需为当前进程安装微信/抖音小游戏传输、存储与生命周期适配（在非小游戏 H5/Native 环境下若未显式传入 `host` 则安全空转返回 `installed: false`）。
     * @param options 装配选项。
     * @returns 安装结果与生命周期解绑句柄。
     */
    export function installMiniGameAdapters(options?: MiniGameAdapterBootstrapOptions): MiniGameAdapterBootstrapHandle;
}
declare module "adapter/minigame/index" {
    /**
     * 微信 / 抖音 / 渠道小游戏跨宿主薄适配层公共导出。
     */
    export * from "adapter/minigame/minigame-types";
    export * from "adapter/minigame/http/minigame-http-transport-backend";
    export * from "adapter/minigame/network/minigame-net-socket";
    export * from "adapter/minigame/storage/minigame-storage-backend";
    export * from "adapter/minigame/lifecycle/minigame-lifecycle-binder";
    export * from "adapter/minigame/bootstrap/minigame-adapter-bootstrap";
}
declare module "src/entries/subpaths/fl-framework.minigame" {
    export * from "adapter/minigame/index";
}
declare module "src/entries/subpaths/fl-framework.mvvm" {
    /**
     * `fl-framework/mvvm` 按需子路径入口。
     * 供需要 MobX 响应式状态绑定的业务模块或分包独立引入，避免小游戏主包被动携带 MobX。
     */
    export * from "src/mvvm/index";
    export * as mvvm from "src/mvvm/index";
}
declare module "src/entries/subpaths/fl-framework.protobuf" {
    /**
     * `fl-framework/protobuf` 按需子路径入口。
     * 供使用 Protobuf 协议的项目或子包独立引入，避免未使用 Protobuf 的小游戏携带 `protobufjs`。
     */
    export * from "src/network/extensions/protobuf/index";
    export * as protobuf from "src/network/extensions/protobuf/index";
}
declare module "src/mvvm/reactive-model" {
    export {};
}
declare module "src/network/decorator/index" {
    export * from "src/network/decorator/net-decorator";
}
declare module "src/network/interface/i-net-interface" {
    import { NetBlobLike } from "src/network/enum/net-enum";
    /** WebSocket 消息数据类型。 */
    export type WSData = string | ArrayBufferLike | NetBlobLike | ArrayBufferView;
    /** WebSocket 协议回调函数类型。 */
    export type WSCallFunc = (cmd: number, data: any) => void;
    /** WebSocket 事件回调函数类型。 */
    export type WebSocketFunc = (event: any) => void;
    /** WebSocket 消息回调函数类型。 */
    export type WSMessageFunc = (msg: WSData) => void;
    /** 请求协议对象。 */
    export interface IResquestProtocol {
        /** 协议编号。 */
        cmd: number;
        /** 协议数据。 */
        data: any;
    }
    /** 响应协议对象。 */
    export interface IResponseProtocol {
        /** 协议编号。 */
        cmd: number;
        /** 业务错误码。 */
        errorCode: number;
        /** 协议数据。 */
        data: any;
        /** 可选的接口名称。 */
        apiName?: string;
    }
    /** WebSocket 请求对象。 */
    export interface WSRequestObject {
        /** 待发送的底层数据缓冲区。 */
        buffer: WSData;
        /** 等待响应的消息命令号。 */
        rspCmd: number;
        /** 等待响应时绑定的回调对象。 */
        rspObject?: WSCallbackObject | null;
        /** 等待响应时附带的业务自定义数据。 */
        rspUserdata?: any | null;
    }
    /** WebSocket 回调对象。 */
    export interface WSCallbackObject {
        /** 回调目标对象。 */
        target?: any;
        /** 回调函数。 */
        callback: WSCallFunc;
        /** 可选的消息命令号。 */
        cmd?: number;
    }
    /** 通用包头标记。 */
    export const HeaderFlag: {
        /** 普通消息。 */
        NORMAL: number;
        /** 压缩消息。 */
        COMPRESSED: number;
    };
}
declare module "src/network/interface/i-packet-handler" {
    /**
     * 数据包处理器接口。
     * 用于抽象更上层的消息包处理扩展点。
     */
    export interface IPacketHandler {
    }
}
declare module "src/network/interface/handler/i-message-handler" {
    /**
     * 消息处理器接口。
     */
    export interface IMessageHandler {
        /**
* 注册操作。
*/
        register(): void;
    }
}
declare module "src/network/interface/message/i-push-message" {
    /**
     * 推送消息接口。
     * 业务层可基于该接口定义服务端主动推送的消息类型。
     */
    export interface IPushMessage {
    }
}
declare module "src/network/interface/message/i-request-message" {
    /**
     * 请求消息接口。
     * 业务层可基于该接口定义统一的请求消息类型。
     */
    export interface IRequestMessage {
    }
}

declare module "src/mvvm/mobx/mobx" {
    export type Lambda = () => void;
    export type IReactionDisposer = () => void;
    export class ObservableMap<K = any, V = any> extends Map<K, V> {}
    export class ObservableSet<T = any> extends Set<T> {}
    export const observable: any;
    export const action: any;
    export const computed: any;
    export const makeObservable: any;
    export const autorun: any;
    export const runInAction: any;
    export const isObservable: any;
    export const reaction: any;
    export const observe: any;
    export const isComputed: any;
    export const isAction: any;
    export const toJS: any;
}

declare module "protobufjs/light" {
    export * from "protobufjs";
}

declare module "fl-framework" {
    export * from "src/entries/fl-framework.godot";
}
declare module "fl-framework/mvvm" {
    export * from "src/entries/subpaths/fl-framework.mvvm";
}
declare module "fl-framework/protobuf" {
    export * from "src/entries/subpaths/fl-framework.protobuf";
}
declare module "fl-framework/profiler" {
    export * from "src/entries/subpaths/fl-framework.profiler";
}
declare module "fl-framework/hot-update" {
    export * from "src/entries/subpaths/fl-framework.hot-update.godot";
}
declare module "fl-framework/minigame" {
    export * from "src/entries/subpaths/fl-framework.minigame";
}
declare module "fl-framework/datatable" {
    export * from "src/entries/subpaths/fl-framework.datatable";
}
declare module "fl-framework/full" {
    export * from "src/entries/fl-framework.godot";
    export * as mvvm from "src/entries/subpaths/fl-framework.mvvm";
    export * as protobuf from "src/entries/subpaths/fl-framework.protobuf";
    export * as minigame from "src/entries/subpaths/fl-framework.minigame";
    export * as datatable from "src/entries/subpaths/fl-framework.datatable";
    export * from "src/entries/subpaths/fl-framework.profiler";
    export * from "src/entries/subpaths/fl-framework.hot-update.godot";
}
