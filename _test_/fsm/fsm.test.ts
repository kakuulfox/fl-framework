/*
 * @Author: Feeling
 * @Date: 2025-03-16 20:39:29
 * @LastEditTime: 2025-04-21 20:06:07
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\_test_\fsm\fsm.test.ts
 * @Description: 
 */

import { IReference, fsm } from "../../src/fl-framework";

export class Enemy {

}

export class EnemyFsmState1 extends fsm.FsmState<Enemy> implements IReference {
    public onInit(fsm: fsm.IFsm<Enemy>): void {
        console.log("init state1", fsm);
    }
    public onDestroy(fsm: fsm.IFsm<Enemy>): void {
        console.log("destroy state1", fsm);
    }
    clear(): void {
        console.log("clear state1");
    }
    onEnter(owner: Enemy): void {
        console.log("enter state1", owner);
    }
    onExit(owner: Enemy): void {
        console.log("exit state1", owner);
    }
    onUpdate(owner: fsm.IFsm<Enemy>, elapseSeconds: number, realElapseSeconds: number): void {
        console.log("update state1", owner);
        this.changeState(owner, EnemyFsmState2);

    }
}

export class EnemyFsmState2 extends fsm.FsmState<Enemy> implements IReference {
    public onInit(fsm: fsm.IFsm<Enemy>): void {
        console.log("init state2");
    }
    public onDestroy(fsm: fsm.IFsm<Enemy>): void {
        console.log("destroy state2");
    }
    clear(): void {
        console.log("clear state2");
    }
    onEnter(owner: Enemy): void {
        console.log("enter state2");
    }
    onExit(owner: Enemy): void {
        console.log("exit state2");
    }
    onUpdate(owner: Enemy, elapseSeconds: number, realElapseSeconds: number): void {
        console.log("update state2", elapseSeconds, realElapseSeconds);
    }
}

export function startTestFsm() {
    const fsmManager = new fsm.FsmModule();
    const enemyFsm = fsmManager.createFsm(new Enemy(), "enemyFsm", ...[new EnemyFsmState1(), new EnemyFsmState2()]);
    enemyFsm.start(EnemyFsmState1);
    setInterval(() => {
        fsmManager.update(0.1, 0.1);
    }, 1000);
}


