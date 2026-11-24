import { FLFrameworkLinkedList } from "./fl-framework-linkedlist";
import { FLFrameworkLinkedListRange } from "./fl-framework-linkedlist-range";

export class FLFrameworkMultiMap<T, K> implements Iterable<{ readonly key: T; readonly value: FLFrameworkLinkedListRange<K> }> {
    private readonly _linkedList: FLFrameworkLinkedList<K>;
    private readonly _keyMap: Map<T, FLFrameworkLinkedListRange<K>>;

    constructor() {
        this._linkedList = new FLFrameworkLinkedList<K>();
        this._keyMap = new Map<T, FLFrameworkLinkedListRange<K>>();
    }

    get count(): number {
        return this._keyMap.size;
    }

    get(key: T): FLFrameworkLinkedListRange<K> | undefined {
        return this._keyMap.get(key);
    }

    clear(): void {
        this._keyMap.clear();
        this._linkedList.clear();
    }

    contains(key: T, value?: K): boolean {
        if (arguments.length >= 2 && value !== undefined) {
            const range = this._keyMap.get(key);
            return range ? range.contains(value) : false;
        }
        return this._keyMap.has(key);
    }

    add(key: T, value: K): void {
        if (this._keyMap.has(key)) {
            this._linkedList.addBefore(this._keyMap.get(key).terminal, value);
        } else {
            const first = this._linkedList.addLast(value);
            const terminal = this._linkedList.addLast(null);
            const linkedListRange = new FLFrameworkLinkedListRange<K>(first, terminal);
            this._keyMap.set(key, linkedListRange);
        }
    }

    remove(key: T, value?: K): boolean {
        if (arguments.length < 2 || value === undefined) {
            return false;
        }

        const linkedListRange = this._keyMap.get(key);
        if (!linkedListRange) {
            return false;
        }

        for (let current = linkedListRange.first; current != null && current != linkedListRange.terminal; current = current.next) {
            if (current.value === value) {
                const isFirst = linkedListRange.first === current;
                const next = current.next;

                if (linkedListRange.terminal === next && isFirst) {
                    this._linkedList.remove(current);
                    this._linkedList.remove(linkedListRange.terminal);
                    this._keyMap.delete(key);
                    return true;
                }

                if (isFirst) {
                    this._keyMap.set(key, new FLFrameworkLinkedListRange<K>(next, linkedListRange.terminal));
                }

                this._linkedList.remove(current);
                return true;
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
                const next = current != linkedListRange.terminal ? current.next : null;
                this._linkedList.remove(current);
                current = next;
            }
            return true;
        }
        return false;
    }

    *[Symbol.iterator](): Iterator<{ readonly key: T; readonly value: FLFrameworkLinkedListRange<K> }> {
        for (const [key, value] of this._keyMap) {
            yield { key, value };
        }
    }
}
