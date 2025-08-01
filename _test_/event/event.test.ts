/*
 * @Author: Feeling
 * @Date: 2025-03-19 17:30:19
 * @LastEditTime: 2025-04-21 20:06:25
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\_test_\event\event.test.ts
 * @Description: 测试事件系统
 */

import { ReferencePool, event } from "../../src/fl-framework";

class Test1EventArgs extends event.GameEventArgs {
    public static override readonly EVENT_ID: Symbol = Test1EventArgs.typeId;
    public arg1: number;
    public arg2: Object;
    static create(arg1: number, arg2: Object): Test1EventArgs {
        let event = ReferencePool.acquire(Test1EventArgs);
        event.arg1 = arg1;
        event.arg2 = arg2;
        return event;
    }

    clear(): void {
        this.arg1 = 0;
        this.arg2 = null;
    }

}

export function startTestEvent() {
    let eventManager = new event.EventModule();
    eventManager.subscribe(Test1EventArgs.EVENT_ID, (sender: Object, eventArgs: event.GameEventArgs) => {
        console.log("event1", sender, eventArgs);
    });

    eventManager.subscribe(Test1EventArgs.EVENT_ID, handleEvent);


    eventManager.fire(eventManager, Test1EventArgs.create(1, 2));


    setTimeout(() => {
        eventManager.update(0.1, 0.1);
        eventManager.fire(eventManager, Test1EventArgs.create(1, 2));
        eventManager.unsubscribe(Test1EventArgs.EVENT_ID, handleEvent);
        setTimeout(() => {
            eventManager.update(0.1, 0.1);
        }, 100);
    }, 100);

}

export function handleEvent(sender: Object, eventArgs: event.GameEventArgs) {
    console.log("event2", sender, eventArgs);
}