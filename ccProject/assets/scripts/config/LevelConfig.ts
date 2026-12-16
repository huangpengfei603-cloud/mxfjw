export type LevelTag = 'normal' | 'tutorial' | 'bonus' | 'rush' | 'theme' | 'boss';

export interface ChapterDefinition {
    chapter: number;
    name: string;
    subtitle: string;
    startLevel: number;
    endLevel: number;
    accentHex: string;
}

export interface LevelDefinition {
    level: number;
    chapter: number;
    title: string;
    tag: LevelTag;
    rows: number;
    cols: number;
    parcelKinds: number;
    totalGroups: number;
    timeLimitSec: number;
    lockThresholds: number[];   // One entry per locked shelf slot
    mysteryCount: number;
    hasBufferTray: boolean;     // Level 2+ introduces temporary sorting trays
    isTutorial?: boolean;
    featuredParcels?: string[]; // Optional themed parcel subset for specialty stages
}

export const GAME_CONSTANTS = {
    SHELF_CAPACITY: 3,
    MAX_UNDO_STEPS: 15,
    COMBO_WINDOW_SEC: 6.0,
    BASE_MATCH_SCORE: 100,
    COMBO_STEP_BONUS: 0.25,
    MAX_COMBO_MULTIPLIER: 3.0,
    ADD_TIME_PROP_SEC: 30,
    REVIVE_ADD_TIME_SEC: 45,
    REVIVE_CLEAR_GROUPS: 2,
    MAX_REVIVES_PER_RUN: 2,
    STAR_2_TIME_RATIO: 0.18,
    STAR_3_TIME_RATIO: 0.38,
    LOW_TIME_WARN_SEC: 15,
    INITIAL_PROP_COUNT: 2,
    ENDLESS_INITIAL_TIME_SEC: 120,
    ENDLESS_MAX_TIME_SEC: 180,
    // Cat Coin economy (used in v1.0 coin_launch mode before Traffic Master ads open)
    INITIAL_COINS: 200,
    STAR_1_COIN_REWARD: 30,
    STAR_2_COIN_REWARD: 60,
    STAR_3_COIN_REWARD: 100,
    ENDLESS_WAVE_COIN_REWARD: 25,
    COST_PROP_REFILL: 50,
    COST_UNLOCK_BUFFER: 60,
    COST_REVIVE: 80,
};

export const CHAPTER_LIST: ChapterDefinition[] = [
    {
        chapter: 1,
        name: '第一章 · 喵星小分拣屋',
        subtitle: '新手上岗，熟悉扫码、托盘、封条锁与盲盒',
        startLevel: 1,
        endLevel: 10,
        accentHex: '#F97316',
    },
    {
        chapter: 2,
        name: '第二章 · 早高峰爆仓',
        subtitle: '订单提速，闪电速清与多层货架轮番来袭',
        startLevel: 11,
        endLevel: 20,
        accentHex: '#0284C7',
    },
    {
        chapter: 3,
        name: '第三章 · 618 狂欢季',
        subtitle: '生鲜/美妆/潮玩专场齐发，连击清仓停不下来',
        startLevel: 21,
        endLevel: 30,
        accentHex: '#16A34A',
    },
    {
        chapter: 4,
        name: '第四章 · 台风滞留大清理',
        subtitle: '多阶封条锁与深度盲盒堆叠，考验腾挪策略',
        startLevel: 31,
        endLevel: 40,
        accentHex: '#7C3AED',
    },
    {
        chapter: 5,
        name: '第五章 · 双十一终极分拣屋',
        subtitle: '全 16 种包裹集结，15 格巨型货架巅峰对决',
        startLevel: 41,
        endLevel: 50,
        accentHex: '#DC2626',
    },
];

export const HANDCRAFTED_LEVELS: LevelDefinition[] = [
    // =========================================================================
    // Chapter 1: 社区小驿站 (Levels 1 - 10)
    // =========================================================================
    {
        level: 1, chapter: 1, title: '新手上岗', tag: 'tutorial',
        rows: 2, cols: 3, parcelKinds: 4, totalGroups: 6, timeLimitSec: 90,
        lockThresholds: [], mysteryCount: 0, hasBufferTray: false, isTutorial: true,
    },
    {
        level: 2, chapter: 1, title: '理货托盘', tag: 'normal',
        rows: 3, cols: 3, parcelKinds: 6, totalGroups: 10, timeLimitSec: 120,
        lockThresholds: [], mysteryCount: 0, hasBufferTray: true,
    },
    {
        level: 3, chapter: 1, title: '启封货架', tag: 'normal',
        rows: 3, cols: 3, parcelKinds: 7, totalGroups: 13, timeLimitSec: 140,
        lockThresholds: [2], mysteryCount: 0, hasBufferTray: true,
    },
    {
        level: 4, chapter: 1, title: '神秘缠膜', tag: 'normal',
        rows: 3, cols: 3, parcelKinds: 8, totalGroups: 15, timeLimitSec: 150,
        lockThresholds: [3], mysteryCount: 4, hasBufferTray: true,
    },
    {
        level: 5, chapter: 1, title: '午间高峰', tag: 'boss',
        rows: 4, cols: 3, parcelKinds: 9, totalGroups: 18, timeLimitSec: 165,
        lockThresholds: [2, 4], mysteryCount: 6, hasBufferTray: true,
    },
    {
        level: 6, chapter: 1, title: '畅快连击', tag: 'bonus',
        rows: 3, cols: 3, parcelKinds: 6, totalGroups: 14, timeLimitSec: 145,
        lockThresholds: [], mysteryCount: 2, hasBufferTray: true,
    },
    {
        level: 7, chapter: 1, title: '极速扫码', tag: 'normal',
        rows: 4, cols: 3, parcelKinds: 11, totalGroups: 21, timeLimitSec: 175,
        lockThresholds: [3, 5], mysteryCount: 8, hasBufferTray: true,
    },
    {
        level: 8, chapter: 1, title: '晚间爆仓', tag: 'normal',
        rows: 4, cols: 3, parcelKinds: 12, totalGroups: 24, timeLimitSec: 190,
        lockThresholds: [2, 5], mysteryCount: 10, hasBufferTray: true,
    },
    {
        level: 9, chapter: 1, title: '大促预热', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 14, totalGroups: 28, timeLimitSec: 205,
        lockThresholds: [3, 5, 7], mysteryCount: 12, hasBufferTray: true,
    },
    {
        level: 10, chapter: 1, title: '分拣屋开业大考', tag: 'boss',
        rows: 5, cols: 3, parcelKinds: 16, totalGroups: 32, timeLimitSec: 220,
        lockThresholds: [3, 6, 9], mysteryCount: 14, hasBufferTray: true,
    },

    // =========================================================================
    // Chapter 2: 早高峰爆仓 (Levels 11 - 20)
    // =========================================================================
    {
        level: 11, chapter: 2, title: '晨间第一车', tag: 'normal',
        rows: 4, cols: 3, parcelKinds: 10, totalGroups: 22, timeLimitSec: 170,
        lockThresholds: [2, 5], mysteryCount: 6, hasBufferTray: true,
    },
    {
        level: 12, chapter: 2, title: '闪电速清', tag: 'rush',
        rows: 3, cols: 3, parcelKinds: 7, totalGroups: 14, timeLimitSec: 95,
        lockThresholds: [2], mysteryCount: 3, hasBufferTray: true,
    },
    {
        level: 13, chapter: 2, title: '冷链生鲜专场', tag: 'theme',
        rows: 4, cols: 3, parcelKinds: 7, totalGroups: 22, timeLimitSec: 165,
        lockThresholds: [3, 5], mysteryCount: 6, hasBufferTray: true,
        featuredParcels: ['p04', 'p08', 'p12', 'p13', 'p14', 'p01', 'p05'],
    },
    {
        level: 14, chapter: 2, title: '双层密排', tag: 'normal',
        rows: 4, cols: 3, parcelKinds: 11, totalGroups: 25, timeLimitSec: 185,
        lockThresholds: [3, 6], mysteryCount: 9, hasBufferTray: true,
    },
    {
        level: 15, chapter: 2, title: '九点爆单潮', tag: 'boss',
        rows: 4, cols: 3, parcelKinds: 12, totalGroups: 26, timeLimitSec: 205,
        lockThresholds: [3, 6], mysteryCount: 11, hasBufferTray: true,
    },
    {
        level: 16, chapter: 2, title: '午后解压整理', tag: 'bonus',
        rows: 4, cols: 3, parcelKinds: 8, totalGroups: 18, timeLimitSec: 170,
        lockThresholds: [2], mysteryCount: 2, hasBufferTray: true,
    },
    {
        level: 17, chapter: 2, title: '易碎品警惕', tag: 'theme',
        rows: 4, cols: 3, parcelKinds: 8, totalGroups: 24, timeLimitSec: 180,
        lockThresholds: [3, 6], mysteryCount: 10, hasBufferTray: true,
        featuredParcels: ['p05', 'p06', 'p10', 'p13', 'p14', 'p16', 'p03', 'p07'],
    },
    {
        level: 18, chapter: 2, title: '盲盒拆包日', tag: 'normal',
        rows: 4, cols: 3, parcelKinds: 11, totalGroups: 26, timeLimitSec: 190,
        lockThresholds: [2, 5], mysteryCount: 14, hasBufferTray: true,
    },
    {
        level: 19, chapter: 2, title: '十五格扩仓', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 13, totalGroups: 30, timeLimitSec: 210,
        lockThresholds: [3, 6, 8], mysteryCount: 12, hasBufferTray: true,
    },
    {
        level: 20, chapter: 2, title: '早高峰总清算', tag: 'boss',
        rows: 5, cols: 3, parcelKinds: 14, totalGroups: 34, timeLimitSec: 220,
        lockThresholds: [3, 6, 9], mysteryCount: 16, hasBufferTray: true,
    },

    // =========================================================================
    // Chapter 3: 618 狂欢季 (Levels 21 - 30)
    // =========================================================================
    {
        level: 21, chapter: 3, title: '预售尾款夜', tag: 'normal',
        rows: 4, cols: 3, parcelKinds: 11, totalGroups: 26, timeLimitSec: 185,
        lockThresholds: [3, 6], mysteryCount: 10, hasBufferTray: true,
    },
    {
        level: 22, chapter: 3, title: '美妆潮服专场', tag: 'theme',
        rows: 4, cols: 3, parcelKinds: 8, totalGroups: 25, timeLimitSec: 180,
        lockThresholds: [2, 4, 6], mysteryCount: 8, hasBufferTray: true,
        featuredParcels: ['p02', 'p09', 'p10', 'p14', 'p16', 'p05', 'p06', 'p07'],
    },
    {
        level: 23, chapter: 3, title: '极速 90 秒', tag: 'rush',
        rows: 3, cols: 3, parcelKinds: 8, totalGroups: 15, timeLimitSec: 90,
        lockThresholds: [2], mysteryCount: 4, hasBufferTray: true,
    },
    {
        level: 24, chapter: 3, title: '多米诺锁柜', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 12, totalGroups: 30, timeLimitSec: 210,
        lockThresholds: [2, 4, 6, 8], mysteryCount: 10, hasBufferTray: true,
    },
    {
        level: 25, chapter: 3, title: '618 午夜狂潮', tag: 'boss',
        rows: 5, cols: 3, parcelKinds: 14, totalGroups: 34, timeLimitSec: 220,
        lockThresholds: [3, 6, 9], mysteryCount: 16, hasBufferTray: true,
    },
    {
        level: 26, chapter: 3, title: '满减福利车', tag: 'bonus',
        rows: 4, cols: 3, parcelKinds: 8, totalGroups: 20, timeLimitSec: 175,
        lockThresholds: [], mysteryCount: 4, hasBufferTray: true,
    },
    {
        level: 27, chapter: 3, title: '萌宠户外专场', tag: 'theme',
        rows: 4, cols: 3, parcelKinds: 8, totalGroups: 27, timeLimitSec: 190,
        lockThresholds: [3, 6], mysteryCount: 12, hasBufferTray: true,
        featuredParcels: ['p12', 'p15', 'p01', 'p04', 'p08', 'p11', 'p13', 'p07'],
    },
    {
        level: 28, chapter: 3, title: '黑膜盲盒山', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 13, totalGroups: 32, timeLimitSec: 215,
        lockThresholds: [3, 6, 8], mysteryCount: 18, hasBufferTray: true,
    },
    {
        level: 29, chapter: 3, title: '货车连轴转', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 15, totalGroups: 35, timeLimitSec: 225,
        lockThresholds: [3, 6, 9], mysteryCount: 16, hasBufferTray: true,
    },
    {
        level: 30, chapter: 3, title: '618 巅峰清仓', tag: 'boss',
        rows: 5, cols: 3, parcelKinds: 16, totalGroups: 38, timeLimitSec: 235,
        lockThresholds: [3, 6, 9, 11], mysteryCount: 18, hasBufferTray: true,
    },

    // =========================================================================
    // Chapter 4: 台风滞留大清理 (Levels 31 - 40)
    // =========================================================================
    {
        level: 31, chapter: 4, title: '雨前抢收', tag: 'normal',
        rows: 4, cols: 3, parcelKinds: 12, totalGroups: 28, timeLimitSec: 195,
        lockThresholds: [3, 6, 8], mysteryCount: 12, hasBufferTray: true,
    },
    {
        level: 32, chapter: 4, title: '防水急件专场', tag: 'theme',
        rows: 4, cols: 3, parcelKinds: 9, totalGroups: 28, timeLimitSec: 195,
        lockThresholds: [2, 5, 8], mysteryCount: 12, hasBufferTray: true,
        featuredParcels: ['p02', 'p03', 'p04', 'p06', 'p09', 'p13', 'p15', 'p16', 'p05'],
    },
    {
        level: 33, chapter: 4, title: '雷电抢险 85s', tag: 'rush',
        rows: 3, cols: 3, parcelKinds: 8, totalGroups: 16, timeLimitSec: 88,
        lockThresholds: [2], mysteryCount: 5, hasBufferTray: true,
    },
    {
        level: 34, chapter: 4, title: '四锁迷宫架', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 13, totalGroups: 33, timeLimitSec: 220,
        lockThresholds: [2, 4, 7, 10], mysteryCount: 14, hasBufferTray: true,
    },
    {
        level: 35, chapter: 4, title: '台风过境大清点', tag: 'boss',
        rows: 5, cols: 3, parcelKinds: 15, totalGroups: 37, timeLimitSec: 230,
        lockThresholds: [3, 6, 9, 12], mysteryCount: 18, hasBufferTray: true,
    },
    {
        level: 36, chapter: 4, title: '放晴爽快出库', tag: 'bonus',
        rows: 4, cols: 3, parcelKinds: 9, totalGroups: 22, timeLimitSec: 185,
        lockThresholds: [2], mysteryCount: 4, hasBufferTray: true,
    },
    {
        level: 37, chapter: 4, title: '跨境积压件', tag: 'theme',
        rows: 5, cols: 3, parcelKinds: 10, totalGroups: 34, timeLimitSec: 220,
        lockThresholds: [3, 6, 9], mysteryCount: 16, hasBufferTray: true,
        featuredParcels: ['p09', 'p10', 'p11', 'p16', 'p06', 'p05', 'p02', 'p07', 'p14', 'p15'],
    },
    {
        level: 38, chapter: 4, title: '迷雾全盲区', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 14, totalGroups: 35, timeLimitSec: 225,
        lockThresholds: [3, 6, 9], mysteryCount: 20, hasBufferTray: true,
    },
    {
        level: 39, chapter: 4, title: '深夜加班理货', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 15, totalGroups: 38, timeLimitSec: 235,
        lockThresholds: [3, 6, 9, 12], mysteryCount: 18, hasBufferTray: true,
    },
    {
        level: 40, chapter: 4, title: '滞留包裹零积压', tag: 'boss',
        rows: 5, cols: 3, parcelKinds: 16, totalGroups: 40, timeLimitSec: 270,
        lockThresholds: [3, 6, 9, 12], mysteryCount: 20, hasBufferTray: true,
    },

    // =========================================================================
    // Chapter 5: 双十一终极驿站 (Levels 41 - 50)
    // =========================================================================
    {
        level: 41, chapter: 5, title: '大促开门红', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 14, totalGroups: 36, timeLimitSec: 225,
        lockThresholds: [3, 6, 9], mysteryCount: 16, hasBufferTray: true,
    },
    {
        level: 42, chapter: 5, title: '极速分拣 85s', tag: 'rush',
        rows: 4, cols: 3, parcelKinds: 9, totalGroups: 18, timeLimitSec: 92,
        lockThresholds: [2, 4], mysteryCount: 6, hasBufferTray: true,
    },
    {
        level: 43, chapter: 5, title: '书香数码潮玩展', tag: 'theme',
        rows: 5, cols: 3, parcelKinds: 10, totalGroups: 36, timeLimitSec: 225,
        lockThresholds: [3, 6, 9, 11], mysteryCount: 16, hasBufferTray: true,
        featuredParcels: ['p06', 'p11', 'p16', 'p07', 'p09', 'p10', 'p03', 'p05', 'p01', 'p15'],
    },
    {
        level: 44, chapter: 5, title: '五层满仓压境', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 15, totalGroups: 39, timeLimitSec: 255,
        lockThresholds: [3, 6, 9, 12], mysteryCount: 18, hasBufferTray: true,
    },
    {
        level: 45, chapter: 5, title: '零点秒杀潮', tag: 'boss',
        rows: 5, cols: 3, parcelKinds: 16, totalGroups: 42, timeLimitSec: 275,
        lockThresholds: [3, 6, 9, 12], mysteryCount: 20, hasBufferTray: true,
    },
    {
        level: 46, chapter: 5, title: '中场补给福利', tag: 'bonus',
        rows: 4, cols: 3, parcelKinds: 9, totalGroups: 24, timeLimitSec: 190,
        lockThresholds: [2, 4], mysteryCount: 4, hasBufferTray: true,
    },
    {
        level: 47, chapter: 5, title: '盲盒大爆发', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 15, totalGroups: 40, timeLimitSec: 240,
        lockThresholds: [3, 6, 9, 12], mysteryCount: 22, hasBufferTray: true,
    },
    {
        level: 48, chapter: 5, title: '全品类混战', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 16, totalGroups: 42, timeLimitSec: 270,
        lockThresholds: [3, 6, 9, 12], mysteryCount: 20, hasBufferTray: true,
    },
    {
        level: 49, chapter: 5, title: '终局前夜', tag: 'normal',
        rows: 5, cols: 3, parcelKinds: 16, totalGroups: 41, timeLimitSec: 275,
        lockThresholds: [3, 6, 9, 12], mysteryCount: 20, hasBufferTray: true,
    },
    {
        level: 50, chapter: 5, title: '双十一封神之战', tag: 'boss',
        rows: 5, cols: 3, parcelKinds: 16, totalGroups: 46, timeLimitSec: 290,
        lockThresholds: [3, 6, 9, 12], mysteryCount: 22, hasBufferTray: true,
    },
];

export function getChapterForLevel(level: number): ChapterDefinition {
    for (let i = 0; i < CHAPTER_LIST.length; i++) {
        const ch = CHAPTER_LIST[i];
        if (level >= ch.startLevel && level <= ch.endLevel) {
            return ch;
        }
    }
    return {
        chapter: 6,
        name: '传奇站长 · 无尽榜',
        subtitle: '无限高阶爆单循环，挑战手速与眼力极限',
        startLevel: 51,
        endLevel: 999,
        accentHex: '#B45309',
    };
}

export function getLevelTagBadge(tag: LevelTag): string {
    if (tag === 'boss') return '👑 BOSS';
    if (tag === 'rush') return '⚡ 速清';
    if (tag === 'bonus') return '🎁 福利';
    if (tag === 'theme') return '🏷 专场';
    if (tag === 'tutorial') return '✨ 新手';
    return '';
}

export function getLevelDefinition(level: number): LevelDefinition {
    const safeLevel = Math.max(1, Math.floor(level));
    if (safeLevel <= HANDCRAFTED_LEVELS.length) {
        return HANDCRAFTED_LEVELS[safeLevel - 1];
    }

    // Endless Master Mode for Level 51+ with rotating rhythms (Normal / Rush / Bonus / Boss)
    const extra = safeLevel - HANDCRAFTED_LEVELS.length;
    const cycle = extra % 5;
    if (cycle === 2) {
        return {
            level: safeLevel,
            chapter: 6,
            title: '传奇速清 #' + extra,
            tag: 'rush',
            rows: 4,
            cols: 3,
            parcelKinds: 9,
            totalGroups: 19,
            timeLimitSec: 92,
            lockThresholds: [2, 4],
            mysteryCount: 6,
            hasBufferTray: true,
        };
    }
    if (cycle === 4) {
        return {
            level: safeLevel,
            chapter: 6,
            title: '站长福利 #' + extra,
            tag: 'bonus',
            rows: 4,
            cols: 3,
            parcelKinds: 9,
            totalGroups: 24,
            timeLimitSec: 190,
            lockThresholds: [2],
            mysteryCount: 4,
            hasBufferTray: true,
        };
    }
    const isBoss = cycle === 0;
    const totalGroups = Math.min(48, 38 + Math.floor(extra / 2) + (isBoss ? 4 : 0));
    const lockCount = isBoss ? 4 : 3;
    const lockThresholds: number[] = [];
    for (let i = 0; i < lockCount; i++) {
        lockThresholds.push(3 + i * 3);
    }
    return {
        level: safeLevel,
        chapter: 6,
        title: isBoss ? '传奇爆仓王 #' + extra : '传奇理货 #' + extra,
        tag: isBoss ? 'boss' : 'normal',
        rows: 5,
        cols: 3,
        parcelKinds: isBoss ? 16 : 13 + (extra % 4),
        totalGroups: totalGroups,
        timeLimitSec: Math.min(270, 225 + Math.floor((totalGroups - 34) * 2.5)),
        lockThresholds: lockThresholds,
        mysteryCount: Math.min(24, 16 + (isBoss ? 6 : 2)),
        hasBufferTray: true,
    };
}

/**
 * Standalone Endless Wave Challenge definition (Wave 1, 2, 3...).
 * Starts approachable and escalates smoothly while rotating day/night/rain atmospheres.
 */
export function getEndlessWaveDefinition(wave: number): LevelDefinition {
    const w = Math.max(1, Math.floor(wave));
    const bgCycle = w % 3;
    const chapterForBg = bgCycle === 1 ? 1 : bgCycle === 2 ? 3 : 4; // Day -> Night -> Rain

    if (w === 1) {
        return {
            level: 1,
            chapter: chapterForBg,
            title: '无尽第 1 波',
            tag: 'normal',
            rows: 3,
            cols: 3,
            parcelKinds: 7,
            totalGroups: 12,
            timeLimitSec: GAME_CONSTANTS.ENDLESS_INITIAL_TIME_SEC,
            lockThresholds: [],
            mysteryCount: 2,
            hasBufferTray: true,
        };
    }

    const isRush = w % 4 === 3;
    const isBoss = w % 5 === 0;
    const rows = w <= 2 ? 3 : w <= 5 ? 4 : 5;
    const parcelKinds = isRush ? Math.min(10, 7 + Math.floor(w / 2)) : Math.min(16, 7 + w);
    const totalGroups = isRush
        ? Math.min(20, 12 + Math.floor(w / 2))
        : Math.min(44, 12 + w * 2 + (isBoss ? 4 : 0));

    const lockCount = w <= 2 ? 1 : w <= 5 ? 2 : isBoss ? 4 : 3;
    const lockThresholds: number[] = [];
    for (let i = 0; i < lockCount; i++) {
        lockThresholds.push(2 + i * 3);
    }

    const mysteryCount = Math.min(20, 2 + Math.floor(w * 1.4));

    return {
        level: w,
        chapter: chapterForBg,
        title: isBoss ? '无尽第 ' + w + ' 波' : isRush ? '无尽第 ' + w + ' 波' : '无尽第 ' + w + ' 波',
        tag: isBoss ? 'boss' : isRush ? 'rush' : 'normal',
        rows: rows,
        cols: 3,
        parcelKinds: parcelKinds,
        totalGroups: totalGroups,
        timeLimitSec: GAME_CONSTANTS.ENDLESS_INITIAL_TIME_SEC,
        lockThresholds: lockThresholds,
        mysteryCount: mysteryCount,
        hasBufferTray: true,
    };
}

export function getEndlessWaveBonusSec(clearedWave: number): number {
    return Math.max(45, 75 - Math.floor((clearedWave - 1) * 2.5));
}
