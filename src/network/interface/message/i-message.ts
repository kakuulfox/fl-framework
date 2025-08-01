

/*
 * @Author: Feeling
 * @Date: 2025-07-16 14:37:56
 * @LastEditTime: 2025-07-30 13:46:44
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\network\interface\message\i-message.ts
 * @Description: 
 */

import { IReference } from "../../../base/reference-pool/i-reference";
export abstract class IMessage implements IReference {
    abstract clear(): void;
}