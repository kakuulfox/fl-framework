import { EventKey, FLEventHandler } from "../base/data-struct/type";
import { EventPool } from "../base/event-pool/event-pool";
import { EventPoolModeType } from "../base/event-pool/event-pool-mode-type";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { GameEventArgs } from "./game-event-args";
import { IEventModule } from "./i-event-module";

/**
 * 事件管理模块。
 * 支持幂等退订闭包、按宿主对象批量清理（`unsubscribeByOwner`）以及安全尝试退订（`tryUnsubscribe`）。
 */
export class EventModule extends FLFrameworkModule implements IEventModule {
    private readonly _eventPool: EventPool<GameEventArgs>;

    constructor() {
        super();
        this._eventPool = new EventPool<GameEventArgs>(EventPoolModeType.AllowNoHandler | EventPoolModeType.AllowMultiHandler);
    }

    public override init(): void {
    }

    public override destroy(): void {
        this.shutdown();
    }

    public get eventHandlerCount(): number {
        return this._eventPool.eventHandlerCount;
    }

    public get eventCount(): number {
        return this._eventPool.eventCount;
    }

    public override get priority(): number {
        return 100;
    }

    /**
     * 轮询事件队列。
     * @param elapseSeconds 逻辑流逝时间。
     * @param realElapseSeconds 真实流逝时间。
     */
    public update(elapseSeconds: number, realElapseSeconds: number): void {
        this._eventPool.update(elapseSeconds, realElapseSeconds);
    }

    /**
     * 关闭并清空事件池与全部监听。
     */
    public shutdown(): void {
        this._eventPool.shutDown();
    }

    /**
     * 获取指定事件 ID 下注册的处理器数量。
     * @param id 事件标识（`symbol`）。
     * @returns 处理器数量。
     */
    count(id: EventKey): number {
        return this._eventPool.getCount(id);
    }

    /**
     * 检查事件处理器是否存在。
     * @param id 事件标识（`symbol`）。
     * @param handler 事件处理器。
     * @returns 已注册时返回 `true`。
     */
    check<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): boolean {
        return this._eventPool.check(id, handler as FLEventHandler<GameEventArgs>);
    }

    /**
     * 订阅事件处理函数，返回幂等取消订阅闭包。
     * @param id 事件标识（`symbol`）。
     * @param handler 事件处理函数。
     * @param owner 可选宿主对象或标识（可通过 `unsubscribeByOwner(owner)` 批量清理）。
     * @returns 幂等取消订阅闭包。
     */
    subscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>, owner?: object | string): () => void {
        return this._eventPool.subscribe(id, handler as FLEventHandler<GameEventArgs>, owner);
    }

    /**
     * 移除事件处理函数（未找到时抛出异常）。
     * @param id 事件标识（`symbol`）。
     * @param handler 事件处理函数。
     */
    unsubscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): void {
        this._eventPool.unsubscribe(id, handler as FLEventHandler<GameEventArgs>);
    }

    /**
     * 安全尝试移除事件处理函数（未找到时不抛异常）。
     * @param id 事件标识（`symbol`）。
     * @param handler 事件处理函数。
     * @returns 移除成功时返回 `true`。
     */
    tryUnsubscribe<T extends GameEventArgs = GameEventArgs>(id: EventKey, handler: FLEventHandler<T>): boolean {
        return this._eventPool.tryUnsubscribe(id, handler as FLEventHandler<GameEventArgs>);
    }

    /**
     * 批量退订绑定到指定宿主对象或标识的全部事件监听器。
     * @param owner 业务宿主对象或标识。
     * @returns 实际退订的监听器数量。
     */
    unsubscribeByOwner(owner: object | string): number {
        return this._eventPool.unsubscribeByOwner(owner);
    }

    /**
     * 设置默认事件处理函数。
     * @param handler 默认事件处理函数。
     */
    setDefaultHandler(handler: FLEventHandler<GameEventArgs> | null): void {
        this._eventPool.setDefaultHandler(handler);
    }

    /**
     * 触发事件（下一帧触发）。
     * @param sender 事件发送者。
     * @param eventArgs 事件参数。
     */
    fire(sender: Object, eventArgs: GameEventArgs): void {
        this._eventPool.fire(sender, eventArgs);
    }

    /**
     * 触发事件（立即触发）。
     * @param sender 事件发送者。
     * @param eventArgs 事件参数。
     */
    fireNow(sender: Object, eventArgs: GameEventArgs): void {
        this._eventPool.fireNow(sender, eventArgs);
    }
}
