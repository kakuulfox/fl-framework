/*
 * @Author: Feeling
 * @Date: 2025-08-11 22:08:09
 * @LastEditTime: 2025-08-28 15:51:33
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\i-mvvm-type.ts
 * @Description: 
 */
// 类型定义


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
    isAction,
    toJS,
} from './mobx/mobx';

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

// /**
//  * 类型工具：获取被追踪的属性集合
//  * @template M 模型类型
//  * @template C 配置类型
//  */
// export type TrackedProperties<M extends object, C extends MVVMConfig<M>> =
//     C extends { pickProperties: (model: M) => infer P } ? keyof P :
//     C extends { filterProperty: any } ? {
//         [K in keyof M]: C["filterProperty"] extends (key: K, value: M[K]) => boolean
//         ? (C["filterProperty"] extends (key: K, value: M[K]) => true ? K : never)
//         : K
//     }[keyof M] :
//     keyof M;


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
     * 订阅数组element。
     * @param arrayKey 数组数据key。
     * @param index index。
     * @param callback 回调函数。
     * @param context context。
     * @param options options。
     * @returns 结果对象。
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
     * 订阅computed。
     * @param computedFn computedfn。
     * @param callback 回调函数。
     * @param context context。
     * @param options options。
     * @returns 结果对象。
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







