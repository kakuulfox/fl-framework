/**
 * 自增序列号生成器。
 */
export class UUIDGenerator {
    private static _uuidMapCache: Map<string, number> | null = null;

    private static get _uuidMap(): Map<string, number> {
        return (this._uuidMapCache ??= new Map<string, number>());
    }

    static getNextUUID(name: string): number {
        const current = this._uuidMap.get(name);
        if (!current) {
            this._uuidMap.set(name, 1);
            return 1;
        }
        const nextId = current + 1;
        this._uuidMap.set(name, nextId);
        return nextId;
    }
}
