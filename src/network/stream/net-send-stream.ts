/*
 * @Author: Feeling
 * @Date: 2025-07-30 17:31:52
 * @LastEditTime: 2025-07-30 18:17:48
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\stream\net-send-stream.ts
 * @Description: 
*/

import { NetDataType } from "../enum/net-enum";

export class NetSendStream {

    private _netData: NetDataType | null = null;

    setNetData(netData: NetDataType | null): void {
        this._netData = netData;
    }

    getNetData(): NetDataType | null {
        return this._netData;
    }

    reset(): void {
        this._netData = null;
    }
}
