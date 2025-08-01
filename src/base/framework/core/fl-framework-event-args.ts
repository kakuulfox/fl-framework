import { IReference } from "../../reference-pool/i-reference";

/*
 * @Author: Feeling
 * @Date: 2025-03-18 17:53:57
 * @LastEditTime: 2025-03-18 17:55:13
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\framework\fl-framework-event-args.ts
 * @Description: 戏框架中包含事件数据的类的基类
 */
export abstract class FlFrameworkEventArgs implements IReference{

    /**
     * 清理事件参数
     */
    abstract clear(): void;
    
}