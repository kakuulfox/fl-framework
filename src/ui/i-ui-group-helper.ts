/*
 * @Author: Feeling
 * @Date: 2025-03-24 18:38:51
 * @LastEditTime: 2025-03-24 18:38:57
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\ui\event-args\i-ui-group-helper.ts
 * @Description: 界面组辅助器接口。
 */
export interface IUIGroupHelper {

    /**
     * 设置界面组深度。
     * @param depth 界面组深度。
    */
    setDepth(depth: number): void;
}