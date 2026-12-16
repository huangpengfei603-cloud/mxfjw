export interface ParcelItem {
    uid: number;
    typeId: string;
    isMystery: boolean;
}

export interface ShelfSlotState {
    slotIndex: number;
    front: (ParcelItem | null)[];   // Always length 3
    backLayers: ParcelItem[][];     // backLayers[0] is directly behind front
    lockRemaining: number;          // 0 = unlocked, >0 = matches needed to unlock
}

export interface BufferSlotState {
    index: number;
    unlocked: boolean;
    item: ParcelItem | null;
}

export interface BoardState {
    level: number;
    rows: number;
    cols: number;
    slots: ShelfSlotState[];
    buffers: BufferSlotState[];
    score: number;
    combo: number;
    totalMatches: number;
    remainingParcels: number;
}

export type LocationKind = 'shelf' | 'buffer';

export interface ParcelLocation {
    kind: LocationKind;
    slotIndex: number;    // Shelf index or buffer index
    cellIndex?: number;   // 0..2 for shelf front cell; omitted means auto-pick first empty cell
}

export interface MoveEvent {
    type: 'move';
    item: ParcelItem;
    from: ParcelLocation;
    to: ParcelLocation;
}

export interface MatchEvent {
    type: 'match';
    slotIndex: number;
    typeId: string;
    items: ParcelItem[];
    combo: number;
    scoreGained: number;
}

export interface UnlockShelfEvent {
    type: 'unlock_shelf';
    slotIndex: number;
    remaining: number;
    unlockedNow: boolean;
}

export interface RevealMysteryEvent {
    type: 'reveal_mystery';
    slotIndex: number;
    cellIndex: number;
    item: ParcelItem;
}

export interface ReplenishEvent {
    type: 'replenish';
    slotIndex: number;
    items: (ParcelItem | null)[];
}

export interface ShuffleEvent {
    type: 'shuffle';
}

export interface AutoPackEvent {
    type: 'auto_pack';
    typeId: string;
    items: ParcelItem[];
    combo: number;
    scoreGained: number;
}

export interface UndoEvent {
    type: 'undo';
}

export interface BufferUnlockEvent {
    type: 'buffer_unlock';
    bufferIndex: number;
}

export interface DeadlockEvent {
    type: 'deadlock';
}

export interface VictoryEvent {
    type: 'victory';
    finalScore: number;
}

export type GameEvent =
    | MoveEvent
    | MatchEvent
    | UnlockShelfEvent
    | RevealMysteryEvent
    | ReplenishEvent
    | ShuffleEvent
    | AutoPackEvent
    | UndoEvent
    | BufferUnlockEvent
    | DeadlockEvent
    | VictoryEvent;

export interface BoardSnapshot {
    slots: ShelfSlotState[];
    buffers: BufferSlotState[];
    score: number;
    combo: number;
    totalMatches: number;
    remainingParcels: number;
}

export interface ActionResult {
    ok: boolean;
    reason?: string;
    events: GameEvent[];
}
