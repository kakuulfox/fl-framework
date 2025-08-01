/*
 * @Author: Feeling
 * @Date: 2025-03-18 17:41:42
 * @LastEditTime: 2025-03-18 18:12:55
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\fl-framework-action.ts
 * @Description: 
 */


/**
 * 框架function
 */
export type FLFrameworkAction<T extends any[] = []> = (
    ...args: { [K in keyof T]: T[K] }
) => void;

// // 使用时只需传递实际需要的参数
// let a: FLFrameworkAction2<[number,string]> = (arg1,arg2) => {
//     console.log(arg1);
// };