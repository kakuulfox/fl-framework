

declare namespace FLFightDefine {
    /**
     * 包含skillcfg 和 skill_cast_cfg 和 skill_animation_cfg
    */
    export interface ISkillConfig{
        /** 技能ID（唯一） **/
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
        /** buff1作用目标的概率（默认100%）格式：probability_概率（1=100%） **/
        buff_1_and_cond_1:string;
        /** 附加的buff2;BUFF是否随着技能等级增长而增长 **/
        buff_id_2:string;
        /** buff作用目标2 **/
        buff_target_type_2:string;
        /** buff2作用目标的概率（默认100%）格式：probability_概率（1=100%） **/
        buff_2_and_cond_1:string;
        /** 附加的buff3;BUFF是否随着技能等级增长而增长 **/
        buff_id_3:string;
        /** buff作用目标3 **/
        buff_target_type_3:string;
        /** buff3作用目标的概率（默认100%）格式：probability_概率（1=100%） **/
        buff_3_and_cond_1:string;
        /** 附加的buff4;BUFF是否随着技能等级增长而增长 **/
        buff_id_4:string;
        /** buff作用目标4 **/
        buff_target_type_4:string;
        /** buff4作用目标的概率（默认100%）格式：probability_概率（1=100%） **/
        buff_4_and_cond_1:string;
        /** 附加的buff5;BUFF是否随着技能等级增长而增长 **/
        buff_id_5:string;
        /** buff作用目标5 **/
        buff_target_type_5:string;
        /** 附加的buff6;BUFF是否随着技能等级增长而增长 **/
        buff_id_6:string;
        /** buff作用目标6 **/
        buff_target_type_6:string;
        /** buff6作用目标的概率（默认100%）格式：probability_概率（1=100%） **/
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
        /** 技能CD是否受急速效果影响（1/0）不填默认为0，如果需要受影响填1 **/
        is_cd_affected_by_haste:boolean;
        /** 标示该buff存在时，buff受益者释放出去的buff，会被替换成另一个buff。
"bestial_wrath_buff->bestial_wrath_buff_absorb;
bestial_wrath_buff_1->bestial_wrath_buff_1_absorb" **/
        buff_replace:string;
        /** 填yes后可以保证在一次技能释放中，不会因为多次伤害到一个目标导致触发多次被动技能 **/
        each_target_trigger_once:boolean;
        /** 施法判定(指向skill_cast表) **/
        skill_cast:string;
        /** 动作特效指向skill_animation表 **/
        skill_animation:string;
        /** 技能类型描述 **/
        description_type:string;
        /** 技能描述 **/
        description:string;
        /** 描述属性2 **/
        description_2:string;
        /** 是否暴气 **/
        baoqi:number;
        /** 该被动技能，不管英雄是在主力位置还是在援助位置，都提升主力英雄的属性1/0（不填默认为0） **/
        addition_for_main:boolean;
        /** 该被动技能，是否是给宠物增加的技能1/0（不填默认为0） **/
        addition_for_pet:boolean;
        /** 竞技场中技能是否能够正常运行允许技能和buff在黑屏时间段里运行 **/
        allow_bullet_time:boolean;
        /** 需要替换技能的ID（必须是被动技能才有用） **/
        modify_skill_id:string;
        /** 需要被覆盖的字段名称 **/
        modify_skill_property:string;
        /** 单体技能可以击中额外的一个目标（不会重复击中） skill.additional_target = true（excel中YES），表示额外击中一个目标（离原始目标最近的）
 skill.additional_target = hp_lowest，表示额外击中一个目标（血量百分比最低的） **/
        additional_target:string;
        /** 修改指定id的buff字段指需要修改的BUFF ID **/
        modify_buff_id:string;
        /** 修改指定id的buff字段
指需要修改的BUFF 的字段
modify_buff_property = "duration,10;effect_value_2,60" **/
        modify_buff_property:string;
        /** 提升技能数值，按百分比可以指定技能id **/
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
        /** 怒气提升攻击力系数提升攻击=攻击*系数*怒气 **/
        rage_atk:number;
        /** 对血量高于%的敌人造成额外伤害，pvp和pve中分开80%,50%,100% (敌人高于血量，pve中的伤害%提升，pvp中的伤害%提升) **/
        enhance_damage_value:string;
        /** 影子使用大招的概率 **/
        pet_ult:number;
        /**  **/
        dmg_by_tar_rage:number;
        /** 增加和减少的怒气值 **/
        trigger_rage:number;
        /** 生效目标 **/
        target_num:number;
        /** 是否移除被攻击者的状态 默认是0如果填1就生效 移除的是skill_cast表里的remove_status字段的buff **/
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


        //skill animation
        /** 发起者攻击动作 **/
        actor_attack_animation:string;
        /** 攻击特效指向effect表索引 **/
        attack_effect:string;
        /** 子弹特效指向effect表索引 **/
        bullet_effect:string;
        /** 子弹速度 **/
        bullet_speed:number;
        /** 受击特效指向effect表索引 **/
        hit_effect:string;
        /** 第二受击特效指向effect表索引 **/
        second_hit_effect:string;
        /** 目前用于变羊术 **/
        behavior_status:string;
        /** 技能行为(脚本) **/
        skill_behavior:string;

        //skill cast
         /** 优先级 **/
         prjor:number;
         /** 控制技能附加命中 **/
         level_check_dice:number;
         /** 施放间隔(秒，需小于CD)不起效字段 **/
         interval:number;
         /** 进场CD **/
         enter_cd:number;
         /** 第一次CD **/
         first_cd:number;
         /** 冷却时间(秒）如果技能CD不填，默认为1如果需要一个连续触发的技能，请填0.01 **/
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
         /** 释放半径扇形 **/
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
         /** 击飞起来的概率[0% - 100%]  (default = 0%) **/
         blowup_chance:number;
         /** 击飞起来高度[正数]  (default = 150) **/
         blowup_height:number;
         /** [正数]  (default = 0.15)上升耗费时间（秒） **/
         blowup_uptime:number;
         /** [正数]  (default = 0.5)  吹起的停留时间  (秒) **/
         blowup_keeptime:number;
         /** [正数]  (default = 0.15)  吹起的下降耗费时间  (秒) **/
         blowup_downtime:number;
         /** [非负数]  (default = 0) 吹起的跌落伤害**/
         blowup_falldamage:number;
         /** 浮动的高度 **/
         blowup_floated_height:number;
         /** 单次浮动的时间(到达浮动最高度的时间) **/
         blowup_floated_time:number;
         /** 技能使用x次后，才进入cd该机制只对非manual skill生效，所以需要填写在被触发的active skill或者passive skill上 **/
         max_cast_count_before_cd:number;
         /** 被动技能的最大触发次数（机甲使用） **/
         trigger_max_count:number;
         /** 新字段，默认0，当1时表示该技能作为触发技能执行时，仍然能够继续触发下去表示技能能够被多个被动触发 **/
         allow_trigger:boolean;
         /** 开启新机制"技能对象控制技能效果（配置）周期默认为0，（1/0） **/
         period_by_target:boolean;
         /** 当这个字段为空的时候
 神像技能与部件技能全程生效
 神像技能的icon会一直亮着 部件技能的icon不显示（这个字段是针对神像做的因为神像本身不是一个目标） **/
         god_duration:boolean;
    }
}