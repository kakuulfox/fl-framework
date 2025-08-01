/*
 * @Author: Feeling
 * @Date: 2025-03-25 17:05:25
 * @LastEditTime: 2025-05-19 10:54:32
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\asset\enum\asset-type.ts
 * @Description: 
*/

import { FLAssetHandle } from "../handle/fl-asset-handle";
import { FLLoadAssetStatus } from "./fl-load-asset-status";

/**
 * 加载资源成功回调
 * @param assetName 资源名称
 * @param asset 资源
 * @param duration 加载耗时
 * @param userData 用户自定义数据
*/
export type LoadAssetSuccessCallback = (assetName: string, asset: Object, duration: number, userData: Object) => void;

/**
 * 加载资源失败回调
 * @param assetName 资源名称
 * @param status 状态
 * @param errorMsg 错误信息
 * @param userData 用户自定义数据
*/
export type LoadAssetFailureCallback = (assetName: string, status: FLLoadAssetStatus, errorMsg: string, userData: Object) => void;

/**
 * 加载资源依赖资源回调
 * @param assetName 资源名称
 * @param dependencyAssetName 依赖资源名称
 * @param loadedCount 已加载资源数量
 * @param totalCount 总资源数量
 * @param userData 用户自定义数据
*/
export type LoadAssetDependencyAssetCallback = (assetName: string, dependencyAssetName: string, loadedCount: number, totalCount: number, userData: Object) => void;

/**
 * 加载资源进度回调
 * @param assetName 资源名称
 * @param progress 进度
 * @param userData 用户自定义数据
*/
export type LoadAssetUpdateCallback = (assetName: string, progress: number, userData: Object) => void;
/**
 * 加载资源进度回调
 * @param finished 已完成数量
 * @param total 总数量
 * @param item 加载项
*/
export type FLLoadProgressCallback = (finished: number, total: number, item: Object) => void;

/**
 * 加载资源完成回调
 * @param err 错误信息
 * @param data 数据
 */
export type FLLoadCompleteCallback<T extends Object = Object> = (handle: FLAssetHandle<T>) => void;