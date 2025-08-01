/*
 * @Author: Feeling
 * @Date: 2025-03-20 09:44:58
 * @LastEditTime: 2025-03-20 22:28:38
 * @LastEditors: Feeling
 * @FilePath: \fl-framework\src\base\task-pool\task-info.ts
 * @Description: 
 */

import { TaskInfoStatus } from "./task-info-status";

export class TaskInfo{
    private readonly _serialId:number;
    private readonly _Ppriority:number
    private readonly _status:TaskInfoStatus;
    private readonly _description:string;

    /**
     * 
     * @param serialId 序列化id，待用
     * @param priority 优先级
     * @param status 任务状态
     * @param description 描述
     */
    constructor(serialId:number,priority:number,status:TaskInfoStatus,description:string){
        this._serialId = serialId;
        this._Ppriority = priority;
        this._status = status;
        this._description = description;
    }

    /**
     * 序列化id
     */
    public get serialId():number{
        return this._serialId;
    }

    /**
     * 优先级
     */
    public get priority():number{
        return this._Ppriority;
    }

    /**
     * 状态
     */
    public get status():TaskInfoStatus{
        return this._status;
    }
    
    /**
     * 描述
     */
    public get description():string{
        return this._description;
    }
    
}