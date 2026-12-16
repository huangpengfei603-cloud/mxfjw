/**
 * WeChat MiniGame Open Data Context (Friends Leaderboard) for 喵星分拣屋.
 * Automatically bundled by Cocos Creator 2.4.x via build-templates/wechatgame/.
 * Pure Canvas 2D — zero dependencies, zero server cost.
 */
(function () {
    if (typeof wx === 'undefined' || !wx.getSharedCanvas) {
        return;
    }

    var sharedCanvas = wx.getSharedCanvas();
    var ctx = sharedCanvas.getContext('2d');

    var cachedFriends = [];
    var currentMetric = 'stars'; // 'stars' | 'endless'
    var currentPage = 0;
    var PAGE_SIZE = 6;
    var avatarCache = {};
    var hasLoaded = false;

    function parseKV(kvList, key) {
        if (!kvList) return 0;
        for (var i = 0; i < kvList.length; i++) {
            if (kvList[i].key === key) {
                var n = parseInt(kvList[i].value, 10);
                return isNaN(n) ? 0 : n;
            }
        }
        return 0;
    }

    function drawRoundRect(x, y, w, h, r, fill, stroke, lineW) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        if (fill) {
            ctx.fillStyle = fill;
            ctx.fill();
        }
        if (stroke) {
            ctx.lineWidth = lineW || 2;
            ctx.strokeStyle = stroke;
            ctx.stroke();
        }
    }

    function getAvatar(url) {
        if (!url) return null;
        if (avatarCache[url]) return avatarCache[url];
        var img = wx.createImage();
        var record = { img: img, loaded: false };
        avatarCache[url] = record;
        img.onload = function () {
            record.loaded = true;
            render();
        };
        img.src = url;
        return record;
    }

    function sortFriends(list) {
        var copy = list.slice();
        copy.sort(function (a, b) {
            if (currentMetric === 'stars') {
                if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
                return b.maxLevel - a.maxLevel;
            }
            if (b.endlessWave !== a.endlessWave) return b.endlessWave - a.endlessWave;
            return b.endlessScore - a.endlessScore;
        });
        return copy;
    }

    function render() {
        var w = sharedCanvas.width || 580;
        var h = sharedCanvas.height || 520;
        ctx.clearRect(0, 0, w, h);

        if (!hasLoaded) {
            ctx.fillStyle = '#7C4A22';
            ctx.font = 'bold 24px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('正在拉取微信好友战绩...', w * 0.5, h * 0.45);
            return;
        }

        var sorted = sortFriends(cachedFriends);
        if (sorted.length === 0) {
            drawRoundRect(20, h * 0.3, w - 40, 140, 20, '#FFF8EA', '#D9B68C', 2.5);
            ctx.fillStyle = '#7C4A22';
            ctx.font = 'bold 24px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('暂时还没有好友加入分拣屋', w * 0.5, h * 0.3 + 52);
            ctx.fillStyle = '#A6744C';
            ctx.font = '20px sans-serif';
            ctx.fillText('快点击下方按钮邀请微信好友一起冲榜吧！', w * 0.5, h * 0.3 + 96);
            return;
        }

        var totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
        if (currentPage >= totalPages) currentPage = totalPages - 1;
        if (currentPage < 0) currentPage = 0;

        var start = currentPage * PAGE_SIZE;
        var rowH = Math.floor((h - 46) / PAGE_SIZE);
        var cardH = rowH - 10;

        for (var i = 0; i < PAGE_SIZE; i++) {
            var idx = start + i;
            if (idx >= sorted.length) break;
            var item = sorted[idx];
            var rank = idx + 1;
            var y = 6 + i * rowH;

            var bg = rank === 1 ? '#FFF4D6' : rank === 2 ? '#F6F7FA' : rank === 3 ? '#FDEEE4' : '#FFFBF2';
            var border = rank === 1 ? '#F59E0B' : rank === 2 ? '#94A3B8' : rank === 3 ? '#D97706' : '#DEC3A1';
            drawRoundRect(8, y, w - 16, cardH, 16, bg, border, 2.2);

            // Rank badge
            var badgeCol = rank === 1 ? '#F59E0B' : rank === 2 ? '#94A3B8' : rank === 3 ? '#D97706' : '#E7D5BE';
            var rankTextCol = rank <= 3 ? '#FFFFFF' : '#7C4A22';
            drawRoundRect(22, y + (cardH - 38) * 0.5, 42, 38, 12, badgeCol);
            ctx.fillStyle = rankTextCol;
            ctx.font = 'bold 22px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('' + rank, 43, y + cardH * 0.5 + 1);

            // Circular Avatar
            var avR = Math.min(24, Math.floor((cardH - 14) * 0.5));
            var avX = 104;
            var avY = y + cardH * 0.5;
            ctx.save();
            ctx.beginPath();
            ctx.arc(avX, avY, avR, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            var av = getAvatar(item.avatarUrl);
            if (av && av.loaded) {
                ctx.drawImage(av.img, avX - avR, avY - avR, avR * 2, avR * 2);
            } else {
                ctx.fillStyle = '#FDBA74';
                ctx.fillRect(avX - avR, avY - avR, avR * 2, avR * 2);
            }
            ctx.restore();
            ctx.beginPath();
            ctx.arc(avX, avY, avR, 0, Math.PI * 2);
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#C6925C';
            ctx.stroke();

            // Nickname
            var nick = item.nickname || '喵星店长';
            if (nick.length > 9) nick = nick.slice(0, 8) + '…';
            ctx.fillStyle = '#5C3D26';
            ctx.font = 'bold 22px sans-serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(nick, 142, y + cardH * 0.5 - 10);

            ctx.fillStyle = '#9C724E';
            ctx.font = '16px sans-serif';
            var subStr =
                currentMetric === 'stars'
                    ? '闯关至第 ' + item.maxLevel + ' 关'
                    : '无尽最高分 ' + item.endlessScore;
            ctx.fillText(subStr, 142, y + cardH * 0.5 + 14);

            // Main metric value on right
            ctx.fillStyle = '#EA580C';
            ctx.font = 'bold 24px sans-serif';
            ctx.textAlign = 'right';
            var valStr =
                currentMetric === 'stars'
                    ? '★ ' + item.totalStars + ' 星'
                    : item.endlessWave + ' 波';
            ctx.fillText(valStr, w - 28, y + cardH * 0.5);
        }

        // Page indicator at bottom
        ctx.fillStyle = '#9C724E';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('第 ' + (currentPage + 1) + ' / ' + totalPages + ' 页（共 ' + sorted.length + ' 位好友）', w * 0.5, h - 18);
    }

    function fetchFriends() {
        if (!wx.getFriendCloudStorage) {
            hasLoaded = true;
            render();
            return;
        }
        wx.getFriendCloudStorage({
            keyList: ['totalStars', 'maxLevel', 'endlessWave', 'endlessScore'],
            success: function (res) {
                var list = (res && res.data) || [];
                cachedFriends = [];
                for (var i = 0; i < list.length; i++) {
                    var u = list[i];
                    cachedFriends.push({
                        nickname: u.nickname || '好友',
                        avatarUrl: u.avatarUrl || '',
                        totalStars: parseKV(u.KVDataList, 'totalStars'),
                        maxLevel: Math.max(1, parseKV(u.KVDataList, 'maxLevel')),
                        endlessWave: parseKV(u.KVDataList, 'endlessWave'),
                        endlessScore: parseKV(u.KVDataList, 'endlessScore'),
                    });
                }
                hasLoaded = true;
                render();
            },
            fail: function () {
                hasLoaded = true;
                render();
            },
        });
    }

    wx.onMessage(function (msg) {
        if (!msg || !msg.type) return;
        if (msg.type === 'RENDER_RANK') {
            currentMetric = msg.metric === 'endless' ? 'endless' : 'stars';
            currentPage = 0;
            render();
            fetchFriends();
        } else if (msg.type === 'PAGE_DELTA') {
            currentPage += msg.delta || 0;
            render();
        } else if (msg.type === 'CLEAR') {
            ctx.clearRect(0, 0, sharedCanvas.width || 580, sharedCanvas.height || 520);
        }
    });
})();
