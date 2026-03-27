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
/**
 * 事件模块接口。
 */
export interface IEventModule {

                        /**
     * 获取event处理器数量。
     * @returns 数值结果。
     */
    get eventHandlerCount(): number;

                        /**
     * 获取event数量。
     * @returns 数值结果。
     */
    get eventCount(): number;

                        /**
     * 执行count。
     * @param id 编号。
     * @returns 数值结果。
     */
    count(id: Symbol): number;

                        /**
     * 执行check。
     * @param id 编号。
     * @param handler 处理器实例。
     * @returns 布尔结果。
     */
    check(id: Symbol, handler: FLEventHandler<GameEventArgs>): boolean;

                        /**
     * 订阅操作。
     * @param id 编号。
     * @param handler 处理器实例。
     */
    subscribe(id: Symbol, handler: FLEventHandler<GameEventArgs>): void;

                        /**
     * 取消订阅操作。
     * @param id 编号。
     * @param handler 处理器实例。
     */
    unsubscribe(id: Symbol, handler: FLEventHandler<GameEventArgs>): void;

                        /**
     * 设置default处理器。
     * @param handler 处理器实例。
     */
    setDefaultHandler(handler: FLEventHandler<GameEventArgs>): void;

                        /**
     * 触发操作。
     * @param sender sender。
     * @param eventArgs event参数。
     */
    fire(sender: Object, eventArgs: GameEventArgs): void;

                        /**
     * 立即触发操作。
     * @param sender sender。
     * @param eventArgs event参数。
     */
    fireNow(sender: Object, eventArgs: GameEventArgs): void;
}
