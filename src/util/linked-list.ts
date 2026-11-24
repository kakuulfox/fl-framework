import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";

/*
 * @Author: Feeling
 * @Date: 2025-03-18 18:25:53
 * @LastEditTime: 2025-07-23 21:34:09
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\linked-list.ts
 * @Description: 
 */
/**
 * 链表节点类（类似 C# 的 LinkedListNode<T>）
 */
export class LinkedListNode<T> {
    public list: LinkedList<T> | null = null;
    public next: LinkedListNode<T> | null = null;
    public prev: LinkedListNode<T> | null = null;

    constructor(public value: T) { }
}

/**
 * 链表实现（类似 C# 的 LinkedList<T>）
 */
export class LinkedList<T> implements Iterable<T> {
    private _head: LinkedListNode<T> | null = null;
    private _tail: LinkedListNode<T> | null = null;
    private _count = 0;

    // 类似 C# 的 First 属性
    get first(): LinkedListNode<T> | null {
        return this._head;
    }

    // 类似 C# 的 Last 属性
    get last(): LinkedListNode<T> | null {
        return this._tail;
    }

    // 类似 C# 的 Count 属性
    get count(): number {
        return this._count;
    }

    /**
     * 在链表头部添加节点 O(1)
     */
    addFirst(value: LinkedListNode<T> | T): LinkedListNode<T> {
        if (value instanceof LinkedListNode) {
            return this.insertNodeBefore(this._head, value);
        } else {
            return this._addValueBefore(this._head, value);
        }
    }

    /**
     * 在链表尾部添加节点 O(1)
     */
    addLast(value: LinkedListNode<T> | T): LinkedListNode<T> {
        if (value instanceof LinkedListNode) {
            return this.insertNodeAfter(this._tail, value);
        } else {
            return this._addValueAfter(this._tail, value);
        }
    }

    /**
     * 在指定节点前添加新节点 O(1)
     */
    addBefore(node: LinkedListNode<T>, value: LinkedListNode<T> | T): LinkedListNode<T> {
        this._validateNode(node);
        if (value instanceof LinkedListNode) {
            return this.insertNodeBefore(node, value);
        } else {
            return this._addValueBefore(node, value);
        }
    }

    /**
     * 在指定节点后添加新节点 O(1)
     */
    addAfter(node: LinkedListNode<T>, value: LinkedListNode<T> | T): LinkedListNode<T> {
        this._validateNode(node);
        if (value instanceof LinkedListNode) {
            return this.insertNodeAfter(node, value);
        } else {
            return this._addValueAfter(node, value);
        }

    }

    /**
     * 查找指定值节点 O(n)
     */
    find(value: T): LinkedListNode<T> | null {
        let current = this._head;
        while (current) {
            if (current.value === value) return current;
            current = current.next;
        }
        return null;
    }

    /**
     * 删除指定节点 O(1)
     */
    remove(node: LinkedListNode<T>): boolean {
        this._validateNode(node);

        if (node.prev) node.prev.next = node.next;
        else this._head = node.next;

        if (node.next) node.next.prev = node.prev;
        else this._tail = node.prev;

        node.prev = null;
        node.next = null;
        node.list = null;
        this._count--;
        return true;
    }

    /**
     * 删除第一个匹配值 O(n)
     */
    removeValue(value: T): boolean {
        const node = this.find(value);
        return node ? this.remove(node) : false;
    }

    /**
     * 清空链表 O(1)
     */
    clear(): void {
        let current = this._head;
        while (current) {
            const next = current.next;
            current.prev = null;
            current.next = null;
            current.list = null;
            current = next;
        }
        this._head = null;
        this._tail = null;
        this._count = 0;
    }

    /**
     * 实现迭代器
     */
    *[Symbol.iterator](): Iterator<T> {
        let current = this._head;
        while (current) {
            yield current.value;
            current = current.next;
        }
    }

    /**
     * 节点遍历（类似 C# 的 EnumerateNodes）
     */
    *nodes(): IterableIterator<LinkedListNode<T>> {
        let current = this._head;
        while (current) {
            yield current;
            current = current.next;
        }
    }

    /**
   * 类似 C# 的 foreach 遍历（新增方法）
   * @param callback 接收三个参数：当前值、当前节点、链表实例
   */
    forEach(
        callback: (value: T, node: LinkedListNode<T>, list: LinkedList<T>) => void
    ): void {
        let current = this._head;
        while (current) {
            callback(current.value, current, this);
            current = current.next;
        }
    }

    private insertNodeBefore(
        nextNode: LinkedListNode<T> | null,
        newNode: LinkedListNode<T>
    ) {
        if (newNode.list !== null) {
            throw new FlFrameworkException("Node already belongs to a list");
        }

        newNode.list = this;

        if (!nextNode) {
            // 空链表
            newNode.prev = null;
            newNode.next = null;
            this._head = this._tail = newNode;
        } else {
            newNode.next = nextNode;
            newNode.prev = nextNode.prev;
            nextNode.prev = newNode;

            if (newNode.prev) {
                newNode.prev.next = newNode;
            } else {
                this._head = newNode;
            }
        }

        this._count++;
        return newNode;
    }

    private insertNodeAfter(
        prevNode: LinkedListNode<T> | null,
        newNode: LinkedListNode<T>
    ) {
        if (newNode.list !== null) {
            throw new FlFrameworkException("Node already belongs to a list");
        }

        newNode.list = this;

        if (!prevNode) {
            // 空链表
            newNode.prev = null;
            newNode.next = null;
            this._head = this._tail = newNode;
        } else {
            newNode.prev = prevNode;
            newNode.next = prevNode.next;
            prevNode.next = newNode;

            if (newNode.next) {
                newNode.next.prev = newNode;
            } else {
                this._tail = newNode;
            }
        }

        this._count++;
        return newNode;
    }


    // 私有方法：添加节点到指定位置前
    private _addValueBefore(nextNode: LinkedListNode<T> | null, value: T): LinkedListNode<T> {
        const newNode = new LinkedListNode(value);
        newNode.list = this;

        if (!nextNode) { // 空链表情况
            this._head = this._tail = newNode;
        } else {
            newNode.next = nextNode;
            newNode.prev = nextNode.prev;
            nextNode.prev = newNode;
            if (newNode.prev) {
                newNode.prev.next = newNode;
            } else {
                this._head = newNode;
            }
        }

        this._count++;
        return newNode;
    }

    // 私有方法：添加节点到指定位置后
    private _addValueAfter(prevNode: LinkedListNode<T> | null, value: T): LinkedListNode<T> {
        const newNode = new LinkedListNode(value);
        newNode.list = this;

        if (!prevNode) { // 空链表情况
            this._head = this._tail = newNode;
        } else {
            newNode.prev = prevNode;
            newNode.next = prevNode.next;
            prevNode.next = newNode;
            if (newNode.next) {
                newNode.next.prev = newNode;
            } else {
                this._tail = newNode;
            }
        }

        this._count++;
        return newNode;
    }

    // 验证节点有效性
    private _validateNode(node: LinkedListNode<T>): void {
        if (!node || node.list !== this) {
            throw new FlFrameworkException("Node does not belong to this list");
        }
    }

    /**
  * 判断是否包含指定值（类似 C# 的 Contains）
  * 时间复杂度 O(n)
  */
    contains(value: T): boolean {
        return this.find(value) !== null;
    }

    /**
    * 查找所有匹配值的节点（类似 LINQ 的 Where）
    * 时间复杂度 O(n)
    */
    findAll(predicate: (value: T) => boolean): LinkedListNode<T>[] {
        const results: LinkedListNode<T>[] = [];
        let current = this._head;

        while (current) {
            if (predicate(current.value)) {
                results.push(current);
            }
            current = current.next;
        }

        return results;
    }

    /**
     * 将链表转为数组（类似 LINQ 的 ToArray）
     * 时间复杂度 O(n)
     */
    toArray(): T[] {
        return [...this];
    }

    /**
     * 查找最后一个匹配项（类似 C# 的 FindLast）
     * 时间复杂度 O(n)
     */
    findLast(value: T): LinkedListNode<T> | null {
        let current = this._tail;

        while (current) {
            if (current.value === value) return current;
            current = current.prev;
        }

        return null;
    }

    /**
   * 类似 C# 的 CopyTo 方法
   * @param array 目标数组
   * @param arrayIndex 起始索引
   * @throws {Error} 当遇到以下情况时抛出异常：
   * - 目标数组为 null
   * - 起始索引小于 0
   * - 目标数组剩余空间不足
   */
    copyTo(array: T[], arrayIndex: number): void {
        // 参数校验
        if (!array) throw new FlFrameworkException("目标数组不能为 null");
        if (arrayIndex < 0) throw new FlFrameworkException("起始索引不能小于 0");
        if (array.length - arrayIndex < this.count) {
            throw new FlFrameworkException("目标数组剩余空间不足");
        }

        // 优化：直接使用迭代器复制
        let index = arrayIndex;
        let current = this._head;

        while (current) {
            array[index++] = current.value;
            current = current.next;
        }
    }

    /**
     * 增强版 CopyTo（支持自定义转换）
     * @param converter 元素转换函数
     */
    copyToWith<U>(
        array: U[],
        arrayIndex: number,
        converter: (value: T) => U
    ): void {
        if (!array) throw new FlFrameworkException("目标数组不能为 null");
        if (arrayIndex < 0) throw new FlFrameworkException("起始索引不能小于 0");
        if (array.length - arrayIndex < this.count) {
            throw new FlFrameworkException("目标数组剩余空间不足");
        }

        let index = arrayIndex;
        let current = this._head;

        while (current) {
            array[index++] = converter(current.value);
            current = current.next;
        }
    }

}

function* streamingCopy<BigData>(
    list: LinkedList<BigData>,
    chunkSize: number
): Generator<BigData[]> {
    const buffer: BigData[] = new Array(chunkSize);
    let index = 0;

    for (const item of list) {
        buffer[index++] = item;

        if (index === chunkSize) {
            yield buffer;
            index = 0;
        }
    }

    if (index > 0) {
        yield buffer.slice(0, index);
    }
}


// 更高效的实现
function hasDuplicates(list: LinkedList<number>): boolean {
    const seen = new Set<number>();
    let current = list.first;

    while (current) {
        if (seen.has(current.value)) return true;
        seen.add(current.value);
        current = current.next;
    }
    return false;
}

// 假设链表已排序
function optimizedContains(sortedList: LinkedList<number>, target: number): boolean {
    let front = sortedList.first;
    let back = sortedList.last;

    while (front && back && front !== back) {
        if (front.value === target || back.value === target) {
            return true;
        }
        front = front.next;
        back = back.prev;
    }
    return false;
}

