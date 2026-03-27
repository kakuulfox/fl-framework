/**
 * mvvmconfig接口。
 */
export interface IMVVMConfig {
                        /**
     * 浅层模式。
     */
    shallow?: boolean;

                        /**
     * 批量更新。
     */
    batchUpdates?: boolean;

                        /**
     * 监听数组元素。
     */
    observeArrayElements?: boolean;
}