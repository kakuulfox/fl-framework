/*
 * @Author: Feeling
 * @Date: 2025-08-11 23:00:45
 * @LastEditTime: 2025-08-14 22:59:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm-data-base.ts
 * @Description: mvvm数据基类，继承该类的数据将会被mvvm管理
*/

import { filter } from "lodash";
import { createMVVM, MVVM } from "./mvvm";
import { MVVMInstance, observableArray, TrackedProperties } from "./i-mvvm-type";

type MVVMDataBaseType = Omit<MVVMDataBase, "pickProperties" | "mvvm">
export abstract class MVVMDataBase {
    protected _mvvm: MVVMInstance<MVVMDataBase, keyof MVVMDataBaseType>;

    protected pickProperties(model: this): Partial<this> {
        return this;
    }

    // protected abstract pickProperties(model: MVVMDataBase): Partial<MVVMDataBase>;
    constructor() {
        this._mvvm = createMVVM(this, {
            optimizePropertyTracking: true,
            pickProperties: this.pickProperties,
        })
    }

    get mvvm() {
        return this._mvvm;
    }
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
    public obj: { [key: string]: string } = {
        name: 'test',
        age: '18'
    }
    declare protected _mvvm: MVVMInstance<testData, TrackedUserProperties>;
    override get mvvm() {
        return this._mvvm
    }
    // declare protected _mvvm: MVVMInstance<testData, keyof testData>;


    constructor() {
        super();
        this._mvvm.subscribe('age', (obj, obj2) => {
            console.log(obj);
        })

        this.mvvm.subscribe("name", (obj, obj2) => {
            console.log(obj);
        })

    }

}






