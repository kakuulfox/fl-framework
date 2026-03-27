/*
 * @Author: Feeling
 * @Date: 2025-03-19 16:50:34
 * @LastEditTime: 2025-03-25 11:24:59
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\event\event-module.ts
 * @Description: 事件管理器。
 */
import { FLEventHandler } from "../base/data-struct/type";
import { EventPool } from "../base/event-pool/event-pool";
import { EventPoolModeType } from "../base/event-pool/event-pool-mode-type";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { GameEventArgs } from "./game-event-args";
import { IEventModule } from "./i-event-module";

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
     * 轮询事件
     * @param elapseSeconds 逻辑流逝时间
     * @param realElapseSeconds 真实流逝时间
     */
    public update(elapseSeconds: number, realElapseSeconds: number) {
        this._eventPool.update(elapseSeconds, realElapseSeconds);
    }

    public shutdown(): void {
        this._eventPool.shutDown();
    }

    /**
     * 获取事件处理器数量
     * @param id 事件id
     */
    count(id: Symbol): number {
        return this._eventPool.getCount(id);
    }

    /**
     * 检查事件处理器是否存在
     * @param id 事件id
     * @param handler 事件处理器
     */
    check(id: Symbol, handler: FLEventHandler<GameEventArgs>): boolean {
        return this._eventPool.check(id, handler);
    }

    /**
     * 订阅事件处理函数。
     * @param id 
     * @param handler 
     */
    subscribe(id: Symbol, handler: FLEventHandler<GameEventArgs>): void {
        this._eventPool.subscribe(id, handler);
    }

    /**
     * 移除事件处理函数。
     * @param id 
     * @param handler 
     */
    unsubscribe(id: Symbol, handler: FLEventHandler<GameEventArgs>): void {
        this._eventPool.unsubscribe(id, handler);
    }

    /**
     * 设置默认事件处理函数。
     * @param handler 
     */
    setDefaultHandler(handler: FLEventHandler<GameEventArgs>): void {
        this._eventPool.setDefaultHandler(handler);
    }

    /**
     * 触发事件。(下一帧触发)
     * @param sender 事件发送者。
     * @param eventArgs 事件参数。
     */
    fire(sender: Object, eventArgs: GameEventArgs): void {
        this._eventPool.fire(sender, eventArgs);
    }

    /**
     * 触发事件。(立即触发)
     * @param sender 事件发送者。
     * @param eventArgs 事件参数。
     */
    fireNow(sender: Object, eventArgs: GameEventArgs): void {
        this._eventPool.fireNow(sender, eventArgs);
    }
}
