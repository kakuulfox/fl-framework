
import { FLLogger } from "../base/fl-logger";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import {
    MVVMConfig,
    MVVMInstance,
    ArrayElementType,
    IReactionDisposer,
    Lambda,
    action,
    isObservable,
    observable,
    observe,
    reaction,
    runInAction,
    toJS
} from './i-mvvm-type';
import { ObservableMap, ObservableSet } from './mobx/mobx';


const NO_CONTEXT_KEY = Symbol("mvvm.no_context");

/**
 * MVVM 核心类
 * @template M 模型类型
 * @template T 被追踪的属性集合
 */
export class MVVM<M extends object, T extends keyof M = keyof M> implements MVVMInstance<M, T>{
    private _trackedModel: Partial<M>;
    private readonly _trackedKeySet: Set<PropertyKey>;
    private readonly _applySingleSync: (property: PropertyKey, value: unknown) => void;
    private readonly _applyModelSync: (updates: Partial<Pick<M, T>>) => void;
    private readonly _flushPendingBatchAction: () => void;
    private readonly _boundFlushBatchTimer: () => void;
    private _disposers: Set<IReactionDisposer | Lambda> = new Set();
    private _batchQueue: Map<string, () => void> = new Map();
    private _pendingModelUpdates: Partial<Pick<M, T>> | null = null;
    private _batchTimeout: ReturnType<typeof setTimeout> | null = null;
    private _contextSubscriptions: Map<any, Map<string, Set<IReactionDisposer | Lambda>>> = new Map();
    private _propertySubscriptions: Map<string, Map<any, Set<IReactionDisposer | Lambda>>> = new Map();
    private _arrayElementObservers: Map<string, Set<Lambda>> = new Map();
    private _valueCache = new WeakMap();
    private _computedIdCounter = 0;

    /**
     * 记录订阅与上下文/属性索引的映射关系。
     * @param key 订阅键。
     * @param disposer 订阅释放函数。
     * @param context 可选上下文。
     */
    private _trackSubscription(key: string, disposer: IReactionDisposer | Lambda, context?: any): void {
        const contextKey = context ?? NO_CONTEXT_KEY;

        if (!this._propertySubscriptions.has(key)) {
            this._propertySubscriptions.set(key, new Map());
        }
        const contextMap = this._propertySubscriptions.get(key)!;
        if (!contextMap.has(contextKey)) {
            contextMap.set(contextKey, new Set());
        }
        contextMap.get(contextKey)!.add(disposer);

        if (context == null) {
            return;
        }

        if (!this._contextSubscriptions.has(context)) {
            this._contextSubscriptions.set(context, new Map());
        }
        const propertyMap = this._contextSubscriptions.get(context)!;
        if (!propertyMap.has(key)) {
            propertyMap.set(key, new Set());
        }
        propertyMap.get(key)!.add(disposer);
    }

    /**
     * 释放单个订阅并清理对应索引。
     * @param disposer 订阅释放函数。
     * @param key 订阅键。
     * @param context 可选上下文。
     */
    private _disposeSubscription(disposer: IReactionDisposer | Lambda, key?: string, context?: any): void {
        if (!this._disposers.has(disposer)) {
            return;
        }

        this._disposers.delete(disposer);
        disposer();

        if (!key) {
            return;
        }

        const contextKey = context ?? NO_CONTEXT_KEY;
        const contextMap = this._propertySubscriptions.get(key);
        if (contextMap?.has(contextKey)) {
            const disposers = contextMap.get(contextKey)!;
            disposers.delete(disposer);
            if (disposers.size === 0) {
                contextMap.delete(contextKey);
            }
            if (contextMap.size === 0) {
                this._propertySubscriptions.delete(key);
            }
        }

        if (context == null) {
            return;
        }

        const propertyMap = this._contextSubscriptions.get(context);
        if (propertyMap?.has(key)) {
            const disposers = propertyMap.get(key)!;
            disposers.delete(disposer);
            if (disposers.size === 0) {
                propertyMap.delete(key);
            }
            if (propertyMap.size === 0) {
                this._contextSubscriptions.delete(context);
            }
        }
    }

    /**
     * 创建一个 MVVM 实例
     * @param model 数据模型
     * @param config 配置选项
     */
    constructor(
        model: M,
        private config: MVVMConfig<M, T> = {}
    ) {
        // 应用默认配置
        this.config = {
            shallow: false,
            batchUpdates: true,
            observeArrayElements: false,
            optimizePropertyTracking: true,
            enableIntelliSense: true,
            debugMode: false,
            debugDepth: 3,
            rawValueCaching: true,
            ...config
        };

        // 创建追踪模型（在进入 MobX Proxy 前一次性采集追踪键集合）
        const trackedKeys: PropertyKey[] = [];
        this._trackedModel = this._createTrackedModel(model, trackedKeys);
        this._trackedKeySet = new Set<PropertyKey>(trackedKeys);
        this._applySingleSync = action((property: PropertyKey, value: unknown) => {
            (this._trackedModel as any)[property] = value;
        });
        this._applyModelSync = action((updates: Partial<Pick<M, T>>) => {
            const target = this._trackedModel as Record<PropertyKey, unknown>;
            for (const key in updates) {
                if (Object.prototype.hasOwnProperty.call(updates, key)) {
                    target[key] = (updates as Record<PropertyKey, unknown>)[key];
                }
            }
        });
        this._flushPendingBatchAction = action(() => {
            if (this._pendingModelUpdates) {
                const pendingUpdates = this._pendingModelUpdates as Record<PropertyKey, unknown>;
                this._pendingModelUpdates = null;
                const target = this._trackedModel as Record<PropertyKey, unknown>;
                for (const key in pendingUpdates) {
                    if (Object.prototype.hasOwnProperty.call(pendingUpdates, key)) {
                        target[key] = pendingUpdates[key];
                    }
                }
            }
            if (this._batchQueue.size > 0) {
                this._batchQueue.forEach((fn) => fn());
                this._batchQueue.clear();
            }
        });
        this._boundFlushBatchTimer = () => {
            this._batchTimeout = null;
            this._flushPendingBatchAction();
        };

        // 自动观察数组元素
        this._autoObserveArrayElements();

        // 开发环境集成
        if (this.config.debugMode) {
            this.integrateDevTools();
        }
    }

    /**
     * 获取追踪模型实例
     */
    get trackedModel(): Partial<M> {
        return this._trackedModel;
    }

    /**
     * 创建追踪模型
     * @private
     * @param model 原始模型
     * @returns 追踪模型
     */
    private _createTrackedModel(model: M, outTrackedKeys: PropertyKey[]): Partial<M> {
        let rawTarget: Partial<M>;
        // 如果没有启用属性追踪优化，返回完整模型
        if (!this.config.optimizePropertyTracking) {
            rawTarget = model;
        } else if (this.config.pickProperties) {
            // 使用 pickProperties 选择属性
            rawTarget = this.config.pickProperties(model);
        } else if (this.config.filterProperty) {
            // 使用 filterProperty 过滤属性
            const filtered: Partial<M> = {};
            for (const key in model) {
                if (this.config.filterProperty(key, model[key])) {
                    filtered[key] = model[key];
                }
            }
            rawTarget = filtered;
        } else {
            rawTarget = model;
        }
        const keys = Object.keys(rawTarget);
        for (let i = 0; i < keys.length; i++) {
            outTrackedKeys.push(keys[i]);
        }
        return this._makeObservable(rawTarget);
    }

    /**
     * 使模型对象可观察
     * @private
     * @template T 对象类型
     * @param obj 要观察的对象
     * @returns 可观察对象
     */
    private _makeObservable<T extends object>(obj: T): T {
        if (this.config.shallow) {
            return observable(obj, undefined, { deep: false });
        }
        return observable(obj);
    }

    /**
     * 自动观察数组元素
     * @private
     */
    private _autoObserveArrayElements(): void {
        if (!this.config.observeArrayElements) return;

        // 遍历追踪模型的所有属性
        for (const key in this._trackedModel) {
            const value = (this._trackedModel as any)[key];

            // 如果是数组，观察其元素
            if (Array.isArray(value) && isObservable(value)) {
                this._observeArrayElements(key, value);
            }
        }
    }

    /**
     * 观察数组元素
     * @private
     * @param arrayKey 数组属性名
     * @param array 数组实例
     */
    private _observeArrayElements(arrayKey: string, array: any[]): void {
        const disposers = new Set<Lambda>();

        // 观察整个数组的变化（添加/删除元素）
        disposers.add(observe(array, (change) => {
            if (change.type === 'splice') {
                // 新元素添加时观察它们
                change.added.forEach((item, index) => {
                    const itemIndex = change.index + index;
                    this._observeArrayElement(arrayKey, itemIndex, item);
                });

                // 移除元素时清理观察器
                change.removed.forEach((_, index) => {
                    const itemIndex = change.index + index;
                    this._cleanupArrayElementObserver(arrayKey, itemIndex);
                });
            }
        }));


        // 观察现有元素
        array.forEach((item, index) => {
            this._observeArrayElement(arrayKey, index, item);
        });

        this._arrayElementObservers.set(arrayKey, disposers);
    }

    /**
     * 观察单个数组元素
     * @private
     * @param arrayKey 数组属性名
     * @param index 元素索引
     * @param item 元素值
    */
    private _observeArrayElement(arrayKey: string, index: number, item: any): void {
        if (!isObservable(item) && typeof item === 'object' && item !== null) {
            // 如果元素不是可观察的，但它是对象，则使其可观察
            (this._trackedModel as any)[arrayKey][index] = observable(item);
        }
    }

    /**
     * 清理数组元素的观察器
     * @private
     * @param arrayKey 
     * @param index 
     */
    private _cleanupArrayElementObserver(arrayKey: string, index: number): void {
        const key = `${arrayKey}[${index}]`;
        const elementDisposers = this._arrayElementObservers.get(key);
        if (elementDisposers) {
            elementDisposers.forEach(disposer => disposer());
            this._arrayElementObservers.delete(key);
        }
    }

    /**
     * 更新模型数据（只允许更新被追踪的属性）
     * @param updates 要更新的属性（只包含被追踪的属性）
    */
    updateModel(updates: Partial<Pick<M, T>>): void {
        // 开发环境类型检查
        if (this.config.enableUpdateTypeCheck) {
            this._checkUpdateProperties(updates);
        }

        if (this.config.batchUpdates) {
            const pending = (this._pendingModelUpdates ??= {}) as Record<PropertyKey, unknown>;
            for (const key in updates) {
                if (Object.prototype.hasOwnProperty.call(updates, key)) {
                    pending[key] = (updates as Record<PropertyKey, unknown>)[key];
                }
            }
            this._scheduleBatchFlush();
        } else {
            this._applyModelSync(updates);
        }
    }

    /**
     * 更新单个模型属性（高效方式）
     * @template K 属性类型
     * @param property 要更新的属性名
     * @param value 新的属性值
     */
    updateProperty<K extends T>(property: K, value: M[K]): void {
        // 开发环境类型检查
        if (this.config.enableUpdateTypeCheck) {
            this._checkSingleProperty(property, value);
        }

        if (this.config.batchUpdates) {
            const pending = (this._pendingModelUpdates ??= {}) as Record<PropertyKey, unknown>;
            pending[property] = value;
            this._scheduleBatchFlush();
        } else {
            this._applySingleSync(property, value);
        }
    }

    /**
     * 检查单个更新属性是否有效
     * @private
     * @template K 属性类型
     * @param property 属性名
     * @param value 属性值
     */
    private _checkSingleProperty<K extends T>(property: K, value: M[K]): void {
        // 检查属性是否被追踪
        if (!this._trackedKeySet.has(property)) {
            FLLogger.warn(`[MVVM] Attempting to update non-tracked property "${String(property)}". This property is not being tracked and will be ignored.`);
        }

        // 检查属性类型是否匹配
        const trackedValue = this._trackedModel[property];

        if (trackedValue !== undefined && value !== undefined) {
            const trackedType = typeof trackedValue;
            const updateType = typeof value;

            if (trackedType !== updateType) {
                FLLogger.warn(`[MVVM] Type mismatch for property "${String(property)}". Tracked type: ${trackedType}, Update type: ${updateType}.`);
            }
        }
    }

    /**
     * 检查更新属性是否有效
     * @private
     * @param updates 要更新的属性
     */
    private _checkUpdateProperties(updates: Partial<Pick<M, T>>): void {
        for (const key in updates) {
            if (Object.prototype.hasOwnProperty.call(updates, key)) {
                // 检查属性是否被追踪
                if (!this._trackedKeySet.has(key)) {
                    FLLogger.warn(`[MVVM] Attempting to update non-tracked property "${key}". This property is not being tracked and will be ignored.`);
                }

                // 检查属性类型是否匹配
                const trackedValue = this._trackedModel[key as T];
                const updateValue = updates[key as T];

                if (trackedValue !== undefined && updateValue !== undefined) {
                    const trackedType = typeof trackedValue;
                    const updateType = typeof updateValue;

                    if (trackedType !== updateType) {
                        FLLogger.warn(`[MVVM] Type mismatch for property "${key}". Tracked type: ${trackedType}, Update type: ${updateType}.`);
                    }
                }
            }
        }
    }

    private _scheduleBatchFlush(): void {
        if (!this._batchTimeout) {
            this._batchTimeout = setTimeout(this._boundFlushBatchTimer, 0);
        }
    }

    /**
     * 批量更新处理
     * @private
     * @param updateFn 更新函数
     * @param key 更新键值
     */
    private _batchUpdate(updateFn: () => void, key: string): void {
        this._batchQueue.set(key, updateFn);
        this._scheduleBatchFlush();
    }

    /**
     * 将响应式值转换为原始值（深度转换）
     * @template V 值类型
     * @param value 响应式值
     * @returns 原始值
     */
    toRaw<V>(value: V): V {
        if (typeof value !== 'object' || value === null) {
            return value;
        }
        // 可观察对象是原地变更的代理引用，不能用 WeakMap 永久缓存旧快照。
        if (!this.config.rawValueCaching || isObservable(value)) {
            return toJS(value);
        }

        if (this._valueCache.has(value)) {
            return this._valueCache.get(value);
        }

        const rawValue = toJS(value);
        this._valueCache.set(value, rawValue);
        return rawValue;
    }

    /**
     * 将响应式值转换为原始值（浅转换）
     * @template V 值类型
     * @param value 响应式值
     * @returns 原始值（仅转换第一层）
     */
    toRawShallow<V>(value: V): V {
        if (value === null || typeof value !== 'object') {
            return value;
        }

        if (Array.isArray(value)) {
            return [...value] as any;
        }

        const result: any = {};
        for (const key in value) {
            if (Object.prototype.hasOwnProperty.call(value, key)) {
                result[key] = value[key];
            }
        }
        return result;
    }

    /**
     * 获取属性的原始值（深度转换）
     * @template K 属性类型
     * @param property 属性名
     * @returns 属性的原始值
     */
    getRawValue<K extends T>(property: K): M[K] {
        return this.toRaw(this._trackedModel[property] as M[K]);
    }

    /**
     * 获取属性的原始值（浅转换）
     * @template K 属性类型
     * @param property 属性名
     * @returns 属性的原始值（仅转换第一层）
     */
    getRawValueShallow<K extends T>(property: K): M[K] {
        return this.toRawShallow(this._trackedModel[property] as M[K]);
    }

    /**
     * 获取整个模型的原始值（深度转换）
     * @returns 模型的原始值
     */
    getRawModel(): M {
        return this.toRaw(this._trackedModel) as M;
    }

    /**
     * 获取整个模型的原始值（浅转换）
     * @returns 模型的原始值（仅转换第一层）
     */
    getRawModelShallow(): M {
        return this.toRawShallow(this._trackedModel) as M;
    }

    /**
     * 订阅模型数据属性变化
     * @param property 要订阅的属性
     * @param callback 变化回调
     * @param context 上下文对象（用于分组订阅）
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribe<K extends T>(
        property: K,
        callback: (newValue: M[K], oldValue: M[K]) => void,
        context?: any,
        options: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: M[K], oldValue: M[K]) => boolean;
        } = {}
    ): () => void {
        const { fireImmediately = true, throttle, compare } = options;

        // 智能提示检查
        if (this.config.enableIntelliSense) {
            this._intelliSenseCheck(property);
        }

        const disposer = reaction(
            () => this._trackedModel[property] as M[K],
            (newValue, oldValue) => callback(newValue, oldValue as M[K]),
            {
                fireImmediately,
                delay: throttle,
                equals: compare
            }
        );

        this._disposers.add(disposer);

        // 存储上下文关联
        const key = String(property);
        this._trackSubscription(key, disposer, context);

        return () => {
            this._disposeSubscription(disposer, key, context);
        };
    }

    /**
     * 智能提示检查（开发环境）
     * @private
     * @param property 属性名
     */
    private _intelliSenseCheck<K extends T>(property: K): void {
        // 检查属性是否在追踪模型中
        if (!this._trackedKeySet.has(property) && !Object.prototype.hasOwnProperty.call(this._trackedModel, property)) {
            FLLogger.warn(`[MVVM IntelliSense] Property "${String(property)}" is not being tracked.`);
            return;
        }

        const value = this._trackedModel[property];

        // 检查属性是否可订阅
        if (typeof value === 'function') {
            FLLogger.warn(`[MVVM IntelliSense] Property "${String(property)}" is a function and may not be subscribable.`);
        }
    }

    /**
     * 订阅数组元素变化
     * @param arrayKey 数组属性名
     * @param index 元素索引
     * @param callback 变化回调
     * @param context 上下文对象（用于分组订阅）
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribeArrayElement<K extends T, V extends ArrayElementType<M[K]>>(
        arrayKey: K,
        index: number,
        callback: (newValue: V, oldValue: V) => void,
        context?: any,
        options: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        } = {}
    ): () => void {
        const { fireImmediately = true, throttle, compare } = options;

        const array = this._trackedModel[arrayKey];
        if (!Array.isArray(array)) {
            throw new FlFrameworkException(`Property ${String(arrayKey)} is not an array`);
        }

        const disposer = reaction(
            () => array[index] as V,
            (newValue, oldValue) => callback(newValue, oldValue as V),
            {
                fireImmediately,
                delay: throttle,
                equals: compare
            }
        );

        this._disposers.add(disposer);

        // 存储上下文关联
        const key = `${String(arrayKey)}[${index}]`;
        this._trackSubscription(key, disposer, context);

        return () => {
            this._disposeSubscription(disposer, key, context);
        };
    }

    /**
     * 订阅计算属性
     * @param computedFn 计算函数
     * @param callback 变化回调
     * @param context 上下文对象（用于分组订阅）
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribeComputed<V>(
        computedFn: () => V,
        callback: (newValue: V, oldValue: V) => void,
        context?: any,
        options: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        } = {}
    ): () => void {
        const { fireImmediately = true, throttle, compare } = options;

        const disposer = reaction(
            computedFn,
            (newValue, oldValue) => callback(newValue, oldValue as V),
            {
                fireImmediately,
                delay: throttle,
                equals: compare
            }
        );

        this._disposers.add(disposer);

        // 存储上下文关联（使用递增唯一键，避免同构闭包 toString() 冲突与源码序列化开销）
        const key = `$computed_${++this._computedIdCounter}`;
        this._trackSubscription(key, disposer, context);

        return () => {
            this._disposeSubscription(disposer, key, context);
        };
    }

    /**
     * 取消特定上下文的所有订阅
     * @param context 上下文对象
     */
    unSubscribeByContext(context: any): void {
        if (this._contextSubscriptions.has(context)) {
            const propertyMap = this._contextSubscriptions.get(context)!;

            propertyMap.forEach((disposers, propertyKey) => {
                // 实际取消订阅
                disposers.forEach(disposer => {
                    if (this._disposers.has(disposer)) {
                        this._disposers.delete(disposer);
                        disposer(); // 调用 disposer 取消订阅
                    }
                });

                // 清理属性映射
                if (this._propertySubscriptions.has(propertyKey)) {
                    const contextMap = this._propertySubscriptions.get(propertyKey)!;
                    contextMap.delete(context);
                    if (contextMap.size === 0) {
                        this._propertySubscriptions.delete(propertyKey);
                    }
                }
            });

            this._contextSubscriptions.delete(context);
        }
    }

    /**
     * 取消特定属性的所有订阅
     * @template K 属性类型
     * @param property 属性名
     */
    unSubscribeByProperty<K extends T>(property: K): void {
        const key = String(property);
        if (this._propertySubscriptions.has(key)) {
            const contextMap = this._propertySubscriptions.get(key)!;

            contextMap.forEach((disposers, context) => {
                disposers.forEach(disposer => {
                    if (this._disposers.has(disposer)) {
                        this._disposers.delete(disposer);
                        disposer();
                    }
                });

                // 清理上下文映射
                if (this._contextSubscriptions.has(context)) {
                    const propertyMap = this._contextSubscriptions.get(context)!;
                    propertyMap.delete(key);
                    if (propertyMap.size === 0) {
                        this._contextSubscriptions.delete(context);
                    }
                }
            });

            this._propertySubscriptions.delete(key);
        }
    }

    /**
     * 取消特定上下文和属性的订阅
     * @param context 上下文对象
     * @param property 属性名
     */
    unSubscribeByContextAndProperty(context: any, property: T): void {
        const key = String(property);

        // 从属性映射中移除
        if (this._propertySubscriptions.has(key)) {
            const contextMap = this._propertySubscriptions.get(key)!;
            if (contextMap.has(context)) {
                const disposers = contextMap.get(context)!;
                // 实际取消订阅
                disposers.forEach(disposer => {
                    if (this._disposers.has(disposer)) {
                        this._disposers.delete(disposer);
                        disposer(); // 调用 disposer 取消订阅
                    }
                });
                contextMap.delete(context);
                if (contextMap.size === 0) {
                    this._propertySubscriptions.delete(key);
                }
            }
        }

        // 从上下文映射中移除
        if (this._contextSubscriptions.has(context)) {
            const propertyMap = this._contextSubscriptions.get(context)!;
            if (propertyMap.has(key)) {
                propertyMap.delete(key);
                if (propertyMap.size === 0) {
                    this._contextSubscriptions.delete(context);
                }
            }
        }
    }

    /**
     * 取消所有订阅
     */
    unSubscribeAll(): void {
        // 清理所有订阅
        this._disposers.forEach(disposer => disposer());
        this._disposers.clear();

        // 清理数组元素观察器
        this._arrayElementObservers.forEach(disposers => {
            disposers.forEach(disposer => disposer());
        });
        this._arrayElementObservers.clear();

        // 清理批量更新定时器
        if (this._batchTimeout !== null) {
            clearTimeout(this._batchTimeout);
            this._batchTimeout = null;
        }
        this._pendingModelUpdates = null;
        this._batchQueue.clear();

        // 清理订阅映射
        this._contextSubscriptions.clear();
        this._propertySubscriptions.clear();

        // 清理值缓存
        this._valueCache = new WeakMap();
    }

    /**
     * 销毁 MVVM 实例，清理所有资源
     */
    destroy(): void {
        this.unSubscribeAll();
    }

    /**
     * 调试日志方法
     * @private
     * @param value 要记录的值
     * @param depth 递归深度
     * @returns 调试友好的值
     */
    private _debugLog(value: any, depth = 0): any {
        if (!this.config.debugMode) return value;

        const maxDepth = this.config.debugDepth || 3;
        if (depth > maxDepth) return '[Max Depth]';

        // 基本类型直接返回
        if (value === null || typeof value !== 'object') {
            return value;
        }

        // 处理数组
        if (Array.isArray(value)) {
            return value.map(item => this._debugLog(item, depth + 1));
        }

        // 处理对象
        const result: Record<string, any> = {};
        for (const key in value) {
            if (Object.prototype.hasOwnProperty.call(value, key)) {
                result[key] = this._debugLog(value[key], depth + 1);
            }
        }
        return result;
    }

    /**
     * 输出模型状态到控制台
     */
    logModel(): void {
        FLLogger.info('Tracked Model:', this._debugLog(this._trackedModel));
    }

    /**
     * 集成浏览器开发者工具
     */
    integrateDevTools(): void {
        if (typeof window === 'undefined') return;

        // 在全局对象中暴露 MVVM 实例
        (window as any).__MVVM_DEBUG__ = this;

        FLLogger.info('MVVM DevTools integrated. Access via window.__MVVM_DEBUG__');
    }
}


// export function createMVVM<M extends object, C extends MVVMConfig<M>>(
//     model: M,
//     config?: C
// ): MVVMInstance<M, TrackedProperties<M, C>> {
//     return new MVVM(model, config) as any;
// }


/**
 * 创建优化的 MVVM 实例
 * @template M 模型类型
 * @template T 被追踪的属性集合
 * @param model 数据模型
 * @param config 配置选项
 * @returns MVVM 实例
 */
export function createMVVM<M extends object, T extends keyof M = keyof M>(
    model: M,
    config: MVVMConfig<M, T> = {}
): MVVMInstance<M, T> {
    return new MVVM(model, config);
}



/**
 * 类型守卫：检查是否为 MVVM 实例
 * @param obj 任意对象
 * @returns 是否为 MVVM 实例
 */
export function isMVVM(obj: any): obj is MVVM<any> {
    return obj instanceof MVVM;
}

/**
 * 类型守卫：检查是否为可观察对象
 * @param obj 任意对象
 * @returns 是否为可观察对象
 */
export function isObservableObject(obj: any): boolean {
    return isObservable(obj);
}

/**
 * 创建高性能的可观察数组
 * @template T 数组元素类型
 * @param initial 初始数组
 * @returns 可观察数组
 */
export function observableArray<T>(initial: T[] = []): T[] {
    return observable.array(initial);
}

/**
 * 创建高性能的可观察 Map
 * @template K 键类型
 * @template V 值类型
 * @param initial 初始 Map
 * @returns 可观察 Map
 */
export function observableMap<K, V>(initial?: Map<K, V> | [K, V][]): ObservableMap<K, V> {
    return new ObservableMap<K, V>(initial);
}

/**
 * 创建高性能的可观察 Set
 * @template T 集合元素类型
 * @param initial 初始 Set
 * @returns 可观察 Set
 */
export function observableSet<T>(initial?: Set<T> | T[]): ObservableSet<T> {
    return new ObservableSet<T>(initial);
}
