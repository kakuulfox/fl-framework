/*********这是由工具自动创建的类，请勿修改***************/
declare namespace FLTable{
    export interface BattleEffectConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        name:string;
        /** 资源名 **/
        path:string;
        /** 等级 **/
        type:number;
        /** 目标 **/
        posType:number;
        /**  **/
        isOnly:number;
        /**  **/
        isFollowScale:string;
        /**  **/
        offsetX:number;
        /**  **/
        offsetY:number;
        /**  **/
        speed:number;
        /**  **/
        moveSpeed:number;
        /**  **/
        audioId:number;
        /**  **/
        eventId:number;
    }
    export interface CloudConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        name:string;
        /** 资源名 **/
        desc:string;
        /** 等级 **/
        icon:number;
        /** 目标 **/
        cost:number;
        /**  **/
        primAttack:number;
        /**  **/
        resourceType:number;
        /**  **/
        type:number;
    }
    export interface CloudLevelConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        level:string;
        /** 资源名 **/
        stage:string;
        /** 等级 **/
        attack:number;
        /** 目标 **/
        hp:number;
    }
    export interface DestinyChallengeConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        background:string;
        /** 资源名 **/
        name:string;
        /** 等级 **/
        unlockLevel:number;
        /** 目标 **/
        unlockLike:number;
        /**  **/
        charaId:number;
        /**  **/
        monsterId:number;
        /**  **/
        monsterLevel:number;
        /**  **/
        rewards:string;
    }
    export interface DestinyConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        name:string;
        /** 资源名 **/
        icon:string;
        /** 等级 **/
        questId:number;
        /** 目标 **/
        costId:string;
        /**  **/
        race:string;
        /**  **/
        quality:number;
        /**  **/
        character:number;
        /**  **/
        battleTalent:number;
        /**  **/
        talent:number;
        /**  **/
        talentLevelUp:string;
        /**  **/
        talk:number;
        /**  **/
        skillList:string;
    }
    export interface DestinyVisitConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        name:string;
        /** 资源名 **/
        weight:number;
        /** 等级 **/
        normalReward:string;
        /** 目标 **/
        location:number;
        /**  **/
        chara:number;
        /**  **/
        likeNum:number;
        /**  **/
        systemID:number;
    }
    export interface EmoticonConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        desc:string;
        /** 资源名 **/
        itemId:number;
        /** 等级 **/
        isFree:number;
        /** 目标 **/
        type:number;
        /**  **/
        sort:number;
    }
    export interface EquipmentAdvanceConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        attack:string;
        /** 资源名 **/
        hp:string;
        /** 等级 **/
        def:number;
        /**  **/
        cost:string;
    }
    export interface EquipmentAdvanceUpConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        bigCost:string;
        /** 资源名 **/
        equipmentUp:string;
        /** 等级 **/
        specialSkill:number;
        /**  **/
        levelLimit:number;
    }
    export interface EquipmentCreateConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        cost:string;
        /** 资源名 **/
        quality:string;
        /** 等级 **/
        time:number;
        /** 目标 **/
        reward:string;
        /**  **/
        weight:string;
        /**  **/
        limit:string;
        /**  **/
        damping:string;
        /**  **/
        costParam:number;
    }
    export interface EquipmentConfig{
        /** id **/
        id:number;
        /** 技能名 **/
        name:string;
        /** 资源名 **/
        desc:number;
        /** 等级 **/
        icon:number;
        /** 目标 **/
        quality:number;
        /**  **/
        level:string;
        /**  **/
        type:number;
        /**  **/
        primAttack:string;
        /**  **/
        primHP:string;
        /**  **/
        primDenfence:string;
        /**  **/
        primSpeed:string;
        /**  **/
        secAttributeRan:string;
        /**  **/
        stun:string;
        /**  **/
        criticalHit:string;
        /**  **/
        doubleAttack:string;
        /**  **/
        dodge:string;
        /**  **/
        attackBack:string;
        /**  **/
        lifeSteal:string;
        /**  **/
        secDefAttributeRan:string;
        /**  **/
        reStun:string;
        /**  **/
        reCriticalHit:string;
        /**  **/
        reDoubleAttack:string;
        /**  **/
        reDodge:string;
        /**  **/
        reAttackBack:string;
        /**  **/
        reLifeSteal:string;
        /**  **/
        weight:number;
    }
    export interface EquipmentLevelConfig{
        /** id **/
        id:number;
        /** 等级 **/
        level:number;
        /** 攻击 **/
        attack:number;
        /** 血量 **/
        hp:number;
        /** 防御 **/
        def:number;
        /** 速度 **/
        speed:number;
        /**  **/
        special:number;
        /**  **/
        specialDef:number;
        /**  **/
        reward:string;
    }
    export interface GlobalConfig{
        /** 唯一key **/
        attrKey:string;
        /** 限制值 **/
        value:string;
        /** 描述 **/
        desc:string;
    }
    export interface FunctionOpenConfig{
        /** 1 **/
        id:number;
        /** 功能 **/
        name:string;
        /** 解锁关卡 **/
        dungeon:string;
        /** 公会解锁等级 **/
        sociatyLevel:number;
        /** 玩家等级解锁 **/
        roleLevel:number;
        /** VIP等级 **/
        vipLevel:number;
        /** 特权服解锁等级（新增限制需要程序相应更改） **/
        privateLevel:number;
        /** 战队升级界面是否显示 **/
        display:boolean;
        /** 引导开关 **/
        power_on_off:number;
        /** 是否显示前往 **/
        show_go:number;
        /** 是否强制引导 **/
        force_guidance:number;
        /** 跳转界面 **/
        jump_interface:string;
        /** 参数 **/
        parameter:number;
        /** 这个配置项的描述 **/
        description:string;
        /** 图标路径 **/
        icon:string;
        /** 英雄等级解锁 **/
        heroLevel:number;
        /** 刷屏限制战力 **/
        force:number;
        /** 功能需要VIP解锁 **/
        vipLevel:number;
        /** 是否VIP等级屏蔽其她判断 **/
        isVipFirst:boolean;
        /** 特定任务解锁 **/
        taskId:number;
        /** 特定区服开启 **/
        serverIdList:string;
    }
    export interface ErrorCodeConfig{
        /** 报错ID **/
        id:number;
        /** 报错内容 **/
        desc:string;
    }
    export interface SkillConfig{
        /** 技能ID
（唯一） **/
        id:number;
        /** 中文名称 **/
        name:string;
        /** 完全避版权中文名称 **/
        name_go:string;
        /** 技能类型 **/
        type:string;
        /** 技能类型 **/
        attack_type:string;
        /** 技能图标 **/
        icon:string;
        /** 神器图标 **/
        shenqi_icon:string;
        /** 填写坐骑技能文字图片的地址（在icon/saddle_horse/下） **/
        zuoqi_label:string;
        /** 被动技能触发时，在头顶上显示的技能图片 **/
        trigger_sprite_frame:string;
        /** 被动技能触发的浮动修饰词 **/
        trigger_tip_modifier:string;
        /** 是否有技能名称飘出 **/
        is_hide_name:boolean;
        /** 附加的buffID1;BUFF是否随着技能等级增长而增长 **/
        buff_id_1:string;
        /** buff作用目标1 **/
        buff_target_type_1:string;
        /** buff1作用目标的概率（默认100%）
格式：probability_概率（1=100%） **/
        buff_1_and_cond_1:string;
        /** 附加的buff2;BUFF是否随着技能等级增长而增长 **/
        buff_id_2:string;
        /** buff作用目标2 **/
        buff_target_type_2:string;
        /** buff2作用目标的概率（默认100%）
格式：probability_概率（1=100%） **/
        buff_2_and_cond_1:string;
        /** 附加的buff3;BUFF是否随着技能等级增长而增长 **/
        buff_id_3:string;
        /** buff作用目标3 **/
        buff_target_type_3:string;
        /** buff3作用目标的概率（默认100%）
格式：probability_概率（1=100%） **/
        buff_3_and_cond_1:string;
        /** 附加的buff4;BUFF是否随着技能等级增长而增长 **/
        buff_id_4:string;
        /** buff作用目标4 **/
        buff_target_type_4:string;
        /** buff4作用目标的概率（默认100%）
格式：probability_概率（1=100%） **/
        buff_4_and_cond_1:string;
        /** 附加的buff5;BUFF是否随着技能等级增长而增长 **/
        buff_id_5:string;
        /** buff作用目标5 **/
        buff_target_type_5:string;
        /** 附加的buff6;BUFF是否随着技能等级增长而增长 **/
        buff_id_6:string;
        /** buff作用目标6 **/
        buff_target_type_6:string;
        /** buff6作用目标的概率（默认100%）
格式：probability_概率（1=100%） **/
        buff_6_and_cond_1:string;
        /** 附加的buff7;BUFF是否随着技能等级增长而增长 **/
        buff_id_7:string;
        /** buff作用目标7 **/
        buff_target_type_7:string;
        /** 附加的陷阱;BUFF是否随着技能等级增长而增长 **/
        trap_id:string;
        /** 附加的怒气变化量，可以有正负。（默认0） **/
        rage_1:number;
        /** rage作用目标1 **/
        rage_target_type_1:string;
        /** 伤害分裂 **/
        damage_split:number;
        /** 命中类型 **/
        hit_type:string;
        /** 技能触发条件 **/
        trigger_condition:string;
        /** 如果这个被动技能是buff触发的且这个字段不为空，那么只有指定id的buff才能触发 **/
        triggered_buff_id:string;
        /** 只有对方处于此状态下才能触发被动（格式为状态1;状态2;状态3;...） **/
        condition_target_status:string;
        /** 护盾到达x时触发技能 **/
        trigger_absorb_segment:number;
        /** 目标身上护盾大于/小于x时触发（<;x或者>;x) **/
        absorb_condition:string;
        /** 技能触发条件次数 **/
        condition_count:number;
        /** 由制定id的技能触发                trigger_condition【字段】 = skill, trigger_condition_skill_id【字段】 = xxx **/
        trigger_condition_skill_id:string;
        /** 技能触发几率 **/
        trigger_probability:number;
        /** 技能触发类型 **/
        trigger_type:string;
        /** 触发的陷阱ID **/
        trigger_trap_id:string;
        /** 当英雄降低了100%的血量后概率会提升多少 **/
        trigger_probability_with_hp_change:number;
        /** 血量达到X%的时候触发 **/
        trigger_hp_segment:string;
        /** 触发获得练级点概率 **/
        trigger_combo_points:number;
        /** 吸血，吸收,攻击量的百分比 **/
        trigger_skill_inherit_percent:number;
        /** 技能触发的buff_id;BUFF是否随着技能等级增长而增长 **/
        trigger_buff_id:string;
        /** 技能触发buff的对象 **/
        trigger_buff_target_type:string;
        /** 技能触发的buff_id2;BUFF是否随着技能等级增长而增长 **/
        trigger_buff_id2:string;
        /** 技能触发buff的对象 **/
        trigger_buff_target_type2:string;
        /** 技能触发的buff_id3;BUFF是否随着技能等级增长而增长 **/
        trigger_buff_id3:string;
        /** 技能触发buff的对象 **/
        trigger_buff_target_type3:string;
        /** 技能触发的buff_id4;BUFF是否随着技能等级增长而增长 **/
        trigger_buff_id4:string;
        /** 技能触发buff的对象 **/
        trigger_buff_target_type4:string;
        /** 受到伤害技能触发条件，触发trigger_skill_id这个字段的类型，填写range10，可以代表触发的范围是10 **/
        trigger_condition_detail:string;
        /** 技能触发的skill_id;skill是否随着技能等级增长而增长 **/
        trigger_skill_id:string;
        /** 伤害结算乘的系数 **/
        trigger_damage_modifier:number;
        /** 伤害结算时，临时改变的属性对象、属性名称、属性操作符(+加，*乘，&取代)、属性值 **/
        trigger_property_modifier:string;
        /** 是否能移除buff **/
        can_remove_buff:boolean;
        /** 释放受到急速影响 **/
        is_affected_by_haste:boolean;
        /** 技能CD是否受急速效果影响
（1/0）不填默认为0，如果需要受影响填1 **/
        is_cd_affected_by_haste:boolean;
        /** 标示该buff存在时，buff受益者释放出去的buff，会被替换成另一个buff。
"bestial_wrath_buff->bestial_wrath_buff_absorb;
bestial_wrath_buff_1->bestial_wrath_buff_1_absorb" **/
        buff_replace:string;
        /** 填yes后可以保证在一次技能释放中，不会因为多次伤害到一个目标导致触发多次被动技能 **/
        each_target_trigger_once:boolean;
        /** 施法判定(指向skill_cast表) **/
        skill_cast:string;
        /** 动作特效
指向skill_animation表 **/
        skill_animation:string;
        /** 技能类型描述 **/
        description_type:string;
        /** 技能描述 **/
        description:string;
        /** 描述属性2 **/
        description_2:string;
        /** 是否暴气 **/
        baoqi:number;
        /** 该被动技能，不管英雄是在主力位置还是在援助位置，都提升主力英雄的属性
1/0（不填默认为0） **/
        addition_for_main:boolean;
        /** 该被动技能，是否是给宠物增加的技能
1/0（不填默认为0） **/
        addition_for_pet:boolean;
        /** 竞技场中技能是否能够正常运行
允许技能和buff在黑屏时间段里运行 **/
        allow_bullet_time:boolean;
        /** 需要替换技能的ID
（必须是被动技能才有用） **/
        modify_skill_id:string;
        /** 需要被覆盖的字段名称 **/
        modify_skill_property:string;
        /** 单体技能可以击中额外的一个目标（不会重复击中） skill.additional_target = true（excel中YES），表示额外击中一个目标（离原始目标最近的）
 skill.additional_target = hp_lowest，表示额外击中一个目标（血量百分比最低的） **/
        additional_target:string;
        /** 修改指定id的buff字段
指需要修改的BUFF ID **/
        modify_buff_id:string;
        /** 修改指定id的buff字段
指需要修改的BUFF 的字段
modify_buff_property = "duration,10;effect_value_2,60" **/
        modify_buff_property:string;
        /** 提升技能数值，按百分比
  可以指定技能id **/
        enhance_skill_id:string;
        /** 并提升技能放出去的buff的数值效果（属性，hot, dot),+X% **/
        enhance_skill_value:number;
        /** 神器在技能表中显示效果的字段 **/
        enhance_display_skill_id:number;
        /** 该字段修饰 damage_target_percent 的生效条件：
all 所有战斗类型
pvp pvp战斗类型（默认值）
pve pve战斗类型 **/
        damage_target_percent_condition:string;
        /** damage_p(physical_damage/magic_damage)：A
damage_target_percent：B
当force_normal_damage为true时：
1、B为pve生效时：技能在pve中=A+B，技能在pvp中=A
2、B为pvp生效时：技能在pve中=A，技能在pvp中=A+B
3、B为all生效时：技能在pve中=A+B，技能在pvp中=A+B
当force_normal_damage为false时：
1、B为pve生效时：技能在pve中=B，技能在pvp中=A
2、B为pvp生效时：技能在pve中=A，技能在pvp中=B
3、B为all生效时：技能在pve中=B，技能在pvp中=B **/
        force_normal_damage:boolean;
        /**  **/
        trigger_heal_co:number;
        /**  **/
        trigger_damage_co:number;
        /** 大招斩杀线 **/
        exec_p:number;
        /** 无视免死 **/
        ignore_immune_death:boolean;
        /** 怒气提升攻击力系数
提升攻击=攻击*系数*怒气 **/
        rage_atk:number;
        /** 对血量高于%的敌人造成额外伤害，pvp和pve中分开
80%,50%,100% (敌人高于血量，pve中的伤害%提升，pvp中的伤害%提升) **/
        enhance_damage_value:string;
        /** 影子使用大招的概率 **/
        pet_ult:number;
        /**  **/
        dmg_by_tar_rage:number;
        /** 增加和减少的怒气值 **/
        trigger_rage:number;
        /** 生效目标 **/
        target_num:number;
        /** 是否移除被攻击者的状态 默认是0
如果填1就生效 移除的是skill_cast表里的remove_status字段的buff **/
        remove_attackee_status:boolean;
        /** 神像字段，如果不填只是加属性，填1的话就是技能 **/
        is_character_skill:boolean;
        /** 填1后开场立刻释放一次该技能（所有治疗型英雄的普攻需要填1，目的是为了修改鹤灵开场无法触发的问题） **/
        start_open_skill:boolean;
        /** 如果是治疗技能，溢出的治疗量会转化为护盾，填写buffid和%格式为xxxx;0.1 **/
        absorb_percent:string;
        /** 扣除目标%的护盾值（乘法） **/
        absorb_reduce_percent:number;
        /** 有概率免疫这一次物理伤害，可以和trigger condition字段中填写immune_damage一起使用，表示免疫以后触发一次被动技能 **/
        immune_physical_damage_probability:number;
        /** 有概率免疫这一次魔法伤害，可以和trigger condition字段中填写immune_damage一起使用，表示免疫以后触发一次被动技能 **/
        immune_magic_damage_probability:number;
        /** 护盾转化为伤害（如配置“2”,则100%护盾转化为200%伤害） **/
        absorb_to_damage:number;
        /** 然触发性的技能变成主动技能（主要是解决触发型技能不能播动作的问题和触发型技能不可以触发其他的被动技能，填1后可以） **/
        trigger_skill_as_current:boolean;
        /** 1层护盾增加N%的加伤向上取整，有1点护盾也算1层 **/
        absorb_to_final_damage_percent_attack:string;
    }
    export interface SkillAnimationConfig{
        /**  **/
        id:string;
        /** 发起者攻击动作 **/
        actor_attack_animation:string;
        /** 攻击特效
指向effect表索引 **/
        attack_effect:string;
        /** 子弹特效
指向effect表索引 **/
        bullet_effect:string;
        /** 子弹速度 **/
        bullet_speed:number;
        /** 受击特效
指向effect表索引 **/
        hit_effect:string;
        /** 第二受击特效
指向effect表索引 **/
        second_hit_effect:string;
        /** 目前用于变羊术 **/
        behavior_status:string;
        /** 技能行为(脚本) **/
        skill_behavior:string;
    }
    export interface SkillCastConfig{
        /**  **/
        id:string;
        /** 优先级 **/
        prjor:number;
        /** 控制技能附加命中 **/
        level_check_dice:number;
        /** 施放间隔
(秒，需小于CD)
不起效字段 **/
        interval:number;
        /** 进场CD **/
        enter_cd:number;
        /** 第一次CD **/
        first_cd:number;
        /** 冷却时间(秒）
如果技能CD不填，默认为1
如果需要一个连续触发的技能，请填0.01 **/
        cd:number;
        /** 竞技场释放第一次技能后，技能CD **/
        arena_first_cd:number;
        /** 竞技场cd **/
        arena_cd:number;
        /** 特殊效果、触发条件等 **/
        or_cond_1:string;
        /** 特殊效果、触发条件等 **/
        or_cond_2:string;
        /** 特殊效果、触发条件等 **/
        and_cond_1:string;
        /** 作用域类型(单体/群体) **/
        range_type:string;
        /** 作用目标 **/
        target_type:string;
        /** 攻击距离 **/
        distance:number;
        /** 攻击容差距离 **/
        distance_tolerance:number;
        /** 攻击最小距离 **/
        distance_minimum:number;
        /** rect/fan **/
        zone_type:string;
        /** 矩形子弹长 **/
        rect_width:number;
        /** 矩形子弹宽 **/
        rect_height:number;
        /** 矩形位移 **/
        rect_center_offset:string;
        /** 是否需要连击点 **/
        combo_points_need:boolean;
        /** 技能奖励连击点数概率 **/
        combo_points_gain:number;
        /** 伤害会推进，推进的速度，像地裂斩，会缓慢推进伤害 **/
        zone_speed:number;
        /** 以谁为释放中心(自己/目标) **/
        sector_center:string;
        /** 以地点为中心的X轴 **/
        sector_x:number;
        /** 以地点为中心的Y轴 **/
        sector_y:number;
        /** 释放半径
扇形 **/
        sector_radius:number;
        /** 角度 **/
        sector_degree:number;
        /** 扇形位移 **/
        sector_center_offset:string;
        /** 是否会被移动取消(默认：0) **/
        cancel_while_move:boolean;
        /** 释放技能时停止移动 **/
        stop_moving:boolean;
        /** 释放的过程中是否能够移动（默认：0） **/
        allow_moving:boolean;
        /** 使用技能后角色是否会被选中 **/
        is_select_actor:boolean;
        /** 移除状态 **/
        remove_status:string;
        /** 技能会自动选择一个目标(默认: 0) **/
        auto_target:boolean;
        /** cd_effect_by_timestop，默认为0。
如果填1，那么技能的CD受时间静止的影响。
如果填0，那么技能的CD不受时间静止的影响。 **/
        cd_effect_by_timestop:boolean;
        /** 治疗手动大招，在自动技能时，多少血量自动释放，默认为80% **/
        healer_hp_condition:number;
        /** 技能集中目标时击退的几率 **/
        beatback_chance:number;
        /** 击退的距离（像素单位） **/
        beatback_distance:number;
        /** 释放技能获得多少怒气 **/
        rage_gain:number;
        /** 表示鬼魂/召唤的NPC场上数量的限制 **/
        ghost_limit:number;
        /** 击飞起来的概率
[0% - 100%]  (default = 0%) **/
        blowup_chance:number;
        /** 击飞起来高度
[正数]  (default = 150) **/
        blowup_height:number;
        /** [正数]  (default = 0.15)上升耗费时间（秒） **/
        blowup_uptime:number;
        /** [正数]  (default = 0.5)  吹起的停留时间  (秒) **/
        blowup_keeptime:number;
        /** [正数]  (default = 0.15)  吹起的下降耗费时间  (秒) **/
        blowup_downtime:number;
        /** [非负数]  (default = 0) 吹起的跌落伤害
 **/
        blowup_falldamage:number;
        /** 浮动的高度 **/
        blowup_floated_height:number;
        /** 单次浮动的时间(到达浮动最高度的时间) **/
        blowup_floated_time:number;
        /** 技能使用x次后，才进入cd
该机制只对非manual skill生效，所以需要填写在被触发的active skill或者passive skill上 **/
        max_cast_count_before_cd:number;
        /** 被动技能的最大触发次数（机甲使用） **/
        trigger_max_count:number;
        /** 新字段，默认0，当1时表示该技能作为触发技能执行时，仍然能够继续触发下去
表示技能能够被多个被动触发 **/
        allow_trigger:boolean;
        /** 开启新机制"技能对象控制技能效果（配置）周期
默认为0，（1/0） **/
        period_by_target:boolean;
        /** 当这个字段为空的时候
神像技能与部件技能全程生效
神像技能的icon会一直亮着 部件技能的icon不显示（这个字段是针对神像做的因为神像本身不是一个目标） **/
        god_duration:boolean;
    }
    export interface SkillDataConfig{
        /** key **/
        key_id:number;
        /** 标示 **/
        id:number;
        /** 等级 **/
        level:number;
        /** 战斗力 **/
        battle_force:number;
        /** 英雄需要的等级 **/
        hero_level:number;
        /** 消耗的金钱 **/
        item_cost:number;
        /** 是否为神技，1为神技，0不是 **/
        isShenJi:boolean;
        /** 技能类型 **/
        type:string;
        /** 技能类型 **/
        attack_type:string;
        /** 伤害类型 **/
        damage_type:string;
        /** 附加伤害百分比(%) **/
        damage_p:string;
        /** 附加物理伤害数值 **/
        physical_damage:string;
        /** 附加法术伤害数值 **/
        magic_damage:number;
        /** 元素伤害类型1/2/4/8=火/自然/大地/潮汐 **/
        damage_type_element:number;
        /** 伤害系数(pvp) **/
        damage_p_element:number;
        /** 伤害系数(pve) **/
        damage_p_element_pve:number;
        /** 被动技能加成类型1 **/
        addition_type_1:string;
        /** 被动技能加成数值1 **/
        addition_value_1:number;
        /** 被动技能加成类型2 **/
        addition_type_2:string;
        /** 被动技能加成数值2 **/
        addition_value_2:number;
        /** 被动技能加成类型3 **/
        addition_type_3:string;
        /** 被动技能加成数值3 **/
        addition_value_3:number;
        /** 被动技能加成类型4 **/
        addition_type_4:string;
        /** 被动技能加成数值4 **/
        addition_value_4:number;
        /** 被动技能加成类型5 **/
        addition_type_5:string;
        /** 被动技能加成数值5 **/
        addition_value_5:number;
        /** 被动技能加成类型6 **/
        addition_type_6:string;
        /** 被动技能加成数值6 **/
        addition_value_6:number;
        /** 被动技能加成类型7 **/
        addition_type_7:string;
        /** 被动技能加成数值7 **/
        addition_value_7:number;
        /** 被动技能加成类型8 **/
        addition_type_8:string;
        /** 被动技能加成数值8 **/
        addition_value_8:number;
        /** 被动技能加成类型9 **/
        addition_type_9:string;
        /** 被动技能加成数值9 **/
        addition_value_9:number;
        /**  技能的bonus伤害生效条件：目标处于freeze状态
，需要移动至 **/
        bonus_damage_cond:string;
        /** 技能的额外伤害。注意：“bonus_damage_p会替代成为实际“damage_p的数值，而非叠加 **/
        bonus_damage_p:string;
        /**  **/
        bonus_physical_damage:number;
        /**  **/
        bonus_magic_damage:number;
        /** 描述1 **/
        description_1:string;
        /** 漂浮技能加成 **/
        addition_float:string;
        /** 技能暴击漂浮加成 **/
        baoji_addition_float:string;
        /** 合体技描述 **/
        heti_description_1:string;
        /** 合体技漂浮加成 **/
        heti_addition_float:string;
        /** 目标最大生命值的百分比伤害；参看skill表中damage_target_percent_condition字段，该字段修饰百分比伤害在什么场合生效；
all 所有战斗类型
pvp pvp战斗类型（默认值）
pve pve战斗类型 **/
        damage_target_percent:number;
        /** 有效生命值伤害 **/
        effective_harm_p:number;
        /** 伤害按照技能释放者的百分比血量计算 **/
        damage_self_percent:number;
        /** 额外造成系数*自身攻击 * debuff数量的物理伤害（固定值） **/
        debuff_phyiscal_damage:number;
        /** 额外造成系数*自身攻击 * debuff数量的魔法伤害（固定值） **/
        debuff_magic_damage:number;
        /** 额外造成10% * debuff数量 * 攻击力的伤害（随攻击成长） **/
        debuff_damage_p:number;
        /** 消耗受击者身上所有带有fuchou标记的buff(excel中填1) **/
        bonus_consume_status:boolean;
        /** 影子血量 **/
        ghost_hp:number;
        /** 移除目标护盾百分比 **/
        remove_shield_per:number;
        /** aoe造成溅射的值 **/
        splash_damage_AOE:number;
        /** 对血量高于%的敌人造成额外伤害，pvp和pve中分开
80%,50%,100% (敌人高于血量，pve中的伤害%提升，pvp中的伤害%提升) **/
        enhance_damage_value:string;
        /** 触发概率 **/
        trigger_probability:number;
        /** 如果是治疗技能，溢出的治疗量会转化为护盾，填写buffid和%格式为xxxx;0.1 **/
        absorb_percent:string;
        /** 有概率免疫这一次物理伤害，可以和trigger condition字段中填写immune_damage一起使用，表示免疫以后触发一次被动技能 **/
        immune_physical_damage_probability:number;
        /** 有概率免疫这一次魔法伤害，可以和trigger condition字段中填写immune_damage一起使用，表示免疫以后触发一次被动技能 **/
        immune_magic_damage_probability:number;
        /** 护盾转化为伤害（如配置“2”,则100%护盾转化为200%伤害） **/
        absorb_to_damage:number;
        /** 吸血，吸收攻击量的百分比 **/
        trigger_skill_inherit_percent:number;
    }
    export interface SkillSlotConfig{
        /** 英雄id **/
        id:number;
        /** 转换表格的时候，填“Y”则不参与转表 **/
        deprecated:boolean;
        /** 技能槽1(普攻1，技能ID) **/
        slot_1:string;
        /** 技能槽2(普攻2) **/
        slot_2:string;
        /** 技能槽3(手动大招) **/
        slot_3:string;
        /** 技能槽4（被动技能成长） **/
        slot_4:string;
        /** 技能槽5 **/
        slot_5:string;
        /** 技能槽6 **/
        slot_6:string;
        /** 技能槽7 **/
        slot_7:string;
        /** 技能槽8（槽3被动技能效果） **/
        slot_8:string;
        /** 技能槽9（槽4被动技能效果） **/
        slot_9:string;
        /** 技能槽10（槽5被动技能效果） **/
        slot_10:string;
        /** 技能槽11（槽6被动技能效果） **/
        slot_11:string;
        /** 技能槽12（槽7被动技能效果） **/
        slot_12:string;
        /** 技能槽13（职业技能2） **/
        slot_13:string;
        /** 技能槽14 **/
        slot_14:string;
        /** 技能槽15（职业技能3） **/
        slot_15:string;
        /** 技能槽16 **/
        slot_16:string;
        /** 技能槽17（减伤被动） **/
        slot_17:string;
        /** 技能槽18 **/
        slot_18:string;
        /** 技能槽19（伤害提升被动） **/
        slot_19:string;
        /** 技能槽20 **/
        slot_20:string;
        /** 技能槽21（职业技能4） **/
        slot_21:string;
        /** 技能槽22 **/
        slot_22:string;
        /** 技能槽23（职业技能5） **/
        slot_23:string;
        /** 技能槽24 **/
        slot_24:string;
        /** 技能槽25（神技） **/
        slot_25:string;
    }
    export interface LanguageConfig{
        /** 文本表ID, 格式:s_表名_表内ID,例如s_prop_1001 **/
        id:string;
        /** 对应的文本名字,例如装备名,将领名,建筑名等 **/
        name:string;
        /** 对应的文本描述,例如装备属性描述,将领描述,建筑名等,包含通配符 **/
        desc1:string;
        /** 如果还有描述,则在这里显示,没有则不填 **/
        desc2:string;
        /** 如果还有描述,则在这里显示,没有则不填 **/
        desc3:string;
        /** 如果还有描述,则在这里显示,没有则不填 **/
        desc4:string;
        /** 如果还有描述,则在这里显示,没有则不填 **/
        desc5:string;
    }
    export interface GoodsConfig{
        /** 物品Id **/
        id:number;
        /** 名称 **/
        name:string;
        /** 物品类型 **/
        goodsType:number;
        /** 物品子类型 **/
        goodsSubType:number;
        /** 品质 **/
        quality:number;
        /** 是否是资源 **/
        isResource:number;
        /** 物品效果类型 **/
        goodsEffectType:number;
        /** 排序 **/
        sortRank:number;
        /** 道具资源 **/
        icon:string;
        /** 资源透明图标 **/
        alphaIcon:string;
        /** 背包标签 **/
        bagTab:string;
        /** 最大数量 **/
        maxCount:number;
        /** 使用效果 **/
        goodsEffectExpr:string;
        /** 等级限制 **/
        levelLimit:number;
        /** 分解奖励 **/
        decompose:string;
        /** 获取方式 **/
        obtainWay:string;
        /**  **/
        redPoint:number;
        /** 描述 **/
        desc:string;
    }
    export interface EffectConfig{
        /**  **/
        id:string;
        /** 是否参与转表，不参与填“Y” **/
        deprecated:boolean;
        /** 特效文件 **/
        file:string;
        /** 背后的特效文件 **/
        file_back:string;
        /** 特效分级 **/
        effect_level:number;
        /** 缩放(默认1.0) **/
        scale:number;
        /** 播放速度(默认1.0) **/
        play_speed:number;
        /** 水平偏移(默认0.0)
正上负下 **/
        offset_x:number;
        /** 垂直偏移(默认0.0)
正右负左 **/
        offset_y:number;
        /** 旋转角度 **/
        rotation:number;
        /** 是否随角色翻转(默认1)
是否随角色放大缩小 **/
        is_flip_with_actor:boolean;
        /** 特效是否只显示在地面上 **/
        is_lay_on_the_ground:boolean;
        /** 特效不会随着目标的挂载点移动，会留在出生点“target” “attacker” **/
        dummy_as_position:string;
        /** 挂载点 **/
        dummy:string;
        /** 是否替换骨骼部件(默认:0) **/
        replace:string;
        /** 被替换的骨骼连同该特效一起绘制 **/
        draw_original:boolean;
        /** 播放延时 **/
        delay:number;
        /** 音效id **/
        audio_id:string;
        /** 音效随特效停止 **/
        audio_stop:boolean;
        /** 是否启用HSI染色(默认:0) **/
        is_hsi_enabled:boolean;
        /** 渲染 **/
        render_as_whole:number;
        /** r **/
        hue:number;
        /** g **/
        saturation:number;
        /** b **/
        intensity:number;
    }
    export interface BreakthroughConfig{
        /** 天赋ID **/
        id:string;
        /** 等级 **/
        breakthrough_level:number;
        /** 武器 **/
        weapon:number;
        /** 衣服 **/
        clothes:number;
        /** 护腕 **/
        bracelet:number;
        /** 鞋子 **/
        shoes:number;
        /** 徽章 **/
        jewelry1:number;
        /** 纹章 **/
        jewelry2:number;
        /** 升级消耗金钱 **/
        money:number;
    }
    export interface BreakthroughHeroConfig{
        /** 英雄id **/
        id:number;
        /** 突破等级 **/
        breakthrough_level:number;
        /** 普通攻击_1 **/
        skill_id_1:number;
        /** 普通攻击_2 **/
        skill_id_2:number;
        /** 解锁技能1 **/
        skill_id_3:number;
        /** 解锁技能2 **/
        skill_id_4:number;
        /** 技能解锁描述 **/
        desc:string;
        /** 攻击 **/
        attack_value:number;
        /** HP **/
        hp_value:number;
        /** 物理防御 **/
        armor_physical:number;
        /** 法术防御 **/
        armor_magic:number;
        /** 命中等级 **/
        hit_rating:number;
        /** 闪避等级 **/
        dodge_rating:number;
        /** 暴击等级 **/
        critical_rating:number;
        /** 抗暴等级 **/
        cri_reduce_rating:number;
        /** 格挡等级 **/
        block_rating:number;
        /** 急速等级 **/
        haste_rating:number;
        /** 生命成长值 **/
        hp_grow:number;
        /** 攻击力成长值 **/
        attack_grow:number;
        /** 物理防御成长 **/
        armor_physical_grow:number;
        /** 法术防御成长 **/
        armor_magic_grow:number;
        /** 命中等级成长 **/
        hit_grow:number;
        /** 闪避等级成长 **/
        dodge_grow:number;
        /** 暴击等级成长 **/
        critical_grow:number;
        /** 抗暴等级成长 **/
        cri_reduce_grow:number;
        /** 格挡等级成长 **/
        block_grow:number;
        /** 急速等级成长 **/
        haste_grow:number;
    }
    export interface LevelCoefficientConfig{
        /**  **/
        level:number;
        /** 物理防御 **/
        armor_physical:number;
        /** 法术防御 **/
        armor_magic:number;
        /** 命中等级系数 **/
        hit:number;
        /** 闪避等级系数 **/
        dodge:number;
        /** 格挡等级系数 **/
        block:number;
        /** 暴击等级系数 **/
        crit:number;
        /** 急速等级系数 **/
        haste:number;
    }
    export interface CharacterConfig{
        /**  **/
        id:number;
        /** 中文名称 **/
        name:string;
        /** 完全避版权中文名称 **/
        name_go:string;
        /** s+id **/
        sPlusId:number;
        /** 专属神器id **/
        artifactId:number;
        /** 是否英雄（1为英雄，2为怪物，3为坐骑，5为S+英雄,6为机甲,7是神像） **/
        actorType:number;
        /** 英雄攻击顺序 **/
        attackOrder:string;
        /** 英雄是否显示给玩家在查看（英雄总览）
需要显示的为：1，不需要显示的为：0或者不填 **/
        hero_show:boolean;
        /** 召唤价格 **/
        summon_money:number;
        /** 指向character_data表格 **/
        dataType:number;
        /** 英雄天赋 **/
        talent:string;
        /** 培养索引 **/
        talentId:number;
        /** 天赋名称 **/
        talent_name:string;
        /** 英雄职业 **/
        func:string;
        /** 精灵职业 **/
        jingling_func:number;
        /** 数据统计中是否显示治疗量 **/
        heal_count:boolean;
        /** 英雄显示标签 **/
        label:string;
        /** 角色定位 **/
        role_definition:string;
        /** 攻击类型 **/
        attack_type:number;
        /** 仇恨值 **/
        hatred:number;
        /** NPC的普攻技能 **/
        npc_skill:number;
        /** NPC的普攻技能2 **/
        npc_skill2:number;
        /** 英雄怪技能列表 **/
        npc_skill_list:string;
        /** NPC的AI **/
        npc_ai:string;
        /** 移动速度 **/
        speed:number;
        /** 英雄的等级 **/
        hero_level:number;
        /** 颜色 **/
        colour:number;
        /** 卡牌效果颜色 **/
        effect_colour:number;
        /** 进阶等级 **/
        grade:number;
        /** 资质 **/
        quality:number;
        /** 突破等级 **/
        breakthrough_level:number;
        /** 基础经验 **/
        basic_exp:number;
        /** 信息界面动作 **/
        information_action:string;
        /** 随机掉落索引-
指向lucky_draw **/
        drop_index:string;
        /** 自动释放的连击点数（默认:1） **/
        combo_points_auto:number;
        /** 胜利技能 **/
        victory_skill:number;
        /** 死亡技能 **/
        dead_skill:number;
        /** 宠物ID **/
        pet_id:number;
        /** 是否是幻影 **/
        copy_pet:boolean;
        /** 幻影的攻击力 **/
        pet_atk_per:number;
        /** 胜利台词 **/
        lines:string;
        /** 简介 **/
        brief:string;
        /** 攻略 **/
        desc:string;
        /**  **/
        skill_icon_1:string;
        /** 悬浮技能名称1 **/
        skill_name_1:string;
        /** 悬浮技能描述1 **/
        skill_desc_1:string;
        /** 悬浮技能名称2 **/
        skill_name_2:string;
        /** 悬浮技能描述2 **/
        skill_desc_2:string;
        /** 悬浮技能名称3 **/
        skill_name_3:string;
        /** 悬浮技能描述3 **/
        skill_desc_3:string;
        /** 人物形象 **/
        portrait:string;
        /** 人物头像，更新地址，未更新完 **/
        icon:string;
        /** 半身像 **/
        aid_bust:string;
        /** 英雄怪形象 **/
        card:string;
        /** 卡牌名称 **/
        card_name:string;
        /** 欢庆语音（sound表索引） **/
        cheer:string;
        /** 上阵语音（sound表索引） **/
        preparation:string;
        /** 行走语音（sound表索引） **/
        walk:string;
        /** 缩放比例 **/
        actor_scale:number;
        /** 展示缩放比例 **/
        actor_show:number;
        /** 主城移动英雄展示缩放比例 **/
        centertown_show_runninghero:number;
        /** 动画文件名 **/
        actor_file:string;
        /** 表现id，用于一些特需渠道使用，替换另一个动画文件 **/
        display_id:number;
        /** 控制神灵展示大小（竞技场） **/
        god_show_scale:number;
        /** 展示界面背后灵大小（默认为0.5） **/
        stunt_god_show_scale:number;
        /** 绝技展示 **/
        jueji_actor_file:string;
        /** 左右移动 **/
        god_show_offset_x:number;
        /** 上下移动 **/
        god_show_offset_y:number;
        /** 要塞boss怪物专用字段，当血量达到一定阈值时，会变成其他怪物：70%、30%为血量百分比；60032、60033为怪物id **/
        real_id:string;
        /** 武器动画文件 **/
        weapon_file:string;
        /** 替换的部件 **/
        replace_bone:string;
        /** 替换后的文件 **/
        replace_file:string;
        /** 模型身上绑定特效 **/
        additional_effects:string;
        /** 附魔武器特效 **/
        enchant_effect:string;
        /** 胜利特效 **/
        victory_effect:string;
        /** 死亡特效 **/
        dead_effect:string;
        /** 死亡音效 **/
        dead:string;
        /** 选中区域宽(单位:像素) **/
        selected_rect_width:number;
        /** 选中区域高(单位:像素) **/
        selected_rect_height:number;
        /** 表示子弹和连线的受击挂载点
如果填写"no_dummy"（或者填写的挂载点实际上不存在），那么就会固定的去打包围盒中心（无论子弹中是否填写hit_dummy）。如果没有填写值，那么就根据子弹的hit_dummy走。 **/
        hit_dummy:string;
        /** 被击特效在第几帧 **/
        attack01:number;
        /**  **/
        attack02:number;
        /**  **/
        attack03:number;
        /**  **/
        attack04:number;
        /**  **/
        attack05:number;
        /**  **/
        attack06:number;
        /**  **/
        attack07:number;
        /**  **/
        attack08:number;
        /**  **/
        attack09:number;
        /**  **/
        attack10:number;
        /**  **/
        attack11:number;
        /**  **/
        attack12:number;
        /**  **/
        attack13:number;
        /**  **/
        attack14:number;
        /**  **/
        attack15:number;
        /**  **/
        attack16:number;
        /**  **/
        attack17:number;
        /**  **/
        attack18:number;
        /**  **/
        attack19:number;
        /**  **/
        attack20:number;
        /**  **/
        fire_ball:number;
        /**  **/
        cleave:number;
        /**  **/
        shadow_bolt:number;
        /**  **/
        firestorm:number;
        /**  **/
        acid_operation:number;
        /**  **/
        trample:number;
        /**  **/
        flapping_wing:number;
        /**  **/
        the_dust:number;
        /**  **/
        ctm:number;
        /**  **/
        smite:number;
        /**  **/
        cane:number;
        /**  **/
        summon:number;
        /**  **/
        swarm:number;
        /**  **/
        fear:number;
        /**  **/
        attack001:number;
        /** 开始界面怪物大小 **/
        boss_size:number;
        /** 开始界面星级高度 **/
        stars_high:number;
        /** 开始界面怪物位置（x,y) **/
        position:string;
        /** 怒气未满时一直普攻1，怒气满时一直普攻2 **/
        rage_decide_attack:boolean;
        /** 是否显示召唤物伤害 **/
        show_ghost_log:boolean;
        /** 第一次的入场动作 **/
        enter_skill:number;
        /** 战斗中的人物缩放 **/
        battle_scale:number;
        /** 急速转化成最终加伤 **/
        hast_to_final_damage_percent_attack:number;
        /** 英雄列表屏蔽有版权的英雄 **/
        is_hide:number;
        /** 是否不具有怒气值（填“1”无怒气） **/
        disable_rage:boolean;
        /** sss坐骑开场特效 **/
        mount_bh_effect:string;
        /** 元素字段 **/
        element_type:number;
        /** 人物身上自带的特效（连接到effect表）
（熊：元素升星后的特效） **/
        addition_effect:string;
    }
    export interface ActorLevelConfig{
        /** 战队等级 **/
        level:number;
        /** 升到下一级的经验值 **/
        needExp:number;
        /** 英雄等级上限 **/
        heroLvLimit:number;
        /** 战队经验基数 **/
        expBase:number;
        /** 等级金钱系数 **/
        money:number;
        /** 符石购买金钱基数 **/
        tokenToMoney:number;
        /** 英雄经验基础 **/
        heroExp:number;
        /** 奖励体力值 **/
        addEnergy:number;
        /** 奖励符文 **/
        token:number;
        /** 太阳井币基数 **/
        sunwell_money:number;
        /** 荣耀之塔积分基数 **/
        tower_score:number;
        /** 荣耀币币基数 **/
        tower_money:number;
    }
    export interface CharacterDataConfig{
        /** key_id **/
        key_id:number;
        /** id **/
        data_type:number;
        /** 难度 **/
        npc_difficulty:string;
        /** 怪物等级 **/
        npc_level:number;
        /** 基础攻击 **/
        attack_value:number;
        /** 攻击成长 **/
        attack_grow:number;
        /** 基础HP **/
        hp_value:number;
        /** HP成长 **/
        hp_grow:number;
        /** 基础物理防御 **/
        armor_physical:number;
        /** 基础法术防御 **/
        armor_magic:number;
        /** 基础命中等级 **/
        hit_rating:number;
        /** 命中等级成长 **/
        hit_grow:number;
        /** 基础闪避等级 **/
        dodge_rating:number;
        /** 闪避等级成长 **/
        dodge_grow:number;
        /** 基础格挡等级 **/
        block_rating:number;
        /** 格挡等级成长 **/
        block_grow:number;
        /** 基础暴击等级 **/
        critical_rating:number;
        /** 暴击等级成长 **/
        critical_grow:number;
        /** 抗暴等级 **/
        cri_reduce_rating:number;
        /** 抗暴等级成长 **/
        cri_reduce_grow:number;
        /** 基础急速等级 **/
        haste_rating:number;
        /** 急速等级成长 **/
        haste_grow:number;
        /** 基础暴击伤害(%) **/
        critdamage_p:number;
        /** 星级 **/
        grade:number;
        /** 突破等级 **/
        breakthrough:number;
    }
    export interface IFLTableMap{
        "BattleEffectConfig": FLTable.BattleEffectConfig,
        "CloudConfig": FLTable.CloudConfig,
        "CloudLevelConfig": FLTable.CloudLevelConfig,
        "DestinyChallengeConfig": FLTable.DestinyChallengeConfig,
        "DestinyConfig": FLTable.DestinyConfig,
        "DestinyVisitConfig": FLTable.DestinyVisitConfig,
        "EmoticonConfig": FLTable.EmoticonConfig,
        "EquipmentAdvanceConfig": FLTable.EquipmentAdvanceConfig,
        "EquipmentAdvanceUpConfig": FLTable.EquipmentAdvanceUpConfig,
        "EquipmentCreateConfig": FLTable.EquipmentCreateConfig,
        "EquipmentConfig": FLTable.EquipmentConfig,
        "EquipmentLevelConfig": FLTable.EquipmentLevelConfig,
        "GlobalConfig": FLTable.GlobalConfig,
        "FunctionOpenConfig": FLTable.FunctionOpenConfig,
        "ErrorCodeConfig": FLTable.ErrorCodeConfig,
        "SkillConfig": FLTable.SkillConfig,
        "SkillAnimationConfig": FLTable.SkillAnimationConfig,
        "SkillCastConfig": FLTable.SkillCastConfig,
        "SkillDataConfig": FLTable.SkillDataConfig,
        "SkillSlotConfig": FLTable.SkillSlotConfig,
        "LanguageConfig": FLTable.LanguageConfig,
        "GoodsConfig": FLTable.GoodsConfig,
        "EffectConfig": FLTable.EffectConfig,
        "BreakthroughConfig": FLTable.BreakthroughConfig,
        "BreakthroughHeroConfig": FLTable.BreakthroughHeroConfig,
        "LevelCoefficientConfig": FLTable.LevelCoefficientConfig,
        "CharacterConfig": FLTable.CharacterConfig,
        "ActorLevelConfig": FLTable.ActorLevelConfig,
        "CharacterDataConfig": FLTable.CharacterDataConfig,
    }
}
