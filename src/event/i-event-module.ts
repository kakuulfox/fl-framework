import { FLEventHandler } from "../base/data-struct/type";
import { GameEventArgs } from "./game-event-args";

/*
 * @Author: Feeling
 * @Date: 2025-03-19 16:13:47
 * @LastEditTime: 2025-07-17 11:11:41
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\event\i-event-module.ts
 * @Description: 
 */
export interface IEventModule {

    /**
     * @description: 获取事件处理器数量。
     * @return {number}
     */
    get eventHandlerCount(): number;

    /**
     * @description: 获取事件数量。
     * @return {number}
     */
    get eventCount(): number;

    /**
     * @description: 获取事件处理器数量。
     * @param {Symbol} id
     * @return {number} 事件处理函数的数量。
     */
    count(id: Symbol): void;

    /**
     * @description: 检查事件处理器是否存在。
     * @param {Symbol} id
     * @param {FLEventHandler} handler
     * @return {boolean} 是否存在。
     */
    check(id: Symbol, handler: FLEventHandler<GameEventArgs>): boolean;

    /**
     * @description: 获取事件处理器的数量。
     * @param {Symbol} id
     * @return {number} 事件处理器的数量。
     */
    subscribe(id: Symbol, handler: FLEventHandler<GameEventArgs>): void;

    /**
     * @description: 移除事件处理器。
     * @param {Symbol} id
     * @param {FLEventHandler} handler
     * @return {boolean} 是否移除成功。
     */
    unsubscribe(id: Symbol, handler: FLEventHandler<GameEventArgs>): void;

    /**
     * @description: 设置默认事件处理函数。
     * @param {FLEventHandler} handler 要设置的默认事件处理函数。
     * @return {*}
     */
    setDefaultHandler(handler: FLEventHandler<GameEventArgs>): void;

    /**
     * @description: 触发事件。(下一帧触发)
     * @param {Object} sender 事件发送者。
     * @param {GameEventArgs} eventArgs 事件参数。
     * @return {*}
     */
    fire(sender: Object, eventArgs: GameEventArgs): void;

    /**
     * @description: 触发事件。(立即触发)
     * @param {Object} sender 事件发送者。
     * @param {GameEventArgs} eventArgs 事件参数。
     * @return {*}
     */
    fireNow(sender: Object, eventArgs: GameEventArgs): void;
}