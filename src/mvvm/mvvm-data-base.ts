/*
 * @Author: Feeling
 * @Date: 2025-08-11 23:00:45
 * @LastEditTime: 2025-08-21 18:01:47
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm-data-base.ts
 * @Description: mvvm数据基类，继承该类的数据将会被mvvm管理
*/

import { filter } from "lodash";
import { createMVVM, MVVM } from "./mvvm";
import { MVVMInstance, observableMvvmArray, TrackedProperties } from "./i-mvvm-type";

type MVVMDataBaseType = Omit<MVVMDataBase, "pickProperties" | "subscribe">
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
    public list: string[] = observableMvvmArray(['1', '2', '3']);
    public obj: { [key: string]: string } = {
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
    // declare protected _mvvm: MVVMInstance<testData, keyof testData>;


    constructor() {
        super();
        this._mvvm.subscribe('age', (obj, obj2) => {
            console.log(obj);
        })

        this._mvvm.subscribe("name", (obj, obj2) => {
            console.log(obj);
        })

        this.subscribe("name", (obj, obj2) => {
            console.log(obj);
        })


    }

}






