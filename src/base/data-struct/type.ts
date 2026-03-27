/*
 * @Author: Feeling
 * @Date: 2025-03-13 23:24:43
 * @LastEditTime: 2025-03-25 18:27:36
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\data-struct\type.ts
 * @Description: 
 */
export type Constructor<T = unknown> = new (...args: any[]) => T;

export type FLEventHandler<TEventArgs> = (sender: Object, e: TEventArgs) => void;

export type Predicate<T> = (value: T) => boolean;

export type FLEventHandlerType<TEventArgs> = {
    add: (handler: (sender: Object, eventArgs: TEventArgs) => void) => void;
    remove: (handler: (sender: Object, eventArgs: TEventArgs) => void) => void;
}
export class FCEventHandler<TEventArgs> {
    // 改用 Set 存储处理器
    private handlers = new Set<(sender: Object, args: TEventArgs) => void>();

    // 订阅事件（自动去重）
    subscribe(handler: (sender: Object, args: TEventArgs) => void): () => void {
        this.handlers.add(handler);
        return () => this.unsubscribe(handler);
    }

    // 取消订阅（更高效）
    public unsubscribe(handler: (sender: Object, args: TEventArgs) => void): void {
        this.handlers.delete(handler);
    }

    public clear(): void {
        this.handlers.clear();
    }

    // 触发事件（保持顺序）
    fire(sender: Object, args: TEventArgs): void {
        // 复制 Set 避免遍历时修改
        const handlersCopy = new Set(this.handlers);
        handlersCopy.forEach(handler => handler(sender, args));
    }

    public get isEmpty(): boolean {
        return this.handlers.size === 0;
    }
    public get length(): number {
        return this.handlers.size;
    }
}
