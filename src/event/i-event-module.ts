import { EventKey, FLEventHandler } from "../base/data-struct/type";
import { GameEventArgs } from "./game-event-args";

/**
 * 事件模块接口。
 */
export interface IEventModule {
    /**
     * 获取当前已注册的事件处理器总数。
     * @returns 处理器总数量。
     */
    get eventHandlerCount(): number;

    /**
     * 获取队列中待下一帧派发的事件数量。
     * @returns 待派发事件数量。
     */
    get eventCount(): number;

    /**
     * 获取指定事件 ID 下注册的处理器数量。
     * @param id 事件标识（`symbol`）。
     * @returns 处理器数量。
     */
    count(id: EventKey): number;

    /**
     * 检查指定事件处理器是否已注册。
     * @param id 事件标识（`symbol`）。
     * @param handler 处理器实例。
     * @returns 已注册时返回 `true`。
     */
    check<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): boolean;

    /**
     * 订阅事件处理函数，并返回幂等退订函数。
     * @param id 事件标识（`symbol`）。
     * @param handler 处理器实例。
     * @param owner 可选业务宿主对象或标识（可通过 `unsubscribeByOwner(owner)` 批量清理）。
     * @returns 幂等取消订阅闭包。
     */
    subscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>, owner?: object | string): () => void;

    /**
     * 取消订阅事件处理函数（未找到时抛出异常）。
     * @param id 事件标识（`symbol`）。
     * @param handler 处理器实例。
     */
    unsubscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): void;

    /**
     * 安全尝试取消订阅事件处理函数（未找到时返回 `false`，不抛异常）。
     * @param id 事件标识（`symbol`）。
     * @param handler 处理器实例。
     * @returns 实际移除成功时返回 `true`。
     */
    tryUnsubscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): boolean;

    /**
     * 批量退订绑定到指定业务宿主对象或标识的全部事件监听器。
     * @param owner 业务宿主对象或标识。
     * @returns 实际退订的监听器数量。
     */
    unsubscribeByOwner(owner: object | string): number;

    /**
     * 设置未命中任何监听器时的默认事件处理函数。
     * @param handler 默认处理器实例。
     */
    setDefaultHandler(handler: FLEventHandler<GameEventArgs> | null): void;

    /**
     * 排队发送事件（下一帧 `update` 触发）。
     * @param sender 事件发送者。
     * @param eventArgs 事件参数。
     */
    fire(sender: Object, eventArgs: GameEventArgs): void;

    /**
     * 立即同步触发事件。
     * @param sender 事件发送者。
     * @param eventArgs 事件参数。
     */
    fireNow(sender: Object, eventArgs: GameEventArgs): void;
}
