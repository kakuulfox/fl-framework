/*
 * @Author: Feeling
 * @Date: 2025-03-16 14:58:17
 * @LastEditTime: 2025-03-16 15:09:23
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\variable\i-variable.ts
 * @Description: 
 */
export abstract class IVariable {

    /**
     * 获取变量类型
     */
    abstract get type():InstanceType<any>;

    /**
     * 获取变量值
     */
    abstract get value():Object;

    /**
     * 设置变量值
    */
    abstract set value(value:Object);

    /**
     * 清空变量
     */
    abstract clear():void;

    
}