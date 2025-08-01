/*
 * @Author: Feeling
 * @Date: 2025-03-16 17:22:03
 * @LastEditTime: 2025-03-19 14:25:12
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\data-struct\i-equatable.ts
 * @Description: 
 */
export interface IEquatable<T> {
    /**
     * 判断两个对象是否相等。
     * @param other 另一个对象。
     * @returns 如果两个对象相等，则返回true；否则，返回false。
     */
    equals(other: T): boolean;
}