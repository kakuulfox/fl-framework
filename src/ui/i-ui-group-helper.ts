/**
 * UI 分组帮助器接口。
 * 用于把框架层的分组深度同步到具体引擎或宿主实现。
 */
export interface IUIGroupHelper {
    /**
     * 设置 UI 分组深度。
     * @param depth 分组深度值。
     */
    setDepth(depth: number): void;
}
