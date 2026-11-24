import { LinkedListNode } from "../../util/linked-list";
import { Queue } from "../../util/queue";
import { FLEventHandler } from "../data-struct/type";
import { FLLogger } from "../fl-logger";
import { FlFrameworkException } from "../framework/core/fl-framework-exception";
import { FLFrameworkMultiMap } from "../framework/core/fl-framework-multi-map";
import { ReferencePool } from "../reference-pool/reference-pool";
import { BaseEventArgs } from "./base-event-args";
import { FLEvent } from "./event";
import { EventPoolModeType } from "./event-pool-mode-type";

/*
 * @Author: Feeling
 * @Date: 2025-03-19 14:22:22
 * @LastEditTime: 2025-03-19 23:17:26
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\event-pool\event-pool.ts
 * @Description: 
 */
export class EventPool<T extends BaseEventArgs> {
    private readonly _eventHandlerMap: FLFrameworkMultiMap<Symbol, FLEventHandler<T>>;
    private readonly _eventQueue: Queue<FLEvent<T>>;
    private readonly _cacheNodeMap: Map<Object, LinkedListNode<FLEventHandler<T>>>;
    private readonly _tempNodeMap: Map<Object, LinkedListNode<FLEventHandler<T>>>;
    private _eventPoolModeType: EventPoolModeType;
    private _defaultEventHandler: FLEventHandler<T>;

    constructor(eventPoolModeType: EventPoolModeType) {
        this._eventHandlerMap = new FLFrameworkMultiMap();
        this._eventQueue = new Queue<FLEvent<T>>();
        this._cacheNodeMap = new Map<Object, LinkedListNode<FLEventHandler<T>>>();
        this._tempNodeMap = new Map<Object, LinkedListNode<FLEventHandler<T>>>();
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
            let event: FLEvent<T>;
            while (this._eventQueue.size > 0) {
                event = this._eventQueue.dequeue();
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

    getCount(id: Symbol) {
        const range = this._eventHandlerMap.get(id);
        return range ? range.count : 0;
    }

    check(id: Symbol, handler: FLEventHandler<T>) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        return this._eventHandlerMap.contains(id, handler);
    }

    /**
     * @description: 订阅事件处理函数。
     * @param {number} id 事件类型编号。
     * @param {FLEventHandler<T>} handler 要订阅的事件处理函数。
     * @return {*}
     */
    subscribe(id: Symbol, handler: FLEventHandler<T>) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        if (!this._eventHandlerMap.contains(id)) {
            this._eventHandlerMap.add(id, handler);
        } else if ((this._eventPoolModeType & EventPoolModeType.AllowMultiHandler) !== EventPoolModeType.AllowMultiHandler) {
            throw new FlFrameworkException(`Event ${id.description} not allow multi handler.`);
        } else if ((this._eventPoolModeType & EventPoolModeType.AllowDuplicateHandler) !== EventPoolModeType.AllowDuplicateHandler && this.check(id, handler)) {
            throw new FlFrameworkException(`Event ${id.description} not allow duplicate handler.`);
        } else {
            this._eventHandlerMap.add(id, handler);
        }
    }

    /**
     * @description: 取消订阅事件处理函数。
     * @param {number} id 事件类型编号。
     * @param {FLEventHandler<T>} handler 要取消订阅的事件处理函数。
     * @return {*}
     */
    unsubscribe(id: Symbol, handler: FLEventHandler<T>) {
        if (!handler) {
            throw new FlFrameworkException("Event handler is invalid.");
        }
        if (this._cacheNodeMap.size > 0) {
            this._cacheNodeMap.forEach((node, key) => {
                if (node && (key as T | null)?.id === id && node.value === handler) {
                    this._tempNodeMap.set(key, node.next);
                }
            });

            if (this._tempNodeMap.size > 0) {
                this._tempNodeMap.forEach((node, key) => {
                    this._cacheNodeMap.set(key, node);
                });

                this._tempNodeMap.clear();
            }
        }
        if (!this._eventHandlerMap.remove(id, handler)) {
            throw new FlFrameworkException(`Event ${id.description} not exists specified handler.`);
        }
    }

    /**
     * @description: 设置默认事件处理函数。
     * @param {FLEventHandler<T>} handler 要设置的默认事件处理函数。
     * @return {*}
     */
    setDefaultHandler(handler: FLEventHandler<T>) {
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
                let current = range.first;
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
