

/*
 * @Author: Feeling
 * @Date: 2025-08-12 23:49:30
 * @LastEditTime: 2025-08-13 09:39:38
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm-service-base.ts
 * @Description: 
 */
import { MVVMInstance } from "./i-mvvm-type";
import { createMVVM, MVVM } from "./mvvm";
import { MVVMDataBase, testData } from "./mvvm-data-base";
export abstract class MVVMServiceBase<M extends object, T extends keyof M> {
    /**
    * 创建一个服务实例
    * @param mvvm MVVM 实例
    */
    constructor(protected mvvm: MVVMInstance<M, T>) { }

    /**
     * 安全订阅属性
     * @param property 属性名
     * @param callback 变化回调
     * @returns 取消订阅函数 | null
     */
    protected safeSubscribe<K extends T>(
        property: K,
        callback: (newValue: M[K], oldValue: M[K]) => void
    ): (() => void) | null {
        try {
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

    /**
     * 获取模型值
     * @param property 属性名
     * @returns 属性值
     */
    protected getModelValue<K extends keyof M>(property: K): M[K] {
        return this.mvvm.fullModel[property];
    }

    /**
     * 初始化服务
     */
    initialize?(): void;

    /**
     * 销毁服务
     */
    destroy?(): void;
}

type TrackedUserProperties = keyof Pick<testData,
    'age' | 'obj'
>;


function isSubscribableProperty<M extends object, T extends keyof M, K extends keyof M>(
    mvvm: MVVM<M, T>,
    property: K
): property is K & T {
    return property in mvvm.trackedModel;
}



class testService<M extends testData, T extends keyof M> extends MVVMServiceBase<M, T> {
    private unsubscribeCallbacks: (() => void)[] = [];
    override initialize(): void {
        console.log('UserService initialized');

    }


    public subscribe<K extends T>(
        property: K,
        callback: (newValue: M[K], oldValue: M[K]) => void
    ): () => void {
        const unsubscribe = this.safeSubscribe(property, callback);
        if (unsubscribe) {
            this.unsubscribeCallbacks.push(unsubscribe);
            return unsubscribe;
        }
        return () => { };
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

        const service = new testService<testData, TrackedUserProperties>(mvvm);
        service.subscribe('age', (newValue, oldValue) => {

        })
        service.subscribe('obj', (newValue, oldValue) => {

        })
        // // service
        // service.subscribe("name", (newValue, oldValue) => {
        //     console.log("name changed", newValue, oldValue)
        // })


    }
}