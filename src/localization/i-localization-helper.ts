/*
 * @Author: Feeling
 * @Date: 2025-03-24 17:38:26
 * @LastEditTime: 2025-03-24 17:45:07
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\localization\i-localization-helper.ts
 * @Description: 本地化
 */

import { LanguageType } from "./language-type";

export interface ILocalizationHelper {

    /**
     * 获取当前语言类型。
     */
    get systemLanguageType(): LanguageType;
}