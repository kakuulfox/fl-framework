/*
 * @Author: Feeling
 * @Date: 2025-03-18 17:57:43
 * @LastEditTime: 2025-03-18 18:00:41
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\fl-framework-func.ts
 * @Description: 
 */
export type FLFrameworkFunc<T extends any[] = never[], TResult = any> = (
    ...args: { [K in keyof T]: T[K] }
) => TResult;
