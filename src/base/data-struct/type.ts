export type Constructor<T = unknown> = new (...args: any[]) => T;

export type FLEventHandler<TEventArgs> = (sender: Object, e: TEventArgs) => void;

export type Predicate<T> = (value: T) => boolean;

export type EventKey = symbol | Symbol;

export type FLEventHandlerType<TEventArgs> = {
    add: (handler: (sender: Object, eventArgs: TEventArgs) => void) => (() => void) | void;
    remove: (handler: (sender: Object, eventArgs: TEventArgs) => void) => void;
};

export class FCEventHandler<TEventArgs> {
    private readonly handlers = new Set<(sender: Object, args: TEventArgs) => void>();

    subscribe(handler: (sender: Object, args: TEventArgs) => void): () => void {
        this.handlers.add(handler);
        return () => this.unsubscribe(handler);
    }

    public unsubscribe(handler: (sender: Object, args: TEventArgs) => void): void {
        this.handlers.delete(handler);
    }

    public clear(): void {
        this.handlers.clear();
    }

    fire(sender: Object, args: TEventArgs): void {
        if (this.handlers.size === 0) {
            return;
        }
        if (this.handlers.size === 1) {
            const single = this.handlers.values().next().value;
            single?.(sender, args);
            return;
        }
        const snapshot = Array.from(this.handlers);
        for (let i = 0; i < snapshot.length; i++) {
            snapshot[i](sender, args);
        }
    }

    public get isEmpty(): boolean {
        return this.handlers.size === 0;
    }

    public get length(): number {
        return this.handlers.size;
    }
}
