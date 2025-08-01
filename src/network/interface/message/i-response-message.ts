/*
 * @Author: Feeling
 * @Date: 2025-06-21 16:05:44
 * @LastEditTime: 2025-07-22 17:54:26
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\message\i-response-message.ts
 * @Description: 客户端响应消息接口
 */

import { IReference } from "../../../base/reference-pool/i-reference";

export abstract class IResponseMessage implements IReference {

    /**
     * 错误码 非 0 表示错误
    */
    errorCode: number;

    data: any;

    clear(): void {
        throw new Error("Method not implemented.");
    }
}
