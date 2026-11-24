import { LinkedList, LinkedListNode } from "../../../util/linked-list";
import { Queue } from "../../../util/queue";

/*
 * @Author: Feeling
 * @Date: 2025-03-18 20:25:34
 * @LastEditTime: 2025-03-19 18:31:09
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\core\fl-framework-linkedlist.ts
 * @Description: 游戏框架链表类。
 */
export class FLFrameworkLinkedList<T> implements Iterable<T> {

    private readonly _linkedList: LinkedList<T>;
    private readonly _cachedNodes: Queue<LinkedListNode<T>>;

    constructor() {
        this._linkedList = new LinkedList<T>();
        this._cachedNodes = new Queue<LinkedListNode<T>>();
    }

    /**
     * 链表长度。
     */
    get count() {
        return this._linkedList.count;
    }

    /**
     * 缓存的节点数量。
     */
    get cacheNodeCount() {
        return this._cachedNodes.size;
    }

    /**
     * 获取链表第一个节点。
     */
    get first() {
        return this._linkedList.first;
    }

    /**
     * 获取链表最后一个节点。
     */
    get last() {
        return this._linkedList.last;
    }

    /**
     * 链表是否只读。
     */
    get isReadOnly() {
        return false;
    }

    /**
     * 添加节点到链表末尾。
     * @param value 节点值。
     */
    addAfter(node: LinkedListNode<T>, value: T | LinkedListNode<T>): LinkedListNode<T> {
        if (value instanceof LinkedListNode) {
            this._linkedList.addAfter(node, value);
            return value;
        }
        let newNode = this.acquireNode(value);
        this._linkedList.addAfter(node, newNode);
        return newNode;
    }


    /**
     * 添加节点到链表头部。
     * @param value 节点值。
     */
    addBefore(node: LinkedListNode<T>, value: T | LinkedListNode<T>): LinkedListNode<T> {
        if (value instanceof LinkedListNode) {
            this._linkedList.addBefore(node, value);
            return value;
        }

        let newNode = this.acquireNode(value);
        this._linkedList.addBefore(node, newNode);
        return newNode;
    }

    addFirst(value: T | LinkedListNode<T>): LinkedListNode<T> {
        if (value instanceof LinkedListNode) {
            this._linkedList.addFirst(value);
            return value;
        }
        let newNode = this.acquireNode(value);
        this._linkedList.addFirst(newNode);
        return newNode;
    }

    addLast(value: T | LinkedListNode<T>): LinkedListNode<T> {
        if (value instanceof LinkedListNode) {
            this._linkedList.addLast(value);
            return value;
        }
        let newNode = this.acquireNode(value);
        this._linkedList.addLast(newNode);
        return newNode;
    }
    
    clear() {
        let current = this._linkedList.first;
        while (current) {
            const next = current.next;
            this.releaseNode(current);
            current = next;
        }
        this._linkedList.clear();
    }

    clearCacheNodes(){
        this._cachedNodes.clear();
    }

    contains(value: T): boolean {
        return this._linkedList.contains(value);
    }

    copyTo(array: T[],index: number) {
        this._linkedList.copyTo(array, index);
    }

    find(value: T){
        return this._linkedList.find(value);
    }

    findLast(value: T){
        return this._linkedList.findLast(value);
    }

    remove(node: T | LinkedListNode<T>): boolean {
        if (node instanceof LinkedListNode) {
            const removed = this._linkedList.remove(node);
            if (removed) {
                this.releaseNode(node);
            }
            return removed;
        }
        let value = this._linkedList.find(node);
        if(value){
            this._linkedList.remove(value);
            this.releaseNode(value);
            return true;
        }
        return false;
    }

    removeFirst(): LinkedListNode<T> | undefined {
        const node = this._linkedList.first;
        if (node) {
            this._linkedList.remove(node);
        }
        return node;
    }

    removeLast(): LinkedListNode<T> | undefined {
        const node = this._linkedList.last;
        if (node) {
            this._linkedList.remove(node);
        }
        return node;
    }

    getEnumerator(): Iterator<T, any, any> {
        return this._linkedList[Symbol.iterator]();
    }


    acquireNode(value: T): LinkedListNode<T> {

        if (this._cachedNodes.size > 0) {
            const cachedNode = this._cachedNodes.dequeue();
            cachedNode.value = value;
            cachedNode.list = null;
            cachedNode.next = null;
            cachedNode.prev = null;
            return cachedNode;
        }
        return new LinkedListNode<T>(value);
    }

    releaseNode(node: LinkedListNode<T>) {
        node.value = null as any;
        node.list = null;
        node.next = null;
        node.prev = null;
        this._cachedNodes.enqueue(node);
    }

    add(value: T | LinkedListNode<T>) {
        if (value instanceof LinkedListNode) {
            this._linkedList.addLast(value);
            return;
        }
        let newNode = this.acquireNode(value);
        this._linkedList.addLast(newNode);
    }

    [Symbol.iterator](): Iterator<T, any, any> {
        return this._linkedList[Symbol.iterator]();
    }

}
