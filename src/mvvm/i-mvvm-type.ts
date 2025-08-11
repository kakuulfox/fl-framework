/*
 * @Author: Feeling
 * @Date: 2025-08-11 22:08:09
 * @LastEditTime: 2025-08-11 22:08:26
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\mvvm\i-mvvm-type.ts
 * @Description: 
 */
// 类型定义
export type MvvmModelType<T> = T extends object ? T : never;