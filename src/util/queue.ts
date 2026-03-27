/*
 * @Author: Feeling
 * @Date: 2025-03-13 10:07:16
 * @LastEditTime: 2025-10-27 10:12:02
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\queue.ts
 * @Description: 
 */
import { FLLogger } from "../base/fl-logger";

export class Queue<T> implements Iterable<T> {
    // 入队栈（用于接收新元素）
    private inputStack: T[] = [];
    // 出队栈（用于提供队列顺序）
    private outputStack: T[] = [];

    constructor(...initialItems: T[]) {
        initialItems.forEach(item => this.enqueue(item));
    }

    /**
     * 入队操作（时间复杂度 O(1)）
     * @param item 
     */
    enqueue(item: T): void {
        this.inputStack.push(item);
    }

    /**
     * 出队操作（均摊时间复杂度 O(1)）
     * @returns 
     */
    dequeue(): T | undefined {
        this.prepareOutputStack();
        return this.outputStack.pop();
    }

    /**
     * 查看队首元素（均摊时间复杂度 O(1)）
     * @returns 
     */
    peek(): T | undefined {
        this.prepareOutputStack();
        return this.outputStack[this.outputStack.length - 1];
    }

    /**
     * 检查队列是否包含指定元素
     * 优化版本：避免重复搜索
     */
    contains(item: T): boolean {
        // 先检查输出栈
        for (let i = this.outputStack.length - 1; i >= 0; i--) {
            if (this.outputStack[i] === item) {
                return true;
            }
        }

        // 再检查输入栈
        for (let i = 0; i < this.inputStack.length; i++) {
            if (this.inputStack[i] === item) {
                return true;
            }
        }

        return false;
    }

    // 判断队列是否为空
    isEmpty(): boolean {
        return this.inputStack.length === 0 && this.outputStack.length === 0;
    }

    // 获取队列元素总数
    get size(): number {
        return this.inputStack.length + this.outputStack.length;
    }

    // 清空队列
    clear(): void {
        this.inputStack = [];
        this.outputStack = [];
    }

    /**
    * 实现迭代器接口，支持 for...of 循环
    */
    [Symbol.iterator](): Iterator<T> {
        // 创建一个包含所有元素的临时数组
        const elements: T[] = [];
        const tempQueue = new Queue<T>();

        // 将元素移到临时数组和临时队列
        while (!this.isEmpty()) {
            const item = this.dequeue()!;
            elements.push(item);
            tempQueue.enqueue(item);
        }

        // 将元素移回原队列
        while (!tempQueue.isEmpty()) {
            this.enqueue(tempQueue.dequeue()!);
        }

        // 返回迭代器
        let index = 0;
        return {
            next: (): IteratorResult<T> => {
                if (index < elements.length) {
                    return { value: elements[index++], done: false };
                } else {
                    return { value: undefined, done: true };
                }
            }
        };
    }

    // 打印队列内容（调试用）
    print(): void {
        const combined = [...this.outputStack].reverse().concat(this.inputStack);
        FLLogger.info(combined.toString());
    }

    // 私有方法：当输出栈为空时转移元素
    private prepareOutputStack(): void {
        if (this.outputStack.length === 0) {
            while (this.inputStack.length > 0) {
                this.outputStack.push(this.inputStack.pop()!);
            }
        }
    }

    /**
     * 遍历队列中的所有元素（不改变队列结构）
     * @param callback 对每个元素执行的回调函数
     */
    forEach(callback: (item: T, index: number) => void): void {
        const tempQueue = new Queue<T>();
        let index = 0;

        // 遍历并重新入队
        while (!this.isEmpty()) {
            const item = this.dequeue()!;
            callback(item, index++);
            tempQueue.enqueue(item);
        }

        // 将元素移回原队列
        while (!tempQueue.isEmpty()) {
            this.enqueue(tempQueue.dequeue()!);
        }
    }

    /**
     * 将队列转换为数组（不改变队列结构）
     * @returns 队列元素组成的数组
     */
    toArray(): T[] {
        const result: T[] = [];
        this.forEach(item => result.push(item));
        return result;
    }

    /**
     * 映射队列中的元素到新数组（不改变队列结构）
     * @param callback 映射函数
     * @returns 映射后的新数组
     */
    map<U>(callback: (item: T, index: number) => U): U[] {
        const result: U[] = [];
        let index = 0;

        const tempQueue = new Queue<T>();
        while (!this.isEmpty()) {
            const item = this.dequeue()!;
            result.push(callback(item, index++));
            tempQueue.enqueue(item);
        }

        while (!tempQueue.isEmpty()) {
            this.enqueue(tempQueue.dequeue()!);
        }

        return result;
    }

    /**
     * 过滤队列中的元素（不改变队列结构）
     * @param predicate 过滤条件函数
     * @returns 过滤后的新队列
     */
    filter(predicate: (item: T, index: number) => boolean): Queue<T> {
        const result = new Queue<T>();
        const tempQueue = new Queue<T>();
        let index = 0;

        while (!this.isEmpty()) {
            const item = this.dequeue()!;
            tempQueue.enqueue(item);
            if (predicate(item, index++)) {
                result.enqueue(item);
            }
        }

        while (!tempQueue.isEmpty()) {
            this.enqueue(tempQueue.dequeue()!);
        }

        return result;
    }

    /**
     * 批量入队操作
     * @param items 要入队的元素数组
     */
    batchEnqueue(items: T[]): void {
        for (const item of items) {
            this.enqueue(item);
        }
    }

    /**
     * 批量出队操作
     * @param count 要出队的元素数量
     * @returns 出队的元素数组
     */
    batchDequeue(count: number): T[] {
        const result: T[] = [];
        const actualCount = Math.min(count, this.size);

        for (let i = 0; i < actualCount; i++) {
            result.push(this.dequeue()!);
        }

        return result;
    }
}
