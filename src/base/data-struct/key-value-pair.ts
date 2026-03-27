/*
 * @Author: Feeling
 * @Date: 2025-03-19 11:50:23
 * @LastEditTime: 2025-03-19 11:50:28
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\data-struct\key-value-pair.ts
 * @Description: 
 */
/**
 * 模拟 C# 的 KeyValuePair 结构
 * 特点：
 * 1. 不可变类型
 * 2. 强类型约束
 * 3. 值相等性比较
 * 4. 解构支持
 */
class KeyValuePair<TKey, TValue> {
    constructor(
        public readonly key: TKey,
        public readonly value: TValue
    ) { }

    // 类似 C# 的 ToString()
    toString(): string {
        return `[${this.key}, ${this.value}]`;
    }

    // 值相等性比较
    equals(other: KeyValuePair<TKey, TValue>): boolean {
        return this.key === other.key && this.value === other.value;
    }

    // 类型安全的解构方法
    deconstruct(): [TKey, TValue] {
        return [this.key, this.value];
    }

    // 创建新实例的工厂方法（类似 C# 的 Create）
    static create<TKey, TValue>(key: TKey, value: TValue): KeyValuePair<TKey, TValue> {
        return new KeyValuePair(key, value);
    }

    // 从元组转换（扩展方法）
    static fromTuple<TKey, TValue>(tuple: [TKey, TValue]): KeyValuePair<TKey, TValue> {
        return new KeyValuePair(tuple[0], tuple[1]);
    }

    // 从对象转换（扩展方法）
    static fromObject<T extends Record<string, any>>(obj: T): KeyValuePair<keyof T, T[keyof T]> {
        const [key] = Object.keys(obj);
        return new KeyValuePair(key as keyof T, obj[key]);
    }
}

// 扩展方法装饰器
/**
 * key值pair接口。
 */
interface KeyValuePair<TKey, TValue> {
    // 类似 LINQ 的 Select
                            /**
     * 执行map。
     * @param selector selector。
     * @returns 结果对象。
     */
    map<TResult>(selector: (kvp: KeyValuePair<TKey, TValue>) => TResult): TResult;

    // 类似 C# 的 ToKeyValuePair()
                            /**
     * 执行tokey值pair。
     * @returns 结果对象。
     */
    toKeyValuePair(): { Key: TKey; Value: TValue };
}

// 实现扩展方法
KeyValuePair.prototype.map = function <TResult>(selector: (kvp: any) => TResult): TResult {
    return selector(this);
};

KeyValuePair.prototype.toKeyValuePair = function () {
    return { Key: this.key, Value: this.value };
};

// // 使用示例
// const kv1 = new KeyValuePair(1, "Apple");
// console.log(kv1.toString()); // [1, Apple]

// const kv2 = KeyValuePair.create("version", 3.14);
// const [key, value] = kv2.deconstruct();
// console.log(key, value); // version 3.14

// // 扩展方法使用
// const mapped = kv1.map(kvp => `${kvp.key}_${kvp.value}`);
// console.log(mapped); // 1_Apple

// // 复杂类型示例
// interface User {
//     id: number;
//     name: string;
// }

// const userKvp = new KeyValuePair<number, User>(1001, { id: 1001, name: "Alice" });
// console.log(userKvp.value.name); // Alice

// // 相等性比较
// const kv3 = new KeyValuePair(1, "Apple");
// console.log(kv1.equals(kv3)); // true

// // 从对象创建
// const objKvp = KeyValuePair.fromObject({ enabled: true });
// console.log(objKvp.key); // enabled
// console.log(objKvp.value); // true