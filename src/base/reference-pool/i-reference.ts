/*
 * @Author: Feeling
 * @Date: 2025-03-12 23:47:57
 * @LastEditTime: 2025-03-15 12:44:11
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\reference-pool\i-reference.ts
 * @Description: 引用接口。
 */
/**
 * reference接口。
 */
export interface IReference {
                        /**
     * 清空操作。
     */
    clear(): void;

                        /**
     * 执行reuse。
     */
    reuse?(): void;
}
