/**
 * Bundle 释放策略。
 */
export enum FLBundleReleasePolicy {
    /**
     * 常驻策略。
     * 不参与自动卸载，也不允许在非强制模式下手动卸载。
     */
    Persistent = "Persistent",

    /**
     * 空闲卸载策略。
     * 在逻辑引用归零并达到空闲窗口后允许自动卸载。
     */
    IdleUnload = "IdleUnload",

    /**
     * 仅手动卸载策略。
     * 不参与自动卸载，只允许业务显式触发 bundle release。
     */
    ManualOnly = "ManualOnly"
}
