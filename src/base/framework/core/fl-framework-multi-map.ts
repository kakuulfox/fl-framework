/*
 * @Author: Feeling
 * @Date: 2025-03-19 11:42:56
 * @LastEditTime: 2025-03-23 12:49:40
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\core\fl-framework-multi-map.ts
 * @Description: 游戏框架多值字典类。
 */
import { FLFrameworkLinkedList } from "./fl-framework-linkedlist";
import { FLFrameworkLinkedListRange } from "./fl-framework-linkedlist-range";

export class FLFrameworkMultiMap<T, K> implements Iterable<KeyValuePair<T, FLFrameworkLinkedListRange<K>>> {

    private readonly _linkedList: FLFrameworkLinkedList<K>;
    private readonly _keyMap: Map<T, FLFrameworkLinkedListRange<K>>;

    constructor() {
        this._linkedList = new FLFrameworkLinkedList<K>();
        this._keyMap = new Map<T, FLFrameworkLinkedListRange<K>>();
    }

    get count(): number {
        return this._keyMap.size;
    }

    get(key: T) {
        return this._keyMap.get(key);
    }

    clear(): void {
        this._keyMap.clear();
        this._linkedList.clear();
    }

    contains(key: T, value?: K): boolean {
        if (value) {
            if (!this._keyMap.has(key)) {
                return false;
            }
            return this._keyMap.get(key).contains(value);
        }
        return this._keyMap.has(key);
    }

    add(key: T, value: K): void {
        if (this._keyMap.has(key)) {
            this._linkedList.addBefore(this._keyMap.get(key).terminal, value)
        } else {
            const first = this._linkedList.addLast(value);
            const terminal = this._linkedList.addLast(null);
            const linkedListRange = new FLFrameworkLinkedListRange<K>(first, terminal);
            this._keyMap.set(key, linkedListRange);
        }
    }

    remove(key: T, value?: K): boolean {
        if (value) {
            const linkedListRange = this._keyMap.get(key);
            for (let current = linkedListRange.first; current != null && current != linkedListRange.terminal; current = current.next) {
                if (current.value === value) {
                    if (linkedListRange.first === current) {
                        let next = current.next;
                        if (linkedListRange.terminal === next) {
                            this._linkedList.remove(current);
                            this._keyMap.delete(key);
                        } else {
                            this._keyMap.set(key, new FLFrameworkLinkedListRange<K>(next, linkedListRange.terminal));
                        }
                    }
                    this._linkedList.remove(current);
                    return true;
                }
            }
        }
        return false;
    }

    removeAll(key: T): boolean {
        if (this._keyMap.has(key)) {
            const linkedListRange = this._keyMap.get(key);
            this._keyMap.delete(key);
            let current = linkedListRange.first;
            while (current != null) {
                let next = current != linkedListRange.terminal ? current.next : null;
                this._linkedList.remove(current);
                current = next;
            }
            return true;
        }
        return false;
    }


    *[Symbol.iterator](): Iterator<KeyValuePair<T, FLFrameworkLinkedListRange<K>>, any, any> {
        return new Enumerator<T, K>(this[Symbol.iterator]());
    }

}

class Enumerator<T, K> implements Iterable<KeyValuePair<T, FLFrameworkLinkedListRange<K>>> {
    private _enumerator: Iterator<KeyValuePair<T, FLFrameworkLinkedListRange<K>>, any, any>;
    constructor(enumerator: Iterator<KeyValuePair<T, FLFrameworkLinkedListRange<K>>, any, any>) {
        this._enumerator = enumerator;
    }
    *[Symbol.iterator](): Iterator<KeyValuePair<T, FLFrameworkLinkedListRange<K>>, any, any> {
        yield this._enumerator.next().value;
    }

}