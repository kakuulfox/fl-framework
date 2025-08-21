


import {
    MVVMConfig,
    TrackedProperties,
    MVVMInstance,
    ArrayElementType,
    IReactionDisposer,
    Lambda,
    isObservable,
    observable,
    observe,
    reaction,
    runInAction,
} from './i-mvvm-type';
import { ObservableMap, ObservableSet } from './mobx/mobx';


/**
 * MVVM 核心类
 * @template M 模型类型
 * @template T 被追踪的属性集合
 */
export class MVVM<M extends object, T extends keyof M = keyof M> implements MVVMInstance<M, T> {
    private _fullModel: M;
    private _trackedModel: Partial<M>;
    private _disposers: Set<IReactionDisposer | Lambda> = new Set();
    private _batchQueue: Map<string, () => void> = new Map();
    private _batchTimeout: ReturnType<typeof setTimeout> | null = null;
    private _contextSubscriptions: Map<any, Map<string, Set<IReactionDisposer | Lambda>>> = new Map();
    private _propertySubscriptions: Map<string, Map<any, Set<IReactionDisposer | Lambda>>> = new Map();
    private _arrayElementObservers: Map<string, Set<Lambda>> = new Map();

    constructor(
        model: M,
        private config: MVVMConfig<M> = {}
    ) {
        this.config = {
            shallow: false,
            batchUpdates: true,
            observeArrayElements: false,
            optimizePropertyTracking: true,
            ...config
        };

        this._fullModel = model;
        this._trackedModel = this._createTrackedModel(model);
        this._autoObserveArrayElements();
    }

    get fullModel(): M {
        return this._fullModel;
    }

    get trackedModel(): Partial<M> {
        return this._trackedModel;
    }
    /**
     * 订阅属性变化
     * @param property 属性名
     * @param callback 回调函数
     * @param context 上下文
     * @param options 选项
     * @returns 取消订阅函数
     */
    private _createTrackedModel(model: M): Partial<M> {
        if (!this.config.optimizePropertyTracking) {
            return this._makeObservable(model);
        }

        if (this.config.pickProperties) {
            const picked = this.config.pickProperties(model);
            return this._makeObservable(picked);
        }

        if (this.config.filterProperty) {
            const filtered: Partial<M> = {};
            for (const key in model) {
                if (this.config.filterProperty(key, model[key])) {
                    filtered[key] = model[key];
                }
            }
            return this._makeObservable(filtered);
        }

        return this._makeObservable(model);
    }
    /**
     * 订阅属性变化
     * @param property 属性名
     * @param callback 回调函数
     * @param context 上下文
     * @param options 选项
     * @returns 取消订阅函数
     */
    private _makeObservable<T extends object>(obj: T): T {
        if (this.config.shallow) {
            return observable(obj, undefined, { deep: false });
        }
        return observable(obj);
    }
    /**
     * 自动观察数组元素
     */
    private _autoObserveArrayElements(): void {
        if (!this.config.observeArrayElements) return;

        for (const key in this._trackedModel) {
            const value = (this._trackedModel as any)[key];
            if (Array.isArray(value) && isObservable(value)) {
                this._observeArrayElements(key, value);
            }
        }
    }
    /**
     * 观察数组元素变化
     * @param arrayKey 数组属性名
     * @param array 数组
     */
    private _observeArrayElements(arrayKey: string, array: any[]): void {
        const disposers = new Set<Lambda>();

        disposers.add(observe(array, (change) => {
            if (change.type === 'splice') {
                change.added.forEach((item, index) => {
                    const itemIndex = change.index + index;
                    this._observeArrayElement(arrayKey, itemIndex, item);
                });

                change.removed.forEach((_, index) => {
                    const itemIndex = change.index + index;
                    this._cleanupArrayElementObserver(arrayKey, itemIndex);
                });
            }
        }));

        array.forEach((item, index) => {
            this._observeArrayElement(arrayKey, index, item);
        });

        this._arrayElementObservers.set(arrayKey, disposers);
    }
    /**
     * 观察数组元素变化
     * @param arrayKey 数组属性名
     * @param index 元素索引
     * @param item 元素
    */

    private _observeArrayElement(arrayKey: string, index: number, item: any): void {
        if (!isObservable(item) && typeof item === 'object' && item !== null) {
            (this._trackedModel as any)[arrayKey][index] = observable(item);
        }
    }
    /**
     * 清理数组元素观察器
     * @param arrayKey 数组属性名
     * @param index 元素索引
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
     * 批量更新
     * @param updateFn 更新函数
     * @param key 键
     */

    private _batchUpdate(updateFn: () => void, key: string): void {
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
     * 更新模型
     * @param updates 更新对象
     */
    updateModel(updates: Partial<M>): void {
        runInAction(() => {
            Object.assign(this._fullModel, updates);

            const trackedUpdates: Partial<M> = {};
            for (const key in updates) {
                if (this._trackedModel.hasOwnProperty(key)) {
                    trackedUpdates[key] = updates[key];
                }
            }

            if (Object.keys(trackedUpdates).length > 0) {
                if (this.config.batchUpdates) {
                    this._batchUpdate(() => {
                        Object.assign(this._trackedModel, trackedUpdates);
                    }, 'updateModel');
                } else {
                    Object.assign(this._trackedModel, trackedUpdates);
                }
            }
        });
    }
    /**
     * 订阅属性变化
     * @param property 属性名
     * @param callback 回调函数
     * @param context 上下文
     * @param options 选项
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
        if (!this._trackedModel.hasOwnProperty(property)) {
            throw new Error(`Cannot subscribe to non-tracked property: ${String(property)}`);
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
            if (this._disposers.has(disposer)) {
                this._disposers.delete(disposer);
                disposer();
            }
        };
    }
    /**
     * 订阅数组元素变化
     * @param arrayKey 数组属性名
     * @param index 元素索引
     * @param callback 回调函数
     * @param context 上下文
     * @param options 选项
     * @returns 取消订阅函数
    */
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

        if (context) {
            const key = String(arrayKey);
            const elementKey = `${key}[${index}]`;

            // 属性 → 上下文映射
            if (!this._propertySubscriptions.has(elementKey)) {
                this._propertySubscriptions.set(elementKey, new Map());
            }
            const contextMap = this._propertySubscriptions.get(elementKey)!;
            if (!contextMap.has(context)) {
                contextMap.set(context, new Set());
            }
            contextMap.get(context)!.add(disposer);

            // 上下文 → 属性映射
            if (!this._contextSubscriptions.has(context)) {
                this._contextSubscriptions.set(context, new Map());
            }
            const propertyMap = this._contextSubscriptions.get(context)!;
            if (!propertyMap.has(elementKey)) {
                propertyMap.set(elementKey, new Set());
            }
            propertyMap.get(elementKey)!.add(disposer);
        }

        return () => {
            if (this._disposers.has(disposer)) {
                this._disposers.delete(disposer);
                disposer();
            }
        };
    }
    /**
     * 订阅计算属性变化
     * @param computedFn 计算属性函数
     * @param callback 回调函数
     * @param context 上下文
     * @param options 选项
     * @returns 取消订阅函数
    */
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

        if (context) {
            const key = 'computed';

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
            if (this._disposers.has(disposer)) {
                this._disposers.delete(disposer);
                disposer();
            }
        };
    }
    /**
     * 取消订阅属性变化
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
     * 取消订阅上下文变化
     * @param context 上下文
    */
    unSubscribeByContext(context: any): void {
        if (this._contextSubscriptions.has(context)) {
            const propertyMap = this._contextSubscriptions.get(context)!;

            propertyMap.forEach((disposers, propertyKey) => {
                disposers.forEach(disposer => {
                    if (this._disposers.has(disposer)) {
                        this._disposers.delete(disposer);
                        disposer();
                    }
                });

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
     * 取消订阅上下文和属性变化
     * @param context 上下文
     * @param property 属性名
    */
    unSubscribeByContextAndProperty(context: any, property: T): void {
        const key = String(property);

        // 从上下文映射中移除
        if (this._contextSubscriptions.has(context)) {
            const propertyMap = this._contextSubscriptions.get(context)!;
            if (propertyMap.has(key)) {
                const disposers = propertyMap.get(key)!;
                disposers.forEach(disposer => {
                    if (this._disposers.has(disposer)) {
                        this._disposers.delete(disposer);
                        disposer();
                    }
                });
                propertyMap.delete(key);
                if (propertyMap.size === 0) {
                    this._contextSubscriptions.delete(context);
                }
            }
        }

        // 从属性映射中移除
        if (this._propertySubscriptions.has(key)) {
            const contextMap = this._propertySubscriptions.get(key)!;
            if (contextMap.has(context)) {
                const disposers = contextMap.get(context)!;
                disposers.forEach(disposer => {
                    if (this._disposers.has(disposer)) {
                        this._disposers.delete(disposer);
                        disposer();
                    }
                });
                contextMap.delete(context);
                if (contextMap.size === 0) {
                    this._propertySubscriptions.delete(key);
                }
            }
        }
    }
    /**
     * 取消订阅所有变化
    */
    unSubscribeAll(): void {
        this._disposers.forEach(disposer => disposer());
        this._disposers.clear();

        this._arrayElementObservers.forEach(disposers => {
            disposers.forEach(disposer => disposer());
        });
        this._arrayElementObservers.clear();

        this._contextSubscriptions.clear();
        this._propertySubscriptions.clear();

        if (this._batchTimeout) {
            clearTimeout(this._batchTimeout);
            this._batchTimeout = null;
        }
        this._batchQueue.clear();
    }

    destroy(): void {
        this.unSubscribeAll();
    }
}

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

/**
 * 创建高性能的可观察数组
 * @template T 数组元素类型
 * @param initial 初始数组
 * @returns 可观察数组
 */
export function observableArray<T>(initial: T[] = []): T[] {
    return initial;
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
