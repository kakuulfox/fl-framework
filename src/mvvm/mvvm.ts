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

// 类型定义
export type ModelType<T> = T extends object ? T : never;

/**
 * 类型工具：获取被追踪的属性集合
 */
export type TrackedProperties<M extends object, C extends MVVMConfig<M>> =
    C extends { pickProperties: (model: M) => infer P } ? keyof P :
    C extends { filterProperty: any } ? {
        [K in keyof M]: C["filterProperty"] extends (key: K, value: M[K]) => boolean
        ? (C["filterProperty"] extends (key: K, value: M[K]) => true ? K : never)
        : K
    }[keyof M] :
    keyof M;

/**
 * MVVM 配置接口
 * @template M 模型类型
 */
export interface MVVMConfig<M extends object> {
    /**
     * 是否使用浅观察模式（优化大型数组/集合性能）
     * @default false
     */
    shallow?: boolean;

    /**
     * 是否启用批量更新（优化频繁更新场景）
     * @default true
     */
    batchUpdates?: boolean;

    /**
     * 是否自动观察数组元素（启用数组元素级别订阅）
     * @default false
     */
    observeArrayElements?: boolean;

    /**
     * 选择需要追踪的属性
     * @param model 原始模型（完整类型）
     * @returns 需要追踪的属性子集
     */
    pickProperties?: (model: M) => Partial<M>;

    /**
     * 过滤不需要追踪的属性
     * @param key 属性名
     * @param value 属性值
     * @returns 是否追踪该属性
     */
    filterProperty?: (key: keyof M, value: M[keyof M]) => boolean;

    /**
     * 是否启用属性追踪优化
     * @default true
     */
    optimizePropertyTracking?: boolean;
}

/**
 * MVVM 核心类
 * @template M 模型类型
 * @template T 被追踪的属性集合
 */
export class MVVM<M extends object, T extends keyof M = keyof M> {
    private _fullModel: M;
    private _trackedModel: Partial<M>;
    private _disposers: (IReactionDisposer | Lambda)[] = [];
    private _batchQueue: (() => void)[] = [];
    private _batchTimeout: ReturnType<typeof setTimeout> | null = null;
    private _arrayElementObservers: Map<string, Lambda[]> = new Map();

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
        const disposers: Lambda[] = [];

        // 观察整个数组的变化（添加/删除元素）
        disposers.push(observe(array, (change) => {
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
    private _batchUpdate(updateFn: () => void): void {
        if (!this.config.batchUpdates) {
            updateFn();
            return;
        }

        this._batchQueue.push(updateFn);

        if (!this._batchTimeout) {
            this._batchTimeout = setTimeout(() => {
                runInAction(() => {
                    this._batchQueue.forEach(fn => fn());
                    this._batchQueue = [];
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
        // 更新完整模型
        Object.assign(this._fullModel, updates);

        // 更新追踪模型（仅更新被追踪的属性）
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
                });
            } else {
                Object.assign(this._trackedModel, trackedUpdates);
            }
        }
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

        this._disposers.push(disposer);
        return () => {
            const index = this._disposers.indexOf(disposer);
            if (index !== -1) {
                this._disposers.splice(index, 1);
                disposer();
            }
        };
    }

    /**
     * 订阅数组元素变化
     * @param arrayKey 数组属性名
     * @param index 元素索引
     * @param callback 变化回调
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribeArrayElement<K extends T, V extends ArrayElementType<M[K]>>(
        arrayKey: K,
        index: number,
        callback: (newValue: V, oldValue: V) => void,
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        }
    ): () => void {
        // 检查数组属性是否在追踪模型中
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

        // 存储观察器以便后续清理
        const elementKey = `${String(arrayKey)}[${index}]`;
        let elementDisposers = this._arrayElementObservers.get(elementKey);
        if (!elementDisposers) {
            elementDisposers = [];
            this._arrayElementObservers.set(elementKey, elementDisposers);
        }
        elementDisposers.push(disposer);

        return () => {
            const elementDisposers = this._arrayElementObservers.get(elementKey);
            if (elementDisposers) {
                const index = elementDisposers.indexOf(disposer);
                if (index !== -1) {
                    elementDisposers.splice(index, 1);
                    disposer();
                }
            }
        };
    }

    /**
     * 订阅计算属性
     * @param computedFn 计算函数
     * @param callback 变化回调
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribeComputed<V>(
        computedFn: () => V,
        callback: (newValue: V, oldValue: V) => void,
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

        this._disposers.push(disposer);
        return () => {
            const index = this._disposers.indexOf(disposer);
            if (index !== -1) {
                this._disposers.splice(index, 1);
                disposer();
            }
        };
    }

    /**
     * 模型变更回调
     * 由使用者实现
     */
    onModelChanged?: (model: M) => void;

    /**
     * 销毁 MVVM 实例，清理资源
     */
    destroy(): void {
        // 清理所有订阅
        this._disposers.forEach(disposer => disposer());
        this._disposers = [];

        // 清理数组元素观察器
        this._arrayElementObservers.forEach(disposers => {
            disposers.forEach(disposer => disposer());
        });
        this._arrayElementObservers.clear();

        // 清理批量更新定时器
        if (this._batchTimeout) {
            clearTimeout(this._batchTimeout);
            this._batchTimeout = null;
        }

        this._batchQueue = [];
    }
}

/**
 * 类型工具：获取数组元素类型
 */
type ArrayElementType<T> = T extends (infer U)[] ? U : never;

/**
 * 创建优化的 MVVM 实例
 * @template M 模型类型
 * @template C 配置类型
 * @param model 数据模型
 * @param config 配置选项
 * @returns MVVM 实例
 */
export function createMVVM<M extends object, C extends MVVMConfig<M> = {}>(
    model: M,
    config?: C
): MVVM<M, TrackedProperties<M, C>> {
    return new MVVM(model, config) as any;
}

/**
 * 创建高性能的可观察数组
 * @template T 数组元素类型
 * @param initial 初始数组
 * @returns 可观察数组
 */
export function observableArray<T>(initial: T[] = []): T[] {
    return observable(initial);
}

/**
 * 创建高性能的可观察 Map
 * @template K 键类型
 * @template V 值类型
 * @param initial 初始 Map
 * @returns 可观察 Map
 */
export function observableMap<K, V>(initial?: Map<K, V> | [K, V][]): ObservableMap<K, V> {
    return observable.map<K, V>(initial);
}

/**
 * 创建高性能的可观察 Set
 * @template T 集合元素类型
 * @param initial 初始 Set
 * @returns 可观察 Set
 */
export function observableSet<T>(initial?: Set<T> | T[]): ObservableSet<T> {
    return observable.set<T>(initial);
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