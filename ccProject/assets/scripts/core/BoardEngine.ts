import { GAME_CONSTANTS } from '../config/LevelConfig';
import {
    ActionResult,
    BoardSnapshot,
    BoardState,
    BufferSlotState,
    GameEvent,
    ParcelItem,
    ParcelLocation,
    ShelfSlotState,
} from './Types';

export class BoardEngine {
    private state: BoardState;
    private undoStack: BoardSnapshot[] = [];

    constructor(initialState: BoardState) {
        this.state = BoardEngine.cloneBoardState(initialState);
    }

    public getState(): BoardState {
        return this.state;
    }

    public canUndo(): boolean {
        return this.undoStack.length > 0;
    }

    public getUndoDepth(): number {
        return this.undoStack.length;
    }

    public resetCombo(): void {
        this.state.combo = 0;
    }

    public static cloneItem(item: ParcelItem | null): ParcelItem | null {
        if (!item) return null;
        return {
            uid: item.uid,
            typeId: item.typeId,
            isMystery: item.isMystery,
        };
    }

    public static cloneSlots(slots: ShelfSlotState[]): ShelfSlotState[] {
        const res: ShelfSlotState[] = [];
        for (let i = 0; i < slots.length; i++) {
            const s = slots[i];
            const front: (ParcelItem | null)[] = [];
            for (let j = 0; j < s.front.length; j++) {
                front.push(BoardEngine.cloneItem(s.front[j]));
            }
            const backLayers: ParcelItem[][] = [];
            for (let l = 0; l < s.backLayers.length; l++) {
                const layer: ParcelItem[] = [];
                for (let k = 0; k < s.backLayers[l].length; k++) {
                    const cloned = BoardEngine.cloneItem(s.backLayers[l][k]);
                    if (cloned) layer.push(cloned);
                }
                backLayers.push(layer);
            }
            res.push({
                slotIndex: s.slotIndex,
                front: front,
                backLayers: backLayers,
                lockRemaining: s.lockRemaining,
            });
        }
        return res;
    }

    public static cloneBuffers(buffers: BufferSlotState[]): BufferSlotState[] {
        const res: BufferSlotState[] = [];
        for (let i = 0; i < buffers.length; i++) {
            res.push({
                index: buffers[i].index,
                unlocked: buffers[i].unlocked,
                item: BoardEngine.cloneItem(buffers[i].item),
            });
        }
        return res;
    }

    public static cloneBoardState(src: BoardState): BoardState {
        return {
            level: src.level,
            rows: src.rows,
            cols: src.cols,
            slots: BoardEngine.cloneSlots(src.slots),
            buffers: BoardEngine.cloneBuffers(src.buffers),
            score: src.score,
            combo: src.combo,
            totalMatches: src.totalMatches,
            remainingParcels: src.remainingParcels,
        };
    }

    private pushSnapshot(): void {
        const snap: BoardSnapshot = {
            slots: BoardEngine.cloneSlots(this.state.slots),
            buffers: BoardEngine.cloneBuffers(this.state.buffers),
            score: this.state.score,
            combo: this.state.combo,
            totalMatches: this.state.totalMatches,
            remainingParcels: this.state.remainingParcels,
        };
        this.undoStack.push(snap);
        if (this.undoStack.length > GAME_CONSTANTS.MAX_UNDO_STEPS) {
            this.undoStack.shift();
        }
    }

    public getItemAt(loc: ParcelLocation): ParcelItem | null {
        if (loc.kind === 'buffer') {
            const b = this.state.buffers[loc.slotIndex];
            if (!b || !b.unlocked) return null;
            return b.item;
        }
        const s = this.state.slots[loc.slotIndex];
        if (!s || s.lockRemaining > 0) return null;
        const ci = loc.cellIndex !== undefined ? loc.cellIndex : 0;
        if (ci < 0 || ci >= GAME_CONSTANTS.SHELF_CAPACITY) return null;
        return s.front[ci];
    }

    public findFirstEmptyCell(slotIndex: number): number {
        const s = this.state.slots[slotIndex];
        if (!s || s.lockRemaining > 0) return -1;
        for (let i = 0; i < GAME_CONSTANTS.SHELF_CAPACITY; i++) {
            if (s.front[i] === null) return i;
        }
        return -1;
    }

    public canMove(from: ParcelLocation, to: ParcelLocation): { ok: boolean; targetCell?: number; reason?: string } {
        const item = this.getItemAt(from);
        if (!item) {
            return { ok: false, reason: 'source_empty_or_locked' };
        }
        if (item.isMystery) {
            return { ok: false, reason: 'source_is_mystery' };
        }

        if (to.kind === 'buffer') {
            const b = this.state.buffers[to.slotIndex];
            if (!b) return { ok: false, reason: 'invalid_buffer' };
            if (!b.unlocked) return { ok: false, reason: 'buffer_locked' };
            if (from.kind === 'buffer' && from.slotIndex === to.slotIndex) {
                return { ok: false, reason: 'same_position' };
            }
            if (b.item !== null) return { ok: false, reason: 'buffer_full' };
            return { ok: true, targetCell: 0 };
        }

        const targetShelf = this.state.slots[to.slotIndex];
        if (!targetShelf) return { ok: false, reason: 'invalid_shelf' };
        if (targetShelf.lockRemaining > 0) return { ok: false, reason: 'target_locked' };

        if (from.kind === 'shelf' && from.slotIndex === to.slotIndex) {
            const desired = to.cellIndex !== undefined ? to.cellIndex : this.findFirstEmptyCell(to.slotIndex);
            if (desired < 0 || desired >= GAME_CONSTANTS.SHELF_CAPACITY) {
                return { ok: false, reason: 'target_full' };
            }
            if (desired === from.cellIndex) {
                return { ok: false, reason: 'same_position' };
            }
            if (targetShelf.front[desired] !== null) {
                return { ok: false, reason: 'target_cell_occupied' };
            }
            return { ok: true, targetCell: desired };
        }

        let targetCell = -1;
        if (to.cellIndex !== undefined && to.cellIndex >= 0 && to.cellIndex < GAME_CONSTANTS.SHELF_CAPACITY) {
            if (targetShelf.front[to.cellIndex] === null) {
                targetCell = to.cellIndex;
            }
        }
        if (targetCell === -1) {
            targetCell = this.findFirstEmptyCell(to.slotIndex);
        }
        if (targetCell === -1) {
            return { ok: false, reason: 'target_full' };
        }
        return { ok: true, targetCell: targetCell };
    }

    public moveParcel(from: ParcelLocation, to: ParcelLocation): ActionResult {
        const check = this.canMove(from, to);
        if (!check.ok || check.targetCell === undefined) {
            return { ok: false, reason: check.reason, events: [] };
        }

        const isSameShelfReorder = from.kind === 'shelf' && to.kind === 'shelf' && from.slotIndex === to.slotIndex;
        if (!isSameShelfReorder) {
            this.pushSnapshot();
        }

        const item = this.getItemAt(from) as ParcelItem;
        const resolvedTo: ParcelLocation = {
            kind: to.kind,
            slotIndex: to.slotIndex,
            cellIndex: to.kind === 'shelf' ? check.targetCell : 0,
        };

        // Remove from source
        if (from.kind === 'buffer') {
            this.state.buffers[from.slotIndex].item = null;
        } else {
            this.state.slots[from.slotIndex].front[from.cellIndex as number] = null;
        }

        // Place into target
        if (resolvedTo.kind === 'buffer') {
            this.state.buffers[resolvedTo.slotIndex].item = item;
        } else {
            this.state.slots[resolvedTo.slotIndex].front[resolvedTo.cellIndex as number] = item;
        }

        const events: GameEvent[] = [
            {
                type: 'move',
                item: BoardEngine.cloneItem(item) as ParcelItem,
                from: from,
                to: resolvedTo,
            },
        ];

        // If a parcel was moved OUT of a shelf slot, reveal any mystery parcel remaining in that same shelf slot
        if (from.kind === 'shelf' && !isSameShelfReorder) {
            this.revealSameSlotMystery(from.slotIndex, events);
        }

        // Check 3-match in target shelf
        if (resolvedTo.kind === 'shelf') {
            this.checkAndResolveMatch(resolvedTo.slotIndex, events);
        }

        // Check replenish for all unlocked shelves whose front became empty
        this.replenishEmptyShelves(events);

        // Check victory or deadlock
        this.checkTerminalEvents(events);

        return { ok: true, events: events };
    }

    private revealSameSlotMystery(slotIndex: number, events: GameEvent[]): void {
        const slot = this.state.slots[slotIndex];
        if (!slot || slot.lockRemaining > 0) return;
        for (let i = 0; i < GAME_CONSTANTS.SHELF_CAPACITY; i++) {
            const p = slot.front[i];
            if (p && p.isMystery) {
                p.isMystery = false;
                events.push({
                    type: 'reveal_mystery',
                    slotIndex: slotIndex,
                    cellIndex: i,
                    item: BoardEngine.cloneItem(p) as ParcelItem,
                });
                break; // Reveal one per move in same slot
            }
        }
    }

    private checkAndResolveMatch(slotIndex: number, events: GameEvent[]): boolean {
        const slot = this.state.slots[slotIndex];
        if (!slot || slot.lockRemaining > 0) return false;

        const a = slot.front[0];
        const b = slot.front[1];
        const c = slot.front[2];
        if (!a || !b || !c) return false;
        if (a.isMystery || b.isMystery || c.isMystery) return false;
        if (a.typeId !== b.typeId || b.typeId !== c.typeId) return false;

        const matchedItems: ParcelItem[] = [
            BoardEngine.cloneItem(a) as ParcelItem,
            BoardEngine.cloneItem(b) as ParcelItem,
            BoardEngine.cloneItem(c) as ParcelItem,
        ];
        slot.front[0] = null;
        slot.front[1] = null;
        slot.front[2] = null;

        this.state.combo += 1;
        this.state.totalMatches += 1;
        this.state.remainingParcels = Math.max(0, this.state.remainingParcels - 3);

        const mult = Math.min(
            GAME_CONSTANTS.MAX_COMBO_MULTIPLIER,
            1 + GAME_CONSTANTS.COMBO_STEP_BONUS * (this.state.combo - 1)
        );
        const gained = Math.round(GAME_CONSTANTS.BASE_MATCH_SCORE * mult);
        this.state.score += gained;

        events.push({
            type: 'match',
            slotIndex: slotIndex,
            typeId: a.typeId,
            items: matchedItems,
            combo: this.state.combo,
            scoreGained: gained,
        });

        this.onMatchProgress(events);
        return true;
    }

    private onMatchProgress(events: GameEvent[]): void {
        // 1. Decrement locked shelves
        for (let i = 0; i < this.state.slots.length; i++) {
            const slot = this.state.slots[i];
            if (slot.lockRemaining > 0) {
                slot.lockRemaining -= 1;
                events.push({
                    type: 'unlock_shelf',
                    slotIndex: i,
                    remaining: slot.lockRemaining,
                    unlockedNow: slot.lockRemaining === 0,
                });
            }
        }

        // 2. Reveal up to 2 front-row mystery parcels across unlocked shelves (prevents mystery deadlock)
        let revealed = 0;
        for (let i = 0; i < this.state.slots.length && revealed < 2; i++) {
            const slot = this.state.slots[i];
            if (slot.lockRemaining > 0) continue;
            for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY && revealed < 2; j++) {
                const p = slot.front[j];
                if (p && p.isMystery) {
                    p.isMystery = false;
                    revealed += 1;
                    events.push({
                        type: 'reveal_mystery',
                        slotIndex: i,
                        cellIndex: j,
                        item: BoardEngine.cloneItem(p) as ParcelItem,
                    });
                }
            }
        }
    }

    private replenishEmptyShelves(events: GameEvent[]): void {
        for (let i = 0; i < this.state.slots.length; i++) {
            const slot = this.state.slots[i];
            if (slot.lockRemaining > 0) continue;
            if (this.countFrontItems(slot) === 0 && slot.backLayers.length > 0) {
                const nextLayer = slot.backLayers.shift() as ParcelItem[];
                slot.front = [null, null, null];
                for (let j = 0; j < nextLayer.length && j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                    slot.front[j] = nextLayer[j];
                }
                events.push({
                    type: 'replenish',
                    slotIndex: i,
                    items: slot.front.map(function (p) {
                        return BoardEngine.cloneItem(p);
                    }),
                });
            }
        }
    }

    private countFrontItems(slot: ShelfSlotState): number {
        let count = 0;
        for (let i = 0; i < GAME_CONSTANTS.SHELF_CAPACITY; i++) {
            if (slot.front[i] !== null) count += 1;
        }
        return count;
    }

    public isVictory(): boolean {
        return this.state.remainingParcels <= 0;
    }

    public isDeadlocked(): boolean {
        if (this.isVictory()) return false;

        // If any unlocked buffer slot is empty, player can still move a non-mystery parcel there
        let hasMovableFront = false;
        let hasEmptyFrontCell = false;

        for (let i = 0; i < this.state.slots.length; i++) {
            const slot = this.state.slots[i];
            if (slot.lockRemaining > 0) continue;
            for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                const p = slot.front[j];
                if (p === null) {
                    hasEmptyFrontCell = true;
                } else if (!p.isMystery) {
                    hasMovableFront = true;
                }
            }
        }

        let hasEmptyUnlockedBuffer = false;
        let hasBufferItem = false;
        for (let i = 0; i < this.state.buffers.length; i++) {
            const b = this.state.buffers[i];
            if (!b.unlocked) continue;
            if (b.item === null) {
                hasEmptyUnlockedBuffer = true;
            } else {
                hasBufferItem = true;
            }
        }

        if (hasEmptyFrontCell && (hasMovableFront || hasBufferItem)) {
            return false;
        }
        if (hasEmptyUnlockedBuffer && hasMovableFront) {
            return false;
        }
        return true;
    }

    private checkTerminalEvents(events: GameEvent[]): void {
        if (this.isVictory()) {
            events.push({
                type: 'victory',
                finalScore: this.state.score,
            });
        } else if (this.isDeadlocked()) {
            events.push({
                type: 'deadlock',
            });
        }
    }

    // -----------------------------------------------------------------------
    // Power-ups & Revive Operations
    // -----------------------------------------------------------------------

    public undo(): ActionResult {
        if (this.undoStack.length === 0) {
            return { ok: false, reason: 'undo_empty', events: [] };
        }
        const snap = this.undoStack.pop() as BoardSnapshot;
        this.state.slots = BoardEngine.cloneSlots(snap.slots);
        this.state.buffers = BoardEngine.cloneBuffers(snap.buffers);
        this.state.score = snap.score;
        this.state.combo = 0; // Reset combo on undo
        this.state.totalMatches = snap.totalMatches;
        this.state.remainingParcels = snap.remainingParcels;
        return {
            ok: true,
            events: [{ type: 'undo' }],
        };
    }

    public unlockBuffer(bufferIndex: number): ActionResult {
        const b = this.state.buffers[bufferIndex];
        if (!b) return { ok: false, reason: 'invalid_buffer', events: [] };
        if (b.unlocked) return { ok: false, reason: 'already_unlocked', events: [] };
        b.unlocked = true;
        return {
            ok: true,
            events: [{ type: 'buffer_unlock', bufferIndex: bufferIndex }],
        };
    }

    public autoPack(): ActionResult {
        if (this.isVictory()) {
            return { ok: false, reason: 'already_victory', events: [] };
        }

        // Gather all items grouped by typeId with priority score
        const buckets: { [typeId: string]: { item: ParcelItem; locType: 'front' | 'buffer' | 'back'; slotIndex: number; layerIndex: number; cellIndex: number }[] } = {};
        const frontCountByType: { [typeId: string]: number } = {};

        // 1. Unlocked front rows
        for (let i = 0; i < this.state.slots.length; i++) {
            const slot = this.state.slots[i];
            if (slot.lockRemaining > 0) continue;
            for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                const p = slot.front[j];
                if (!p) continue;
                if (!buckets[p.typeId]) buckets[p.typeId] = [];
                buckets[p.typeId].push({ item: p, locType: 'front', slotIndex: i, layerIndex: -1, cellIndex: j });
                frontCountByType[p.typeId] = (frontCountByType[p.typeId] || 0) + 1;
            }
        }
        // 2. Buffers
        for (let i = 0; i < this.state.buffers.length; i++) {
            const b = this.state.buffers[i];
            if (b.item) {
                const p = b.item;
                if (!buckets[p.typeId]) buckets[p.typeId] = [];
                buckets[p.typeId].push({ item: p, locType: 'buffer', slotIndex: i, layerIndex: -1, cellIndex: 0 });
                frontCountByType[p.typeId] = (frontCountByType[p.typeId] || 0) + 1;
            }
        }
        // 3. Back layers (unlocked first, then locked)
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < this.state.slots.length; i++) {
                const slot = this.state.slots[i];
                const isLocked = slot.lockRemaining > 0;
                if ((pass === 0 && isLocked) || (pass === 1 && !isLocked)) continue;
                if (isLocked) {
                    for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                        const p = slot.front[j];
                        if (!p) continue;
                        if (!buckets[p.typeId]) buckets[p.typeId] = [];
                        buckets[p.typeId].push({ item: p, locType: 'front', slotIndex: i, layerIndex: -1, cellIndex: j });
                    }
                }
                for (let l = 0; l < slot.backLayers.length; l++) {
                    for (let k = 0; k < slot.backLayers[l].length; k++) {
                        const p = slot.backLayers[l][k];
                        if (!buckets[p.typeId]) buckets[p.typeId] = [];
                        buckets[p.typeId].push({ item: p, locType: 'back', slotIndex: i, layerIndex: l, cellIndex: k });
                    }
                }
            }
        }

        // Pick best typeId with >= 3 items (highest front count first)
        let bestType: string | null = null;
        let bestScore = -1;
        const typeIds = Object.keys(buckets);
        for (let i = 0; i < typeIds.length; i++) {
            const tid = typeIds[i];
            if (buckets[tid].length < 3) continue;
            const sc = (frontCountByType[tid] || 0) * 10 + (buckets[tid].length >= 3 ? 1 : 0);
            if (sc > bestScore) {
                bestScore = sc;
                bestType = tid;
            }
        }

        if (!bestType) {
            return { ok: false, reason: 'no_triplet_found', events: [] };
        }

        this.pushSnapshot();
        const chosen = buckets[bestType].slice(0, 3);
        const removedItems: ParcelItem[] = [];

        // Remove from backLayers safely by sorting descending on layerIndex/cellIndex for same slot
        const backRemovals: { slotIndex: number; layerIndex: number; cellIndex: number }[] = [];
        for (let i = 0; i < chosen.length; i++) {
            const entry = chosen[i];
            removedItems.push(BoardEngine.cloneItem(entry.item) as ParcelItem);
            if (entry.locType === 'front') {
                this.state.slots[entry.slotIndex].front[entry.cellIndex] = null;
            } else if (entry.locType === 'buffer') {
                this.state.buffers[entry.slotIndex].item = null;
            } else {
                backRemovals.push({
                    slotIndex: entry.slotIndex,
                    layerIndex: entry.layerIndex,
                    cellIndex: entry.cellIndex,
                });
            }
        }
        backRemovals.sort(function (a, b) {
            if (a.slotIndex !== b.slotIndex) return b.slotIndex - a.slotIndex;
            if (a.layerIndex !== b.layerIndex) return b.layerIndex - a.layerIndex;
            return b.cellIndex - a.cellIndex;
        });
        for (let i = 0; i < backRemovals.length; i++) {
            const r = backRemovals[i];
            const layer = this.state.slots[r.slotIndex].backLayers[r.layerIndex];
            layer.splice(r.cellIndex, 1);
        }
        // Clean up any empty back layers
        for (let i = 0; i < this.state.slots.length; i++) {
            const s = this.state.slots[i];
            s.backLayers = s.backLayers.filter(function (l) {
                return l.length > 0;
            });
        }

        this.state.combo += 1;
        this.state.totalMatches += 1;
        this.state.remainingParcels = Math.max(0, this.state.remainingParcels - 3);
        const mult = Math.min(
            GAME_CONSTANTS.MAX_COMBO_MULTIPLIER,
            1 + GAME_CONSTANTS.COMBO_STEP_BONUS * (this.state.combo - 1)
        );
        const gained = Math.round(GAME_CONSTANTS.BASE_MATCH_SCORE * mult);
        this.state.score += gained;

        const events: GameEvent[] = [
            {
                type: 'auto_pack',
                typeId: bestType,
                items: removedItems,
                combo: this.state.combo,
                scoreGained: gained,
            },
        ];

        this.onMatchProgress(events);
        this.replenishEmptyShelves(events);
        this.checkTerminalEvents(events);
        return { ok: true, events: events };
    }

    public shuffle(seed?: number): ActionResult {
        if (this.isVictory()) {
            return { ok: false, reason: 'already_victory', events: [] };
        }

        // Collect all items from unlocked shelves (front + back) while remembering container counts
        const pool: ParcelItem[] = [];
        const frontSlots: { slotIndex: number; count: number }[] = [];
        const backContainers: { slotIndex: number; layerIndex: number; count: number }[] = [];

        for (let i = 0; i < this.state.slots.length; i++) {
            const slot = this.state.slots[i];
            if (slot.lockRemaining > 0) continue;
            let fCount = 0;
            for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                if (slot.front[j]) {
                    pool.push(slot.front[j] as ParcelItem);
                    fCount += 1;
                }
            }
            frontSlots.push({ slotIndex: i, count: fCount });
            for (let l = 0; l < slot.backLayers.length; l++) {
                const layer = slot.backLayers[l];
                for (let k = 0; k < layer.length; k++) {
                    pool.push(layer[k]);
                }
                backContainers.push({ slotIndex: i, layerIndex: l, count: layer.length });
            }
        }

        if (pool.length <= 1) {
            return { ok: false, reason: 'nothing_to_shuffle', events: [] };
        }

        this.pushSnapshot();

        // Deterministic or pseudo-random shuffle
        let rngState = seed !== undefined ? seed : (Date.now() & 0x7fffffff);
        const nextRand = function () {
            rngState = (rngState * 1664525 + 1013904223) >>> 0;
            return rngState / 4294967296;
        };

        // Ensure at least one guaranteed actionable triplet appears in front if front total >= 3
        const totalFrontSlots = frontSlots.reduce(function (acc, s) {
            return acc + s.count;
        }, 0);

        // Reveal any mystery items in pool that would be placed in front? Keep mystery count same, prefer back layers for mystery
        const nonMystery: ParcelItem[] = [];
        const mystery: ParcelItem[] = [];
        for (let i = 0; i < pool.length; i++) {
            if (pool[i].isMystery) mystery.push(pool[i]);
            else nonMystery.push(pool[i]);
        }

        const fisherYates = function <T>(arr: T[]) {
            for (let i = arr.length - 1; i > 0; i--) {
                const j = Math.floor(nextRand() * (i + 1));
                const tmp = arr[i];
                arr[i] = arr[j];
                arr[j] = tmp;
            }
        };

        fisherYates(nonMystery);
        fisherYates(mystery);

        // Build front pool first from non-mystery (trying to put a triplet into front if possible)
        const frontPool: ParcelItem[] = [];
        if (totalFrontSlots >= 3) {
            const countMap: { [id: string]: ParcelItem[] } = {};
            for (let i = 0; i < nonMystery.length; i++) {
                const p = nonMystery[i];
                if (!countMap[p.typeId]) countMap[p.typeId] = [];
                countMap[p.typeId].push(p);
            }
            const keys = Object.keys(countMap);
            for (let i = 0; i < keys.length; i++) {
                if (countMap[keys[i]].length >= 3) {
                    const triplet = countMap[keys[i]].slice(0, 3);
                    for (let t = 0; t < 3; t++) {
                        frontPool.push(triplet[t]);
                        const idx = nonMystery.indexOf(triplet[t]);
                        if (idx >= 0) nonMystery.splice(idx, 1);
                    }
                    break;
                }
            }
        }

        while (frontPool.length < totalFrontSlots && nonMystery.length > 0) {
            frontPool.push(nonMystery.shift() as ParcelItem);
        }
        while (frontPool.length < totalFrontSlots && mystery.length > 0) {
            frontPool.push(mystery.shift() as ParcelItem);
        }
        fisherYates(frontPool);

        const backPool = nonMystery.concat(mystery);
        fisherYates(backPool);

        // Refill front rows, avoiding accidental instant 3-of-a-kind in any single slot
        let fPtr = 0;
        for (let i = 0; i < frontSlots.length; i++) {
            const info = frontSlots[i];
            const slot = this.state.slots[info.slotIndex];
            slot.front = [null, null, null];
            for (let j = 0; j < info.count; j++) {
                slot.front[j] = frontPool[fPtr++];
            }
        }
        this.breakInstantFrontMatches(frontSlots);

        // Refill back layers
        let bPtr = 0;
        for (let i = 0; i < backContainers.length; i++) {
            const info = backContainers[i];
            const layer: ParcelItem[] = [];
            for (let j = 0; j < info.count; j++) {
                layer.push(backPool[bPtr++]);
            }
            this.state.slots[info.slotIndex].backLayers[info.layerIndex] = layer;
        }

        const events: GameEvent[] = [{ type: 'shuffle' }];
        this.checkTerminalEvents(events);
        return { ok: true, events: events };
    }

    private breakInstantFrontMatches(frontSlots: { slotIndex: number; count: number }[]): void {
        for (let i = 0; i < frontSlots.length; i++) {
            const s = this.state.slots[frontSlots[i].slotIndex];
            const a = s.front[0];
            const b = s.front[1];
            const c = s.front[2];
            if (a && b && c && !a.isMystery && !b.isMystery && !c.isMystery && a.typeId === b.typeId && b.typeId === c.typeId) {
                // Swap c with an item from another shelf slot of different typeId
                let swapped = false;
                for (let k = 0; k < frontSlots.length && !swapped; k++) {
                    if (k === i) continue;
                    const other = this.state.slots[frontSlots[k].slotIndex];
                    for (let m = 0; m < GAME_CONSTANTS.SHELF_CAPACITY; m++) {
                        const cand = other.front[m];
                        if (cand && cand.typeId !== a.typeId) {
                            other.front[m] = c;
                            s.front[2] = cand;
                            swapped = true;
                            break;
                        }
                    }
                }
            }
        }
    }

    public reviveClearBoard(groups: number = GAME_CONSTANTS.REVIVE_CLEAR_GROUPS): ActionResult {
        const allEvents: GameEvent[] = [];
        for (let i = 0; i < groups; i++) {
            if (this.isVictory()) break;
            const res = this.autoPack();
            if (!res.ok) break;
            for (let e = 0; e < res.events.length; e++) {
                allEvents.push(res.events[e]);
            }
        }
        return {
            ok: allEvents.length > 0,
            events: allEvents,
        };
    }

    /**
     * Finds a helpful move for tutorial hand pointer or smart hints:
     * Prioritizes completing a 3-match in one drag!
     */
    public findHintMove(): { from: ParcelLocation; to: ParcelLocation } | null {
        // 1. Find a shelf slot with 2 identical visible items + 1 empty cell, and locate a 3rd elsewhere
        for (let i = 0; i < this.state.slots.length; i++) {
            const slot = this.state.slots[i];
            if (slot.lockRemaining > 0) continue;
            const emptyCell = this.findFirstEmptyCell(i);
            if (emptyCell === -1) continue;

            const visible: ParcelItem[] = [];
            for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                const p = slot.front[j];
                if (p && !p.isMystery) visible.push(p);
            }
            if (visible.length === 2 && visible[0].typeId === visible[1].typeId) {
                const targetType = visible[0].typeId;
                // Search another shelf or buffer for targetType
                for (let k = 0; k < this.state.slots.length; k++) {
                    if (k === i || this.state.slots[k].lockRemaining > 0) continue;
                    for (let m = 0; m < GAME_CONSTANTS.SHELF_CAPACITY; m++) {
                        const cand = this.state.slots[k].front[m];
                        if (cand && !cand.isMystery && cand.typeId === targetType) {
                            return {
                                from: { kind: 'shelf', slotIndex: k, cellIndex: m },
                                to: { kind: 'shelf', slotIndex: i, cellIndex: emptyCell },
                            };
                        }
                    }
                }
                for (let b = 0; b < this.state.buffers.length; b++) {
                    const buf = this.state.buffers[b];
                    if (buf.unlocked && buf.item && buf.item.typeId === targetType) {
                        return {
                            from: { kind: 'buffer', slotIndex: b, cellIndex: 0 },
                            to: { kind: 'shelf', slotIndex: i, cellIndex: emptyCell },
                        };
                    }
                }
            }
        }

        // 2. Otherwise find two identical items across two shelves and group them into an open slot
        for (let i = 0; i < this.state.slots.length; i++) {
            const s1 = this.state.slots[i];
            if (s1.lockRemaining > 0) continue;
            const emptyCell = this.findFirstEmptyCell(i);
            if (emptyCell === -1) continue;
            for (let j = 0; j < GAME_CONSTANTS.SHELF_CAPACITY; j++) {
                const p1 = s1.front[j];
                if (!p1 || p1.isMystery) continue;
                for (let k = 0; k < this.state.slots.length; k++) {
                    if (k === i || this.state.slots[k].lockRemaining > 0) continue;
                    for (let m = 0; m < GAME_CONSTANTS.SHELF_CAPACITY; m++) {
                        const p2 = this.state.slots[k].front[m];
                        if (p2 && !p2.isMystery && p2.typeId === p1.typeId) {
                            return {
                                from: { kind: 'shelf', slotIndex: k, cellIndex: m },
                                to: { kind: 'shelf', slotIndex: i, cellIndex: emptyCell },
                            };
                        }
                    }
                }
            }
        }
        return null;
    }

    public static calculateStars(timeLeftSec: number, totalTimeSec: number): number {
        if (totalTimeSec <= 0) return 1;
        const ratio = timeLeftSec / totalTimeSec;
        if (ratio >= GAME_CONSTANTS.STAR_3_TIME_RATIO) return 3;
        if (ratio >= GAME_CONSTANTS.STAR_2_TIME_RATIO) return 2;
        return 1;
    }
}
