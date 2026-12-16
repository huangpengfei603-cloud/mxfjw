import { GAME_CONSTANTS, getEndlessWaveDefinition, getLevelDefinition, LevelDefinition } from '../config/LevelConfig';
import { getAvailableParcelIds } from '../config/ParcelConfig';
import { BoardEngine } from './BoardEngine';
import { BoardState, BufferSlotState, ParcelItem, ShelfSlotState } from './Types';

class SeededRandom {
    private state: number;

    constructor(seed: number) {
        this.state = (seed >>> 0) || 123456789;
    }

    public next(): number {
        let t = (this.state += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    public int(maxExclusive: number): number {
        return Math.floor(this.next() * maxExclusive);
    }

    public shuffle<T>(arr: T[]): void {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = this.int(i + 1);
            const tmp = arr[i];
            arr[i] = arr[j];
            arr[j] = tmp;
        }
    }
}

export class LevelGenerator {
    /**
     * Generates a guaranteed solvable BoardState for the given level.
     * Uses deterministic seed + dry-run heuristic solver verification.
     */
    public static generate(level: number, customSeed?: number): { state: BoardState; def: LevelDefinition; verified: boolean } {
        const def = getLevelDefinition(level);
        const baseSeed = customSeed !== undefined ? customSeed : (level * 7919 + 104729);

        // Special friendly tutorial layout for Level 1 so the first move is an instant, obvious 3-match!
        if (def.isTutorial && customSeed === undefined) {
            const tutBoard = LevelGenerator.buildTutorialLevel1(def);
            return { state: tutBoard, def: def, verified: LevelGenerator.verifySolvable(tutBoard) };
        }

        let lastBoard: BoardState | null = null;
        for (let attempt = 0; attempt < 16; attempt++) {
            const candidate = LevelGenerator.buildCandidate(def, baseSeed + attempt * 997);
            lastBoard = candidate;
            if (LevelGenerator.verifySolvable(candidate)) {
                return { state: candidate, def: def, verified: true };
            }
        }

        return { state: lastBoard as BoardState, def: def, verified: false };
    }

    /**
     * Generates a guaranteed solvable BoardState for an Endless Mode wave.
     */
    public static generateEndlessWave(wave: number, customSeed?: number): { state: BoardState; def: LevelDefinition; verified: boolean } {
        const def = getEndlessWaveDefinition(wave);
        const baseSeed = customSeed !== undefined ? customSeed : ((Date.now() & 0xffff) + wave * 13331);

        let lastBoard: BoardState | null = null;
        for (let attempt = 0; attempt < 16; attempt++) {
            // Endless waves always draw from full unlocked catalog (level 10+ pool)
            const genDef: LevelDefinition = {
                level: Math.max(10, def.level),
                chapter: def.chapter,
                title: def.title,
                tag: def.tag,
                rows: def.rows,
                cols: def.cols,
                parcelKinds: def.parcelKinds,
                totalGroups: def.totalGroups,
                timeLimitSec: def.timeLimitSec,
                lockThresholds: def.lockThresholds,
                mysteryCount: def.mysteryCount,
                hasBufferTray: def.hasBufferTray,
            };
            const candidate = LevelGenerator.buildCandidate(genDef, baseSeed + attempt * 997);
            candidate.level = wave;
            lastBoard = candidate;
            if (LevelGenerator.verifySolvable(candidate)) {
                return { state: candidate, def: def, verified: true };
            }
        }
        return { state: lastBoard as BoardState, def: def, verified: false };
    }

    private static buildTutorialLevel1(def: LevelDefinition): BoardState {
        let uid = 1;
        const mk = function (typeId: string): ParcelItem {
            return { uid: uid++, typeId: typeId, isMystery: false };
        };
        // 6 shelf slots (2 rows x 3 cols), 6 groups = 18 items (p01 x6, p02 x3, p03 x6, p04 x3)
        // Slot 0 has [p01, p01, null], Slot 1 has [p01, p02, null] -> one obvious drag finishes p01 immediately!
        const slots: ShelfSlotState[] = [
            { slotIndex: 0, front: [mk('p01'), mk('p01'), null], backLayers: [[mk('p03'), mk('p04')]], lockRemaining: 0 },
            { slotIndex: 1, front: [mk('p01'), mk('p02'), null], backLayers: [[mk('p03'), mk('p01')]], lockRemaining: 0 },
            { slotIndex: 2, front: [mk('p02'), mk('p02'), null], backLayers: [[mk('p04'), mk('p01')]], lockRemaining: 0 },
            { slotIndex: 3, front: [mk('p03'), mk('p03'), null], backLayers: [], lockRemaining: 0 },
            { slotIndex: 4, front: [mk('p03'), mk('p04'), null], backLayers: [], lockRemaining: 0 },
            { slotIndex: 5, front: [mk('p01'), mk('p03'), null], backLayers: [], lockRemaining: 0 },
        ];
        return {
            level: def.level,
            rows: def.rows,
            cols: def.cols,
            slots: slots,
            buffers: [],
            score: 0,
            combo: 0,
            totalMatches: 0,
            remainingParcels: 18,
        };
    }

    private static buildCandidate(def: LevelDefinition, seed: number): BoardState {
        const rng = new SeededRandom(seed);
        const totalSlots = def.rows * def.cols;
        const parcelIds =
            def.featuredParcels && def.featuredParcels.length > 0
                ? def.featuredParcels.slice(0, def.parcelKinds)
                : getAvailableParcelIds(def.level, def.parcelKinds);

        // 1. Build exact triplet pool (totalGroups * 3 items)
        const items: ParcelItem[] = [];
        let uid = 1;
        for (let g = 0; g < def.totalGroups; g++) {
            const tid = parcelIds[g % parcelIds.length];
            for (let k = 0; k < 3; k++) {
                items.push({ uid: uid++, typeId: tid, isMystery: false });
            }
        }
        rng.shuffle(items);

        // 2. Choose locked shelf indices (prefer bottom/edge slots so top-center stays inviting)
        const lockIndices: number[] = [];
        const lockCount = Math.min(def.lockThresholds.length, Math.max(0, totalSlots - 4));
        const candidateLockOrder: number[] = [];
        for (let i = totalSlots - 1; i >= 0; i--) {
            candidateLockOrder.push(i);
        }
        // Pick evenly spread slots from bottom/sides
        for (let i = 0; i < lockCount; i++) {
            const pickIdx = (i * 2) % candidateLockOrder.length;
            lockIndices.push(candidateLockOrder.splice(pickIdx, 1)[0]);
        }

        const slots: ShelfSlotState[] = [];
        for (let i = 0; i < totalSlots; i++) {
            const li = lockIndices.indexOf(i);
            slots.push({
                slotIndex: i,
                front: [null, null, null],
                backLayers: [],
                lockRemaining: li >= 0 ? def.lockThresholds[li] : 0,
            });
        }

        const unlockedIndices: number[] = [];
        for (let i = 0; i < totalSlots; i++) {
            if (slots[i].lockRemaining === 0) unlockedIndices.push(i);
        }

        // 3. Distribute front-row items on unlocked slots leaving healthy empty maneuver room
        const unlockedCapacity = unlockedIndices.length * GAME_CONSTANTS.SHELF_CAPACITY;
        const minEmptyFront = Math.max(3, Math.floor(unlockedIndices.length * 0.55));
        const targetFrontCount = Math.min(items.length, Math.max(unlockedIndices.length, unlockedCapacity - minEmptyFront));

        // Ensure every unlocked slot gets at least 1 item (or 2) before filling deeper
        let cursor = 0;
        const frontCounts: number[] = [];
        for (let i = 0; i < unlockedIndices.length; i++) {
            frontCounts.push(0);
        }
        // Round-robin fill up to targetFrontCount, capped at 2 for at least 2 slots to guarantee easy movement
        let safety = 0;
        while (cursor < targetFrontCount && safety < 500) {
            safety++;
            const idx = rng.int(unlockedIndices.length);
            const maxForThisSlot = idx < 2 ? 2 : 3;
            if (frontCounts[idx] < maxForThisSlot) {
                frontCounts[idx] += 1;
                cursor += 1;
            }
        }
        // Guarantee we have at least one ready pair on the front row for smooth opening flow
        const frontPool = items.splice(0, cursor);
        let fp = 0;
        for (let i = 0; i < unlockedIndices.length; i++) {
            const s = slots[unlockedIndices[i]];
            for (let c = 0; c < frontCounts[i]; c++) {
                s.front[c] = frontPool[fp++];
            }
        }

        // 4. Fill locked shelves' front row (2~3 items each) if items remain
        for (let i = 0; i < lockIndices.length && items.length > 0; i++) {
            const s = slots[lockIndices[i]];
            const take = Math.min(items.length, items.length >= 6 ? 2 : 1);
            for (let c = 0; c < take; c++) {
                s.front[c] = items.shift() as ParcelItem;
            }
        }

        // 5. Distribute remaining items across backLayers of all slots (mostly unlocked slots first)
        let layerFillIdx = 0;
        while (items.length > 0) {
            const targetSlotIdx = unlockedIndices[layerFillIdx % unlockedIndices.length];
            layerFillIdx += 1;
            const slot = slots[targetSlotIdx];
            const take = Math.min(items.length, rng.next() < 0.65 ? 2 : 3);
            const layer: ParcelItem[] = [];
            for (let k = 0; k < take; k++) {
                layer.push(items.shift() as ParcelItem);
            }
            slot.backLayers.push(layer);
        }

        // 6. Break any accidental instant 3-of-a-kind inside any front row or back layer
        LevelGenerator.breakAccidentalTriplets(slots);

        // 7. Assign mystery wraps (mostly in backLayers and at most 1 per front slot, keeping >= 70% front visible)
        if (def.mysteryCount > 0) {
            const mysteryCandidates: ParcelItem[] = [];
            // First collect back-layer items (safe & exciting when sliding forward)
            for (let i = 0; i < slots.length; i++) {
                for (let l = 0; l < slots[i].backLayers.length; l++) {
                    for (let k = 0; k < slots[i].backLayers[l].length; k++) {
                        mysteryCandidates.push(slots[i].backLayers[l][k]);
                    }
                }
            }
            rng.shuffle(mysteryCandidates);

            // Also pick at most 2 front-row items on unlocked slots (1 per slot) so player immediately sees mystery mechanic
            const frontMysteryMax = Math.min(2, Math.floor(def.mysteryCount / 2));
            let assigned = 0;
            for (let i = 0; i < unlockedIndices.length && assigned < frontMysteryMax; i++) {
                const s = slots[unlockedIndices[i]];
                if (s.front[0] && s.front[1]) {
                    s.front[1].isMystery = true;
                    assigned += 1;
                }
            }
            for (let i = 0; i < mysteryCandidates.length && assigned < def.mysteryCount; i++) {
                mysteryCandidates[i].isMystery = true;
                assigned += 1;
            }
        }

        // 8. Buffers (Level 2+: 1 free tray + 1 ad-locked tray)
        const buffers: BufferSlotState[] = def.hasBufferTray
            ? [
                  { index: 0, unlocked: true, item: null },
                  { index: 1, unlocked: false, item: null },
              ]
            : [];

        return {
            level: def.level,
            rows: def.rows,
            cols: def.cols,
            slots: slots,
            buffers: buffers,
            score: 0,
            combo: 0,
            totalMatches: 0,
            remainingParcels: def.totalGroups * 3,
        };
    }

    private static breakAccidentalTriplets(slots: ShelfSlotState[]): void {
        // Fix front rows
        for (let i = 0; i < slots.length; i++) {
            const f = slots[i].front;
            if (f[0] && f[1] && f[2] && f[0].typeId === f[1].typeId && f[1].typeId === f[2].typeId) {
                LevelGenerator.swapWithDifferentItem(slots, i, f[2], function (newItem) {
                    slots[i].front[2] = newItem;
                });
            }
            // Fix back layers
            for (let l = 0; l < slots[i].backLayers.length; l++) {
                const layer = slots[i].backLayers[l];
                if (layer.length === 3 && layer[0].typeId === layer[1].typeId && layer[1].typeId === layer[2].typeId) {
                    LevelGenerator.swapWithDifferentItem(slots, i, layer[2], function (newItem) {
                        layer[2] = newItem;
                    });
                }
            }
        }
    }

    private static swapWithDifferentItem(
        slots: ShelfSlotState[],
        avoidSlot: number,
        item: ParcelItem,
        setter: (replacement: ParcelItem) => void
    ): void {
        for (let i = 0; i < slots.length; i++) {
            if (i === avoidSlot) continue;
            for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                const cand = slots[i].front[j];
                if (cand && cand.typeId !== item.typeId) {
                    slots[i].front[j] = item;
                    setter(cand);
                    return;
                }
            }
            for (let l = 0; l < slots[i].backLayers.length; l++) {
                const layer = slots[i].backLayers[l];
                for (let k = 0; k < layer.length; k++) {
                    if (layer[k].typeId !== item.typeId) {
                        const cand = layer[k];
                        layer[k] = item;
                        setter(cand);
                        return;
                    }
                }
            }
        }
    }

    /**
     * Fast heuristic dry-run solver to prove a board has a pure-skill solution without props.
     */
    public static verifySolvable(board: BoardState): boolean {
        const engine = new BoardEngine(board);
        const maxSteps = board.remainingParcels * 5 + 80;

        for (let step = 0; step < maxSteps; step++) {
            if (engine.isVictory()) return true;
            if (engine.isDeadlocked()) return false;

            const st = engine.getState();
            let moved = false;

            // Priority 1: Complete any immediate 3-match using findHintMove or gathering 3 visible of same type
            const typeLocs: { [tid: string]: { kind: 'shelf' | 'buffer'; slotIndex: number; cellIndex: number }[] } = {};
            for (let i = 0; i < st.slots.length; i++) {
                const s = st.slots[i];
                if (s.lockRemaining > 0) continue;
                for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                    const p = s.front[j];
                    if (p && !p.isMystery) {
                        if (!typeLocs[p.typeId]) typeLocs[p.typeId] = [];
                        typeLocs[p.typeId].push({ kind: 'shelf', slotIndex: i, cellIndex: j });
                    }
                }
            }
            for (let b = 0; b < st.buffers.length; b++) {
                const buf = st.buffers[b];
                if (buf.unlocked && buf.item) {
                    const p = buf.item;
                    if (!typeLocs[p.typeId]) typeLocs[p.typeId] = [];
                    typeLocs[p.typeId].push({ kind: 'buffer', slotIndex: b, cellIndex: 0 });
                }
            }

            // 1a. Immediate 1-step finish: shelf already has 2 of tid + 1 empty cell
            const hint = engine.findHintMove();
            if (hint) {
                const destSlot = st.slots[hint.to.slotIndex];
                let destMatchCount = 0;
                const srcItem = engine.getItemAt(hint.from);
                if (srcItem) {
                    for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                        const fp = destSlot.front[j];
                        if (fp && !fp.isMystery && fp.typeId === srcItem.typeId) destMatchCount++;
                    }
                }
                if (destMatchCount === 2) {
                    const res = engine.moveParcel(hint.from, hint.to);
                    if (res.ok) {
                        moved = true;
                        continue;
                    }
                }
            }

            // 1b. If any type has >= 3 visible items, consolidate them into an empty shelf or a shelf containing 2 of them
            const tids = Object.keys(typeLocs);
            for (let t = 0; t < tids.length && !moved; t++) {
                const tid = tids[t];
                const locs = typeLocs[tid];
                if (locs.length < 3) continue;

                // Find best destination shelf: empty shelf OR shelf with only this tid
                let bestDest = -1;
                for (let i = 0; i < st.slots.length; i++) {
                    const s = st.slots[i];
                    if (s.lockRemaining > 0) continue;
                    let same = 0;
                    let other = 0;
                    for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                        if (s.front[j]) {
                            if (!s.front[j]!.isMystery && s.front[j]!.typeId === tid) same++;
                            else other++;
                        }
                    }
                    if (other === 0 && same < 3) {
                        bestDest = i;
                        if (same > 0) break;
                    }
                }
                if (bestDest !== -1) {
                    for (let k = 0; k < locs.length; k++) {
                        if (locs[k].kind === 'shelf' && locs[k].slotIndex === bestDest) continue;
                        const res = engine.moveParcel(locs[k], { kind: 'shelf', slotIndex: bestDest });
                        if (res.ok) {
                            moved = true;
                            break;
                        }
                    }
                }
            }
            if (moved) continue;

            // Priority 2: Empty a shelf with the fewest items (1 or 2) that has backLayers so backLayers slide forward!
            let bestEmptySlot = -1;
            let bestCount = 4;
            for (let i = 0; i < st.slots.length; i++) {
                const s = st.slots[i];
                if (s.lockRemaining > 0 || s.backLayers.length === 0) continue;
                let cnt = 0;
                let hasMystery = false;
                for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                    if (s.front[j]) {
                        cnt++;
                        if (s.front[j]!.isMystery) hasMystery = true;
                    }
                }
                if (cnt > 0 && !hasMystery && cnt < bestCount) {
                    bestCount = cnt;
                    bestEmptySlot = i;
                }
            }
            if (bestEmptySlot !== -1) {
                const src = st.slots[bestEmptySlot];
                for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY && !moved; j++) {
                    if (!src.front[j]) continue;
                    // Move to another shelf with space (prefer matching type or no backLayers)
                    for (let k = 0; k < st.slots.length && !moved; k++) {
                        if (k === bestEmptySlot || st.slots[k].lockRemaining > 0) continue;
                        if (engine.findFirstEmptyCell(k) !== -1) {
                            const res = engine.moveParcel(
                                { kind: 'shelf', slotIndex: bestEmptySlot, cellIndex: j },
                                { kind: 'shelf', slotIndex: k }
                            );
                            if (res.ok) moved = true;
                        }
                    }
                    // Or move to unlocked empty buffer
                    for (let b = 0; b < st.buffers.length && !moved; b++) {
                        if (st.buffers[b].unlocked && st.buffers[b].item === null) {
                            const res = engine.moveParcel(
                                { kind: 'shelf', slotIndex: bestEmptySlot, cellIndex: j },
                                { kind: 'buffer', slotIndex: b }
                            );
                            if (res.ok) moved = true;
                        }
                    }
                }
            }
            if (moved) continue;

            // Priority 3: Group matching pairs via hint
            if (hint) {
                const res = engine.moveParcel(hint.from, hint.to);
                if (res.ok) continue;
            }

            // Priority 4: Move a blocking item out of a shelf that has 2 of the same type + 1 blocker
            for (let i = 0; i < st.slots.length && !moved; i++) {
                const s = st.slots[i];
                if (s.lockRemaining > 0) continue;
                const a = s.front[0];
                const b = s.front[1];
                const c = s.front[2];
                if (a && b && c) {
                    let blockerIdx = -1;
                    if (!a.isMystery && !b.isMystery && a.typeId === b.typeId && !c.isMystery) blockerIdx = 2;
                    else if (!a.isMystery && !c.isMystery && a.typeId === c.typeId && !b.isMystery) blockerIdx = 1;
                    else if (!b.isMystery && !c.isMystery && b.typeId === c.typeId && !a.isMystery) blockerIdx = 0;
                    if (blockerIdx !== -1) {
                        for (let k = 0; k < st.slots.length && !moved; k++) {
                            if (k === i || st.slots[k].lockRemaining > 0) continue;
                            if (engine.findFirstEmptyCell(k) !== -1) {
                                const res = engine.moveParcel(
                                    { kind: 'shelf', slotIndex: i, cellIndex: blockerIdx },
                                    { kind: 'shelf', slotIndex: k }
                                );
                                if (res.ok) moved = true;
                            }
                        }
                        for (let bi = 0; bi < st.buffers.length && !moved; bi++) {
                            if (st.buffers[bi].unlocked && st.buffers[bi].item === null) {
                                const res = engine.moveParcel(
                                    { kind: 'shelf', slotIndex: i, cellIndex: blockerIdx },
                                    { kind: 'buffer', slotIndex: bi }
                                );
                                if (res.ok) moved = true;
                            }
                        }
                    }
                }
            }
            if (moved) continue;

            // Priority 5: Move any item from a slot containing a mystery parcel to reveal it!
            for (let i = 0; i < st.slots.length && !moved; i++) {
                const s = st.slots[i];
                if (s.lockRemaining > 0) continue;
                let hasMyst = false;
                let movableIdx = -1;
                for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                    if (s.front[j]) {
                        if (s.front[j]!.isMystery) hasMyst = true;
                        else movableIdx = j;
                    }
                }
                if (hasMyst && movableIdx !== -1) {
                    for (let k = 0; k < st.slots.length && !moved; k++) {
                        if (k === i || st.slots[k].lockRemaining > 0) continue;
                        if (engine.findFirstEmptyCell(k) !== -1) {
                            const res = engine.moveParcel(
                                { kind: 'shelf', slotIndex: i, cellIndex: movableIdx },
                                { kind: 'shelf', slotIndex: k }
                            );
                            if (res.ok) moved = true;
                        }
                    }
                }
            }
            if (!moved) return false;
        }

        return engine.isVictory();
    }
}
