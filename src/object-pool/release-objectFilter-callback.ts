/*
 * @Author: Feeling
 * @Date: 2025-03-21 11:13:08
 * @LastEditTime: 2025-03-22 22:08:47
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\object-pool\release-objectFilter-callback.ts
 * @Description: 
 */

import { FLObjectBase } from "./fl-object-base";
import { ObjectPoolBase } from "./object-pool-base";


export type ReleaseObjectFilterCallback<T extends FLObjectBase> = (candidateObjects: T[], toReleaseCount: number, expiredTime: number) => T[];
export type ObjectPoolSortFunction = (a: ObjectPoolBase, b: ObjectPoolBase) => number;