/*
 * @Author: Feeling
 * @Date: 2025-08-11 23:00:45
 * @LastEditTime: 2026-12-04
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\mvvm\mvvm-data-base.ts
 * @Description: mvvm数据基类，继承该类的数据将会被mvvm管理
 */

import { createMVVM } from "./mvvm";
import { MVVMInstance } from "./i-mvvm-type";

type MVVMDataBaseMethodKeys =
    | "pickProperties"
    | "ensureMVVM"
    | "subscribe"
    | "set"
    | "patch"
    | "updateProperty"
    | "updateModel"
    | "toRaw"
    | "unSubscribeByContext"
    | "unSubscribeByContextAndProperty"
    | "destroy";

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
    protected _mvvm: MVVMInstance<any, any> | null = null;
    private readonly _mvvmOptions: MVVMDataBaseOptions;

    /**
     * pick数据model属性
     * @param model 模型实例
     */
    protected abstract pickProperties(model: this): Record<string, unknown>;

    /**
     * 创建响应式数据模型基类实例。
     * @param options 可选响应式配置（例如 `{ batchUpdates: false }` 开启同帧同步通知）。
     */
    constructor(options: MVVMDataBaseOptions = {}) {
        // 延迟到子类字段初始化完成后首次访问时再创建 MVVM 实例，兼容 ES2022 类字段初始化语义。
        this._mvvmOptions = options;
    }

    /**
     * 获取或惰性初始化内部 MVVM 实例（确保子类属性已完成赋值，且绑定当前实例上下文）。
     */
    protected ensureMVVM(): MVVMInstance<any, any> {
        if (!this._mvvm) {
            this._mvvm = createMVVM(this as Record<string, any>, {
                optimizePropertyTracking: true,
                batchUpdates: this._mvvmOptions.batchUpdates ?? true,
                shallow: this._mvvmOptions.shallow ?? false,
                observeArrayElements: this._mvvmOptions.observeArrayElements ?? false,
                pickProperties: (model) => this.pickProperties(model as this) as Partial<Record<string, any>>
            });
        }
        return this._mvvm;
    }

    /**
     * 订阅属性变化
     * @param property 属性名
     * @param callback 回调函数
     * @param context 上下文
     * @param options 选项
     * @returns 取消订阅函数
     */
    subscribe<K extends keyof MVVMDataFields<this> & string>(
        property: K,
        callback: (newValue: MVVMDataFields<this>[K], oldValue: MVVMDataFields<this>[K]) => void,
        context?: any,
        options?: MVVMDataSubscribeOptions<MVVMDataFields<this>[K]>
    ): () => void {
        return this.ensureMVVM().subscribe(property, callback, context, options);
    }

    /**
     * 取消特定上下文的所有订阅
     * @param context 上下文对象
     */
    unSubscribeByContext(context: any): void {
        this._mvvm?.unSubscribeByContext(context);
    }

    /**
     * 取消特定上下文和属性的订阅
     * @param property 属性名
     * @param context 上下文对象
     */
    unSubscribeByContextAndProperty<K extends keyof MVVMDataFields<this> & string>(property: K, context: any): void {
        this._mvvm?.unSubscribeByContextAndProperty(context, property);
    }

    /**
     * 同时更新当前实例自身字段与内部响应式追踪模型（确保业务层直接读取 `store.xxx` 与视图订阅保持严格一致）。
     * @param updates 待合并的字段子集。
     */
    patch(updates: Partial<MVVMDataFields<this>>): void {
        const mvvm = this.ensureMVVM();
        const selfRecord = this as Record<string, unknown>;
        const updateRecord = updates as Record<string, unknown>;
        for (const key in updateRecord) {
            if (Object.prototype.hasOwnProperty.call(updateRecord, key)) {
                selfRecord[key] = updateRecord[key];
            }
        }
        mvvm.updateModel(updates);
    }

    /**
     * 同时更新当前实例单个字段与内部响应式追踪属性。
     * @param property 要更新的属性名。
     * @param value 新的属性值。
     */
    set<K extends keyof MVVMDataFields<this> & string>(property: K, value: MVVMDataFields<this>[K]): void {
        const mvvm = this.ensureMVVM();
        (this as Record<string, unknown>)[property] = value;
        mvvm.updateProperty(property, value);
    }

    /**
     * 更新模型
     * @param updates 模型更新对象
     */
    updateModel(updates: Partial<MVVMDataFields<this>>): void {
        this.ensureMVVM().updateModel(updates);
    }

    /**
     * 更新单个模型属性（高效方式）
     * @template K 属性类型
     * @param property 要更新的属性名
     * @param value 新的属性值
     */
    updateProperty<K extends keyof MVVMDataFields<this> & string>(property: K, value: MVVMDataFields<this>[K]): void {
        this.ensureMVVM().updateProperty(property, value);
    }

    /**
     * 将响应式值转换为原始值（深度转换）
     * @template V 值类型
     * @param value 响应式值
     * @returns 原始值
     */
    toRaw<V>(value: V): V {
        return this.ensureMVVM().toRaw(value);
    }

    /**
     * 销毁当前数据模型绑定的全部响应式订阅与缓存。
     */
    destroy(): void {
        this._mvvm?.destroy();
        this._mvvm = null;
    }
}
