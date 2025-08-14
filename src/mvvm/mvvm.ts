// mvvm.ts
import {
    observable,
    action,
    computed,
    makeObservable,
    autorun,
    IReactionDisposer,
    runInAction,
    isObservable,
    ObservableMap,
    ObservableSet,
    reaction,
    observe,
    Lambda,
    isComputed,
    isAction
} from './mobx/mobx';


import {
    MVVMConfig,
    TrackedProperties,
    MVVMInstance,
    ArrayElementType,
} from './i-mvvm-type';


/**
 * MVVM 核心类
 * @template M 模型类型
 * @template T 被追踪的属性集合
 */
export class MVVM<M extends object, T extends keyof M = keyof M> {
    private _fullModel: M;
    private _trackedModel: Partial<M>;
    private _disposers: Set<IReactionDisposer | Lambda> = new Set();
    private _batchQueue: Map<string, () => void> = new Map();
    private _batchTimeout: ReturnType<typeof setTimeout> | null = null;
    private _contextSubscriptions: Map<any, Map<string, Set<IReactionDisposer | Lambda>>> = new Map();
    private _propertySubscriptions: Map<string, Map<any, Set<IReactionDisposer | Lambda>>> = new Map();
    private _arrayElementObservers: Map<string, Set<Lambda>> = new Map();
    private _computedSubscriptions: Map<any, Set<IReactionDisposer>> = new Map();

    /**
     * 创建一个 MVVM 实例
     * @param model 数据模型
     * @param config 配置选项
     */
    constructor(
        model: M,
        private config: MVVMConfig<M> = {}
    ) {
        // 应用默认配置
        this.config = {
            shallow: false,
            batchUpdates: true,
            observeArrayElements: false,
            optimizePropertyTracking: true,
            enableIntelliSense: true,
            ...config
        };

        // 保存完整模型
        this._fullModel = model;

        // 创建追踪模型
        this._trackedModel = this._createTrackedModel(model);

        // 自动观察数组元素
        this._autoObserveArrayElements();
    }

    /**
     * 获取完整模型实例
     */
    get fullModel(): M {
        return this._fullModel;
    }

    /**
     * 获取追踪模型实例（仅包含被追踪的属性）
     */
    get trackedModel(): Partial<M> {
        return this._trackedModel;
    }

    /**
     * 创建追踪模型
     * @private
     */
    private _createTrackedModel(model: M): Partial<M> {
        // 如果没有启用属性追踪优化，返回完整模型
        if (!this.config.optimizePropertyTracking) {
            return this._makeObservable(model);
        }

        // 使用 pickProperties 选择属性
        if (this.config.pickProperties) {
            // 确保 model 参数保持完整类型
            const picked = this.config.pickProperties(model);
            return this._makeObservable(picked);
        }

        // 使用 filterProperty 过滤属性
        if (this.config.filterProperty) {
            const filtered: Partial<M> = {};
            for (const key in model) {
                if (this.config.filterProperty(key, model[key])) {
                    filtered[key] = model[key];
                }
            }
            return this._makeObservable(filtered);
        }

        // 默认返回完整模型
        return this._makeObservable(model);
    }

    /**
     * 使模型对象可观察
     * @private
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
     * 批量更新处理
     * @private
     */
    private _batchUpdate(updateFn: () => void, key: string): void {
        if (!this.config.batchUpdates) {
            updateFn();
            return;
        }
        this._batchQueue.set(key, updateFn);
        if (!this._batchTimeout) {
            this._batchTimeout = setTimeout(() => {
                runInAction(() => {
                    this._batchQueue.forEach(fn => fn());
                    this._batchQueue.clear();
                });
                this._batchTimeout = null;
            }, 0);
        }
    }

    /**
     * 更新模型数据
     * @param updates 要更新的属性
     */
    updateModel(updates: Partial<M>): void {
        const updateKey = Object.keys(updates).join(',');
        this._batchUpdate(() => {
            Object.assign(this._fullModel, updates);

            const trackedUpdates: Partial<M> = {};
            for (const key in updates) {
                if (this._trackedModel.hasOwnProperty(key)) {
                    trackedUpdates[key] = updates[key];
                }
            }

            if (Object.keys(trackedUpdates).length > 0) {
                Object.assign(this._trackedModel, trackedUpdates);
            }
        }, updateKey);
    }



    /**
     * 订阅模型数据属性变化
     * @param property 要订阅的属性
     * @param callback 变化回调
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribe<K extends T>(
        property: K,
        callback: (newValue: M[K], oldValue: M[K]) => void,
        context?: any,
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: M[K], oldValue: M[K]) => boolean;
        }
    ): () => void {
        // 检查属性是否在追踪模型中
        if (!this._trackedModel.hasOwnProperty(property)) {
            throw new Error(`Cannot subscribe to non-tracked property: ${String(property)}`);
        }

        // 检查属性是否为可订阅的数据属性
        if (!this._isSubscribableProperty(property)) {
            throw new Error(`Cannot subscribe to non-data property: ${String(property)}`);
        }

        const { fireImmediately = true, throttle, compare } = options || {};

        const disposer = reaction(
            () => this._trackedModel[property],
            (value, prevValue) => {
                if (compare && compare(value, prevValue)) {
                    return;
                }
                callback(value, prevValue);
            },
            {
                fireImmediately,
                delay: throttle
            }
        );

        this._disposers.add(disposer);
        // 存储上下文关联
        if (context) {
            const key = String(property);

            // 属性 → 上下文映射
            if (!this._propertySubscriptions.has(key)) {
                this._propertySubscriptions.set(key, new Map());
            }
            const contextMap = this._propertySubscriptions.get(key)!;
            if (!contextMap.has(context)) {
                contextMap.set(context, new Set());
            }
            contextMap.get(context)!.add(disposer);

            // 上下文 → 属性映射
            if (!this._contextSubscriptions.has(context)) {
                this._contextSubscriptions.set(context, new Map());
            }
            const propertyMap = this._contextSubscriptions.get(context)!;
            if (!propertyMap.has(key)) {
                propertyMap.set(key, new Set());
            }
            propertyMap.get(key)!.add(disposer);
        }

        return () => {
            this._disposers.delete(disposer);
            disposer();
        };
    }

    subscribeArrayElement<K extends T, V extends ArrayElementType<M[K]>>(
        arrayKey: K,
        index: number,
        callback: (newValue: V, oldValue: V) => void,
        context?: any,
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        }
    ): () => void {
        if (!this._trackedModel.hasOwnProperty(arrayKey)) {
            throw new Error(`Array property ${String(arrayKey)} is not being tracked`);
        }

        const array = this._trackedModel[arrayKey];
        if (!Array.isArray(array)) {
            throw new Error(`Property ${String(arrayKey)} is not an array`);
        }

        const { fireImmediately = true, throttle, compare } = options || {};

        const disposer = reaction(
            () => array[index] as V,
            (value, prevValue) => {
                if (compare && compare(value, prevValue)) {
                    return;
                }
                callback(value, prevValue);
            },
            {
                fireImmediately,
                delay: throttle
            }
        );

        this._disposers.add(disposer);

        // 存储上下文关联
        if (context) {
            const key = String(arrayKey);

            // 属性 → 上下文映射
            if (!this._propertySubscriptions.has(key)) {
                this._propertySubscriptions.set(key, new Map());
            }
            const contextMap = this._propertySubscriptions.get(key)!;
            if (!contextMap.has(context)) {
                contextMap.set(context, new Set());
            }
            contextMap.get(context)!.add(disposer);

            // 上下文 → 属性映射
            if (!this._contextSubscriptions.has(context)) {
                this._contextSubscriptions.set(context, new Map());
            }
            const propertyMap = this._contextSubscriptions.get(context)!;
            if (!propertyMap.has(key)) {
                propertyMap.set(key, new Set());
            }
            propertyMap.get(key)!.add(disposer);
        }

        return () => {
            this._disposers.delete(disposer);
            disposer();
        };
    }

    subscribeComputed<V>(
        computedFn: () => V,
        callback: (newValue: V, oldValue: V) => void,
        context?: any,
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        }
    ): () => void {
        const { fireImmediately = true, throttle, compare } = options || {};

        const disposer = reaction(
            computedFn,
            (value, prevValue) => {
                if (compare && compare(value, prevValue)) {
                    return;
                }
                callback(value, prevValue);
            },
            {
                fireImmediately,
                delay: throttle
            }
        );

        this._disposers.add(disposer);

        // 存储上下文关联
        if (context) {
            if (!this._computedSubscriptions.has(context)) {
                this._computedSubscriptions.set(context, new Set());
            }
            this._computedSubscriptions.get(context)!.add(disposer);
        }

        return () => {
            this._disposers.delete(disposer);
            disposer();
        };
    }

    /**
     * 检查属性是否为可订阅的数据属性
     * @private
     */
    private _isSubscribableProperty(property: keyof M): boolean {
        // 如果属性不在追踪模型中，不可订阅
        if (!this._trackedModel.hasOwnProperty(property)) {
            return false;
        }

        const value = this._trackedModel[property];

        // 排除方法
        if (isAction(value)) {
            return false;
        }

        // 排除计算属性
        if (isComputed(value)) {
            return false;
        }

        // 排除函数
        if (typeof value === 'function') {
            return false;
        }

        return true;
    }

    unSubscribeByContext(context: any): void {
        // 清理属性订阅
        if (this._contextSubscriptions.has(context)) {
            const propertyMap = this._contextSubscriptions.get(context)!;

            propertyMap.forEach((disposers, propertyKey) => {
                disposers.forEach(disposer => {
                    this._disposers.delete(disposer);
                    disposer();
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

        // 清理计算属性订阅
        if (this._computedSubscriptions.has(context)) {
            const disposers = this._computedSubscriptions.get(context)!;
            disposers.forEach(disposer => {
                this._disposers.delete(disposer);
                disposer();
            });
            this._computedSubscriptions.delete(context);
        }
    }

    unSubscribeByProperty<K extends T>(property: K): void {
        const key = String(property);
        if (this._propertySubscriptions.has(key)) {
            const contextMap = this._propertySubscriptions.get(key)!;

            contextMap.forEach((disposers, context) => {
                disposers.forEach(disposer => {
                    this._disposers.delete(disposer);
                    disposer();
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

    unSubscribeByContextAndProperty(context: any, property: T): void {
        const key = String(property);

        // 从属性映射中移除
        if (this._propertySubscriptions.has(key)) {
            const contextMap = this._propertySubscriptions.get(key)!;
            if (contextMap.has(context)) {
                const disposers = contextMap.get(context)!;
                disposers.forEach(disposer => {
                    this._disposers.delete(disposer);
                    disposer();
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

    unSubscribeAll(): void {
        // 清理所有订阅
        this._disposers.forEach(disposer => disposer());
        this._disposers.clear();

        // 清理数组元素观察器
        this._arrayElementObservers.forEach(disposers => {
            disposers.forEach(disposer => disposer());
        });
        this._arrayElementObservers.clear();

        // 清理订阅映射
        this._contextSubscriptions.clear();
        this._propertySubscriptions.clear();
        this._computedSubscriptions.clear();

        // 清理批量更新
        if (this._batchTimeout) {
            clearTimeout(this._batchTimeout);
            this._batchTimeout = null;
        }
        this._batchQueue.clear();
    }

    destroy(): void {
        this.unSubscribeAll();
    }


    /**
     * 模型变更回调
     * 由使用者实现
     */
    onModelChanged?: (model: M) => void;


    getInstanceType(): MVVMInstance<M, T> {
        return this as any;
    }
}

/**


/**
 * 创建优化的 MVVM 实例
 * @template M 模型类型
 * @template C 配置类型
 * @param model 数据模型
 * @param config 配置选项
 * @returns MVVM 实例
 */
export function createMVVM<M extends object, C extends MVVMConfig<M>>(
    model: M,
    config?: C
): MVVMInstance<M, TrackedProperties<M, C>> {
    return new MVVM(model, config) as any;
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