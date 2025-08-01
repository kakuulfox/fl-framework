/*
 * @Author: Feeling
 * @Date: 2025-04-30 13:52:42
 * @LastEditTime: 2025-04-30 13:53:22
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\enum\fl-load-asset-progress-type.ts
 * @Description: 
*/
export enum FLLoadAssetProgressType {
    /**
     * 未知类型。
    */
    Unknown = 0,
    /**
     * 加载资源Bundle。
    */
    LoadBundle,
    /**
     * 加载资源
    */
    LoadAsset,

    /**
     * 加载场景
    */
    LoadScene
}