/*
 * @Author: Feeling
 * @Date: 2025-03-25 17:12:46
 * @LastEditTime: 2025-04-30 14:07:43
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\enum\fl-load-asset-status.ts
 * @Description: 
*/
export const enum FLLoadAssetStatus {

    /**
     * 加载成功
    */
    Success = 0,
    /**
     * 资源不存在。
    */
    NotExist,

    /**
     * 资源尚未准备完毕。
    */
    NotReady,
    /**
     * 资源依赖错误。
    */
    DependencyError,
    /**
     * 资源类型错误。
    */
    TypeError,
    /**
     * 资源错误。
    */
    AssetError,

}
