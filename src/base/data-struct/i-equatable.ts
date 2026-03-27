/*
 * @Author: Feeling
 * @Date: 2025-03-16 17:22:03
 * @LastEditTime: 2025-03-19 14:25:12
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\data-struct\i-equatable.ts
 * @Description: 
 */
/**
 * equatable接口。
 */
export interface IEquatable<T> {
                        /**
     * 执行equals。
     * @param other other。
     * @returns 布尔结果。
     */
    equals(other: T): boolean;
}