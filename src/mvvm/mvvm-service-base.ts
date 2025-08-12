import { createMVVM, MVVM } from "./mvvm";
import { MVVMDataBase, testData, testData, testData, testData } from "./mvvm-data-base";

/*
 * @Author: Feeling
 * @Date: 2025-08-12 23:49:30
 * @LastEditTime: 2025-08-13 00:35:52
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm-service-base.ts
 * @Description: 
 */
export abstract class MVVMServiceBase<M extends object, T extends keyof M> {
    /**
    * 创建一个服务实例
    * @param mvvm MVVM 实例
    */
    constructor(protected mvvm: MVVM<M, T>) { }

    /**
     * 初始化服务
     */
    initialize?(): void;

    /**
     * 销毁服务
     */
    destroy?(): void;

    /**
     * 安全订阅属性
     * @param property 属性名
     * @param callback 变化回调
     * @returns 取消订阅函数 | null
     */
    /**
     * 安全订阅属性（修复类型问题）
     * @param property 属性名
     * @param callback 变化回调
     * @returns 取消订阅函数 | null
     */
    protected safeSubscribe<K extends T>(
        property: K,
        callback: (newValue: M[K], oldValue: M[K]) => void
    ): (() => void) | null {
        try {
            // 使用正确的类型约束
            return this.mvvm.subscribe(property, callback);
        } catch (error) {
            console.warn(`订阅失败: ${error.message}`);
            return null;
        }
    }

    /**
     * 安全更新模型
     * @param updates 要更新的属性
     */
    protected safeUpdateModel(updates: Partial<M>): void {
        this.mvvm.updateModel(updates);
    }
}

type TrackedUserProperties = keyof Pick<testData,
    'age' | 'name'
>;
function isSubscribableProperty<M extends object, T extends keyof M, K extends keyof M>(
    mvvm: MVVM<M, T>,
    property: K
): property is K & T {
    return property in mvvm.trackedModel;
}

/**
 * 安全订阅属性
 * @template M 模型类型
 * @template T 被追踪的属性集合
 * @template K 属性名
 * @param mvvm MVVM 实例
 * @param property 属性名
 * @param callback 变化回调
 * @returns 取消订阅函数 | null
 */
export function safeSubscribe<M extends object, T extends keyof M, K extends keyof M>(
    mvvm: MVVM<M, T>,
    property: K,
    callback: (newValue: M[T], oldValue: M[T]) => void
): (() => void) | null {
    if (isSubscribableProperty(mvvm, property)) {
        return mvvm.subscribe(property, callback);
    }
    console.warn(`Property "${String(property)}" is not subscribable`);
    return null;
}

class testService<M extends testData, T extends keyof M> extends MVVMServiceBase<M, T> {
    override initialize(): void {
        // this.safeSubscribe("name", (newValue, oldValue) => {
        //     console.log("age changed", newValue, oldValue)
        // })
        // this.subscribe("")
    }

    public subscribe<K extends T>(
        property: K,
        callback: (newValue: M[K], oldValue: M[K]) => void
    ): () => void {
        const unsubscribe = this.safeSubscribe(property, callback);

        if (unsubscribe) {
            // this.unsubscribeCallbacks.push(unsubscribe);
            return unsubscribe;
        }

        return () => { };
    }

    /**
     * 内部订阅名字变化 - 正确的类型提示
     */
    private subscribeToFirstName(): void {
        // 这里会提示所有可订阅的属性
        // const unsubscribe = this.safeSubscribe('name', this.handleFirstNameChange);
        // if (unsubscribe) {
        //     this.unsubscribeCallbacks.push(unsubscribe);
        // }
    }

}

export class testModel1 {
    constructor() {
        const testData1 = new testData()
        const mvvm = createMVVM(testData1, {
            optimizePropertyTracking: true,
            pickProperties: (model: testData) => {
                return {
                    age: model.age,
                    name: model.name,
                }
            },
        })

        const service = new testService<testData, TrackedUserProperties>(mvvm)
        // service
        service.subscribe("name", (newValue, oldValue) => {
            console.log("name changed", newValue, oldValue)
        })


    }
}