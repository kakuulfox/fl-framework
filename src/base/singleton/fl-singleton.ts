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

    public static Instance<T>(c: Constructor<T>, ...data: any[]): T {

        if (this._instance == undefined) {
            this._instance = new c(...data);
        }

        return this._instance;
    }

    public static getInstance<T>(): T {
        return this._instance;
    }
}