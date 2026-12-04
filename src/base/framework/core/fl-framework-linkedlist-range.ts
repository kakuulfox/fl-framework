import { LinkedListNode } from "../../../util/linked-list";
import { FlFrameworkException } from "./fl-framework-exception";

export class FLFrameworkLinkedListRange<T> implements Iterable<T> {
    private _first: LinkedListNode<T>;
    private readonly _terminal: LinkedListNode<T>;

    constructor(first: LinkedListNode<T>, terminal: LinkedListNode<T>) {
        if (!first || !terminal || first === terminal) {
            throw new FlFrameworkException("first and terminal must be not null and not equal");
        }
        this._first = first;
        this._terminal = terminal;
    }

    /** @internal */
    _setFirst(first: LinkedListNode<T>): void {
        this._first = first;
    }

    get isValid(): boolean {
        return !!this._first && !!this._terminal && this._first !== this._terminal;
    }

    get first(): LinkedListNode<T> {
        return this._first;
    }

    get terminal(): LinkedListNode<T> {
        return this._terminal;
    }

    get count(): number {
        if (!this.isValid) {
            return 0;
        }
        let count = 0;
        for (let node: LinkedListNode<T> | null = this._first; node && node !== this._terminal; node = node.next) {
            count++;
        }
        return count;
    }

    contains(node: T): boolean {
        if (!this.isValid) {
            return false;
        }
        for (let n: LinkedListNode<T> | null = this._first; n && n !== this._terminal; n = n.next) {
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
        for (let current: LinkedListNode<T> | null = this._first; current && current !== this._terminal; current = current.next) {
            yield current.value;
        }
    }
}

class Enumerator<T> implements Iterable<T> {
    private readonly _frameworkLinkedListRange: FLFrameworkLinkedListRange<T>;
    private _current: LinkedListNode<T> | null;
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
        if (!this._current || this._current === this._frameworkLinkedListRange.terminal) {
            return false;
        }

        this._currentValue = this._current.value;
        return true;
    }

    reset(): void {
        this._current = this._frameworkLinkedListRange.first;
        this._currentValue = this._current.value;
    }

    *[Symbol.iterator](): Iterator<T, any, any> {
        let current: LinkedListNode<T> | null = this._current || null;
        if (!current) {
            return;
        }

        while (current !== null && current !== this._frameworkLinkedListRange.terminal) {
            yield current.value;
            current = current.next;
        }
    }
}
