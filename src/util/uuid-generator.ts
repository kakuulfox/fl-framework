/*
 * @Author: Feeling
 * @Date: 2025-07-23 11:52:16
 * @LastEditTime: 2025-07-29 19:32:59
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\uuid-generator.ts
 * @Description: UUID生成器
 */

export class UUIDGenerator {
    private static _uuid: number = 0;

    private static _isInit: boolean = false;

    private static _init() {
        if (!this._isInit) {
            this._uuid = 0//Math.floor(Math.random() * 1000000000);
            this._isInit = true;
        }
    }

    static get nextUUID(): number {
        if (!this._isInit) {
            this._init();
        }
        return ++this._uuid;
    }
}