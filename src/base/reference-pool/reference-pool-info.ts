import { Constructor } from "../data-struct/type";
import { IReference } from "./i-reference";

export class ReferencePoolInfo{
    /**引用池类类型 */
    readonly referenceType:Constructor<IReference>;
    /**未使用的引用数量 */
    readonly unusedReferenceCount:number;
    /**正在使用的引用数量 */
    readonly usingReferenceCount:number;
    /**获取引用数量 */
    readonly acquireReferenceCount:number;
    /**释放引用数量 */
    readonly releaseReferenceCount:number;
    /**添加引用数量 */
    readonly addReferenceCount:number;
    /**移除引用数量 */
    readonly removeReferenceCount:number;

    /**
     * 
     * @param referenceType 引用池类类型
     * @param unusedReferenceCount 未使用的引用数量
     * @param usingReferenceCount 正在使用的引用数量
     * @param acquireReferenceCount 获取引用数量
     * @param releaseReferenceCount 释放引用数量
     * @param addReferenceCount 添加引用数量
     * @param removeReferenceCount 移除引用数量
     */
    constructor(referenceType:Constructor<IReference>,unusedReferenceCount:number,usingReferenceCount:number,acquireReferenceCount:number,releaseReferenceCount:number,addReferenceCount:number,removeReferenceCount:number){
        this.referenceType = referenceType;
        this.unusedReferenceCount = unusedReferenceCount;
        this.usingReferenceCount = usingReferenceCount;
        this.acquireReferenceCount = acquireReferenceCount;
        this.releaseReferenceCount = releaseReferenceCount;
        this.addReferenceCount = addReferenceCount;
        this.removeReferenceCount = removeReferenceCount;
    }
    
}
