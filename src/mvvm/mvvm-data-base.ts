/*
 * @Author: Feeling
 * @Date: 2025-08-11 23:00:45
 * @LastEditTime: 2025-08-13 09:09:37
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\mvvm-data-base.ts
 * @Description: mvvm数据基类，继承该类的数据将会被mvvm管理
*/

import { filter } from "lodash";
import { MVVM } from "./mvvm";
import { observableArray } from "./i-mvvm-type";

export abstract class MVVMDataBase {


}

export class testData extends MVVMDataBase {
    public name: string = 'test';
    public age: number = 18;
    public list: string[] = observableArray(['1', '2', '3']);
    public obj: { [key: string]: string } = {
        name: 'test',
        age: '18'
    }
}






