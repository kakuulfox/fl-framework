/*
 * @Author: Feeling
 * @Date: 2025-03-13 10:07:16
 * @LastEditTime: 2025-03-15 11:44:28
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\queue.ts
 * @Description: 
 */
export class Queue<T> {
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

    contains(item: T): boolean {
        return this.inputStack.includes(item) || this.outputStack.includes(item);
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

    // 打印队列内容（调试用）
    print(): void {
        const combined = [...this.outputStack].reverse().concat(this.inputStack);
        console.log(combined.toString());
    }

    // 私有方法：当输出栈为空时转移元素
    private prepareOutputStack(): void {
        if (this.outputStack.length === 0) {
            while (this.inputStack.length > 0) {
                this.outputStack.push(this.inputStack.pop()!);
            }
        }
    }
}

