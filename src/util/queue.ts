/*
 * @Author: Feeling
 * @Date: 2025-03-13 10:07:16
 * @LastEditTime: 2026-12-04 00:00:00
 * @LastEditors: Antigravity
 * @FilePath: \fl-framework\src\util\queue.ts
 * @Description: 环形缓冲区队列（非破坏式遍历，O(1) 入队/出队）
 */
import { FLLogger } from "../base/fl-logger";

const INITIAL_CAPACITY = 16;
const MAX_RETAINED_CLEAR_CAPACITY = 64;

function nextPowerOfTwo(n: number): number {
    let cap = INITIAL_CAPACITY;
    while (cap < n) {
        cap <<= 1;
    }
    return cap;
}

export class Queue<T> implements Iterable<T> {
    private _buffer: (T | undefined)[];
    private _head = 0;
    private _tail = 0;
    private _size = 0;
    private _mask: number;

    constructor(...initialItems: T[]) {
        const cap = initialItems.length > INITIAL_CAPACITY ? nextPowerOfTwo(initialItems.length) : INITIAL_CAPACITY;
        this._buffer = new Array<T | undefined>(cap);
        this._mask = cap - 1;
        for (let i = 0; i < initialItems.length; i++) {
            this._buffer[i] = initialItems[i];
        }
        this._size = initialItems.length;
        this._tail = initialItems.length & this._mask;
    }

    /**
     * 入队操作（均摊时间复杂度 O(1)）
     * @param item 要入队的元素
     */
    enqueue(item: T): void {
        if (this._size === this._buffer.length) {
            this.grow(this._buffer.length << 1);
        }
        this._buffer[this._tail] = item;
        this._tail = (this._tail + 1) & this._mask;
        this._size++;
    }

    /**
     * 出队操作（严格时间复杂度 O(1)）
     * @returns 队首元素，队列为空时返回 `undefined`
     */
    dequeue(): T | undefined {
        if (this._size === 0) {
            return undefined;
        }
        const head = this._head;
        const item = this._buffer[head];
        this._buffer[head] = undefined;
        this._head = (head + 1) & this._mask;
        this._size--;
        return item;
    }

    /**
     * 查看队首元素（严格时间复杂度 O(1)）
     * @returns 队首元素，队列为空时返回 `undefined`
     */
    peek(): T | undefined {
        return this._size === 0 ? undefined : this._buffer[this._head];
    }

    /**
     * 检查队列是否包含指定元素（非破坏式环形扫描）
     */
    contains(item: T): boolean {
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        const size = this._size;
        for (let i = 0; i < size; i++) {
            if (buf[(head + i) & mask] === item) {
                return true;
            }
        }
        return false;
    }

    isEmpty(): boolean {
        return this._size === 0;
    }

    get size(): number {
        return this._size;
    }

    clear(): void {
        if (this._size > 0) {
            if (this._buffer.length > MAX_RETAINED_CLEAR_CAPACITY) {
                this._buffer = new Array<T | undefined>(INITIAL_CAPACITY);
                this._mask = INITIAL_CAPACITY - 1;
            } else {
                const buf = this._buffer;
                const mask = this._mask;
                const head = this._head;
                const size = this._size;
                for (let i = 0; i < size; i++) {
                    buf[(head + i) & mask] = undefined;
                }
            }
            this._head = 0;
            this._tail = 0;
            this._size = 0;
        }
    }

    /**
     * 非破坏式迭代器接口，支持安全的 `for...of`（中途 `break` 或抛异常不会丢失队列元素）
     */
    [Symbol.iterator](): Iterator<T> {
        const snapshot = this.toArray();
        let index = 0;
        return {
            next: (): IteratorResult<T> => {
                if (index < snapshot.length) {
                    return { value: snapshot[index++], done: false };
                }
                return { value: undefined as unknown as T, done: true };
            }
        };
    }

    print(): void {
        FLLogger.info(this.toArray().toString());
    }

    /**
     * 遍历队列中的所有元素（非破坏式环形读取，零临时队列分配）
     * @param callback 对每个元素执行的回调函数
     */
    forEach(callback: (item: T, index: number) => void): void {
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        const size = this._size;
        for (let i = 0; i < size; i++) {
            callback(buf[(head + i) & mask] as T, i);
        }
    }

    /**
     * 将队列转换为数组（不改变队列结构）
     * @returns 队列元素组成的数组
     */
    toArray(): T[] {
        const size = this._size;
        const result = new Array<T>(size);
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        for (let i = 0; i < size; i++) {
            result[i] = buf[(head + i) & mask] as T;
        }
        return result;
    }

    /**
     * 映射队列中的元素到新数组（非破坏式，零临时队列分配）
     * @param callback 映射函数
     * @returns 映射后的新数组
     */
    map<U>(callback: (item: T, index: number) => U): U[] {
        const size = this._size;
        const result = new Array<U>(size);
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        for (let i = 0; i < size; i++) {
            result[i] = callback(buf[(head + i) & mask] as T, i);
        }
        return result;
    }

    /**
     * 过滤队列中的元素（非破坏式，零临时队列分配）
     * @param predicate 过滤条件函数
     * @returns 过滤后的新队列
     */
    filter(predicate: (item: T, index: number) => boolean): Queue<T> {
        const result = new Queue<T>();
        const buf = this._buffer;
        const mask = this._mask;
        const head = this._head;
        const size = this._size;
        for (let i = 0; i < size; i++) {
            const item = buf[(head + i) & mask] as T;
            if (predicate(item, i)) {
                result.enqueue(item);
            }
        }
        return result;
    }

    /**
     * 批量入队操作
     * @param items 要入队的元素数组
     */
    batchEnqueue(items: T[]): void {
        const needed = this._size + items.length;
        if (needed > this._buffer.length) {
            this.grow(nextPowerOfTwo(needed));
        }
        const buf = this._buffer;
        const mask = this._mask;
        let tail = this._tail;
        for (let i = 0; i < items.length; i++) {
            buf[tail] = items[i];
            tail = (tail + 1) & mask;
        }
        this._tail = tail;
        this._size = needed;
    }

    /**
     * 批量出队操作
     * @param count 要出队的元素数量
     * @returns 出队的元素数组
     */
    batchDequeue(count: number): T[] {
        const actualCount = count <= 0 ? 0 : Math.min(count, this._size);
        const result = new Array<T>(actualCount);
        const buf = this._buffer;
        const mask = this._mask;
        let head = this._head;
        for (let i = 0; i < actualCount; i++) {
            result[i] = buf[head] as T;
            buf[head] = undefined;
            head = (head + 1) & mask;
        }
        this._head = head;
        this._size -= actualCount;
        return result;
    }

    private grow(newCapacity: number): void {
        const nextBuf = new Array<T | undefined>(newCapacity);
        const oldBuf = this._buffer;
        const oldMask = this._mask;
        const head = this._head;
        const size = this._size;
        for (let i = 0; i < size; i++) {
            nextBuf[i] = oldBuf[(head + i) & oldMask];
        }
        this._buffer = nextBuf;
        this._head = 0;
        this._tail = size;
        this._mask = newCapacity - 1;
    }
}
