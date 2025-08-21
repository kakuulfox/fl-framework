/*
 * @Author: Feeling
 * @Date: 2025-08-11 22:08:09
 * @LastEditTime: 2025-08-13 09:02:57
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\i-mvvm-type.ts
 * @Description: 
 */
// 类型定义
import { MVVM } from './index';
import { ObservableMap, ObservableSet } from './mobx/mobx'


export type ModelType<T> = T extends object ? T : never;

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
     * @param model 原始模型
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

    /**
     * 是否启用智能提示
     * @default true
     */
    enableIntelliSense?: boolean;
}

/**
 * 类型工具：获取被追踪的属性集合
 * @template M 模型类型
 * @template C 配置类型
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
 * 类型工具：获取数组元素类型
 */
export type ArrayElementType<T> = T extends (infer U)[] ? U : never;

/**
 * MVVM 实例接口
 * @template M 模型类型
 * @template T 被追踪的属性集合
 */
export interface MVVMInstance<M extends object, T extends keyof M> {
    /**
     * 原始模型（所有属性）
     */
    fullModel: M;
    /**
     * 被追踪的模型（仅包含选择的属性）
     */
    trackedModel: Partial<M>;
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
    ): () => void;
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
    ): () => void;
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
    ): () => void;
    /**
     * 更新模型
     * @param updates 模型更新对象
    */

    updateModel(updates: Partial<M>): void;
    /**
     * 取消订阅属性变化
     * @param property 属性名
    */

    unSubscribeByProperty<K extends T>(property: K): void;
    /**
     * 取消订阅上下文变化
     * @param context 上下文
    */
    unSubscribeByContext(context: any): void;
    /**
     * 取消订阅上下文和属性变化
     * @param context 上下文
     * @param property 属性名
    */
    unSubscribeByContextAndProperty(context: any, property: T): void;
    /**
     * 取消订阅所有变化
    */

    unSubscribeAll(): void;
    /**
     * 销毁实例
    */

    destroy(): void;

}

/**
 * 创建高性能的可观察数组
 * @template T 数组元素类型
 * @param initial 初始数组
 * @returns 可观察数组
 */
export function observableMvvmArray<T>(initial: T[] = []): T[] {
    return initial;
}

/**
 * 创建高性能的可观察 Map
 * @template K 键类型
 * @template V 值类型
 * @param initial 初始 Map
 * @returns 可观察 Map
 */
export function observableMvvmMap<K, V>(initial?: Map<K, V> | [K, V][]): ObservableMap<K, V> {
    return new ObservableMap<K, V>(initial);
}

/**
 * 创建高性能的可观察 Set
 * @template T 集合元素类型
 * @param initial 初始 Set
 * @returns 可观察 Set
 */
export function observableMvvmSet<T>(initial?: Set<T> | T[]): ObservableSet<T> {
    return new ObservableSet<T>(initial);
}






export {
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