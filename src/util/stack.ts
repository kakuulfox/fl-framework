/*
 * @Author: Feeling
 * @Date: 2025-03-13 10:03:48
 * @LastEditTime: 2025-03-20 10:11:50
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\stack.ts
 * @Description: 
 */
import { FLLogger } from "../base/fl-logger";

export class Stack<T> {
    private items: T[];

    constructor(...initialItems: T[]) {
        this.items = initialItems;
    }

    // 入栈
    push(item: T): void {
        this.items.push(item);
    }

    // 出栈（返回栈顶元素并移除）
    pop(): T | undefined {
        return this.items.pop();
    }

    // 查看栈顶元素（不移除）
    peek(): T | undefined {
        return this.items[this.items.length - 1];
    }

    // 判断栈是否为空
    isEmpty(): boolean {
        return this.items.length === 0;
    }

    // 获取栈的大小
    get size(): number {
        return this.items.length;
    }

    // 清空栈
    clear(): void {
        this.items = [];
    }

    // 打印栈内容（可选，用于调试）
    print(): void {
        FLLogger.info(this.items.toString());
    }
}
