/*
 * @Author: Feeling
 * @Date: 2025-08-11 23:00:45
 * @LastEditTime: 2025-08-28 15:55:52
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm-data-base.ts
 * @Description: mvvm数据基类，继承该类的数据将会被mvvm管理
*/

import { filter } from "lodash";
import { FLLogger } from "../base/fl-logger";
import { createMVVM, MVVM, observableArray } from "./mvvm";
import { MVVMInstance } from "./i-mvvm-type";

type MVVMDataBaseType = Omit<MVVMDataBase, "pickProperties" | "subscribe" | "updateProperty" | "updateModel" | "toRaw" | "unSubscribeByContext" | "unSubscribeByContextAndProperty">
export abstract class MVVMDataBase {
    protected _mvvm: MVVMInstance<MVVMDataBase, keyof MVVMDataBaseType>;

    /**
     * pick数据model属性
     * @param model 
    */
    protected abstract pickProperties(model: this): Partial<this>;

    // protected abstract pickProperties(model: MVVMDataBase): Partial<MVVMDataBase>;
    constructor() {
        this._mvvm = createMVVM(this, {
            optimizePropertyTracking: true,
            pickProperties: this.pickProperties,
        })
    }

    /**
    * 订阅属性变化
    * @param property 属性名
    * @param callback 回调函数
    * @param context 上下文
    * @param options 选项
    * @returns 取消订阅函数
   */
    subscribe<T extends keyof MVVMDataBaseType>(
        property: T,
        callback: (newValue: MVVMDataBaseType[T], oldValue: MVVMDataBaseType[T]) => void,
        context?: any,
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: MVVMDataBase[keyof MVVMDataBase], oldValue: MVVMDataBase[keyof MVVMDataBase]) => boolean;
        }
    ): () => void {
        return this._mvvm.subscribe(property, callback, context, options);

    }

    /**
     * 取消特定上下文的所有订阅
     * @param context 上下文对象
    */
    unSubscribeByContext(context: any): void {
        this._mvvm.unSubscribeByContext(context);
    }

    /**
    * 取消特定上下文和属性的订阅
    * @param context 上下文对象
    * @param property 属性名
    */
    unSubscribeByContextAndProperty<T extends keyof MVVMDataBaseType>(property: T, context: any): void {
        this._mvvm.unSubscribeByContextAndProperty(context, property);
    }

    /**
     * 更新模型
     * @param updates 模型更新对象
    */
    updateModel<T extends keyof MVVMDataBaseType>(updates: Partial<T>): void {
        this._mvvm.updateModel(updates as Partial<MVVMDataBaseType>);
    }

    /**
    * 更新单个模型属性（高效方式）
    * @template K 属性类型
    * @param property 要更新的属性名
    * @param value 新的属性值
    */
    updateProperty<K extends keyof MVVMDataBaseType>(property: K, value: MVVMDataBaseType[K]): void {
        this._mvvm.updateProperty(property, value);
    }

    /**
     * 将响应式值转换为原始值（深度转换）
     * @template V 值类型
     * @param value 响应式值
     * @returns 原始值
     */
    toRaw<V>(value: V): V {
        return this._mvvm.toRaw(value);
    }

    // get mvvm() {
    //     return this._mvvm;
    // }
}


type TrackedUserProperties = keyof Pick<testData,
    'age' | 'obj' | "name"
>;
export class testData extends MVVMDataBase {
    protected override pickProperties(model: this): Partial<this> {
        return {
            age: model.age,
            name: model.name,
            list: model.list,
        } as Partial<this>;
    }
    /** 姓名 */
    public name: string = 'test';
    public age: number = 18;
    public list: string[] = observableArray(['1', '2', '3']);
    public obj = {
        name: 'test',
        age: '18'
    }
    declare protected _mvvm: MVVMInstance<testData, TrackedUserProperties>;
    declare subscribe: <T extends TrackedUserProperties>(
        property: T,
        callback: (newValue: testData[T], oldValue: testData[T]) => void,
        context?: any,
        options?: {
            fireImmediately?: boolean;
            throttle?: number;
            compare?: (newValue: testData[T], oldValue: testData[T]) => boolean;
        }
    ) => () => void;
    // override get mvvm() {
    //     return this._mvvm
    // }
    declare updateModel: (updates: Partial<Pick<testData, TrackedUserProperties>>) => void;
    declare updateProperty: <T extends TrackedUserProperties> (property: T, value: testData[T]) => void;
    declare unSubscribeByContextAndProperty: <T extends TrackedUserProperties>(property: T, context: any) => void

    constructor() {
        super();
        this._mvvm.subscribe('age', (obj, obj2) => {
            FLLogger.info(obj);
        })

        this._mvvm.subscribe("name", (obj, obj2) => {
            FLLogger.info(obj);
        })

        this.subscribe("obj", (obj, obj2) => {
            let a = this.toRaw(obj);
        })

        this._mvvm.updateModel({ name: "123" })
        this.updateProperty("age", 1);


        this.unSubscribeByContextAndProperty("age", this);
    }

}






