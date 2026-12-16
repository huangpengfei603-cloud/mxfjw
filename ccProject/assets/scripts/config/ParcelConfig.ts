export interface ParcelMeta {
    id: string;
    name: string;
    tag: string;
    unlockLevel: number;
    accentHex: string;
    flavorText: string;
}

export const PARCEL_LIST: ParcelMeta[] = [
    {
        id: 'p01',
        name: '普通纸箱',
        tag: '日用百货',
        unlockLevel: 1,
        accentHex: '#D49B5F',
        flavorText: '拆完别扔，猫主子已经在旁边排队了。',
    },
    {
        id: 'p02',
        name: '气泡服装袋',
        tag: '潮流服饰',
        unlockLevel: 1,
        accentHex: '#F78FB3',
        flavorText: '网购的衣服到了，但尺码永远是个谜。',
    },
    {
        id: 'p03',
        name: '文件档案袋',
        tag: '加急文件',
        unlockLevel: 1,
        accentHex: '#F6CF78',
        flavorText: '封面写着机密文件，里面其实是发票。',
    },
    {
        id: 'p04',
        name: '生鲜冷链箱',
        tag: '冷链生鲜',
        unlockLevel: 1,
        accentHex: '#38BDF8',
        flavorText: '摸起来还冰冰凉，今晚有大闸蟹吃！',
    },
    {
        id: 'p05',
        name: '易碎红标箱',
        tag: '轻拿轻放',
        unlockLevel: 2,
        accentHex: '#E5484D',
        flavorText: '贴了八张易碎贴，快递小哥轻拿轻放。',
    },
    {
        id: 'p06',
        name: '数码顺风盒',
        tag: '极速数码',
        unlockLevel: 2,
        accentHex: '#2D3748',
        flavorText: '收件人从早上八点就开始刷物流了。',
    },
    {
        id: 'p07',
        name: '长筒画轴箱',
        tag: '异形长件',
        unlockLevel: 3,
        accentHex: '#F97316',
        flavorText: '90% 是海报或鱼竿，剩下 10% 是卷轴。',
    },
    {
        id: 'p08',
        name: '鲜果绿农箱',
        tag: '产地直发',
        unlockLevel: 3,
        accentHex: '#4ADE80',
        flavorText: '老家寄来的特产，打开满屋子果香。',
    },
    {
        id: 'p09',
        name: '跨境黄标袋',
        tag: '国际包裹',
        unlockLevel: 4,
        accentHex: '#FACC15',
        flavorText: '漂洋过海三个星期，终于走出海关啦。',
    },
    {
        id: 'p10',
        name: '美妆丝带盒',
        tag: '精致礼盒',
        unlockLevel: 5,
        accentHex: '#A78BFA',
        flavorText: '包装盒比里面的口红重十倍。',
    },
    {
        id: 'p11',
        name: '图书重瓦箱',
        tag: '文化出版',
        unlockLevel: 5,
        accentHex: '#3B5E99',
        flavorText: '买书如山倒，读书如抽丝。',
    },
    {
        id: 'p12',
        name: '宠物粮大袋',
        tag: '萌宠专送',
        unlockLevel: 6,
        accentHex: '#F59E0B',
        flavorText: '还没拆封，毛孩子隔着袋子已经闻到了。',
    },
    {
        id: 'p13',
        name: '医疗急救箱',
        tag: '安心常备',
        unlockLevel: 7,
        accentHex: '#22A06B',
        flavorText: '家庭常备安心盒，希望永远用不上。',
    },
    {
        id: 'p14',
        name: '鲜花保鲜盒',
        tag: '同城闪送',
        unlockLevel: 8,
        accentHex: '#EC4899',
        flavorText: '附带一张匿名贺卡，橘猫店长最八卦。',
    },
    {
        id: 'p15',
        name: '露营装备箱',
        tag: '户外硬箱',
        unlockLevel: 9,
        accentHex: '#6B7D4F',
        flavorText: '周末去山里吹风，周一继续当打工人。',
    },
    {
        id: 'p16',
        name: '神秘盲盒箱',
        tag: '潮玩限定',
        unlockLevel: 10,
        accentHex: '#4338CA',
        flavorText: '许愿抽中隐藏款，千万别再出重复的！',
    },
];

export function getParcelMeta(typeId: string): ParcelMeta {
    for (let i = 0; i < PARCEL_LIST.length; i++) {
        if (PARCEL_LIST[i].id === typeId) {
            return PARCEL_LIST[i];
        }
    }
    return PARCEL_LIST[0];
}

export function getParcelsUnlockedAtLevel(level: number): ParcelMeta[] {
    const res: ParcelMeta[] = [];
    for (let i = 0; i < PARCEL_LIST.length; i++) {
        if (PARCEL_LIST[i].unlockLevel === level) {
            res.push(PARCEL_LIST[i]);
        }
    }
    return res;
}

export function getAvailableParcelIds(level: number, maxKinds: number): string[] {
    const unlocked: string[] = [];
    for (let i = 0; i < PARCEL_LIST.length; i++) {
        if (PARCEL_LIST[i].unlockLevel <= level) {
            unlocked.push(PARCEL_LIST[i].id);
        }
    }
    if (unlocked.length <= maxKinds) {
        return unlocked;
    }
    // Always keep the newest unlocked parcels at this level, then fill from earlier ones
    const newest: string[] = [];
    const earlier: string[] = [];
    for (let i = 0; i < PARCEL_LIST.length; i++) {
        if (PARCEL_LIST[i].unlockLevel === level) {
            newest.push(PARCEL_LIST[i].id);
        } else if (PARCEL_LIST[i].unlockLevel < level) {
            earlier.push(PARCEL_LIST[i].id);
        }
    }
    const result = newest.slice();
    // Deterministic pick from earlier based on level
    let idx = (level * 3) % Math.max(1, earlier.length);
    while (result.length < maxKinds && earlier.length > 0) {
        const pick = earlier.splice(idx % earlier.length, 1)[0];
        result.push(pick);
        idx += 2;
    }
    return result;
}
