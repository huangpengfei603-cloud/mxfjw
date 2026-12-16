export type LeaderboardMetric = 'stars' | 'endless';

export interface RankEntry {
    id: string;
    name: string;
    title: string;
    avatarParcelId: string;
    stars: number;
    maxLevel: number;
    endlessWave: number;
    endlessScore: number;
    isPlayer: boolean;
}

export interface ComputedRankRow {
    rank: number;
    entry: RankEntry;
}

export interface PlayerRankSummary {
    rank: number;
    total: number;
    playerTitle: string;
    nextRivalName: string | null;
    gapText: string;
    rows: ComputedRankRow[];
}

const NPC_MANAGERS: RankEntry[] = [
    { id: 'npc_01', name: '传奇橘总', title: '双十一传奇站长', avatarParcelId: 'p16', stars: 146, maxLevel: 50, endlessWave: 15, endlessScore: 28600, isPlayer: false },
    { id: 'npc_02', name: '扫码闪电侠', title: '双十一传奇站长', avatarParcelId: 'p06', stars: 132, maxLevel: 48, endlessWave: 13, endlessScore: 23400, isPlayer: false },
    { id: 'npc_03', name: '打包狂魔咪咪', title: '金牌分拣师', avatarParcelId: 'p05', stars: 118, maxLevel: 44, endlessWave: 11, endlessScore: 18900, isPlayer: false },
    { id: 'npc_04', name: '冷链大闸蟹', title: '金牌分拣师', avatarParcelId: 'p04', stars: 102, maxLevel: 39, endlessWave: 10, endlessScore: 15800, isPlayer: false },
    { id: 'npc_05', name: '拆箱小能手', title: '金牌分拣师', avatarParcelId: 'p10', stars: 88, maxLevel: 35, endlessWave: 9, endlessScore: 13200, isPlayer: false },
    { id: 'npc_06', name: '顺手一消喵', title: '极速扫码手', avatarParcelId: 'p09', stars: 74, maxLevel: 30, endlessWave: 8, endlessScore: 10800, isPlayer: false },
    { id: 'npc_07', name: '阿橘大掌柜', title: '极速扫码手', avatarParcelId: 'p12', stars: 60, maxLevel: 25, endlessWave: 7, endlessScore: 8900, isPlayer: false },
    { id: 'npc_08', name: '果香快递员', title: '极速扫码手', avatarParcelId: 'p08', stars: 46, maxLevel: 20, endlessWave: 6, endlessScore: 6800, isPlayer: false },
    { id: 'npc_09', name: '花香小分拣', title: '熟练理货员', avatarParcelId: 'p14', stars: 34, maxLevel: 15, endlessWave: 5, endlessScore: 5100, isPlayer: false },
    { id: 'npc_10', name: '书虫纸箱控', title: '熟练理货员', avatarParcelId: 'p11', stars: 24, maxLevel: 11, endlessWave: 4, endlessScore: 3600, isPlayer: false },
    { id: 'npc_11', name: '露营猫猫头', title: '熟练理货员', avatarParcelId: 'p15', stars: 16, maxLevel: 8, endlessWave: 3, endlessScore: 2400, isPlayer: false },
    { id: 'npc_12', name: '热心气泡袋', title: '见习小橘猫', avatarParcelId: 'p02', stars: 10, maxLevel: 5, endlessWave: 2, endlessScore: 1500, isPlayer: false },
    { id: 'npc_13', name: '慢吞吞邮差', title: '见习小橘猫', avatarParcelId: 'p03', stars: 5, maxLevel: 3, endlessWave: 1, endlessScore: 750, isPlayer: false },
    { id: 'npc_14', name: '刚上岗橘仔', title: '见习小橘猫', avatarParcelId: 'p01', stars: 2, maxLevel: 2, endlessWave: 1, endlessScore: 420, isPlayer: false },
];

export function getSegmentTierLevel(totalStars: number, endlessWave: number): number {
    if (totalStars >= 120 || endlessWave >= 12) return 5;
    if (totalStars >= 80 || endlessWave >= 9) return 4;
    if (totalStars >= 45 || endlessWave >= 6) return 3;
    if (totalStars >= 15 || endlessWave >= 3) return 2;
    return 1;
}

export function getPlayerSegmentTitle(totalStars: number, endlessWave: number): string {
    const tier = getSegmentTierLevel(totalStars, endlessWave);
    if (tier === 5) return '双十一传奇站长';
    if (tier === 4) return '金牌分拣师';
    if (tier === 3) return '极速扫码手';
    if (tier === 2) return '熟练理货员';
    return '见习小橘猫';
}

export function buildLocalLeaderboard(
    metric: LeaderboardMetric,
    playerStats: {
        totalStars: number;
        currentLevel: number;
        endlessBestWave: number;
        endlessBestScore: number;
    }
): PlayerRankSummary {
    const playerTitle = getPlayerSegmentTitle(playerStats.totalStars, playerStats.endlessBestWave);
    const playerEntry: RankEntry = {
        id: 'player_me',
        name: '我（本店长）',
        title: playerTitle,
        avatarParcelId: 'p01',
        stars: playerStats.totalStars,
        maxLevel: playerStats.currentLevel,
        endlessWave: playerStats.endlessBestWave,
        endlessScore: playerStats.endlessBestScore,
        isPlayer: true,
    };

    const all: RankEntry[] = NPC_MANAGERS.slice();
    all.push(playerEntry);

    all.sort(function (a, b) {
        if (metric === 'stars') {
            if (b.stars !== a.stars) return b.stars - a.stars;
            if (b.maxLevel !== a.maxLevel) return b.maxLevel - a.maxLevel;
            return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
        }
        if (b.endlessWave !== a.endlessWave) return b.endlessWave - a.endlessWave;
        if (b.endlessScore !== a.endlessScore) return b.endlessScore - a.endlessScore;
        return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
    });

    const rows: ComputedRankRow[] = [];
    let playerRank = all.length;
    for (let i = 0; i < all.length; i++) {
        rows.push({ rank: i + 1, entry: all[i] });
        if (all[i].isPlayer) {
            playerRank = i + 1;
        }
    }

    let nextRivalName: string | null = null;
    let gapText = '已登顶喵星分拣屋榜首！';
    if (playerRank > 1) {
        const rival = rows[playerRank - 2].entry;
        nextRivalName = rival.name;
        if (metric === 'stars') {
            const diff = Math.max(1, rival.stars - playerEntry.stars + 1);
            gapText = '再拿 ' + diff + ' 星即可超越「' + rival.name + '」';
        } else {
            if (rival.endlessWave > playerEntry.endlessWave) {
                const wDiff = rival.endlessWave - playerEntry.endlessWave;
                gapText = '无尽多清 ' + wDiff + ' 波即可追上「' + rival.name + '」';
            } else {
                const sDiff = Math.max(100, rival.endlessScore - playerEntry.endlessScore + 1);
                gapText = '再多拿 ' + sDiff + ' 分即可超越「' + rival.name + '」';
            }
        }
    }

    return {
        rank: playerRank,
        total: rows.length,
        playerTitle: playerTitle,
        nextRivalName: nextRivalName,
        gapText: gapText,
        rows: rows,
    };
}
