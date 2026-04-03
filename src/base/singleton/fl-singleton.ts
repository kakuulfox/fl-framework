import { Constructor } from "../data-struct/type";

/*
 * @Author: Feeling
 * @Date: 2025-04-29 10:59:13
 * @LastEditTime: 2025-04-29 11:02:02
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\singleton\fl-singleton.ts
 * @Description: 
*/
export class FLSingleton<T>{
    private static _instance: any = undefined;
    private static readonly _instanceMap: Map<Constructor<any>, any> = new Map();

    public static Instance<T>(c: Constructor<T>, ...data: any[]): T {
        let instance = this._instanceMap.get(c) as T | undefined;
        if (instance === undefined) {
            instance = new c(...data);
            this._instanceMap.set(c, instance);
        }

        this._instance = instance;
        return instance;
    }

    public static getInstance<T>(c?: Constructor<T>): T {
        if (c) {
            return this._instanceMap.get(c);
        }
        return this._instance;
    }
}
