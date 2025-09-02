/*
 * @Author: Feeling
 * @Date: 2025-07-23 11:52:16
 * @LastEditTime: 2025-09-02 11:09:34
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\util\uuid-generator.ts
 * @Description: UUID生成器
 */

export class UUIDGenerator {


    private static _uuidMap: Map<string, number> = new Map<string, number>();
    static getNextUUID(name: string): number {
        if (!this._uuidMap.get(name)) {
            this._uuidMap.set(name, 1);
            return 1;
        }
        const nextId = this._uuidMap.get(name)! + 1
        this._uuidMap.set(name, nextId);
        return nextId;
    }


}