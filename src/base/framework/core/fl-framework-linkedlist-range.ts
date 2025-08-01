import { LinkedListNode } from "../../../util/linked-list";
import { FlFrameworkException } from "./fl-framework-exception";

/*
 * @Author: Feeling
 * @Date: 2025-03-19 11:09:32
 * @LastEditTime: 2025-03-19 23:20:40
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\core\fl-framework-linkedlist-range.ts
 * @Description: 游戏框架链表范围。
 */
export class FLFrameworkLinkedListRange<T> implements Iterable<T> {
    private readonly _first: LinkedListNode<T>;
    private readonly _terminal: LinkedListNode<T>;

    /**
     * 创建游戏框架链表范围。
     * @param first 范围起始节点。
     * @param terminal 范围终止节点。
     */
    constructor(first: LinkedListNode<T>, terminal: LinkedListNode<T>) {
        if (!first || !terminal || first === terminal) {
            throw new FlFrameworkException("first and terminal must be not null and not equal");
        }
        this._first = first;
        this._terminal = terminal;
    }

    /**
     * 获取范围是否有效。
     */
    get isValid(): boolean {
        return this._first && this._terminal && this._first !== this._terminal;
    }

    /**
     * 获取范围起始节点。
     */
    get first(): LinkedListNode<T> {
        return this._first;
    }

    /**
     * 获取范围终止节点。
     */
    get terminal(): LinkedListNode<T> {
        return this._terminal;
    }

    /**
     * 获取范围长度。
     */
    get count(): number {
        if (!this.isValid) {
            return 0;
        }
        let count = 0;
        for (let node = this._first; node !== this._terminal; node = node.next) {
            count++;
        }
        return count;
    }

    contains(node: T): boolean {
        if (!this.isValid) {
            return false;
        }
        for (let n = this._first; n && n !== this._terminal; n = n.next) {
            if (n.value === node) {
                return true;
            }
        }
        return false;
    }

    get enumerator(): Iterable<T> {
        return new Enumerator(this);
    }

    *[Symbol.iterator](): Iterator<T, any, any> {
        return this;
    }

}

class Enumerator<T> implements Iterable<T> {
    private readonly _frameworkLinkedListRange: FLFrameworkLinkedListRange<T>;
    private _current: LinkedListNode<T>;
    private _currentValue: T;

    constructor(frameworkLinkedListRange: FLFrameworkLinkedListRange<T>) {
        if (!frameworkLinkedListRange) {
            throw new FlFrameworkException("frameworkLinkedListRange must be not null");
        }
        this._frameworkLinkedListRange = frameworkLinkedListRange;
        this._current = frameworkLinkedListRange.first;
        this._currentValue = this._current.value;
    }

    get current(): T {
        return this._currentValue;
    }
    moveNext(): boolean {
        if (!this._current || this._current === this._frameworkLinkedListRange.terminal) {
            return false;
        }
        this._current = this._current.next;
        this._currentValue = this._current.value;
    }

    reset(): void {
        this._current = this._frameworkLinkedListRange.first;
        this._currentValue = this._current.value;
    }

    *[Symbol.iterator](): Iterator<T, any, any> {
        // 检查 _current 是否为有效值，避免空指针异常
        let current = this._current || null;

        // 如果初始节点为空，直接退出迭代
        if (!current) return;

        // 遍历链表并逐一 yield 每个节点的值
        while (current !== null) {
            yield current.value;
            current = current.next; // 移动到下一个节点
        }
    }
}