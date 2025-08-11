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

export interface MVVMConfig {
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
}

/**
 * MVVM 核心类
 * @template M 模型类型
 */
export class MVVM<M extends object> {
    private _model: M;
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
        private config: MVVMConfig = {}
    ) {
        // 应用默认配置
        this.config = {
            shallow: false,
            batchUpdates: true,
            observeArrayElements: false,
            ...config
        };

        // 初始化模型
        this._model = this._makeObservable(model);

        // 如果需要，自动观察数组元素
        if (this.config.observeArrayElements) {
            this._autoObserveArrayElements();
        }
    }

    /**
     * 获取模型实例
     */
    get model(): M {
        return this._model;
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
        // 遍历模型的所有属性
        for (const key in this._model) {
            const value = (this._model as any)[key];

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
            (this._model as any)[arrayKey][index] = observable(item);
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
        if (this.config.batchUpdates) {
            this._batchUpdate(() => {
                Object.assign(this._model, updates);
            });
        } else {
            Object.assign(this._model, updates);
        }
    }

    /**
     * 检查属性是否为可订阅的数据属性
     * @private
     */
    private _isSubscribableProperty(property: keyof M): boolean {
        const value = this._model[property];

        // 排除方法
        if (isAction(value)) {
            return false;
        }

        // 排除计算属性
        if (isComputed(this._model, property as string)) {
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
    subscribe<K extends keyof M>(
        property: K,
        callback: (newValue: M[K], oldValue: M[K]) => void,
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: M[K], oldValue: M[K]) => boolean;
        }
    ): () => void {
        // 检查属性是否为可订阅的数据属性
        if (!this._isSubscribableProperty(property)) {
            throw new Error(`Cannot subscribe to non-data property: ${String(property)}`);
        }

        const { fireImmediately = true, throttle, compare } = options || {};

        const disposer = reaction(
            () => this._model[property],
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
     * @template K 数组属性名类型
     * @template T 数组元素类型
     * @param arrayKey 数组属性名
     * @param index 元素索引
     * @param callback 变化回调
     * @param options 订阅选项
     * @returns 取消订阅函数
     */
    subscribeArrayElement<K extends keyof M, T extends ArrayElementType<M[K]>>(
        arrayKey: K,
        index: number,
        callback: (newValue: T, oldValue: T) => void,
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: T, oldValue: T) => boolean;
        }
    ): () => void {
        const array = this._model[arrayKey];
        if (!Array.isArray(array)) {
            throw new Error(`Property ${String(arrayKey)} is not an array`);
        }

        const { fireImmediately = true, throttle, compare } = options || {};

        const disposer = reaction(
            () => array[index] as T,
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
    subscribeComputed<T>(
        computedFn: () => T,
        callback: (newValue: T, oldValue: T) => void,
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: T, oldValue: T) => boolean;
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
 * @param model 数据模型
 * @param config 配置选项
 * @returns MVVM 实例
 */
export function createMVVM<M extends object>(
    model: M,
    config?: MVVMConfig
): MVVM<M> {
    return new MVVM(model, config);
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