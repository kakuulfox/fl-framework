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
 * MVVM 配置接口
 * @template M 模型类型
 * @template T 被追踪的属性集合
 */
export interface MVVMConfig<M extends object, T extends keyof M> {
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
     * 是否优化属性追踪（只追踪必要的属性）
     * @default true
     */
    optimizePropertyTracking?: boolean;

    /**
     * 是否启用智能提示（开发环境警告）
     * @default true
     */
    enableIntelliSense?: boolean;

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
     * 是否启用调试模式
     * @default false
     */
    debugMode?: boolean;

    /**
     * 调试日志深度限制
     * @default 3
     */
    debugDepth?: number;

    /**
     * 是否缓存原始值
     * @default true
     */
    rawValueCaching?: boolean;

    /**
    * 是否启用更新属性类型检查
    * @default true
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
 * MVVM 实例接口
 * @template M 模型类型
 * @template T 被追踪的属性集合
 */
export interface MVVMInstance<M extends object, T extends keyof M> {
    /**
     * 追踪模型（仅包含被追踪的属性）
     */
    trackedModel: Partial<M>;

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
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        }
    ): () => void;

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
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: V, oldValue: V) => boolean;
        }
    ): () => void;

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
     * 输出模型状态到控制台（调试用）
     */
    logModel(): void;

    /**
     * 集成浏览器开发者工具（调试用）
     */
    integrateDevTools(): void;
}







