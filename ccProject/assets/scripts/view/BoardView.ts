import { AssetConfig } from '../config/AssetConfig';
import { GAME_CONSTANTS } from '../config/LevelConfig';
import { BoardState, GameEvent, ParcelItem, ParcelLocation } from '../core/Types';
import { AudioManager } from '../manager/AudioManager';
import { PlatformManager } from '../platform/PlatformManager';
import { UIFactory } from '../ui/UIFactory';
import { FxLayer } from './FxLayer';

export interface BoardViewCallbacks {
    onRequestMove: (from: ParcelLocation, to: ParcelLocation) => void;
    onRequestUnlockBuffer: (bufferIndex: number) => void;
}

interface ShelfSlotVisual {
    slotIndex: number;
    root: cc.Node;
    rect: cc.Rect;
    highlightNode: cc.Node;
    lockNode: cc.Node;
    lockLabel: cc.Label;
    backNodes: cc.Node[];
    frontNodes: (cc.Node | null)[];
    cellLocalXs: number[];
    frontLocalY: number;
}

interface BufferVisual {
    index: number;
    root: cc.Node;
    rect: cc.Rect;
    highlightNode: cc.Node;
    lockTagNode: cc.Node;
    itemNode: cc.Node | null;
}

export class BoardView {
    public readonly node: cc.Node;
    private shelfLayer: cc.Node;
    private dragLayer: cc.Node;
    private fxLayer: FxLayer;
    private callbacks: BoardViewCallbacks;

    private currentState: BoardState | null = null;
    private shelfVisuals: ShelfSlotVisual[] = [];
    private bufferVisuals: BufferVisual[] = [];

    private parcelSize = 68;
    private inputLocked = false;

    // Selection & Dragging state
    private selectedLoc: ParcelLocation | null = null;
    private draggingLoc: ParcelLocation | null = null;
    private draggingOriginNode: cc.Node | null = null;
    private dragGhost: cc.Node | null = null;
    private touchStartPos: cc.Vec2 = cc.v2(0, 0);
    private isDraggingMove = false;
    private hoveredTarget: { kind: 'shelf' | 'buffer'; index: number } | null = null;

    constructor(fxLayer: FxLayer, callbacks: BoardViewCallbacks) {
        const ws = UIFactory.getVisibleSize();
        this.node = new cc.Node('BoardView');
        this.node.setContentSize(ws.width, ws.height);
        this.fxLayer = fxLayer;
        this.callbacks = callbacks;

        this.shelfLayer = new cc.Node('ShelfLayer');
        this.shelfLayer.setContentSize(ws.width, ws.height);
        this.node.addChild(this.shelfLayer);

        this.dragLayer = new cc.Node('DragLayer');
        this.dragLayer.setContentSize(ws.width, ws.height);
        this.node.addChild(this.dragLayer);

        this.bindTouchEvents();
    }

    public setInputLocked(locked: boolean): void {
        this.inputLocked = locked;
    }

    public renderBoard(state: BoardState, animatePop: boolean = false): void {
        this.currentState = state;
        this.clearSelectionAndDrag();
        this.shelfLayer.removeAllChildren();
        this.shelfVisuals = [];
        this.bufferVisuals = [];

        const rows = state.rows;
        const cols = state.cols;
        const hasBuffers = state.buffers.length > 0;

        // Compute responsive cell dimensions inside real screen safe playfield
        const ws = UIFactory.getVisibleSize();
        const halfH = ws.height * 0.5;
        const safeTop = PlatformManager.getInstance().getAdapter().getSafeAreaTopPx(ws.height);
        const safeBottom = PlatformManager.getInstance().getAdapter().getSafeAreaBottomPx(ws.height);
        const playTop = halfH - safeTop - 135;
        const playBottom = -halfH + safeBottom + (hasBuffers ? 275 : 155);
        const availH = Math.max(360, playTop - playBottom);
        const availW = 684;

        const gapX = 12;
        const gapY = rows >= 5 ? 12 : 16;
        const cellW = Math.min(220, Math.floor((availW - gapX * (cols - 1)) / cols));
        const cellH = Math.min(156, Math.floor((availH - gapY * (rows - 1)) / rows));

        this.parcelSize = Math.min(Math.floor(cellW * 0.305), Math.floor(cellH * 0.56), 72);

        const totalGridW = cols * cellW + (cols - 1) * gapX;
        const totalGridH = rows * cellH + (rows - 1) * gapY;
        const startX = -totalGridW * 0.5 + cellW * 0.5;
        const centerY = (playTop + playBottom) * 0.5;
        const startY = centerY + totalGridH * 0.5 - cellH * 0.5;

        // Warm wood cabinet backing + 9-sliced riveted wooden outer frame
        const frameW = totalGridW + 34;
        const frameH = totalGridH + 34;
        const cabinetBack = UIFactory.createRoundRect(
            'CabinetBack',
            frameW - 14,
            frameH - 14,
            cc.color(192, 146, 98, 225),
            16
        );
        cabinetBack.setPosition(0, centerY);
        this.shelfLayer.addChild(cabinetBack);

        const frame = UIFactory.createSlicedSprite(
            'CabinetFrame',
            AssetConfig.SHELF_CABINET_FRAME,
            frameW,
            frameH,
            32
        );
        frame.setPosition(0, centerY);
        this.shelfLayer.addChild(frame);

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const idx = r * cols + c;
                if (idx >= state.slots.length) continue;
                const slot = state.slots[idx];
                const x = startX + c * (cellW + gapX);
                const y = startY - r * (cellH + gapY);

                const slotRoot = new cc.Node('Shelf_' + idx);
                slotRoot.setContentSize(cellW, cellH);
                slotRoot.setPosition(x, y);
                this.shelfLayer.addChild(slotRoot);

                const bg = UIFactory.createSprite('ShelfBg', AssetConfig.SHELF_CELL, cellW, cellH);
                slotRoot.addChild(bg);

                const hl = UIFactory.createRoundRect(
                    'Highlight',
                    cellW - 8,
                    cellH - 8,
                    cc.color(250, 204, 21, 55),
                    12,
                    cc.color(234, 88, 12),
                    4
                );
                hl.active = false;
                slotRoot.addChild(hl);

                const spacing = cellW * 0.295;
                const cellXs = [-spacing, 0, spacing];
                const frontY = -cellH * 0.08;
                const backY = cellH * 0.14;

                // Render next back layer preview (dimmed behind front row)
                const backNodes: cc.Node[] = [];
                if (slot.backLayers.length > 0) {
                    const previewLayer = slot.backLayers[0];
                    for (let k = 0; k < previewLayer.length && k < 3; k++) {
                        const bp = previewLayer[k];
                        const bNode = this.createParcelSprite(bp, this.parcelSize * 0.80, true);
                        bNode.setPosition(cellXs[k], backY);
                        slotRoot.addChild(bNode);
                        backNodes.push(bNode);
                    }
                }

                // Render front row parcels
                const frontNodes: (cc.Node | null)[] = [null, null, null];
                for (let k = 0; k < GAME_CONSTANTS.SHELF_CAPACITY; k++) {
                    const fp = slot.front[k];
                    if (fp) {
                        const fNode = this.createParcelSprite(fp, this.parcelSize, false);
                        fNode.setPosition(cellXs[k], frontY);
                        slotRoot.addChild(fNode);
                        frontNodes[k] = fNode;
                        if (animatePop) {
                            fNode.scale = 0.2;
                            cc.tween(fNode)
                                .delay((idx % 6) * 0.025)
                                .to(0.18, { scale: 1.0 }, { easing: 'backOut' })
                                .start();
                        }
                    }
                }

                // Locked shelf hazard overlay
                const lockNode = new cc.Node('LockOverlay');
                lockNode.setContentSize(cellW, cellH);
                const lockSp = UIFactory.createSprite('LockTape', AssetConfig.SHELF_LOCK_TAPE, cellW, cellH);
                lockNode.addChild(lockSp);
                const lockBadge = UIFactory.createRoundRect(
                    'LockBadge',
                    52,
                    32,
                    cc.color(220, 38, 38),
                    14,
                    cc.color(255, 255, 255),
                    2.5
                );
                lockBadge.setPosition(0, -cellH * 0.28);
                const lockLblNode = UIFactory.createLabel('LockCnt', '' + slot.lockRemaining, 20, cc.color(255, 255, 255), true);
                lockBadge.addChild(lockLblNode);
                lockNode.addChild(lockBadge);
                lockNode.active = slot.lockRemaining > 0;
                slotRoot.addChild(lockNode);

                this.shelfVisuals.push({
                    slotIndex: idx,
                    root: slotRoot,
                    rect: cc.rect(x - cellW * 0.5, y - cellH * 0.5, cellW, cellH),
                    highlightNode: hl,
                    lockNode: lockNode,
                    lockLabel: lockLblNode.getComponent(cc.Label),
                    backNodes: backNodes,
                    frontNodes: frontNodes,
                    cellLocalXs: cellXs,
                    frontLocalY: frontY,
                });
            }
        }

        // Render temporary buffer trays nestled cleanly beneath the shelf cabinet
        if (hasBuffers) {
            const trayW = 160;
            const trayH = 122;
            const gap = 36;
            const cabinetBottom = centerY - frameH * 0.5;
            const minTrayY = -halfH + safeBottom + 206;
            const idealTrayY = cabinetBottom - trayH * 0.5 - 24;
            const trayY = Math.max(minTrayY, Math.min(idealTrayY, minTrayY + 90));
            const totalW = state.buffers.length * trayW + (state.buffers.length - 1) * gap;
            const bx0 = -totalW * 0.5 + trayW * 0.5;

            for (let i = 0; i < state.buffers.length; i++) {
                const buf = state.buffers[i];
                const bx = bx0 + i * (trayW + gap);
                const bRoot = new cc.Node('Buffer_' + i);
                bRoot.setContentSize(trayW, trayH);
                bRoot.setPosition(bx, trayY);
                this.shelfLayer.addChild(bRoot);

                const trayBg = UIFactory.createSprite('TrayBg', AssetConfig.BUFFER_TRAY, trayW, trayH);
                bRoot.addChild(trayBg);

                const hl = UIFactory.createRoundRect(
                    'BufHL',
                    trayW - 10,
                    trayH - 10,
                    cc.color(250, 204, 21, 60),
                    14,
                    cc.color(234, 88, 12),
                    4
                );
                hl.active = false;
                bRoot.addChild(hl);

                // Pixel-measured bottom cream lip center = -0.32 * trayH
                const caption = UIFactory.createLabel(
                    'Caption',
                    '暂存位 ' + (i + 1),
                    16,
                    cc.color(114, 68, 34),
                    true,
                    trayW - 26
                );
                caption.y = -Math.round(trayH * 0.315);
                bRoot.addChild(caption);

                // Pixel-measured upper cavity center = +0.08 * trayH
                const adEnabled = PlatformManager.getInstance().isAdEnabled();
                const lockTag = new cc.Node('LockTag');
                lockTag.setContentSize(116, 42);
                lockTag.y = Math.round(trayH * 0.085);
                lockTag.addChild(UIFactory.createPillBackground(AssetConfig.UI_BTN_PRIMARY, 116, 42));
                if (adEnabled) {
                    const adSp = UIFactory.createSprite('AdSp', AssetConfig.ICON_AD_VIDEO, 22, 22);
                    adSp.setPosition(-30, 1);
                    lockTag.addChild(adSp);
                    const lockText = UIFactory.createLabel('LockText', '免费开', 16, cc.color(255, 255, 255), true, 64);
                    lockText.setPosition(14, 1);
                    lockTag.addChild(lockText);
                } else {
                    const coinSp = UIFactory.createSprite('CoinSp', AssetConfig.ICON_CAT_COIN, 22, 22);
                    coinSp.setPosition(-31, 1);
                    lockTag.addChild(coinSp);
                    const lockText = UIFactory.createLabel(
                        'LockText',
                        GAME_CONSTANTS.COST_UNLOCK_BUFFER + ' 解锁',
                        16,
                        cc.color(255, 255, 255),
                        true,
                        68
                    );
                    lockText.setPosition(14, 1);
                    lockTag.addChild(lockText);
                }
                lockTag.active = !buf.unlocked;
                bRoot.addChild(lockTag);

                let itemNode: cc.Node | null = null;
                if (buf.item) {
                    itemNode = this.createParcelSprite(buf.item, this.parcelSize, false);
                    itemNode.setPosition(0, Math.round(trayH * 0.085));
                    bRoot.addChild(itemNode);
                }

                this.bufferVisuals.push({
                    index: i,
                    root: bRoot,
                    rect: cc.rect(bx - trayW * 0.5, trayY - trayH * 0.5, trayW, trayH),
                    highlightNode: hl,
                    lockTagNode: lockTag,
                    itemNode: itemNode,
                });
            }
        }
    }

    private createParcelSprite(item: ParcelItem, size: number, isBackPreview: boolean): cc.Node {
        const tex = item.isMystery ? AssetConfig.MYSTERY_TEXTURE : AssetConfig.parcelTexture(item.typeId);
        const node = UIFactory.createSprite('Parcel_' + item.uid, tex, size, size);
        if (isBackPreview) {
            node.color = cc.color(135, 122, 110);
            node.opacity = 160;
        }
        return node;
    }

    public getLocationWorldPos(loc: ParcelLocation): cc.Vec2 {
        if (loc.kind === 'buffer') {
            const bv = this.bufferVisuals[loc.slotIndex];
            if (bv) return bv.root.convertToWorldSpaceAR(cc.v2(0, 8));
            return this.node.convertToWorldSpaceAR(cc.v2(0, 0));
        }
        const sv = this.shelfVisuals[loc.slotIndex];
        if (!sv) return this.node.convertToWorldSpaceAR(cc.v2(0, 0));
        const ci = loc.cellIndex !== undefined ? loc.cellIndex : 1;
        return sv.root.convertToWorldSpaceAR(cc.v2(sv.cellLocalXs[ci] || 0, sv.frontLocalY));
    }

    public getShelfWorldPos(slotIndex: number): cc.Vec2 {
        const sv = this.shelfVisuals[slotIndex];
        if (!sv) return this.node.convertToWorldSpaceAR(cc.v2(0, 0));
        return sv.root.convertToWorldSpaceAR(cc.v2(0, 0));
    }

    public playEvents(events: GameEvent[], nextState: BoardState, onComplete: () => void): void {
        this.inputLocked = true;
        this.clearSelectionAndDrag();

        let totalDelay = 0.08;
        let hasMatchOrPack = false;

        for (let i = 0; i < events.length; i++) {
            const ev = events[i];
            if (ev.type === 'move') {
                AudioManager.getInstance().play(AssetConfig.AUDIO.PLACE, 0.8);
            } else if (ev.type === 'match') {
                hasMatchOrPack = true;
                const pos = this.getShelfWorldPos(ev.slotIndex);
                this.fxLayer.playMatchFx(pos, ev.combo, ev.scoreGained);
                AudioManager.getInstance().play(
                    ev.combo >= 3 ? AssetConfig.AUDIO.COMBO_HIGH : AssetConfig.AUDIO.SCAN_MATCH,
                    0.9
                );
                PlatformManager.getInstance().vibrate('medium');
                totalDelay = Math.max(totalDelay, 0.24);
            } else if (ev.type === 'auto_pack') {
                hasMatchOrPack = true;
                const pos = this.node.convertToWorldSpaceAR(cc.v2(0, 80));
                this.fxLayer.playMatchFx(pos, ev.combo, ev.scoreGained);
                AudioManager.getInstance().play(AssetConfig.AUDIO.COMBO_HIGH, 0.9);
                PlatformManager.getInstance().vibrate('medium');
                totalDelay = Math.max(totalDelay, 0.26);
            } else if (ev.type === 'unlock_shelf') {
                if (ev.unlockedNow) {
                    const pos = this.getShelfWorldPos(ev.slotIndex);
                    this.fxLayer.playUnlockFx(pos, '货架已启封!');
                    AudioManager.getInstance().play(AssetConfig.AUDIO.UNLOCK, 0.85);
                    PlatformManager.getInstance().vibrate('medium');
                    totalDelay = Math.max(totalDelay, 0.26);
                }
            } else if (ev.type === 'reveal_mystery') {
                const pos = this.getLocationWorldPos({
                    kind: 'shelf',
                    slotIndex: ev.slotIndex,
                    cellIndex: ev.cellIndex,
                });
                this.fxLayer.playUnlockFx(pos, '拆封显形!');
                AudioManager.getInstance().play(AssetConfig.AUDIO.UNLOCK, 0.75);
                totalDelay = Math.max(totalDelay, 0.22);
            } else if (ev.type === 'replenish') {
                AudioManager.getInstance().play(AssetConfig.AUDIO.REPLENISH, 0.7);
                totalDelay = Math.max(totalDelay, 0.20);
            } else if (ev.type === 'shuffle') {
                AudioManager.getInstance().play(AssetConfig.AUDIO.REPLENISH, 0.85);
                totalDelay = Math.max(totalDelay, 0.18);
            } else if (ev.type === 'buffer_unlock') {
                const pos = this.getLocationWorldPos({ kind: 'buffer', slotIndex: ev.bufferIndex });
                this.fxLayer.playUnlockFx(pos, '暂存位已开放!');
                AudioManager.getInstance().play(AssetConfig.AUDIO.UNLOCK, 0.85);
            }
        }

        // Re-render synced board state cleanly after micro-animation delay
        const self = this;
        const doPop = events.some(function (e) {
            return e.type === 'shuffle' || e.type === 'undo';
        });
        cc.tween(this.node)
            .delay(hasMatchOrPack ? 0.14 : 0.04)
            .call(function () {
                self.renderBoard(nextState, doPop);
            })
            .delay(Math.max(0.04, totalDelay - 0.12))
            .call(function () {
                self.inputLocked = false;
                onComplete();
            })
            .start();
    }

    // -----------------------------------------------------------------------
    // Unified Drag + Click-to-Move Touch Controller
    // -----------------------------------------------------------------------

    private bindTouchEvents(): void {
        this.node.on(cc.Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(cc.Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.on(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    private onTouchStart(event: cc.Event.EventTouch): void {
        if (this.inputLocked || !this.currentState) return;
        const local = this.shelfLayer.convertToNodeSpaceAR(event.getLocation());
        this.touchStartPos = local.clone();
        this.isDraggingMove = false;
        this.draggingLoc = null;
        this.draggingOriginNode = null;

        // 1. Check hit on locked buffer tray -> prompt ad unlock
        const hitBuf = this.hitTestBuffer(local);
        if (hitBuf !== -1) {
            const bufState = this.currentState.buffers[hitBuf];
            if (!bufState.unlocked) {
                this.callbacks.onRequestUnlockBuffer(hitBuf);
                return;
            }
            if (bufState.item) {
                this.beginGrab({ kind: 'buffer', slotIndex: hitBuf, cellIndex: 0 }, this.bufferVisuals[hitBuf].itemNode, bufState.item, local);
                return;
            }
            // Empty unlocked buffer clicked while a parcel is selected -> tap-to-move!
            if (this.selectedLoc) {
                const from = this.selectedLoc;
                this.clearSelectionAndDrag();
                this.callbacks.onRequestMove(from, { kind: 'buffer', slotIndex: hitBuf, cellIndex: 0 });
            }
            return;
        }

        // 2. Check hit on shelf slots
        const hitShelf = this.hitTestShelf(local);
        if (hitShelf === -1) {
            this.clearSelectionAndDrag();
            return;
        }

        const slotState = this.currentState.slots[hitShelf];
        if (slotState.lockRemaining > 0) {
            this.shakeNode(this.shelfVisuals[hitShelf].root);
            this.fxLayer.showToast('再消除 ' + slotState.lockRemaining + ' 组快递即可解锁该货架！');
            return;
        }

        const sv = this.shelfVisuals[hitShelf];
        const slotLocalX = local.x - sv.root.x;
        // Find closest occupied front cell if user tapped directly on a parcel
        let hitCell = -1;
        let bestDist = this.parcelSize * 0.62;
        for (let c = 0; c < GAME_CONSTANTS.SHELF_CAPACITY; c++) {
            if (!slotState.front[c]) continue;
            const d = Math.abs(slotLocalX - sv.cellLocalXs[c]);
            if (d < bestDist) {
                bestDist = d;
                hitCell = c;
            }
        }

        if (hitCell !== -1) {
            const tappedItem = slotState.front[hitCell] as ParcelItem;
            if (tappedItem.isMystery) {
                const mNode = sv.frontNodes[hitCell];
                if (mNode) this.shakeNode(mNode);
                this.fxLayer.showToast('消除任意快递或移走同格包裹，即可拆封盲盒！');
                return;
            }

            // If user already had another parcel selected and clicked a shelf with empty space, check tap-to-move vs switch
            if (this.selectedLoc) {
                const isSame =
                    this.selectedLoc.kind === 'shelf' &&
                    this.selectedLoc.slotIndex === hitShelf &&
                    this.selectedLoc.cellIndex === hitCell;
                if (isSame) {
                    this.clearSelectionAndDrag();
                    return;
                }
                const hasEmpty = slotState.front.indexOf(null) !== -1;
                if (hasEmpty && (this.selectedLoc.kind !== 'shelf' || this.selectedLoc.slotIndex !== hitShelf)) {
                    const from = this.selectedLoc;
                    this.clearSelectionAndDrag();
                    this.callbacks.onRequestMove(from, { kind: 'shelf', slotIndex: hitShelf });
                    return;
                }
            }

            this.beginGrab(
                { kind: 'shelf', slotIndex: hitShelf, cellIndex: hitCell },
                sv.frontNodes[hitCell],
                tappedItem,
                local
            );
            return;
        }

        // Tapped empty area of an unlocked shelf while something is selected -> tap-to-move!
        if (this.selectedLoc) {
            const from = this.selectedLoc;
            this.clearSelectionAndDrag();
            this.callbacks.onRequestMove(from, { kind: 'shelf', slotIndex: hitShelf });
        }
    }

    private beginGrab(loc: ParcelLocation, originNode: cc.Node | null, item: ParcelItem, localPos: cc.Vec2): void {
        this.draggingLoc = loc;
        this.draggingOriginNode = originNode;

        AudioManager.getInstance().play(AssetConfig.AUDIO.PICKUP, 0.75);

        if (this.dragGhost && this.dragGhost.isValid) {
            this.dragGhost.destroy();
        }
        this.dragGhost = this.createParcelSprite(item, this.parcelSize, false);
        this.dragGhost.setPosition(localPos.x, localPos.y + 12);
        this.dragGhost.scale = 1.15;
        this.dragGhost.opacity = 245;
        this.dragGhost.active = false; // Shown once drag distance exceeds threshold
        this.dragLayer.addChild(this.dragGhost);
    }

    private onTouchMove(event: cc.Event.EventTouch): void {
        if (this.inputLocked || !this.draggingLoc || !this.dragGhost) return;
        const local = this.shelfLayer.convertToNodeSpaceAR(event.getLocation());
        const dist = local.sub(this.touchStartPos).mag();

        if (!this.isDraggingMove && dist > 12) {
            this.isDraggingMove = true;
            this.clearVisualSelection();
            this.selectedLoc = null;
            this.dragGhost.active = true;
            if (this.draggingOriginNode) {
                this.draggingOriginNode.opacity = 70;
            }
        }

        if (this.isDraggingMove) {
            this.dragGhost.setPosition(local.x, local.y + 18);
            this.updateHoverHighlight(local);
        }
    }

    private onTouchEnd(event: cc.Event.EventTouch): void {
        if (this.inputLocked || !this.draggingLoc) return;
        const local = this.shelfLayer.convertToNodeSpaceAR(event.getLocation());
        const from = this.draggingLoc;

        if (this.isDraggingMove) {
            // Resolve drop target
            const dropBuf = this.hitTestBuffer(local);
            const dropShelf = this.hitTestShelf(local);
            this.clearDragGhost();
            this.clearHoverHighlights();

            if (dropBuf !== -1 && this.currentState && this.currentState.buffers[dropBuf].unlocked) {
                this.callbacks.onRequestMove(from, { kind: 'buffer', slotIndex: dropBuf, cellIndex: 0 });
                return;
            }
            if (dropShelf !== -1) {
                this.callbacks.onRequestMove(from, { kind: 'shelf', slotIndex: dropShelf });
                return;
            }
            // Dropped nowhere -> restore opacity
            if (this.draggingOriginNode) {
                this.draggingOriginNode.opacity = 255;
            }
            return;
        }

        // Short tap -> toggle selection!
        this.clearDragGhost();
        this.selectLocation(from, this.draggingOriginNode);
    }

    private onTouchCancel(): void {
        if (this.draggingOriginNode) {
            this.draggingOriginNode.opacity = 255;
        }
        this.clearDragGhost();
        this.clearHoverHighlights();
    }

    private selectLocation(loc: ParcelLocation, node: cc.Node | null): void {
        this.clearVisualSelection();
        this.selectedLoc = loc;
        if (node && node.isValid) {
            cc.Tween.stopAllByTarget(node);
            cc.tween(node).to(0.10, { scale: 1.15 }, { easing: 'backOut' }).start();
        }
    }

    private clearVisualSelection(): void {
        if (!this.selectedLoc) return;
        let node: cc.Node | null = null;
        if (this.selectedLoc.kind === 'buffer') {
            const bv = this.bufferVisuals[this.selectedLoc.slotIndex];
            if (bv) node = bv.itemNode;
        } else {
            const sv = this.shelfVisuals[this.selectedLoc.slotIndex];
            if (sv && this.selectedLoc.cellIndex !== undefined) {
                node = sv.frontNodes[this.selectedLoc.cellIndex];
            }
        }
        if (node && node.isValid) {
            cc.Tween.stopAllByTarget(node);
            cc.tween(node).to(0.08, { scale: 1.0 }).start();
        }
    }

    private clearDragGhost(): void {
        if (this.dragGhost && this.dragGhost.isValid) {
            this.dragGhost.destroy();
        }
        this.dragGhost = null;
        if (this.draggingOriginNode && this.draggingOriginNode.isValid) {
            this.draggingOriginNode.opacity = 255;
        }
        this.draggingLoc = null;
        this.draggingOriginNode = null;
        this.isDraggingMove = false;
    }

    private clearSelectionAndDrag(): void {
        this.clearVisualSelection();
        this.selectedLoc = null;
        this.clearDragGhost();
        this.clearHoverHighlights();
    }

    private updateHoverHighlight(local: cc.Vec2): void {
        this.clearHoverHighlights();
        if (!this.currentState) return;
        const bi = this.hitTestBuffer(local);
        if (bi !== -1 && this.currentState.buffers[bi].unlocked && this.currentState.buffers[bi].item === null) {
            this.bufferVisuals[bi].highlightNode.active = true;
            this.hoveredTarget = { kind: 'buffer', index: bi };
            return;
        }
        const si = this.hitTestShelf(local);
        if (si !== -1 && this.currentState.slots[si].lockRemaining === 0 && this.currentState.slots[si].front.indexOf(null) !== -1) {
            this.shelfVisuals[si].highlightNode.active = true;
            this.hoveredTarget = { kind: 'shelf', index: si };
        }
    }

    private clearHoverHighlights(): void {
        if (this.hoveredTarget) {
            if (this.hoveredTarget.kind === 'shelf') {
                const sv = this.shelfVisuals[this.hoveredTarget.index];
                if (sv) sv.highlightNode.active = false;
            } else {
                const bv = this.bufferVisuals[this.hoveredTarget.index];
                if (bv) bv.highlightNode.active = false;
            }
            this.hoveredTarget = null;
        }
    }

    private hitTestShelf(local: cc.Vec2): number {
        for (let i = 0; i < this.shelfVisuals.length; i++) {
            if (this.shelfVisuals[i].rect.contains(local)) {
                return this.shelfVisuals[i].slotIndex;
            }
        }
        return -1;
    }

    private hitTestBuffer(local: cc.Vec2): number {
        for (let i = 0; i < this.bufferVisuals.length; i++) {
            if (this.bufferVisuals[i].rect.contains(local)) {
                return this.bufferVisuals[i].index;
            }
        }
        return -1;
    }

    private shakeNode(target: cc.Node): void {
        const ox = target.x;
        cc.Tween.stopAllByTarget(target);
        cc.tween(target)
            .to(0.04, { x: ox - 7 })
            .to(0.05, { x: ox + 7 })
            .to(0.05, { x: ox - 5 })
            .to(0.04, { x: ox })
            .start();
    }
}
