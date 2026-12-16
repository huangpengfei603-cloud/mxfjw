import { buildLocalLeaderboard, getPlayerSegmentTitle } from '../assets/scripts/config/LeaderboardConfig';
import { CHAPTER_LIST, GAME_CONSTANTS, getLevelDefinition, HANDCRAFTED_LEVELS } from '../assets/scripts/config/LevelConfig';
import { PARCEL_LIST } from '../assets/scripts/config/ParcelConfig';
import { BoardEngine } from '../assets/scripts/core/BoardEngine';
import { LevelGenerator } from '../assets/scripts/core/LevelGenerator';
import { BoardState } from '../assets/scripts/core/Types';

let passed = 0;
let failed = 0;

function assert(cond: boolean, msg: string): void {
    if (cond) {
        passed++;
    } else {
        failed++;
        throw new Error('ASSERTION FAILED: ' + msg);
    }
}

function countAllByType(state: BoardState): { [id: string]: number } {
    const counts: { [id: string]: number } = {};
    let total = 0;
    for (let i = 0; i < state.slots.length; i++) {
        const s = state.slots[i];
        for (let j = 0; j < s.front.length; j++) {
            const p = s.front[j];
            if (p) {
                counts[p.typeId] = (counts[p.typeId] || 0) + 1;
                total++;
            }
        }
        for (let l = 0; l < s.backLayers.length; l++) {
            for (let k = 0; k < s.backLayers[l].length; k++) {
                const p = s.backLayers[l][k];
                counts[p.typeId] = (counts[p.typeId] || 0) + 1;
                total++;
            }
        }
    }
    for (let b = 0; b < state.buffers.length; b++) {
        const p = state.buffers[b].item;
        if (p) {
            counts[p.typeId] = (counts[p.typeId] || 0) + 1;
            total++;
        }
    }
    assert(total === state.remainingParcels, 'remainingParcels matches actual item count (' + total + ' vs ' + state.remainingParcels + ')');
    return counts;
}

function testLevels1To60(): void {
    assert(PARCEL_LIST.length === 16, '16 distinct parcels defined');
    assert(CHAPTER_LIST.length === 5, '5 themed chapters defined');
    assert(HANDCRAFTED_LEVELS.length === 50, '50 handcrafted levels defined');
    for (let lv = 1; lv <= 60; lv++) {
        const gen = LevelGenerator.generate(lv);
        const def = getLevelDefinition(lv);
        assert(gen.state.level === lv, 'Level ' + lv + ' number matches');
        assert(gen.state.slots.length === def.rows * def.cols, 'Level ' + lv + ' slot count matches');
        const counts = countAllByType(gen.state);
        const keys = Object.keys(counts);
        for (let i = 0; i < keys.length; i++) {
            assert(counts[keys[i]] % 3 === 0, 'Level ' + lv + ' parcel ' + keys[i] + ' is multiple of 3');
            if (def.featuredParcels && def.featuredParcels.length > 0) {
                assert(def.featuredParcels.indexOf(keys[i]) !== -1, 'Level ' + lv + ' themed parcel ' + keys[i] + ' in featured list');
            }
        }
        // Check no instant 3-match in any shelf front row
        for (let i = 0; i < gen.state.slots.length; i++) {
            const f = gen.state.slots[i].front;
            const instant = f[0] && f[1] && f[2] && f[0].typeId === f[1].typeId && f[1].typeId === f[2].typeId;
            assert(!instant, 'Level ' + lv + ' slot ' + i + ' has no accidental initial 3-match');
        }
        assert(gen.verified, 'Level ' + lv + ' (' + def.title + ') passed pure-skill solvability verifier');
    }
}

function testMoveMatchReplenishAndUndo(): void {
    const gen = LevelGenerator.generate(1);
    const engine = new BoardEngine(gen.state);

    // Tutorial Level 1: slot 0 has [p01, p01, null], slot 1 has [p01, p02, null]
    const hint = engine.findHintMove();
    assert(hint !== null, 'Level 1 has an immediate hint move');
    const res = engine.moveParcel(
        { kind: 'shelf', slotIndex: 1, cellIndex: 0 },
        { kind: 'shelf', slotIndex: 0 }
    );
    assert(res.ok, 'First match move succeeded');
    const hasMatch = res.events.some(function (e) { return e.type === 'match'; });
    const hasReplenish = res.events.some(function (e) { return e.type === 'replenish'; });
    assert(hasMatch, '3 identical parcels triggered match');
    assert(hasReplenish, 'Cleared slot 0 triggered back-layer replenish');
    assert(engine.getState().remainingParcels === 15, 'Remaining parcels dropped from 18 to 15');
    assert(engine.getState().score === GAME_CONSTANTS.BASE_MATCH_SCORE, 'Score gained 100 on combo 1');

    // Undo should restore exact state
    assert(engine.canUndo(), 'Undo available after move');
    const undoRes = engine.undo();
    assert(undoRes.ok, 'Undo succeeded');
    assert(engine.getState().remainingParcels === 18, 'Undo restored remainingParcels to 18');
    assert(engine.getState().score === 0, 'Undo restored score to 0');
}

function testLockedShelfAndMysteryReveal(): void {
    const customBoard: BoardState = {
        level: 4,
        rows: 1,
        cols: 3,
        slots: [
            {
                slotIndex: 0,
                front: [
                    { uid: 1, typeId: 'p01', isMystery: false },
                    { uid: 2, typeId: 'p01', isMystery: false },
                    null,
                ],
                backLayers: [],
                lockRemaining: 0,
            },
            {
                slotIndex: 1,
                front: [
                    { uid: 3, typeId: 'p01', isMystery: false },
                    { uid: 4, typeId: 'p02', isMystery: true },
                    null,
                ],
                backLayers: [],
                lockRemaining: 0,
            },
            {
                slotIndex: 2,
                front: [
                    { uid: 5, typeId: 'p02', isMystery: false },
                    { uid: 6, typeId: 'p02', isMystery: false },
                    null,
                ],
                backLayers: [],
                lockRemaining: 1,
            },
        ],
        buffers: [
            { index: 0, unlocked: true, item: null },
            { index: 1, unlocked: false, item: null },
        ],
        score: 0,
        combo: 0,
        totalMatches: 0,
        remainingParcels: 6,
    };

    const engine = new BoardEngine(customBoard);

    // Cannot move mystery parcel directly
    const badMove1 = engine.moveParcel({ kind: 'shelf', slotIndex: 1, cellIndex: 1 }, { kind: 'buffer', slotIndex: 0 });
    assert(!badMove1.ok && badMove1.reason === 'source_is_mystery', 'Mystery parcel blocked from moving');

    // Cannot move into locked shelf
    const badMove2 = engine.moveParcel({ kind: 'shelf', slotIndex: 1, cellIndex: 0 }, { kind: 'shelf', slotIndex: 2 });
    assert(!badMove2.ok && badMove2.reason === 'target_locked', 'Locked shelf rejects placement');

    // Cannot move into locked buffer 1
    const badMove3 = engine.moveParcel({ kind: 'shelf', slotIndex: 1, cellIndex: 0 }, { kind: 'buffer', slotIndex: 1 });
    assert(!badMove3.ok && badMove3.reason === 'buffer_locked', 'Locked buffer rejects placement');

    // Unlock buffer 1
    const bufUnlock = engine.unlockBuffer(1);
    assert(bufUnlock.ok && engine.getState().buffers[1].unlocked, 'Buffer 1 unlocked cleanly');

    // Move p01 from slot 1 to slot 0 -> triggers match, reveals mystery p02 in slot 1, unlocks shelf 2!
    const matchRes = engine.moveParcel({ kind: 'shelf', slotIndex: 1, cellIndex: 0 }, { kind: 'shelf', slotIndex: 0 });
    assert(matchRes.ok, 'Match move succeeded');
    assert(engine.getState().slots[2].lockRemaining === 0, 'Shelf 2 unlocked after 1 match');
    assert(!engine.getState().slots[1].front[1]!.isMystery, 'Mystery parcel in slot 1 revealed');

    // Move revealed p02 from slot 1 into newly unlocked slot 2 -> Victory!
    const winRes = engine.moveParcel({ kind: 'shelf', slotIndex: 1, cellIndex: 1 }, { kind: 'shelf', slotIndex: 2 });
    assert(winRes.ok && engine.isVictory(), 'Final match leads to victory');
    assert(winRes.events.some(function (e) { return e.type === 'victory'; }), 'Victory event emitted');
}

function testDeadlockShuffleAutoPackAndRevive(): void {
    const fullBoard: BoardState = {
        level: 5,
        rows: 1,
        cols: 2,
        slots: [
            {
                slotIndex: 0,
                front: [
                    { uid: 1, typeId: 'p01', isMystery: false },
                    { uid: 2, typeId: 'p02', isMystery: false },
                    { uid: 3, typeId: 'p01', isMystery: false },
                ],
                backLayers: [],
                lockRemaining: 0,
            },
            {
                slotIndex: 1,
                front: [
                    { uid: 4, typeId: 'p02', isMystery: false },
                    { uid: 5, typeId: 'p01', isMystery: false },
                    { uid: 6, typeId: 'p02', isMystery: false },
                ],
                backLayers: [],
                lockRemaining: 0,
            },
        ],
        buffers: [{ index: 0, unlocked: false, item: null }],
        score: 0,
        combo: 0,
        totalMatches: 0,
        remainingParcels: 6,
    };

    const engine = new BoardEngine(fullBoard);
    assert(engine.isDeadlocked(), 'Full board with no empty buffer detected as deadlocked');

    // Shuffle preserves all 6 items cleanly
    const shuf = engine.shuffle(12345);
    assert(shuf.ok, 'Shuffle succeeded');
    const countsAfterShuffle = countAllByType(engine.getState());
    assert(countsAfterShuffle['p01'] === 3 && countsAfterShuffle['p02'] === 3, 'Shuffle preserved parcel counts');

    // AutoPack removes 1 triplet and breaks deadlock
    const pack = engine.autoPack();
    assert(pack.ok, 'AutoPack succeeded');
    assert(engine.getState().remainingParcels === 3, 'AutoPack cleared 3 parcels');
    assert(!engine.isDeadlocked(), 'Board is no longer deadlocked after AutoPack');

    // ReviveClearBoard finishes remaining
    const rev = engine.reviveClearBoard(2);
    assert(rev.ok && engine.isVictory(), 'ReviveClearBoard cleared remaining group to victory');
}

function testStarCalculation(): void {
    assert(BoardEngine.calculateStars(40, 100) === 3, '40% remaining = 3 stars');
    assert(BoardEngine.calculateStars(22, 100) === 2, '22% remaining = 2 stars');
    assert(BoardEngine.calculateStars(10, 100) === 1, '10% remaining = 1 star');
}

function testEndlessWaves1To15(): void {
    for (let wave = 1; wave <= 15; wave++) {
        const gen = LevelGenerator.generateEndlessWave(wave, 50000 + wave * 313);
        assert(gen.state.level === wave, 'Endless wave ' + wave + ' number matches');
        const counts = countAllByType(gen.state);
        const keys = Object.keys(counts);
        for (let i = 0; i < keys.length; i++) {
            assert(counts[keys[i]] % 3 === 0, 'Endless wave ' + wave + ' parcel ' + keys[i] + ' is multiple of 3');
        }
        assert(gen.verified, 'Endless wave ' + wave + ' passed pure-skill solvability verifier');
    }
}

function testLeaderboardRanking(): void {
    const low = buildLocalLeaderboard('stars', { totalStars: 0, currentLevel: 1, endlessBestWave: 0, endlessBestScore: 0 });
    assert(low.rank === low.total, '0-star player sits at bottom of stars board');
    assert(low.nextRivalName !== null, 'Bottom player has a next rival to chase');

    const top = buildLocalLeaderboard('stars', { totalStars: 150, currentLevel: 50, endlessBestWave: 20, endlessBestScore: 40000 });
    assert(top.rank === 1, '150-star player tops the stars leaderboard');
    assert(top.playerTitle === '双十一传奇站长', '150-star player earns top title');

    const midEndless = buildLocalLeaderboard('endless', { totalStars: 20, currentLevel: 10, endlessBestWave: 8, endlessBestScore: 11000 });
    assert(midEndless.rank >= 1 && midEndless.rank < midEndless.total, 'Endless wave 8 ranks cleanly among rivals');
    assert(getPlayerSegmentTitle(50, 2) === '极速扫码手', '50 stars grants 极速扫码手 title');
}

export function runAllTests(): void {
    testLevels1To60();
    testEndlessWaves1To15();
    testLeaderboardRanking();
    testMoveMatchReplenishAndUndo();
    testLockedShelfAndMysteryReveal();
    testDeadlockShuffleAutoPackAndRevive();
    testStarCalculation();
    console.log('ALL CORE TESTS PASSED! Assertions:', passed, 'Failed:', failed);
}

runAllTests();
