import { LinkedListNode } from "../../util/linked-list";
import { Queue } from "../../util/queue";
import { EventKey, FLEventHandler } from "../data-struct/type";
import { FLLogger } from "../fl-logger";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";
import { FLFrameworkMultiMap } from "../framework/core/fl-framework-multi-map";
import { ReferencePool } from "../reference-pool/reference-pool";
import { BaseEventArgs } from "./base-event-args";
import { FLEvent } from "./event";
import { EventPoolModeType } from "./event-pool-mode-type";

type OwnedEventRecord<T extends BaseEventArgs> = {
    id: EventKey;
    handler: FLEventHandler<T>;
};

/*
 * @Author: Feeling
 * @Date: 2025-03-19 14:22:22
 * @LastEditTime: 2025-03-19 23:17:26
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\event-pool\event-pool.ts
 * @Description: 
 */
export class EventPool<T extends BaseEventArgs> {
    private readonly _eventHandlerMap: FLFrameworkMultiMap<EventKey, FLEventHandler<T>>;
    private readonly _eventQueue: Queue<FLEvent<T>>;
    private readonly _cacheNodeMap: Map<Object, LinkedListNode<FLEventHandler<T>> | null>;
    private readonly _tempNodeMap: Map<Object, LinkedListNode<FLEventHandler<T>> | null>;
    private readonly _ownerSubscriptions: Map<object | string, OwnedEventRecord<T>[]>;
    private _eventPoolModeType: EventPoolModeType;
    private _defaultEventHandler: FLEventHandler<T> | null;

    constructor(eventPoolModeType: EventPoolModeType) {
        this._eventHandlerMap = new FLFrameworkMultiMap();
        this._eventQueue = new Queue<FLEvent<T>>();
        this._cacheNodeMap = new Map<Object, LinkedListNode<FLEventHandler<T>> | null>();
        this._tempNodeMap = new Map<Object, LinkedListNode<FLEventHandler<T>> | null>();
        this._ownerSubscriptions = new Map<object | string, OwnedEventRecord<T>[]>();
        this._eventPoolModeType = eventPoolModeType;
        this._defaultEventHandler = null;
    }

    get eventHandlerCount(): number {
        return this._eventHandlerMap.count;
    }

    get eventCount(): number {
        return this._eventQueue.size;
    }

    /**
     * @description: 轮询事件发送。
     * @param {number} elapseSeconds 逻辑流逝时间，以秒为单位。
     * @param {number} realElapseSeconds 真实流逝时间，以秒为单位。
     * @return {*}
     */
    update(elapseSeconds: number, realElapseSeconds: number) {
        if (this._eventQueue.size > 0) {
            let updateError: unknown = null;
            while (this._eventQueue.size > 0) {
                const event = this._eventQueue.dequeue();
                if (!event) {
                    continue;
                }
                try {
                    this.handleEvent(event.sender, event.eventArgs);
                } catch (error) {
                    updateError ??= error;
                } finally {
                    ReferencePool.release(event);
                }
            }

            if (updateError != null) {
                throw updateError;
            }
        }
    }

    shutDown() {
        this.clear();
        this._eventHandlerMap.clear();
        this._cacheNodeMap.clear();
        this._tempNodeMap.clear();
        this._ownerSubscriptions.clear();
        this._defaultEventHandler = null;
    }

    clear() {
        while (this._eventQueue.size > 0) {
            const event = this._eventQueue.dequeue();
            if (!event) {
                continue;
            }
            if (event.eventArgs) {
                ReferencePool.release(event.eventArgs);
            }
            ReferencePool.release(event);
        }
    }

    getCount(id: EventKey) {
        const range = this._eventHandlerMap.get(id);
        return range ? range.count : 0;
    }

    check(id: EventKey, handler: FLEventHandler<T>) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        return this._eventHandlerMap.contains(id, handler);
    }

    /**
     * 订阅事件处理函数，返回幂等取消订阅闭包。
     * @param id 事件标识（`symbol`）。
     * @param handler 要订阅的事件处理函数。
     * @param owner 可选宿主对象或字符串标识（可通过 `unsubscribeByOwner(owner)` 批量清理）。
     * @returns 幂等退订函数。
     */
    subscribe(id: EventKey, handler: FLEventHandler<T>, owner?: object | string): () => void {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        if (!this._eventHandlerMap.contains(id)) {
            this._eventHandlerMap.add(id, handler);
        } else if ((this._eventPoolModeType & EventPoolModeType.AllowMultiHandler) !== EventPoolModeType.AllowMultiHandler) {
            throw new FlFrameworkException(`Event ${String(id.description ?? id)} not allow multi handler.`);
        } else if ((this._eventPoolModeType & EventPoolModeType.AllowDuplicateHandler) !== EventPoolModeType.AllowDuplicateHandler && this.check(id, handler)) {
            throw new FlFrameworkException(`Event ${String(id.description ?? id)} not allow duplicate handler.`);
        } else {
            this._eventHandlerMap.add(id, handler);
        }

        if (owner != null) {
            let list = this._ownerSubscriptions.get(owner);
            if (!list) {
                list = [];
                this._ownerSubscriptions.set(owner, list);
            }
            list.push({ id, handler });
        }

        let unsubscribed = false;
        return () => {
            if (unsubscribed) {
                return;
            }
            unsubscribed = true;
            this.tryUnsubscribe(id, handler, owner);
        };
    }

    /**
     * 尝试移除事件处理函数（不抛异常）。
     * @param id 事件标识。
     * @param handler 要移除的事件处理函数。
     * @param owner 可选宿主对象。
     * @returns 实际移除成功时返回 `true`。
     */
    tryUnsubscribe(id: EventKey, handler: FLEventHandler<T>, owner?: object | string): boolean {
        if (!handler) {
            return false;
        }
        if (this._cacheNodeMap.size > 0) {
            for (const [key, node] of this._cacheNodeMap) {
                if (node && (key as T | null)?.id === id && node.value === handler) {
                    this._tempNodeMap.set(key, node.next);
                }
            }

            if (this._tempNodeMap.size > 0) {
                for (const [key, node] of this._tempNodeMap) {
                    this._cacheNodeMap.set(key, node);
                }
                this._tempNodeMap.clear();
            }
        }
        const removed = this._eventHandlerMap.remove(id, handler);
        if (removed) {
            this.removeOwnerSubscriptionRecord(id, handler, owner);
        }
        return removed;
    }

    /**
     * 取消订阅事件处理函数（未找到时抛出异常）。
     * @param id 事件类型编号。
     * @param handler 要取消订阅的事件处理函数。
     */
    unsubscribe(id: EventKey, handler: FLEventHandler<T>) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        if (!this.tryUnsubscribe(id, handler)) {
            throw new FlFrameworkException(`Event ${String(id.description ?? id)} not exists specified handler.`);
        }
    }

    /**
     * 批量退订绑定到指定宿主对象或标识的全部事件监听器。
     * @param owner 宿主对象或字符串标识。
     * @returns 实际退订的监听器数量。
     */
    unsubscribeByOwner(owner: object | string): number {
        if (owner == null) {
            return 0;
        }
        const records = this._ownerSubscriptions.get(owner);
        if (!records || records.length === 0) {
            this._ownerSubscriptions.delete(owner);
            return 0;
        }
        this._ownerSubscriptions.delete(owner);
        let removedCount = 0;
        for (let i = 0; i < records.length; i++) {
            const record = records[i];
            if (this.tryUnsubscribe(record.id, record.handler)) {
                removedCount++;
            }
        }
        return removedCount;
    }

    private removeOwnerSubscriptionRecord(id: EventKey, handler: FLEventHandler<T>, ownerHint?: object | string): void {
        if (this._ownerSubscriptions.size === 0) {
            return;
        }
        if (ownerHint != null) {
            const list = this._ownerSubscriptions.get(ownerHint);
            if (list && this.spliceSingleRecord(list, id, handler)) {
                if (list.length === 0) {
                    this._ownerSubscriptions.delete(ownerHint);
                }
                return;
            }
        }
        for (const [owner, list] of this._ownerSubscriptions) {
            if (this.spliceSingleRecord(list, id, handler)) {
                if (list.length === 0) {
                    this._ownerSubscriptions.delete(owner);
                }
                return;
            }
        }
    }

    private spliceSingleRecord(list: OwnedEventRecord<T>[], id: EventKey, handler: FLEventHandler<T>): boolean {
        for (let i = 0; i < list.length; i++) {
            if (list[i].id === id && list[i].handler === handler) {
                list.splice(i, 1);
                return true;
            }
        }
        return false;
    }

    /**
     * @description: 设置默认事件处理函数。
     * @param {FLEventHandler<T>} handler 要设置的默认事件处理函数。
     * @return {*}
     */
    setDefaultHandler(handler: FLEventHandler<T> | null) {
        this._defaultEventHandler = handler;
    }

    /**
     * @description: 发送事件。(下一帧触发)
     * @param {Object} sender 事件发送者。
     * @param {T} eventArgs 事件参数。
     * @return {*}
     */
    fire(sender: Object, eventArgs: T) {
        if (!eventArgs) {
            throw new FlFrameworkException("Event args is invalid.");
        }

        let event = FLEvent.create(sender, eventArgs);
        this._eventQueue.enqueue(event);
    }

    /**
     * @description: 发送事件。(立即触发)
     * @param {Object} sender 事件发送者。
     * @param {T} eventArgs 事件参数。
     * @return {*}
     */
    fireNow(sender: Object, eventArgs: T) {
        if (!eventArgs) {
            throw new FlFrameworkException("Event args is invalid.");
        }
        this.handleEvent(sender, eventArgs);
    }

    handleEvent(sender: Object, eventArgs: T) {
        let noHandlerException = false;
        try {
            const range = this._eventHandlerMap.get(eventArgs.id);
            if (range) {
                let current: LinkedListNode<FLEventHandler<T>> | null | undefined = range.first;
                while (current != null && current != range.terminal) {
                    this._cacheNodeMap.set(eventArgs, current !== range.terminal ? current.next : null);
                    if (current.value) {
                        try {
                            current.value(sender, eventArgs);
                        } catch (error) {
                            FLLogger.error(`Event handler execution failed: ${eventArgs.id.description ?? "unknown-event"}`, error);
                        }
                    }
                    current = this._cacheNodeMap.get(eventArgs);
                }
                this._cacheNodeMap.delete(eventArgs);
            } else if (this._defaultEventHandler) {
                try {
                    this._defaultEventHandler(sender, eventArgs);
                } catch (error) {
                    FLLogger.error(`Default event handler execution failed: ${eventArgs.id.description ?? "unknown-event"}`, error);
                }
            } else if ((this._eventPoolModeType & EventPoolModeType.AllowNoHandler) === 0) {
                noHandlerException = true;
            }
        } finally {
            ReferencePool.release(eventArgs);
        }

        if (noHandlerException) {
            throw new FlFrameworkException(`Event ${eventArgs.id.description} not allow no handler.`);
        }
    }

}
