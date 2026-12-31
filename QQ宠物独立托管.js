/**
 * QQ 宠物纯手机独立托管脚本 v2.0.0（AutoJs6 v6.8.1 + PP-OCRv5 离线插件版）
 * 免 Root / 零注入 / 不改 QQ / 全面适配新版「出门玩法」v2 UI + AlarmClock 零误差唤醒
 *
 * v2.0.0 核心特性：
 * - 适配新版学园页：「智力 / 力量 / 魅力」三页签直选，优先挑紫框隐藏职业课程（如力量「武术家」基础拳法训练 +43）
 * - 适配新版职业小镇：2×2「工作委托」自动白嫖「今日可免费刷新一次」，自动挑选最高金币委托（严禁雇佣/买刷新券）
 * - 适配新版进行中/结算页：识别「制作中/工作中 MM:SS」、「恭喜完成 / 再学一次 / 再次打工」，精确记录属性/学分/工分/金币
 * - 修复毕业升年级死循环：隐藏悬浮条后按高→低遍历学园建筑，遇到已毕业「去找同学玩」关闭继续试下一所
 * - 硬件级精确唤醒：AlarmManager.setAlarmClock() 穿透鸿蒙 PowerGenie 休眠与 Doze（实测误差 0s）
 * - 再次启动本脚本会自动停止旧实例，避免重复多开
 */

"auto";

// ===================== 防止重复多开 =====================
(function stopDuplicates() {
    let me = engines.myEngine();
    engines.all().forEach(function (e) {
        if (e.id !== me.id && String(e.getSource()).indexOf("QQ宠物独立托管") >= 0) {
            e.forceStop();
        }
    });
})();

// ===================== 用户可调配置 =====================
const CONFIG = {
    version: "2.6.0",
    subject: "力量",             // 主修科目："力量" | "智力" | "魅力"
    moodThreshold: 90,           // 上课前心情必须 >= 此值，不足则先抚摸/「附近走走」冒险补心情（绝不上低心情课）
    enableSelfPet: true,         // 心情不足时先免费抚摸自己宠物（每日上限 10 次，零社交）
    autoUseItems: true,          // 自动使用库存活动道具（高钙奶/酸奶/时间沙漏/+500金币）
    skipItemsWhenFatigued: true, // 疲劳期禁用 +500金币 与时间沙漏（避免浪费在 10% 收益阶段）
    useAttrBoostWhenFatigued: true, // 高钙奶/酸奶加固定 +1 力量，疲劳期也照用，全力拉满力量增速！
    useAttrBoostOnStudy: true,   // 学习时自动用高钙奶/酸奶（第 1 杯必拿 A+ 评价，总上限=学习分钟数）
    maxMilkPerClass: 1,          // 官方规则：每节喝 1 杯高钙奶即必拿 A+，分给多节课收益远高于单节喝完！
    maxYogurtPerClass: 60,       // 酸奶支持连续追加（实际受课程分钟数上限自动限制）
    useCoinBoostOnWork: true,    // 高收益非疲劳打工（>=45分钟）时自动用 +500金币 咖啡/奶茶
    maxCoinBoostPerWork: 0,      // 0 = 按官方规则自动算 Math.floor(durMin / 10)（45m=4杯，240m=24杯！）
    useHourglass: true,          // 非疲劳高收益窗口自动用时间沙漏（-1分钟）加速，多塞满速课
    useHourglassOnWork: false,   // 沙漏只留给非疲劳「力量课」，不再烧在打工上！
    maxHourglassPerActivity: 30, // 单次活动最多消耗沙漏数量（且自动保留 >=2 分钟避免过度消耗）
    autoPromoteWork: true,       // 官方规则：工分满额后不再累积，进入打工页发现 工分>=上限 自动尝试晋升
    preferJobCourse: true,       // v2 学园优先挑隐藏/进阶职业徽章课程（如力量型「武术家」+43）
    useFreeWorkRefresh: true,    // v2 职业小镇看到「今日可免费刷新一次」自动免费刷新（绝不花券或雇佣）
    coinThreshold: 100,          // 硬底线：任何时候金币 < 此值（连课都付不起）必打工
    coinReserveTarget: 800,      // 最优解储备金：趁「非疲劳 100% 满收益」金币 < 800 先打工攒够学费（1单+1360顶疲劳10单！），疲劳期绝不浪费4h打工
    energyThreshold: 75,         // 体力低于此值开始喂食
    energyTarget: 90,            // 喂食到 >= 此值停止
    cleanThreshold: 75,          // 清洁低于此值开始洗澡
    cleanTarget: 90,             // 洗澡到 >= 此值停止
    workLocation: "auto",         // "auto" = 按主修属性自动挑最高收益已解锁地点（也可填具体地点名）
    workDuration: "45分钟",       // 打工时长："10分钟"（攒金币最快）| "45分钟"（升星级工分高）| "2小时"
    enableAdventure: true,       // 每日学满后自动冒险（已开启）
    enableDailyGift: true,       // 每日衣橱免费礼包（已开启，不看广告）
    enableEncourage: true,       // 学习/打工时顺手鼓励宠物（已开启）
    enableFriendBag: true,       // 低频巡检好友家福袋（已开启，不踩/不摸/不PK/不雇佣）
    friendBagIntervalMin: 30,    // 好友福袋巡检间隔（分钟）
    maxFriendBagSweep: 8,        // 单轮最多顺访好友数（低风险不刷屏）
    encourageBurstCount: 3,      // 每次活动顺手鼓励宠物次数
    autoExchangeFood: true,      // 饼干/香皂不足时自动用金币兑换（已开启）
    dailyStudyHours: 0,          // 每日学习上限（0 = 不限时，疲劳也照常全力学力量！）
    activeStartHour: 0,          // 每日开始时间（00:00，24 小时运行）
    activeEndMin: 23 * 60 + 59,  // 每日结束时间（23:59，24 小时运行）
    bagIntervalMin: 10,          // 自己家福袋巡检间隔（分钟）
    careIntervalMin: 5,          // 护理检查间隔（分钟）
    emptyItemCooldownMin: 30,    // 饼干/香皂耗尽后的冷却时间（分钟，避免反复空开面板）
    wakeBufferSec: 12,           // 活动结束倒计时额外缓冲秒数
    maxSleepMin: 60,             // 单次息屏深睡上限（分钟；<=60m 的课/打工一次睡到结束）
    useAlarmClock: true,         // 优先使用 AlarmManager.setAlarmClock 穿透鸿蒙休眠/Doze 准点唤醒
    autoScreenOff: true,         // 任务执行完进入等待后立刻主动熄屏省电，等到下次闹钟再亮屏（免 Root 无障碍锁屏）
    maxFeedSteps: 8,             // 单次喂食最多点击次数
    maxScrubRounds: 18,          // 单次洗澡最多搓洗回合
    checkModeOnly: false,        // 设为 true 时只执行一轮自检并退出
};

// ===================== 运行状态 =====================
const W = device.width;
const H = device.height;
const STORE = storages.create("qqpet_mobile_pro");
const LOG_FILE = "/sdcard/QQ宠物托管日志.txt";
const MAX_LOG_BYTES = 200 * 1024;

let running = true;
let paused = false;
let lastBagAt = 0;
let lastFriendBagAt = 0;
let lastCareAt = 0;
let biscuitEmptyUntil = 0;
let soapEmptyUntil = 0;
let floatyWin = null;
let ocrReady = false;
let activeOcrMode = "auto";
let cpuWakeLock = null;
let lastSettledCoinGain = 0;
let lastSettledCoinAt = 0;
let activeAlarmPi = null;
let activeAlarmReceiver = null;
const MY_ENGINE_ID = (function () {
    try { return Number(engines.myEngine().id) || 1; } catch (e) { return Math.floor(Math.random() * 9000) + 1; }
})();
const ALARM_REQ_CODE = 260000 + (Math.abs(MY_ENGINE_ID) % 9000) * 2;
const ALARM_ACTION = "com.qqpet.mobile.ALARM_WAKE_" + ALARM_REQ_CODE;

// 不同主修属性对应的官方职业小镇打工优先级（隐藏职业 > 进阶职业 > 基础兜底，数据核自 fivepet.cn）
const WORK_PRIORITY_BY_SUBJECT = {
    "力量": ["竹影武馆", "咕噜厨房", "风铃旅社"],
    "智力": ["云朵梦舍", "星尘魔法塔", "迷雾侦探所", "风铃旅社"],
    "魅力": ["闪耀星屋", "彩虹画室", "风铃旅社"],
};
function getWorkCandidates() {
    if (CONFIG.workLocation && CONFIG.workLocation !== "auto") {
        let base = [CONFIG.workLocation];
        if (base.indexOf("风铃旅社") < 0) base.push("风铃旅社");
        return base;
    }
    return WORK_PRIORITY_BY_SUBJECT[CONFIG.subject] || ["风铃旅社"];
}

// 不同主修属性对应的官方职业分支信息（数据核自 fivepet.cn）
const BRANCH_META = {
    "力量": { branch: "力量型", advJob: "大厨(咕噜厨房)", hiddenJob: "武术家(竹影武馆)", jobBadges: ["武术家", "大厨", "厨师"] },
    "智力": { branch: "智力型", advJob: "侦探/大魔法师", hiddenJob: "梦境旅人(云朵梦舍)", jobBadges: ["梦境", "魔法师", "侦探"] },
    "魅力": { branch: "魅力型", advJob: "画家(彩虹画室)", hiddenJob: "大明星(闪耀星屋)", jobBadges: ["大明星", "明星", "画家"] },
};

// fivepet.cn 实测官方短课表：[阶段, 年级名, 满学分, 短课分钟, 学分/节, 基础属性/节, 学费/节]
const SCHOOL_GRADES = [
    ["初级学园", "初1", 30, 10, 10, 2, 15],
    ["初级学园", "初2", 120, 10, 10, 4, 17],
    ["初级学园", "初3", 180, 10, 10, 6, 19],
    ["初级学园", "初4", 240, 10, 10, 8, 22],
    ["初级学园", "初5", 300, 10, 10, 10, 24],
    ["中级学园", "中1", 360, 20, 20, 12, 52],
    ["中级学园", "中2", 480, 20, 20, 14, 56],
    ["中级学园", "中3", 600, 20, 20, 16, 60],
    ["中级学园", "中4", 720, 20, 20, 18, 66],
    ["中级学园", "中5", 840, 20, 20, 20, 70],
    ["高级学园", "高1", 960, 30, 30, 22, 105],
    ["高级学园", "高2", 1080, 30, 30, 24, 114],
    ["高级学园", "高3", 1200, 30, 30, 26, 123],
    ["高级学园", "高4", 1320, 30, 30, 28, 132],
    ["高级学园", "高5", 1440, 30, 30, 30, 141],
    ["进修学院", "研修生I", 1680, 45, 45, 32, 162],
    ["进修学院", "研修生II", 1920, 45, 45, 34, 175],
    ["进修学院", "研修生III", 2160, 45, 45, 36, 188],
];

// 不同学园阶段短课三栏顺序映射（实测表）
const STAGE_ORDER = {
    "初级学园": { "力量": 0, "智力": 1, "魅力": 2 },
    "中级学园": { "力量": 0, "智力": 1, "魅力": 2 },
    "高级学园": { "魅力": 0, "力量": 1, "智力": 2 },
    "进修学院": { "力量": 0, "魅力": 1, "智力": 2 },
};

// ===================== 日志 & 唤醒锁 =====================
function _appendLog(s) {
    try {
        let f = new java.io.File(LOG_FILE);
        if (f.exists() && f.length() > MAX_LOG_BYTES) {
            files.write(LOG_FILE, "");
        }
        let ts = new Date().toTimeString().slice(0, 8);
        files.append(LOG_FILE, "[" + ts + "] " + s + "\n");
    } catch (e) {}
}

function setStatus(s) {
    log("[QQ宠] " + s);
    _appendLog(s);
    try {
        let fLine = "";
        try { fLine = formatForecastShort(); } catch (e) {}
        ui.run(function () {
            if (floatyWin && floatyWin.txt) {
                floatyWin.txt.setText((paused ? "⏸ " : "🐾 ") + s);
            }
            if (floatyWin && floatyWin.sub && fLine) {
                floatyWin.sub.setText(fLine);
            }
        });
    } catch (e) {}
}

function acquireCpuWakeLock() {
    try {
        let pm = context.getSystemService(android.content.Context.POWER_SERVICE);
        if (pm.isPowerSaveMode && pm.isPowerSaveMode()) {
            _appendLog("警告: 系统「省电模式」已开启！息屏可能冻结定时器，请关闭省电模式");
        }
        if (!cpuWakeLock) {
            cpuWakeLock = pm.newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "qqpet:mobile_cpu");
        }
        if (!cpuWakeLock.isHeld()) {
            cpuWakeLock.acquire();
            _appendLog("已开启 CPU 唤醒锁（息屏不断定时器）");
        }
    } catch (e) {
        _appendLog("CPU 唤醒锁获取失败: " + e);
    }
}
function releaseCpuWakeLock() {
    try {
        if (cpuWakeLock && cpuWakeLock.isHeld()) cpuWakeLock.release();
    } catch (e) {}
}
function cancelActiveAlarm() {
    try {
        if (activeAlarmPi) {
            let am = context.getSystemService(android.content.Context.ALARM_SERVICE);
            am.cancel(activeAlarmPi);
            activeAlarmPi = null;
        }
    } catch (e) {}
    try {
        if (activeAlarmReceiver) {
            context.unregisterReceiver(activeAlarmReceiver);
            activeAlarmReceiver = null;
        }
    } catch (e) {}
}

// ===================== 纯原生 Android Bitmap OCR（免 OpenCV） =====================
function _clipBitmap(img, x, y, w, h, upscale) {
    let bm = img.getBitmap();
    let bw = bm.getWidth(), bh = bm.getHeight();
    x = Math.max(0, Math.min(bw - 10, Math.round(x)));
    y = Math.max(0, Math.min(bh - 10, Math.round(y)));
    w = Math.max(10, Math.min(bw - x, Math.round(w)));
    h = Math.max(10, Math.min(bh - y, Math.round(h)));
    let crop = android.graphics.Bitmap.createBitmap(bm, x, y, w, h);
    let finalBm = crop;
    if (upscale && upscale > 1) {
        finalBm = android.graphics.Bitmap.createScaledBitmap(crop, Math.round(w * upscale), Math.round(h * upscale), true);
        crop.recycle();
    }
    return org.autojs.autojs.core.image.ImageWrapper.ofBitmap(finalBm);
}

function initOcr() {
    let candidates = ["paddle", "mlkit", "rapid", "auto"];
    for (let i = 0; i < candidates.length; i++) {
        try {
            ocr.mode = candidates[i];
            let tiny = captureScreen();
            if (tiny) {
                let c = _clipBitmap(tiny, 0, 0, 64, 32, 1);
                try {
                    ocr.detect(c);
                    ocrReady = true;
                    activeOcrMode = candidates[i];
                    _appendLog("OCR 引擎就绪: " + activeOcrMode);
                    return true;
                } finally {
                    c.recycle();
                    tiny.recycle();
                }
            }
        } catch (e) {
            _appendLog("OCR 引擎 " + candidates[i] + " 不可用: " + e);
        }
    }
    _appendLog("警告: 未检测到可用 OCR 插件，请安装 PP-OCRv5 插件");
    return false;
}

// ===================== 基础工具 =====================
function rand(a, b) { return a + Math.random() * (b - a); }
function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
function rsleep(minMs, maxMs) { sleep(randInt(minMs, maxMs)); }
function jitterTap(x, y) {
    let jx = Math.max(1, Math.min(W - 2, Math.round(x + rand(-4, 4))));
    let jy = Math.max(1, Math.min(H - 2, Math.round(y + rand(-4, 4))));
    press(jx, jy, randInt(55, 110));
}
function clickNode(node) {
    if (!node) return false;
    let b = node.bounds();
    if (b.width() <= 0 || b.height() <= 0) return false;
    jitterTap(b.centerX(), b.centerY());
    return true;
}
function findFirstDesc(names, timeoutMs) {
    timeoutMs = timeoutMs || 0;
    let deadline = Date.now() + timeoutMs;
    do {
        for (let i = 0; i < names.length; i++) {
            let n = desc(names[i]).findOnce();
            if (n) return n;
        }
        if (timeoutMs > 0) sleep(250);
    } while (Date.now() < deadline);
    return null;
}
function isActiveTime() {
    let now = new Date();
    let mins = now.getHours() * 60 + now.getMinutes();
    return mins >= CONFIG.activeStartHour * 60 && mins <= CONFIG.activeEndMin;
}
function secondsUntilActiveStart() {
    let now = new Date();
    let target = new Date(now.getTime());
    target.setHours(CONFIG.activeStartHour, 0, 5, 0);
    if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
    return Math.max(60, Math.round((target.getTime() - now.getTime()) / 1000));
}
function todayKey() {
    let d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}
function getTodayStudyMin() { return STORE.get("study_min_" + todayKey(), 0); }
function addTodayStudyMin(m) {
    if (m > 0) STORE.put("study_min_" + todayKey(), getTodayStudyMin() + m);
}
function incStat(field, delta) {
    let k = "stat_" + field + "_" + todayKey();
    STORE.put(k, STORE.get(k, 0) + (delta || 1));
}
function getStat(field) {
    return STORE.get("stat_" + field + "_" + todayKey(), 0);
}
function isWardrobeDoneToday() {
    return STORE.get("wardrobe_done_" + todayKey(), false);
}
function markWardrobeDoneToday() {
    STORE.put("wardrobe_done_" + todayKey(), true);
}
function logDailySummary() {
    let msg = "今日统计: 学习 " + getStat("classes") + " 节(" + getTodayStudyMin() + "分)" +
        " · 打工 " + getStat("works") + " 次" +
        " · 冒险 " + getStat("advs") + " 次" +
        " · 福袋 " + getStat("bags") + " 次" +
        " · 衣橱免费礼包 " + (isWardrobeDoneToday() ? "已领" : "待领");
    _appendLog(msg);
    try {
        let fc = computeBranchForecast();
        if (fc) {
            _appendLog("预测[" + fc.branch + "·" + fc.hiddenJob + "]: 当前 " + fc.attrName + " " +
                fc.current + "(" + fc.grade + ", " + fc.source + "≈+" + fc.dailyRate + "/天) · 1天后≈" + fc.d1.val + "(" + fc.d1.grade +
                ") · 7天后≈" + fc.d7.val + "(" + fc.d7.grade + ") · 30天后≈" + fc.d30.val + "(" + fc.d30.grade + ")");
        }
    } catch (e) {}
}

// ===================== 智能分支属性预测（力量型/智力型/魅力型） =====================
function _getAttr(name) { return STORE.get("attr_" + name, 0); }
function _setAttr(name, val) {
    if (typeof val === "number" && !isNaN(val) && val >= 0) STORE.put("attr_" + name, Math.round(val));
}
function _getTotalCredits() { return STORE.get("total_credits", 0); }
function _addCredits(c) {
    if (c > 0) STORE.put("total_credits", _getTotalCredits() + Math.round(c));
}
function _syncGradeFromTitle(stage, gradeNum) {
    if (!stage) return;
    let targetName = null;
    if (stage === "初级学园") targetName = "初" + gradeNum;
    else if (stage === "中级学园") targetName = "中" + gradeNum;
    else if (stage === "高级学园") targetName = "高" + gradeNum;
    else if (stage === "进修学院") targetName = "研修生I";
    if (!targetName) return;
    let cum = 0;
    for (let i = 0; i < SCHOOL_GRADES.length; i++) {
        if (SCHOOL_GRADES[i][1] === targetName) {
            if (_getTotalCredits() < cum) STORE.put("total_credits", cum);
            STORE.put("grade_idx_hint", i);
            return;
        }
        cum += SCHOOL_GRADES[i][2];
    }
}
function _locateGrade(totalCredits) {
    let rem = Math.max(0, totalCredits);
    let hint = STORE.get("grade_idx_hint", 0);
    let sum = 0;
    for (let i = 0; i < SCHOOL_GRADES.length; i++) {
        let need = SCHOOL_GRADES[i][2];
        if (rem < need) {
            let idx = Math.max(i, Math.min(hint, SCHOOL_GRADES.length - 1));
            return { idx: idx, cred: idx === i ? rem : 0 };
        }
        rem -= need;
        sum += need;
    }
    let last = SCHOOL_GRADES.length - 1;
    return { idx: last, cred: rem % SCHOOL_GRADES[last][2] };
}
function _simulateAttr(gradeIdx, gradeCred, startVal, hours, bonusMult) {
    let remMin = Math.max(0, hours * 60);
    let idx = gradeIdx, cred = gradeCred, val = startVal;
    while (remMin > 0) {
        let g = SCHOOL_GRADES[idx]; // [stage, name, need, dur, credGain, baseAttr, fee]
        let step = g[3] + 1.2;      // 加上约 1.2 分钟结课/切课开销
        if (remMin < step) {
            val += g[5] * bonusMult * (remMin / step);
            break;
        }
        remMin -= step;
        val += g[5] * bonusMult;
        cred += g[4];
        if (cred >= g[2]) {
            cred -= g[2];
            if (idx < SCHOOL_GRADES.length - 1) idx++;
        }
    }
    return { val: Math.round(val), grade: SCHOOL_GRADES[idx][1] };
}
function _shortNum(n) {
    if (n >= 10000) return (n / 10000).toFixed(1) + "万";
    if (n >= 1000) return (n / 1000).toFixed(1) + "k";
    return String(n);
}
function getActiveBranchAttr() {
    // 优先使用 CONFIG.subject，若三项已校准且某项明显占优则提示该分支
    let s = CONFIG.subject || "力量";
    if (BRANCH_META[s]) return s;
    let best = "力量", bestV = -1;
    ["力量", "智力", "魅力"].forEach(function (k) {
        let v = _getAttr(k);
        if (v > bestV) { bestV = v; best = k; }
    });
    return best;
}
function _recordAttrSnapshot(name, val) {
    try {
        let key = "attr_hist_" + name;
        let arr = STORE.get(key, []);
        if (!Array.isArray(arr)) arr = [];
        let now = Date.now();
        // 至少间隔 5 分钟记一次，最多保留 14 天 / 200 条
        if (arr.length && (now - arr[arr.length - 1].t) < 5 * 60 * 1000 && arr[arr.length - 1].v === Math.round(val)) {
            return;
        }
        arr.push({ t: now, v: Math.round(val) });
        let cutoff = now - 14 * 24 * 3600 * 1000;
        arr = arr.filter(function (p) { return p && p.t >= cutoff && typeof p.v === "number"; });
        if (arr.length > 200) arr = arr.slice(arr.length - 200);
        STORE.put(key, arr);
    } catch (e) {}
}

function _getBaselineDailyGain(gradeName) {
    // 基于新版 v2 含疲劳与打工的实测日均增速（2026-12-30 中3实测 1834→2182 = +348/天）
    if (!gradeName) return 350;
    if (gradeName.indexOf("初") === 0) return 220;
    if (gradeName.indexOf("中") === 0) return 350;
    if (gradeName.indexOf("高") === 0) return 460;
    return 560; // 进修学院
}

function _estimateDailyGain(attrName, gradeName) {
    let base = _getBaselineDailyGain(gradeName);
    try {
        let arr = STORE.get("attr_hist_" + attrName, []);
        if (Array.isArray(arr) && arr.length >= 2) {
            let newest = arr[arr.length - 1];
            // 优先选 >= 12 小时跨度的最早有效样本，消除白天/夜里单小时波动
            let oldest = arr[0];
            let spanH = (newest.t - oldest.t) / 3600000;
            if (spanH >= 12 && newest.v >= oldest.v) {
                let realRate = (newest.v - oldest.v) / (spanH / 24);
                // 过滤异常值，跨度 >= 24h 完全以实测为准，12~24h 与基准平滑融合
                if (realRate >= 80 && realRate <= 900) {
                    let w = Math.min(1, spanH / 24);
                    return { rate: Math.round(realRate * w + base * (1 - w)), source: "实测" };
                }
            }
        }
    } catch (e) {}
    return { rate: base, source: "v2基准" };
}

function _predictGradeAfter(loc, addDays) {
    // 实测含疲劳日均学分约 +260~320/天，按保守 280/天 估升年级（不再用旧版 16h×20m 虚高模拟）
    let idx = loc.idx, rem = loc.cred + addDays * 280;
    while (idx < SCHOOL_GRADES.length - 1 && rem >= SCHOOL_GRADES[idx][2]) {
        rem -= SCHOOL_GRADES[idx][2];
        idx++;
    }
    return SCHOOL_GRADES[idx][1];
}

function computeBranchForecast() {
    let attrName = getActiveBranchAttr();
    let meta = BRANCH_META[attrName] || BRANCH_META["力量"];
    let curVal = _getAttr(attrName);
    let loc = _locateGrade(_getTotalCredits());
    let gradeName = SCHOOL_GRADES[loc.idx][1];
    let est = _estimateDailyGain(attrName, gradeName);
    let r = est.rate;
    // 7/30 天按升年级略有提速（温和系数 1.08 / 1.18，避免拍脑袋虚高）
    return {
        attrName: attrName,
        branch: meta.branch,
        hiddenJob: meta.hiddenJob,
        current: curVal,
        grade: gradeName,
        dailyRate: r,
        source: est.source,
        d1: { val: Math.round(curVal + r * 1), grade: _predictGradeAfter(loc, 1) },
        d7: { val: Math.round(curVal + r * 7 * 1.08), grade: _predictGradeAfter(loc, 7) },
        d30: { val: Math.round(curVal + r * 30 * 1.18), grade: _predictGradeAfter(loc, 30) },
    };
}
function formatForecastShort() {
    let fc = computeBranchForecast();
    if (!fc) return "";
    return "📊 " + fc.branch + " " + fc.current + "(" + fc.grade + ") | 1天:" +
        _shortNum(fc.d1.val) + " 7天:" + _shortNum(fc.d7.val) + " 30天:" + _shortNum(fc.d30.val);
}

// 从结算页实时累加属性、学分、工分与金币（兼容 v2「恭喜完成」content-desc 与 OCR 兜底）
function parseAndRecordSettlement() {
    let gotCred = 0, gotAttr = null, gotVal = 0, gotWork = 0, gotCoin = 0;
    // 1) 优先读取 v2 结算页精准无障碍节点（如 desc='学分 +50' / '力量 +43' / '工分 +41' / '金币 +341'）
    try {
        let all = descMatches(/.+/).find();
        for (let i = 0; i < all.size(); i++) {
            let d = String(all.get(i).desc() || "").replace(/\s+/g, "");
            let mc = d.match(/学分\+(\d+)/);
            if (mc && parseInt(mc[1], 10) > gotCred) gotCred = parseInt(mc[1], 10);
            let ma = d.match(/(力量|智力|魅力)\+(\d+)/);
            if (ma) { gotAttr = ma[1]; gotVal = parseInt(ma[2], 10); }
            let mw = d.match(/工分\+(\d+)/);
            if (mw && parseInt(mw[1], 10) > gotWork) gotWork = parseInt(mw[1], 10);
            let mcoin = d.match(/金币\+(\d+)/);
            if (mcoin && parseInt(mcoin[1], 10) > gotCoin) gotCoin = parseInt(mcoin[1], 10);
        }
    } catch (e) {}

    // 2) 若节点未读全，OCR 兜底（覆盖 v1/v2 结算页 0.42~0.85H）
    if (gotCred === 0 && gotVal === 0 && gotWork === 0 && gotCoin === 0) {
        let img = grabScreen();
        if (img) {
            try {
                let items = ocrRegion(img, 0.0, 0.42, 1.0, 0.85, 1);
                for (let i = 0; i < items.length; i++) {
                    let t = items[i].text;
                    let mc = t.match(/学分\+(\d+)/);
                    if (mc && parseInt(mc[1], 10) > gotCred) gotCred = parseInt(mc[1], 10);
                    let ma = t.match(/(力量|智力|魅力)\+(\d+)/);
                    if (ma) { gotAttr = ma[1]; gotVal = parseInt(ma[2], 10); }
                    let mw = t.match(/工分\+(\d+)/);
                    if (mw && parseInt(mw[1], 10) > gotWork) gotWork = parseInt(mw[1], 10);
                    let mcoin = t.match(/金币\+(\d+)/);
                    if (mcoin && parseInt(mcoin[1], 10) > gotCoin) gotCoin = parseInt(mcoin[1], 10);
                }
            } finally {
                img.recycle();
            }
        }
    }
    if (gotCred > 0) _addCredits(gotCred);
    if (gotAttr && gotVal > 0) {
        let newTotal = _getAttr(gotAttr) + gotVal;
        _setAttr(gotAttr, newTotal);
        _recordAttrSnapshot(gotAttr, newTotal);
        _appendLog("成绩单实录: " + gotAttr + "+" + gotVal + (gotCred > 0 ? " 学分+" + gotCred : "") +
            " → 累计 " + newTotal);
    } else if (gotWork > 0 || gotCoin > 0) {
        if (gotCoin > 0) {
            lastSettledCoinGain = gotCoin;
            lastSettledCoinAt = Date.now();
        }
        _appendLog("打工结算实录: " + (gotCoin > 0 ? "金币+" + gotCoin + " " : "") + (gotWork > 0 ? "工分+" + gotWork : ""));
    }
}

// 首次运行从「宠物资料 → 职业」自动校准真实 力量/智力/魅力 初始值（无硬编码个人数据）
function syncAttrsFromCareerIfNeeded(force) {
    if (!force && STORE.get("attrs_calibrated_v1", false)) return false;
    if (!ensureMainPage()) return false;
    let prof = desc("宠物资料").findOne(1500);
    if (!prof) return false;
    setFloatyVisible(false);
    try {
        clickNode(prof);
        rsleep(1500, 2200);
        let career = desc("职业").findOne(1500);
        if (career) {
            clickNode(career);
            rsleep(1500, 2200);
        }
        let img = grabScreen();
        if (img) {
            let items = ocrAll(img);
            img.recycle();
            let parsed = {};
            ["力量", "智力", "魅力"].forEach(function (name) {
                for (let i = 0; i < items.length; i++) {
                    let m = items[i].text.match(new RegExp(name + "\\D{0,2}(\\d{1,5})"));
                    if (m) { parsed[name] = parseInt(m[1], 10); break; }
                }
            });
            if (parsed["力量"] !== undefined || parsed["智力"] !== undefined || parsed["魅力"] !== undefined) {
                ["力量", "智力", "魅力"].forEach(function (k) {
                    if (parsed[k] !== undefined) _setAttr(k, parsed[k]);
                });
                STORE.put("attrs_calibrated_v1", true);
                _appendLog("职业页校准成功: 力=" + _getAttr("力量") + " 智=" + _getAttr("智力") + " 魅=" + _getAttr("魅力"));
                ensureMainPage();
                return true;
            }
        }
        ensureMainPage();
        return false;
    } finally {
        setFloatyVisible(true);
    }
}
function formatClock(ts) {
    let d = new Date(ts);
    let p = function (n) { return (n < 10 ? "0" : "") + n; };
    return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
}
function formatDuration(sec) {
    sec = Math.max(0, Math.round(sec));
    let h = Math.floor(sec / 3600);
    let m = Math.floor((sec % 3600) / 60);
    let s = sec % 60;
    let p = function (n) { return (n < 10 ? "0" : "") + n; };
    return h > 0 ? (p(h) + ":" + p(m) + ":" + p(s)) : (p(m) + ":" + p(s));
}

// ===================== 精确倒计时解析 & 省电深睡 =====================
function parseCountdownSeconds(items) {
    // 1) 优先匹配标准 HH:MM:SS 或 MM:SS（兼容全角冒号/误识为点）
    for (let i = 0; i < items.length; i++) {
        let t = items[i].text.replace(/[：.]/g, ":");
        let m3 = t.match(/(\d{1,2}):(\d{2}):(\d{2})/);
        if (m3) return parseInt(m3[1], 10) * 3600 + parseInt(m3[2], 10) * 60 + parseInt(m3[3], 10);
        let m2 = t.match(/(\d{1,2}):(\d{2})/);
        if (m2) return parseInt(m2[1], 10) * 60 + parseInt(m2[2], 10);
    }
    // 2) 兜底中文时长（如 "1小时20分" / "45分钟"）
    for (let i = 0; i < items.length; i++) {
        let t = items[i].text;
        let mh = t.match(/(\d+)小时(?:(\d+)分)?/);
        if (mh) return parseInt(mh[1], 10) * 3600 + (mh[2] ? parseInt(mh[2], 10) * 60 : 0);
        let mm = t.match(/(\d+)分钟?/);
        if (mm && t.indexOf("剩余") >= 0) return parseInt(mm[1], 10) * 60;
    }
    return null;
}

// 省电深睡：息屏注册系统级精确闹钟（AlarmClock → ExactIdle → 普通休眠兜底），穿透鸿蒙 PowerGenie 休眠与 Doze
function sleepSmart(waitSec, label) {
    acquireCpuWakeLock();
    let clamped = Math.max(15, Math.min(Math.round(waitSec), CONFIG.maxSleepMin * 60));
    let nowMs = Number(java.lang.System.currentTimeMillis());
    let targetTs = nowMs + clamped * 1000;

    // 短于 20 秒的等待直接 sleep，避免频繁注册/取消系统闹钟
    if (clamped < 20) {
        setStatus(label + " → " + formatClock(targetTs) + " 唤醒");
        while (running && Number(java.lang.System.currentTimeMillis()) < targetTs) {
            if (paused) { sleep(1500); continue; }
            sleep(Math.min(5000, Math.max(500, targetTs - Number(java.lang.System.currentTimeMillis()))));
        }
        return;
    }

    cancelActiveAlarm();
    let latch = new java.util.concurrent.CountDownLatch(1);
    let alarmFired = false;
    let mode = "Fallback";
    let receiver = null;
    let pi = null;
    let am = null;

    try {
        am = context.getSystemService(android.content.Context.ALARM_SERVICE);
        let piFlags = android.app.PendingIntent.FLAG_UPDATE_CURRENT;
        if (android.os.Build.VERSION.SDK_INT >= 23) {
            piFlags |= android.app.PendingIntent.FLAG_IMMUTABLE;
        }
        let alarmIntent = new android.content.Intent(ALARM_ACTION);
        alarmIntent.setPackage(context.getPackageName());
        pi = android.app.PendingIntent.getBroadcast(context, ALARM_REQ_CODE, alarmIntent, piFlags);

        receiver = new android.content.BroadcastReceiver({
            onReceive: function () {
                try {
                    let pm = context.getSystemService(android.content.Context.POWER_SERVICE);
                    let wl = pm.newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "qqpet:alarm_wake");
                    wl.acquire(25000);
                } catch (e) {}
                alarmFired = true;
                try { latch.countDown(); } catch (e) {}
            }
        });
        let filter = new android.content.IntentFilter(ALARM_ACTION);
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            // Android 13+/targetSdk 34+ 动态广播需显式指定 RECEIVER_NOT_EXPORTED (4)
            context.registerReceiver(receiver, filter, 4);
        } else {
            context.registerReceiver(receiver, filter);
        }
        activeAlarmReceiver = receiver;
        activeAlarmPi = pi;

        if (CONFIG.useAlarmClock && android.os.Build.VERSION.SDK_INT >= 21) {
            try {
                let launchIntent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
                let showPi = launchIntent
                    ? android.app.PendingIntent.getActivity(context, ALARM_REQ_CODE + 1, launchIntent, piFlags)
                    : pi;
                let info = new android.app.AlarmManager.AlarmClockInfo(targetTs, showPi);
                am.setAlarmClock(info, pi);
                mode = "AlarmClock";
            } catch (e) {
                _appendLog("setAlarmClock 不可用，切换 ExactIdle: " + e);
            }
        }
        if (mode === "Fallback") {
            if (android.os.Build.VERSION.SDK_INT >= 23) {
                am.setExactAndAllowWhileIdle(android.app.AlarmManager.RTC_WAKEUP, targetTs, pi);
                mode = "ExactIdle";
            } else {
                am.setExact(android.app.AlarmManager.RTC_WAKEUP, targetTs, pi);
                mode = "Exact";
            }
        }
    } catch (e) {
        _appendLog("精确闹钟注册失败，回退普通唤醒锁休眠: " + e);
        cancelActiveAlarm();
        receiver = null;
        pi = null;
        mode = "Fallback";
    }

    let shortClock = formatClock(targetTs).slice(0, 5);
    let shortLabel = label.replace("中(剩", " ").replace(")", "");
    setStatus(shortLabel + "→" + shortClock);
    _appendLog(label + " → " + formatClock(targetTs) + " 唤醒(" + mode + ")");
    // 任务已全部执行完且已登记精确闹钟，立刻主动熄屏省电（不傻等系统超时）
    if (running && !paused && CONFIG.autoScreenOff) {
        sleep(800);
        turnOffScreen();
    }
    try {
        while (running) {
            if (paused) {
                sleep(1500);
                continue;
            }
            let remainMs = targetTs - Number(java.lang.System.currentTimeMillis());
            if (alarmFired || remainMs <= 0) break;
            if (mode !== "Fallback") {
                try {
                    latch.await(Math.min(5000, Math.max(500, remainMs)), java.util.concurrent.TimeUnit.MILLISECONDS);
                } catch (e) {
                    sleep(Math.min(5000, Math.max(500, remainMs)));
                }
            } else {
                sleep(Math.min(5000, Math.max(500, remainMs)));
            }
        }
    } finally {
        cancelActiveAlarm();
        acquireCpuWakeLock();
    }

    let delaySec = Math.round((Number(java.lang.System.currentTimeMillis()) - targetTs) / 1000);
    if (running && !paused) {
        if (delaySec > 60) {
            _appendLog("提示: 实际延迟唤醒 +" + delaySec + "s (方式=" + mode + ", alarmFired=" + alarmFired + ")");
        } else if (alarmFired) {
            _appendLog("精确闹钟已准点唤醒 (方式=" + mode + ", 误差=" + delaySec + "s)");
        }
    }
}

// ===================== 屏幕熄灭 / 唤醒 & 截屏 OCR =====================
function turnOffScreen() {
    if (!CONFIG.autoScreenOff) return false;
    try {
        if (!device.isScreenOn()) return true;
    } catch (e) {}
    // 方式 1：Android 9+ / HarmonyOS 4+ 无障碍全局锁屏（GLOBAL_ACTION_LOCK_SCREEN = 8，免 Root）
    try {
        let svc = (typeof auto !== "undefined" && auto.service) ? auto.service : null;
        if (!svc && typeof runtime !== "undefined" && runtime.accessibilityBridge) {
            svc = runtime.accessibilityBridge.getService();
        }
        if (svc && android.os.Build.VERSION.SDK_INT >= 28) {
            let action = android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_LOCK_SCREEN || 8;
            if (svc.performGlobalAction(action)) {
                _appendLog("任务已完成，已自动熄屏省电（等待下次闹钟唤醒）");
                return true;
            }
        }
    } catch (e) {
        _appendLog("无障碍熄屏异常: " + e);
    }
    // 方式 2：兜底（若环境支持 device.lockScreen / Root）
    try {
        if (typeof device.lockScreen === "function" && device.lockScreen()) {
            _appendLog("任务已完成，已自动熄屏省电（device.lockScreen）");
            return true;
        }
    } catch (e) {}
    _appendLog("自动熄屏未成功，将依赖系统自动息屏超时");
    return false;
}

function isScreenInteractiveAndUnlocked() {
    try {
        let pm = context.getSystemService(android.content.Context.POWER_SERVICE);
        let km = context.getSystemService(android.content.Context.KEYGUARD_SERVICE);
        let interactive = pm.isInteractive ? pm.isInteractive() : device.isScreenOn();
        let locked = km.isKeyguardLocked ? km.isKeyguardLocked() : false;
        return Boolean(interactive && !locked);
    } catch (e) {
        return device.isScreenOn();
    }
}

function wakeAndUnlock() {
    if (isScreenInteractiveAndUnlocked()) return true;
    let km = null;
    try { km = context.getSystemService(android.content.Context.KEYGUARD_SERVICE); } catch (e) {}
    for (let i = 1; i <= 4; i++) {
        try { device.wakeUp(); } catch (e) {}
        // 实测 HarmonyOS 4.2 从 AOD/Dozing 退出到锁屏界面需 ~1.2s，过早滑动会滑空卡死在锁屏
        sleep(1300);
        let locked = false;
        try { locked = km && km.isKeyguardLocked ? km.isKeyguardLocked() : false; } catch (e) {}
        if (!locked && isScreenInteractiveAndUnlocked()) {
            _appendLog("已自动唤醒并解锁 (第 " + i + " 次)");
            return true;
        }
        swipe(Math.round(W * 0.5), Math.round(H * 0.84), Math.round(W * 0.5), Math.round(H * 0.18), 360);
        sleep(1100);
        if (isScreenInteractiveAndUnlocked()) {
            _appendLog("已自动唤醒并上滑解锁 (第 " + i + " 次)");
            return true;
        }
    }
    _appendLog("警告: 自动唤醒解锁尝试 4 次后仍处于锁屏/AOD 状态");
    return false;
}

function grabScreen() {
    wakeAndUnlock();
    let img = captureScreen();
    if (!img) {
        sleep(600);
        img = captureScreen();
    }
    return img;
}

function _mapOcrItems(res, offX, offY, scale) {
    scale = scale || 1;
    return (res || []).map(function (it) {
        let b = it.bounds;
        let cx = b ? Math.round((b.left + b.right) / 2 / scale) : 0;
        let cy = b ? Math.round((b.top + b.bottom) / 2 / scale) : 0;
        return {
            text: String(it.label || it.text || "").replace(/\s+/g, ""),
            x: offX + cx,
            y: offY + cy,
        };
    }).filter(function (it) { return it.text.length > 0; });
}

function ocrRect(img, x1, y1, x2, y2, upscale) {
    if (!ocrReady) return [];
    upscale = upscale || 1;
    let iw = img.getWidth(), ih = img.getHeight();
    x1 = Math.max(0, Math.min(iw - 10, Math.round(x1)));
    y1 = Math.max(0, Math.min(ih - 10, Math.round(y1)));
    x2 = Math.max(x1 + 10, Math.min(iw, Math.round(x2)));
    y2 = Math.max(y1 + 10, Math.min(ih, Math.round(y2)));
    let target = _clipBitmap(img, x1, y1, x2 - x1, y2 - y1, upscale);
    try {
        ocr.mode = activeOcrMode;
        return _mapOcrItems(ocr.detect(target), x1, y1, upscale);
    } catch (e) {
        _appendLog("OCR 区域异常: " + e);
        return [];
    } finally {
        target.recycle();
    }
}

function ocrRegion(img, x1p, y1p, x2p, y2p, upscale) {
    let iw = img.getWidth(), ih = img.getHeight();
    return ocrRect(img, iw * x1p, ih * y1p, iw * x2p, ih * y2p, upscale || 1);
}

function ocrAll(img) {
    if (!ocrReady) return [];
    try {
        ocr.mode = activeOcrMode;
        return _mapOcrItems(ocr.detect(img), 0, 0, 1);
    } catch (e) {
        _appendLog("OCR 整屏异常: " + e);
        return [];
    }
}

function findOcr(items, kw) {
    for (let i = 0; i < items.length; i++) {
        if (items[i].text.indexOf(kw) >= 0) return items[i];
    }
    return null;
}

function readBottomCountdown() {
    let img = grabScreen();
    if (!img) return null;
    try {
        // 兼容首页底部圆顶 "00:08:36" 与出门页底栏 "剩余 00:06:57"
        return parseCountdownSeconds(ocrRegion(img, 0.25, 0.78, 0.90, 0.98, 1));
    } finally {
        img.recycle();
    }
}

// 读选中课程/打工详情里的「用时:XX分钟」，供学习时长累计用（不硬编码阶段时长）
function readPanelDurationMin() {
    let img = grabScreen();
    if (!img) return 0;
    try {
        let items = ocrRegion(img, 0.05, 0.55, 0.95, 0.90, 1);
        for (let i = 0; i < items.length; i++) {
            let t = items[i].text;
            let mh = t.match(/(\d+)小时(?:(\d+)分)?/);
            if (mh) return parseInt(mh[1], 10) * 60 + (mh[2] ? parseInt(mh[2], 10) : 0);
            let mm = t.match(/用时\D{0,2}(\d+)分/);
            if (mm) return parseInt(mm[1], 10);
        }
        return 0;
    } finally {
        img.recycle();
    }
}

// ===================== 导航 =====================
function openPetHome() {
    app.startActivity({ action: "VIEW", data: "mqqapi://qpet/open?version=1" });
    rsleep(2800, 3800);
}
function isMainPage() {
    // 排除「兑换食物 / 购买洗澡道具」弹窗及仍保留金币胶囊的喂食/洗澡子面板
    if (descContains("支付").exists() || desc("兑换食物").exists() || desc("购买洗澡道具").exists() ||
        text("兑换食物").exists() || text("购买洗澡道具").exists()) {
        return false;
    }
    return desc("金币胶囊").exists() &&
        (desc("出门").exists() || desc("学习").exists() || desc("打工").exists() || desc("冒险").exists());
}
function ensureMainPage(maxTries) {
    maxTries = maxTries || 6;
    for (let i = 0; i < maxTries; i++) {
        if (isMainPage()) return true;
        if (i === 2 || i === 5) {
            openPetHome();
        } else {
            let ret = desc("返回").findOnce();
            if (ret && ret.bounds().width() > 0) clickNode(ret); else back();
            rsleep(1100, 1600);
        }
    }
    return isMainPage();
}
function getActivityButton() {
    return findFirstDesc(["出门", "学习", "打工", "冒险"], 1500);
}
function closeSmallPopup() {
    let nodes = desc("关闭").find();
    for (let i = 0; i < nodes.size(); i++) {
        let b = nodes.get(i).bounds();
        if (b.width() > 0 && b.width() < Math.round(W * 0.28) && b.height() > 0 && b.height() < Math.round(H * 0.14)) {
            jitterTap(b.centerX(), b.centerY());
            rsleep(800, 1200);
            return true;
        }
    }
    return false;
}

// ===================== 金币识别（精准节点裁剪 + 2倍放大 + 3次复读） =====================
function parseCoinText(items) {
    let bestVal = null, bestX = -1;
    for (let i = 0; i < items.length; i++) {
        let t = items[i].text.replace(/[,，]/g, "");
        let m = t.match(/(\d+(?:\.\d+)?)([kKwW万]?)/);
        if (!m) continue;
        let v = parseFloat(m[1]);
        let u = (m[2] || "").toLowerCase();
        if (u === "k") v *= 1000;
        else if (u === "w" || u === "万") v *= 10000;
        if (items[i].x >= bestX) { bestX = items[i].x; bestVal = Math.round(v); }
    }
    return bestVal;
}
function readCoinsOnce() {
    // 读金币前必须确保状态面板已收起，否则半透明遮罩会把 "178" 遮成 "18"
    if (isStatusExpanded()) {
        collapseStatusPanel();
        rsleep(350, 550);
        if (isStatusExpanded()) {
            _appendLog("警告: 状态面板未收起，跳过本次金币读取避免遮挡误判");
            return null;
        }
    }
    let img = grabScreen();
    if (!img) return null;
    try {
        let cap = desc("金币胶囊").findOnce();
        let items;
        if (cap && cap.bounds().width() > 20 && cap.bounds().height() > 10) {
            let b = cap.bounds();
            let pad = Math.round(b.height() * 0.15);
            items = ocrRect(img, b.left + b.height() * 0.55, b.top - pad, b.right + pad, b.bottom + pad, 2);
            if (!items.length) items = ocrRect(img, b.left, b.top - pad, b.right + pad, b.bottom + pad, 2);
        } else {
            items = ocrRegion(img, 0.45, 0.08, 0.96, 0.22, 2);
        }
        return parseCoinText(items);
    } finally {
        img.recycle();
    }
}
function readCoinsVerified() {
    let first = readCoinsOnce();
    if (first !== null && first >= CONFIG.coinThreshold) return first;
    let reads = first !== null ? [first] : [];
    for (let i = 0; i < 2; i++) {
        rsleep(500, 800);
        let v = readCoinsOnce();
        if (v !== null) reads.push(v);
    }
    if (!reads.length) return null;
    let freq = {};
    reads.forEach(function (v) { freq[v] = (freq[v] || 0) + 1; });
    let best = reads[0], bestC = 0;
    Object.keys(freq).forEach(function (k) {
        let c = freq[k], v = parseInt(k, 10);
        if (c > bestC || (c === bestC && v > best)) { bestC = c; best = v; }
    });
    return best;
}

// ===================== 状态读取 & 手动 OCR 护理（绝不点一键护理） =====================
function parseStatusItems(items) {
    let scale = W / 720;
    let rowTol = 45 * scale;
    let colTol = 85 * scale;
    let out = {};
    ["体力", "清洁", "心情"].forEach(function (name) {
        let re = new RegExp(name + "\\D{0,3}(\\d{1,3})");
        for (let i = 0; i < items.length; i++) {
            let m = items[i].text.match(re);
            if (m) {
                let v = parseInt(m[1], 10);
                if (v >= 0 && v <= 100) { out[name] = v; return; }
            }
        }
        let anchor = null;
        for (let i = 0; i < items.length; i++) {
            if (items[i].text.indexOf(name) >= 0) { anchor = items[i]; break; }
        }
        if (!anchor) return;
        let nums = [];
        for (let i = 0; i < items.length; i++) {
            let m2 = items[i].text.match(/^(\d{1,3})(?:\/\d+)?$/);
            if (m2) {
                let v2 = parseInt(m2[1], 10);
                if (v2 >= 0 && v2 <= 100) nums.push({ v: v2, x: items[i].x, y: items[i].y });
            }
        }
        let right = nums.filter(function (n) { return n.x > anchor.x && Math.abs(n.y - anchor.y) < rowTol; })
            .sort(function (a, b) { return a.x - b.x; });
        let below = nums.filter(function (n) { return n.y > anchor.y && Math.abs(n.x - anchor.x) < colTol; })
            .sort(function (a, b) { return a.y - b.y; });
        let pick = right.length ? right[0] : (below.length ? below[0] : null);
        if (pick) out[name] = pick.v;
    });
    return out;
}
function readStatus() {
    let img = grabScreen();
    if (!img) return {};
    try {
        return parseStatusItems(ocrRegion(img, 0.08, 0.05, 0.92, 0.42, 1));
    } finally {
        img.recycle();
    }
}
function isStatusExpanded() {
    let collapse = desc("收起").findOnce();
    return Boolean(collapse && collapse.bounds().height() > 10);
}
function ensureStatusExpanded() {
    if (isStatusExpanded()) return true;
    let ps = desc("宠物状态").findOne(2000);
    if (!ps) return false;
    clickNode(ps);
    rsleep(1200, 1700);
    return isStatusExpanded();
}
function collapseStatusPanel() {
    for (let i = 0; i < 3; i++) {
        if (!isStatusExpanded()) return true;
        let collapse = desc("收起").findOnce();
        if (collapse && collapse.bounds().height() > 10) {
            clickNode(collapse);
        } else {
            let ps = desc("宠物状态").findOnce();
            if (ps) clickNode(ps);
        }
        rsleep(700, 1000);
    }
    return !isStatusExpanded();
}

function tryExchangeItem(btnText) {
    if (!CONFIG.autoExchangeFood) return false;
    // 优先用原生 content-desc（实测有「兑换食物」「购买洗澡道具」），失败再 OCR 兜底
    let btn = desc(btnText).findOne(1200) || descContains(btnText).findOne(800);
    if (btn && btn.bounds().width() > 0) {
        clickNode(btn);
    } else {
        let img = grabScreen();
        if (!img) return false;
        try {
            let hit = findOcr(ocrRegion(img, 0.0, 0.55, 1.0, 1.0, 1), btnText);
            if (!hit) return false;
            jitterTap(hit.x, hit.y);
        } finally {
            img.recycle();
        }
    }
    rsleep(1200, 1800);
    let payNode = descContains("支付").findOne(1500) || textContains("支付").findOne(800);
    if (payNode && payNode.bounds().width() > 0) {
        clickNode(payNode);
        rsleep(1200, 1800);
        _appendLog("已自动" + btnText);
        return true;
    }
    let payImg = grabScreen();
    if (payImg) {
        let payHit = findOcr(ocrRegion(payImg, 0.0, 0.5, 1.0, 1.0, 1), "支付");
        payImg.recycle();
        if (payHit) {
            jitterTap(payHit.x, payHit.y);
            rsleep(1200, 1800);
            _appendLog("已自动" + btnText);
            return true;
        }
    }
    back();
    return false;
}

const FLOATY_X = Math.round(W * 0.19);
const FLOATY_Y = Math.round(H * 0.285);
function setFloatyVisible(show) {
    try {
        if (!floatyWin) return;
        ui.run(function () {
            if (show) floatyWin.setPosition(FLOATY_X, FLOATY_Y);
            else floatyWin.setPosition(-3000, -3000);
        });
        sleep(120);
    } catch (e) {}
}

function findCareItem(exactNames, containsKeywords, timeoutMs) {
    let deadline = Date.now() + (timeoutMs || 1500);
    do {
        for (let i = 0; i < exactNames.length; i++) {
            let n = desc(exactNames[i]).findOnce();
            if (n && n.bounds().width() > 40 && n.bounds().centerY() > H * 0.65) return n;
        }
        let all = descMatches(/.+/).find();
        for (let j = 0; j < all.size(); j++) {
            let n = all.get(j);
            let d = String(n.desc() || "");
            let b = n.bounds();
            if (b.width() <= 40 || b.centerY() <= H * 0.65) continue;
            if (d.indexOf("兑换") >= 0 || d.indexOf("购买") >= 0) continue;
            for (let k = 0; k < containsKeywords.length; k++) {
                if (d.indexOf(containsKeywords[k]) >= 0) return n;
            }
        }
        sleep(250);
    } while (Date.now() < deadline);
    return null;
}
function findFoodNode(timeoutMs) {
    return findCareItem(["feed_10", "饼干"], ["饼干", "狗粮", "猫粮", "食物"], timeoutMs || 1500);
}
function findSoapNode(timeoutMs) {
    return findCareItem(["shower_10", "香皂片", "香皂"], ["香皂", "肥皂", "沐浴", "泡泡"], timeoutMs || 1500);
}

function doFeed() {
    if (Date.now() < biscuitEmptyUntil) {
        _appendLog("饼干冷却中，跳过喂食");
        return false;
    }
    let feedBtn = findFirstDesc(["feed", "喂食"], 2000);
    if (!feedBtn) { _appendLog("未找到喂食按钮"); return false; }
    // 暂时隐藏悬浮条，避免遮挡/拦截底部饼干盘点击
    setFloatyVisible(false);
    let ok = false;
    try {
        clickNode(feedBtn);
        rsleep(1100, 1600);
        let prevEnergy = null, stallCount = 0;
        for (let i = 1; i <= CONFIG.maxFeedSteps; i++) {
            // 若上次点击把「兑换食物」弹窗弹了出来（饼干 0 个时点饼干位会直接弹出）
            if (text("兑换食物").exists() || descContains("支付").exists()) {
                if (CONFIG.autoExchangeFood) {
                    let payN = descContains("支付").findOne(1200) || textContains("支付").findOne(800);
                    if (payN && payN.bounds().width() > 0) {
                        clickNode(payN);
                        rsleep(1200, 1800);
                        _appendLog("喂食时检测到兑换弹窗，已自动支付补货");
                        continue;
                    }
                }
                back();
                rsleep(800, 1200);
                break;
            }
            let food = findFoodNode(1500);
            if (!food) {
                if (tryExchangeItem("兑换食物")) continue;
                biscuitEmptyUntil = Date.now() + CONFIG.emptyItemCooldownMin * 60 * 1000;
                _appendLog("饼干不足（未找到饼干/feed_10），" + CONFIG.emptyItemCooldownMin + " 分钟内跳过重复打开");
                break;
            }
            clickNode(food);
            rsleep(1500, 2000);
            // 点完后立刻看是否弹出了「兑换食物」支付框
            if (text("兑换食物").exists() || descContains("支付").exists()) {
                if (CONFIG.autoExchangeFood) {
                    let payN2 = descContains("支付").findOne(1200) || textContains("支付").findOne(800);
                    if (payN2 && payN2.bounds().width() > 0) {
                        clickNode(payN2);
                        rsleep(1200, 1800);
                        _appendLog("饼干耗尽弹出兑换框，已自动支付补货");
                        continue;
                    }
                }
                back();
                rsleep(800, 1200);
                break;
            }
            ensureStatusExpanded();
            let st = readStatus();
            let eVal = st["体力"];
            // 防 PP-OCRv5 偶发丢末位 0（例如 100 误识为 10）
            if (eVal !== undefined && eVal <= 15 && (prevEnergy === null || prevEnergy >= 50)) {
                rsleep(400, 600);
                let st2 = readStatus();
                if (st2["体力"] !== undefined && st2["体力"] > eVal) eVal = st2["体力"];
            }
            _appendLog("喂食第 " + i + " 次后体力=" + eVal);
            if (eVal !== undefined && eVal >= CONFIG.energyTarget) {
                setStatus("体力已补到 " + eVal);
                ok = true;
                break;
            }
            if (eVal !== undefined && prevEnergy !== null && eVal <= prevEnergy) {
                stallCount++;
                if (stallCount >= 3) {
                    _appendLog("体力连续 3 次未增长（可能饼干不足），提前结束喂食");
                    break;
                }
            } else {
                stallCount = 0;
            }
            if (eVal !== undefined) prevEnergy = eVal;
        }
        // 确保把兑换弹窗和喂食面板都干净退回主页面
        for (let t = 0; t < 2; t++) {
            if (text("兑换食物").exists() || descContains("支付").exists()) {
                back(); rsleep(700, 1000);
            }
        }
        let ret = desc("返回").findOnce();
        if (ret && ret.bounds().width() > 0) clickNode(ret); else back();
        rsleep(800, 1200);
    } finally {
        setFloatyVisible(true);
    }
    return ok;
}

function doShower() {
    if (Date.now() < soapEmptyUntil) {
        _appendLog("香皂冷却中，跳过洗澡");
        return false;
    }
    let showerBtn = findFirstDesc(["shower", "洗澡"], 2000);
    if (!showerBtn) { _appendLog("未找到洗澡按钮"); return false; }
    // 暂时隐藏悬浮条，避免遮挡/拦截底部香皂拖动
    setFloatyVisible(false);
    let ok = false;
    try {
        clickNode(showerBtn);
        rsleep(1100, 1600);
        let soap = findSoapNode(1500);
        if (!soap) {
            if (tryExchangeItem("购买洗澡道具")) {
                soap = findSoapNode(1500);
            }
            if (!soap) {
                soapEmptyUntil = Date.now() + CONFIG.emptyItemCooldownMin * 60 * 1000;
                _appendLog("香皂不足（未找到香皂片/shower_10），" + CONFIG.emptyItemCooldownMin + " 分钟内跳过重复打开");
                let ret0 = desc("返回").findOnce();
                if (ret0 && ret0.bounds().width() > 0) clickNode(ret0); else back();
                return false;
            }
        }
        let b = soap.bounds();
        let cx = b.centerX(), cy = b.centerY();
        let tx = Math.round(W * 0.5), lx = Math.round(W * 0.40), rx = Math.round(W * 0.60);
        let topY = Math.round(H * 0.42), midY = Math.round(H * 0.54), botY = Math.round(H * 0.66);
        let prevClean = null, stallCount = 0;
        for (let r = 1; r <= CONFIG.maxScrubRounds; r++) {
            // 起点短暂停留抓稳香皂，再慢速来回搓洗宠物身体（实测 3.2s 一次可稳涨 +10）
            let pts = [
                [cx, cy], [cx, cy], [cx, cy],
                [tx, botY], [tx, topY], [lx, midY], [rx, midY],
                [tx, topY], [tx, botY], [lx, topY], [rx, botY],
                [tx, topY], [tx, botY], [tx, topY], [tx, botY],
            ];
            gesture.apply(null, [3200].concat(pts));
            rsleep(1100, 1500);
            ensureStatusExpanded();
            let st = readStatus();
            let cVal = st["清洁"];
            _appendLog("搓洗第 " + r + " 回合后清洁=" + cVal);
            if (cVal !== undefined && cVal >= CONFIG.cleanTarget) {
                setStatus("清洁已补到 " + cVal);
                ok = true;
                break;
            }
            if (cVal !== undefined && prevClean !== null && cVal <= prevClean) {
                stallCount++;
                if (stallCount >= 3) {
                    _appendLog("清洁连续 3 回合未增长（可能香皂不足或未抓稳），提前结束洗澡");
                    break;
                }
            } else {
                stallCount = 0;
            }
            if (cVal !== undefined) prevClean = cVal;
            // 若香皂已用完则尝试兑换或退出
            if (!findSoapNode(500)) {
                if (!tryExchangeItem("购买洗澡道具")) {
                    soapEmptyUntil = Date.now() + CONFIG.emptyItemCooldownMin * 60 * 1000;
                    _appendLog("香皂已用尽，" + CONFIG.emptyItemCooldownMin + " 分钟内跳过洗澡");
                    break;
                }
            }
        }
        let ret = desc("返回").findOnce();
        if (ret && ret.bounds().width() > 0) clickNode(ret); else back();
        rsleep(800, 1200);
    } finally {
        setFloatyVisible(true);
    }
    return ok;
}

function checkAndCare(forceDryRun) {
    if (!ensureMainPage()) return {};
    if (!ensureStatusExpanded()) return {};
    let st = {};
    for (let i = 1; i <= 3; i++) {
        st = readStatus();
        if (st["体力"] !== undefined && st["清洁"] !== undefined) break;
        _appendLog("状态读数重试(" + i + "/3): 体力=" + st["体力"] + " 清洁=" + st["清洁"]);
        rsleep(800, 1100);
        ensureStatusExpanded();
    }
    _appendLog("状态读数: 体力=" + st["体力"] + " 清洁=" + st["清洁"] + " 心情=" + st["心情"]);
    if (!forceDryRun) {
        if (st["体力"] !== undefined && st["体力"] < CONFIG.energyThreshold) {
            setStatus("喂食补体力 (" + st["体力"] + "→" + CONFIG.energyTarget + ")");
            doFeed();
        }
        if (st["清洁"] !== undefined && st["清洁"] < CONFIG.cleanThreshold) {
            setStatus("洗澡搓清洁 (" + st["清洁"] + "→" + CONFIG.cleanTarget + ")");
            doShower();
        }
    }
    collapseStatusPanel();
    lastCareAt = Date.now();
    return st;
}

// ===================== 自己家福袋领取 =====================
function claimHomeBag() {
    if (!ensureMainPage()) return false;
    let bag = desc("钱袋").findOne(1500);
    if (!bag || bag.bounds().width() <= 0) return false;
    clickNode(bag);
    rsleep(1800, 2400);
    if (!closeSmallPopup()) { back(); rsleep(600, 900); }
    lastBagAt = Date.now();
    incStat("bags", 1);
    _appendLog("已检查/领取自己家福袋");
    return true;
}

// ===================== 每日衣橱免费礼包（不看广告） =====================
function claimDailyWardrobeGift() {
    if (!CONFIG.enableDailyGift || isWardrobeDoneToday()) return false;
    if (!ensureMainPage()) return false;
    let wBtn = desc("装扮").findOne(2000);
    if (!wBtn) { _appendLog("衣橱: 未找到「装扮」按钮"); return false; }
    setFloatyVisible(false);
    try {
        clickNode(wBtn);
        rsleep(1400, 2000);
        // 顶部页签「服饰 / 背景 / 道具」实测位于 y≈0.43H，放宽至 0.35~0.52H
        let tabHit = null;
        for (let i = 0; i < 3; i++) {
            let img = grabScreen();
            if (img) {
                tabHit = findOcr(ocrRegion(img, 0.0, 0.35, 1.0, 0.52, 1), "道具");
                img.recycle();
            }
            if (tabHit) break;
            rsleep(600, 900);
        }
        if (!tabHit) {
            _appendLog("衣橱: 未识别到「道具」页签");
            ensureMainPage();
            return false;
        }
        jitterTap(tabHit.x, tabHit.y);
        rsleep(1300, 1900);

        // 只找免费卡（content-desc 以「领取 」开头），严禁点「看视频领取」
        let all = descMatches(/.+/).find();
        let freeNode = null;
        let leftClaimed = false;
        for (let i = 0; i < all.size(); i++) {
            let n = all.get(i);
            let d = String(n.desc() || "");
            let b = n.bounds();
            if (b.width() < 80 || b.height() < 60) continue;
            if (d.indexOf("看视频领取") >= 0) continue;
            if (d.indexOf("领取 ") === 0) { freeNode = n; break; }
            if (d.indexOf("已领取") >= 0 && b.centerX() < W * 0.45) leftClaimed = true;
        }
        if (freeNode) {
            clickNode(freeNode);
            rsleep(1500, 2200);
            let pop = desc("关闭奖励弹窗").findOne(2500);
            if (pop) { clickNode(pop); rsleep(700, 1000); }
            else { back(); rsleep(600, 900); }
            markWardrobeDoneToday();
            _appendLog("衣橱: 已领取每日免费礼包 (" + freeNode.desc() + ")");
            setStatus("已领每日免费礼包");
            ensureMainPage();
            return true;
        }
        if (leftClaimed) {
            markWardrobeDoneToday();
            _appendLog("衣橱: 今日免费礼包已领过");
        } else {
            _appendLog("衣橱: 未找到免费礼包卡片，稍后再试");
        }
        ensureMainPage();
        return false;
    } finally {
        setFloatyVisible(true);
    }
}

// ===================== 扫好友家福袋（仅领福袋，不踩/不摸/不PK/不雇佣） =====================
function scanFriendBags() {
    if (!CONFIG.enableFriendBag) return 0;
    if (Date.now() - lastFriendBagAt < CONFIG.friendBagIntervalMin * 60 * 1000) return 0;
    if (!ensureMainPage()) return 0;
    let fBtn = findFirstDesc(["friend", "好友"], 2000);
    if (!fBtn) return 0;
    lastFriendBagAt = Date.now();
    let visited = 0;
    let bagsFound = 0;
    setFloatyVisible(false);
    try {
        clickNode(fBtn);
        rsleep(1500, 2100);
        // 找出「他们都在玩」分隔线位置，只访问其上方的真正好友（避开下方陌生人推荐）
        let listImg = grabScreen();
        let dividerY = H;
        if (listImg) {
            let divHit = findOcr(ocrRegion(listImg, 0.0, 0.30, 1.0, 0.95, 1), "他们都在玩");
            if (divHit) dividerY = divHit.y;
            listImg.recycle();
        }
        let visitBtns = desc("访问").find();
        let targets = [];
        for (let i = 0; i < visitBtns.size() && targets.length < CONFIG.maxFriendBagSweep; i++) {
            let b = visitBtns.get(i).bounds();
            if (b.width() > 30 && b.centerY() > H * 0.38 && b.centerY() < dividerY) {
                targets.push({ x: b.centerX(), y: b.centerY() });
            }
        }
        for (let i = 0; i < targets.length; i++) {
            if (i > 0) {
                // 重新打开好友列表再按坐标点下一位
                let nextList = findFirstDesc(["friend", "好友"], 1500);
                if (!nextList) break;
                clickNode(nextList);
                rsleep(1200, 1700);
            }
            jitterTap(targets[i].x, targets[i].y);
            rsleep(1700, 2300);
            // 仅在真正的好友主页尝试领福袋（避开右上角显示「加好友」的陌生人）
            let topImg = grabScreen();
            let isStranger = false;
            if (topImg) {
                isStranger = Boolean(findOcr(ocrRegion(topImg, 0.62, 0.06, 0.96, 0.14, 1), "加好友"));
                topImg.recycle();
            }
            if (!isStranger) {
                let bag = desc("钱袋").findOne(1000);
                if (bag && bag.bounds().width() > 20) {
                    clickNode(bag);
                    rsleep(1200, 1700);
                    if (!closeSmallPopup()) { back(); rsleep(500, 800); }
                    bagsFound++;
                    incStat("bags", 1);
                }
            }
            visited++;
            ensureMainPage();
        }
        _appendLog("好友福袋巡检完成: 顺访 " + visited + " 位，尝试领取 " + bagsFound + " 次");
        ensureMainPage();
    } catch (e) {
        _appendLog("好友福袋巡检异常: " + e);
        ensureMainPage();
    } finally {
        setFloatyVisible(true);
    }
    return bagsFound;
}

// ===================== 自动使用活动道具 & 疲劳检测（v2.5.0） =====================
function markFatiguedToday() { STORE.put("fatigued_day_" + todayKey(), true); }
function isFatiguedToday() {
    if (STORE.get("fatigued_day_" + todayKey(), false)) return true;
    return getTodayStudyMin() >= 480; // 官方 8 小时疲劳线兜底判断
}
function _isFatiguedOnActiveScreen(items) {
    let bot = items.filter(function (it) { return it.y >= H * 0.84 && it.x <= W * 0.78; });
    let f = Boolean(findOcr(bot, "疲劳"));
    if (f) markFatiguedToday();
    return f;
}

function _readItemSlotCount(slotIdx) {
    // 实测 v2 进行中界面 3 个道具槽右下角徽章位于 y: 0.77~0.82H，3x 放大提升小白字识别率
    // 找不到任何数字时返回 null（与真实「0」区分，避免偶发 OCR 漏读误判道具已用光）
    let ranges = [
        [0.29, 0.77, 0.40, 0.82], // 槽 1: -1分钟 时间沙漏
        [0.46, 0.77, 0.56, 0.82], // 槽 2: +1属性 高钙奶 / +500金币
        [0.62, 0.77, 0.73, 0.82], // 槽 3: +1属性 酸奶 / +500金币
    ];
    let slotXs = [0.320, 0.485, 0.650];
    let r = ranges[slotIdx];
    let img = grabScreen();
    if (!img) return null;
    try {
        let its = ocrRegion(img, r[0], r[1], r[2], r[3], 3);
        for (let i = 0; i < its.length; i++) {
            let m = its[i].text.match(/(\d{1,4})/);
            if (m) return parseInt(m[1], 10);
        }
        // 兜底：整条徽章带 2x 放大，按最近的槽位中心归属数字
        let band = ocrRegion(img, 0.25, 0.76, 0.75, 0.825, 2);
        let best = null, bestDist = W * 0.085;
        let targetX = W * slotXs[slotIdx];
        for (let j = 0; j < band.length; j++) {
            let m2 = band[j].text.match(/^(\d{1,4})$/);
            if (!m2) continue;
            let dist = Math.abs(band[j].x - targetX);
            if (dist < bestDist) { bestDist = dist; best = parseInt(m2[1], 10); }
        }
        return best;
    } finally {
        img.recycle();
    }
}

function _dismissBadItemPopup() {
    // 严格只拦截真正的购买/广告/获取弹窗，避免页面背景文字（如「金币不足」）误触发 back() 退出活动页
    let bad = findFirstDesc(["去获取", "购买", "看视频", "立即购买", "立即兑换"], 200);
    if (bad || textContains("观看视频").exists() || textContains("是否购买").exists() ||
        textContains("道具不足").exists()) {
        back();
        rsleep(600, 900);
        return true;
    }
    return false;
}

function _useItemSlot(slotIdx, label, maxUses) {
    let slotXs = [0.320, 0.485, 0.650];
    let tapX = Math.round(W * slotXs[slotIdx]);
    let tapY = Math.round(H * 0.775);
    let used = 0;
    let stall = 0;
    let glitch = 0;
    let cur = _readItemSlotCount(slotIdx);
    if (cur === null || cur <= 0) return 0;

    while (running && !paused && used < maxUses && cur > 0) {
        jitterTap(tapX, tapY);
        rsleep(750, 1050);
        if (_dismissBadItemPopup()) {
            _appendLog("道具[" + label + "]弹出购买/视频提示，已自动退出");
            break;
        }
        // 若弹出确认框（「使用」/「确定」），点一次确认
        let confirm = findFirstDesc(["使用", "确定"], 200);
        if (confirm && confirm.bounds().width() > 40) {
            clickNode(confirm);
            rsleep(650, 950);
        }
        let next = _readItemSlotCount(slotIdx);
        // 防 OCR 单帧漏读/跳变为 0 或骤降 >3（此前曾把 89→86 误记为 ×89 剩余 0）
        if (next === null || (cur > 1 && next === 0) || (cur - next) > 3) {
            rsleep(300, 450);
            let next2 = _readItemSlotCount(slotIdx);
            if (next2 !== null && (next2 > 0 || next === 0)) next = next2;
        }
        if (next === null) {
            glitch++;
            if (glitch >= 3) {
                _appendLog("道具[" + label + "]连续 3 次未读到数量，停止本轮使用");
                break;
            }
            continue;
        }
        glitch = 0;
        if (next < cur) {
            let delta = cur - next;
            if (delta > 3) {
                _appendLog("道具[" + label + "]读数骤降(" + cur + "→" + next + ")，疑似OCR波动，按实际 +1 计并停用核验");
                used += 1;
                cur = next;
                break;
            }
            used += delta;
            cur = next;
            stall = 0;
        } else {
            stall++;
            if (stall >= 2) {
                _appendLog("道具[" + label + "]连续 2 次数量未减少(" + cur + ")，停止使用");
                break;
            }
        }
    }
    if (used > 0) _appendLog("已自动使用道具: " + label + " ×" + used + " (剩余 " + cur + ")");
    return used;
}

function useBoostItems(activityType, durMin) {
    if (!CONFIG.autoUseItems) return;
    let img = grabScreen();
    if (!img) return;
    let items = [];
    try { items = ocrAll(img); } finally { img.recycle(); }
    // 确认确实处于 v2 进行中界面（有「道具」栏与「召回」）
    if (!findOcr(items, "召回") || !findOcr(items.filter(function (it) { return it.y >= H * 0.70; }), "道具")) {
        return;
    }
    let fatigued = _isFatiguedOnActiveScreen(items);
    if (fatigued) {
        _appendLog("检测到「疲劳」状态（学分/金币/工分仅剩 10%，力量仍约 88% 增速！）");
    }
    // 尝试从进行中卡片读取真实剩余分钟数（用于限制时间沙漏和咖啡/奶茶上限）
    let remSec = parseCountdownSeconds(items.filter(function (it) { return it.y >= H * 0.34 && it.y <= H * 0.58; }));
    let effMin = durMin > 0 ? durMin : (remSec ? Math.ceil(remSec / 60) : 0);

    if (activityType === "study") {
        // 官方规则：喝第 1 杯高钙奶/酸奶必拿 A+ 评价；总上限（含高钙奶）= 本次学习分钟数
        let allowAttr = !fatigued || CONFIG.useAttrBoostWhenFatigued || !CONFIG.skipItemsWhenFatigued;
        if (allowAttr && CONFIG.useAttrBoostOnStudy) {
            let milkCap = CONFIG.maxMilkPerClass > 0 ? CONFIG.maxMilkPerClass : 1;
            let milkUsed = _useItemSlot(1, "高钙奶(+1属性/保A+)", milkCap);
            let totalAllowed = effMin > 0 ? Math.max(0, effMin - milkUsed) : CONFIG.maxYogurtPerClass;
            let yogCap = Math.min(CONFIG.maxYogurtPerClass, totalAllowed);
            if (yogCap > 0) {
                _useItemSlot(2, "酸奶(+1属性)", yogCap);
            }
        }
        // 时间沙漏（-1分钟）：仅在「非疲劳」高收益窗口使用，自动保留 >=2 分钟不超用
        if ((!fatigued || !CONFIG.skipItemsWhenFatigued) && CONFIG.useHourglass && CONFIG.maxHourglassPerActivity > 0 && effMin >= 20) {
            let remMin = remSec ? Math.floor(remSec / 60) : effMin;
            let hgCap = Math.max(0, Math.min(CONFIG.maxHourglassPerActivity, remMin - 2));
            if (hgCap > 0) _useItemSlot(0, "时间沙漏(-1分钟)", hgCap);
        }
    } else if (activityType === "work") {
        if (fatigued && CONFIG.skipItemsWhenFatigued) {
            _appendLog("疲劳期打工收益仅 10%，已锁住 +500金币 与时间沙漏不浪费");
            return;
        }
        // 官方规则：咖啡/奶茶每 10 分钟可喝 1 杯（45m=4杯，240m=24杯），仅对 >=45 分钟非疲劳高价值委托使用
        if (CONFIG.useCoinBoostOnWork && (!effMin || effMin >= 45)) {
            let maxCups = CONFIG.maxCoinBoostPerWork > 0
                ? CONFIG.maxCoinBoostPerWork
                : (effMin >= 10 ? Math.floor(effMin / 10) : 1);
            let u2 = _useItemSlot(1, "咖啡(+500金币)", maxCups);
            let left = Math.max(0, maxCups - u2);
            if (left > 0) _useItemSlot(2, "奶茶(+500金币)", left);
        }
        if (CONFIG.useHourglass && CONFIG.useHourglassOnWork && CONFIG.maxHourglassPerActivity > 0 && effMin >= 45) {
            let remMinW = remSec ? Math.floor(remSec / 60) : effMin;
            let hgCapW = Math.max(0, Math.min(CONFIG.maxHourglassPerActivity, remMinW - 2));
            if (hgCapW > 0) _useItemSlot(0, "时间沙漏(-1分钟)", hgCapW);
        }
    }
}

// 官方规则：工分满额后不再累积，进入打工页检测到 工分 X/Y (X>=Y) 时自动尝试晋升
function _tryAutoPromoteWork(items) {
    if (!CONFIG.autoPromoteWork) return false;
    let topItems = items.filter(function (it) { return it.y >= H * 0.12 && it.y <= H * 0.34; });
    for (let i = 0; i < topItems.length; i++) {
        let m = topItems[i].text.match(/工分\D{0,2}(\d+)\s*\/\s*(\d+)/);
        if (!m) continue;
        let cur = parseInt(m[1], 10), need = parseInt(m[2], 10);
        if (need > 0 && cur >= need) {
            _appendLog("检测到工分已满(" + cur + "/" + need + ")，尝试自动晋升以免浪费后续工分");
            let pBtn = findOcr(topItems, "晋升") || findOcr(topItems, "升级") || findFirstDesc(["晋升", "立即晋升", "升级"], 400);
            if (pBtn && pBtn.x !== undefined) {
                jitterTap(pBtn.x, pBtn.y);
            } else {
                jitterTap(topItems[i].x, topItems[i].y);
            }
            rsleep(1400, 2000);
            dismissCareerPopup();
            let cBtn = findFirstDesc(["晋升", "立即晋升", "确定", "确认"], 1200);
            if (cBtn && cBtn.bounds().width() > 40) {
                clickNode(cBtn);
                rsleep(1400, 2000);
                _appendLog("已自动触发职业晋升");
                dismissCareerPopup();
                return true;
            }
        }
    }
    return false;
}

// ===================== 学习/打工顺手鼓励宠物 =====================
function burstEncourage() {
    if (!CONFIG.enableEncourage) return;
    let count = 0;
    for (let i = 0; i < CONFIG.encourageBurstCount; i++) {
        let btn = desc("鼓励宠物").findOne(1000);
        if (!btn) break;
        clickNode(btn);
        count++;
        rsleep(450, 850);
    }
    if (count > 0) _appendLog("已顺手鼓励宠物 " + count + " 次");
}

// ===================== 出门状态 & 精确倒计时 =====================
function dismissCareerPopup() {
    let viewBtn = findFirstDesc(["去看看", "查看"], 600);
    if (viewBtn && viewBtn.bounds().width() > 80 && viewBtn.bounds().centerY() > H * 0.65) {
        _appendLog("检测到职业解锁/进阶弹窗，自动查看并关闭");
        clickNode(viewBtn);
        rsleep(1500, 2200);
        back();
        rsleep(900, 1300);
        return true;
    }
    return false;
}

// 返回 { state: "busy_school"|"busy_work"|"busy_adv"|"settled"|"idle"|"unknown", remSec: number|null }
function checkOutMap() {
    if (!ensureMainPage()) return { state: "unknown", remSec: null };
    let btn = getActivityButton();
    if (!btn) return { state: "unknown", remSec: null };
    let btnDesc = String(btn.desc() || "");
    clickNode(btn);
    rsleep(2000, 2800);
    dismissCareerPopup();

    // 兼容 v1 (desc("分享")) 与 v2（「恭喜完成 / 本次获得 / 再学一次 / 再次打工」）结算页
    let isSettled = desc("分享").exists();
    let img = grabScreen();
    let items = [];
    if (img) {
        try {
            items = ocrAll(img);
        } finally {
            img.recycle();
        }
    }
    if (!isSettled) {
        isSettled = Boolean(findOcr(items, "恭喜完成") || findOcr(items, "再学一次") ||
            findOcr(items, "再次打工") || (findOcr(items, "本次获得") && findOcr(items, "分享")));
    }
    if (isSettled) {
        // 先记录实际属性/学分/工分/金币，再点返回退出（绝不碰带「广告任务」标签的道具）
        try { parseAndRecordSettlement(); } catch (e) {}
        let quitBtn = desc("返回").findOnce();
        if (quitBtn && quitBtn.bounds().width() > 0) clickNode(quitBtn); else back();
        rsleep(1200, 1800);
        setStatus("已自动结算上一轮活动");
        return { state: "settled", remSec: null };
    }
    // 兼容 v2 进行中卡片（y: 0.34~0.58H「制作中 59:59」「工作中 44:58」）与 v1 底部栏（y>=0.72H）
    let midCd = parseCountdownSeconds(items.filter(function (it) { return it.y >= H * 0.34 && it.y <= H * 0.58; }));
    let botCd = parseCountdownSeconds(items.filter(function (it) { return it.y >= H * 0.72; }));
    let remSec = midCd !== null ? midCd : botCd;
    if (findOcr(items, "制作中") || findOcr(items, "学习中") || findOcr(items, "正在学习")) {
        return { state: "busy_school", remSec: remSec };
    }
    if (findOcr(items, "工作中") || findOcr(items, "打工中") || findOcr(items, "正在打工")) {
        return { state: "busy_work", remSec: remSec };
    }
    if (findOcr(items, "正在冒险") || findOcr(items, "冒险中")) {
        return { state: "busy_adv", remSec: remSec };
    }
    if (btnDesc === "学习" && (desc("鼓励宠物").exists() || findOcr(items, "召回"))) {
        return { state: "busy_school", remSec: remSec };
    }
    if (btnDesc === "打工" && (desc("鼓励宠物").exists() || findOcr(items, "召回"))) {
        return { state: "busy_work", remSec: remSec };
    }
    return { state: "idle", remSec: null };
}

function handleLowStatPopup() {
    if (desc("你的宠物体力不足，请回家补充体力").exists() || desc("你的宠物清洁值不足，请回家洗澡").exists()) {
        setStatus("触发体力/清洁不足弹窗，先回家护理");
        ensureMainPage();
        checkAndCare(false);
        return true;
    }
    return false;
}

// ===================== 全阶段学园自动选课（v2.0.0 全面适配新版三页签 + 职业课程优先） =====================
function detectSchoolStage(items) {
    // 优先匹配带「年级」或「研修生」的面板标题（避开顶部状态栏已毕业旧学园）
    for (let i = 0; i < items.length; i++) {
        let t = items[i].text;
        let m = t.match(/(初级学园|中级学园|高级学园)\s*([\d一二三四五六七八九十]+)年级/);
        if (m) {
            let gn = parseInt(m[2], 10);
            if (isNaN(gn)) {
                let map = { "一": 1, "二": 2, "三": 3, "四": 4, "五": 5 };
                gn = map[m[2]] || 1;
            }
            _syncGradeFromTitle(m[1], gn);
            return m[1];
        }
        if (t.indexOf("进修学院") >= 0 && t.indexOf("研修生") >= 0) {
            _syncGradeFromTitle("进修学院", 1);
            return "进修学院";
        }
    }
    for (let i = 0; i < items.length; i++) {
        let t = items[i].text;
        if (items[i].y > H * 0.35 && t.match(/^(初级学园|中级学园|高级学园|进修学院)/)) {
            return RegExp.$1;
        }
    }
    return null;
}

function selectSubjectCard() {
    let img = grabScreen();
    if (!img) return;
    try {
        let items = ocrRegion(img, 0.0, 0.35, 1.0, 0.90, 1);
        let stage = detectSchoolStage(items);
        let rewardOk = items.some(function (it) { return it.text.indexOf("奖励") >= 0 && it.text.indexOf(CONFIG.subject) >= 0; });
        if (rewardOk) {
            _appendLog("当前已选中 " + (stage || "学园") + " · " + CONFIG.subject);
            return;
        }
        let order = stage ? STAGE_ORDER[stage] : null;
        if (order && order[CONFIG.subject] !== undefined) {
            let idx = order[CONFIG.subject];
            let xPct = idx === 0 ? 0.22 : (idx === 1 ? 0.56 : 0.86);
            jitterTap(Math.round(W * xPct), Math.round(H * 0.63));
            rsleep(900, 1300);
            _appendLog("已按阶段 " + stage + " 切换科目 → " + CONFIG.subject);
        }
    } finally {
        img.recycle();
    }
}

function _isSchoolPanelV2(items) {
    if (findOcr(items, "去学习") || findOcr(items, "进阶学习") || findOcr(items, "已结课") ||
        findOcr(items, "未解锁") || findOcr(items, "已完成课时")) return true;
    return Boolean(findOcr(items, "智力") && findOcr(items, "力量") && findOcr(items, "魅力") && findOcr(items, "学分"));
}

function _isSchoolPanelOpen(items) {
    if (desc("去上课").exists() || desc("去学习").exists() || desc("进阶学习").exists() ||
        descContains("金币不足").exists() || descContains("打工补充").exists()) {
        return true;
    }
    return _isSchoolPanelV2(items);
}

function _readV2BottomInfo(items) {
    let bot = items.filter(function (it) { return it.y >= H * 0.72; });
    let joined = bot.map(function (it) { return it.text; }).join(" ");
    let durMin = 0;
    let mh = joined.match(/(\d+)小时(?:(\d+)分)?/);
    if (mh) durMin = parseInt(mh[1], 10) * 60 + (mh[2] ? parseInt(mh[2], 10) : 0);
    else {
        let mm = joined.match(/(\d+)分钟/);
        if (mm) durMin = parseInt(mm[1], 10);
    }
    let goHit = findOcr(bot, "去学习");
    let advHit = findOcr(bot, "进阶学习") || findOcr(bot, "继续学习") || findOcr(bot, "重新学习");
    let studyingHit = findOcr(bot, "学习中");
    let completed = Boolean(findOcr(bot, "已结课"));
    let fatigued = Boolean(findOcr(bot, "疲劳"));
    let locked = Boolean(findOcr(bot, "未解锁") || findOcr(bot, "前置课程"));
    let coinShort = Boolean(findOcr(bot, "金币不足") || findOcr(bot, "打工补充"));
    let cost = 0;
    let mc = joined.match(/-(\d{2,4})/);
    if (mc) cost = parseInt(mc[1], 10);
    return {
        durMin: durMin, goHit: goHit, advHit: advHit, studyingHit: studyingHit,
        completed: completed, fatigued: fatigued, locked: locked, coinShort: coinShort, cost: cost
    };
}

function _startStudyV2(items, initCoins) {
    // 1) 从顶部黑板同步当前学园与年级（如「中级学园 1年级」）
    let stage = detectSchoolStage(items.filter(function (it) { return it.y < H * 0.28; }));
    if (stage) _appendLog("v2 学园页面已识别: " + stage);

    // 2) 点击主修科目页签（智力 / 力量 / 魅力，位于 y: 0.22~0.34H）
    let tabItems = items.filter(function (it) { return it.y >= H * 0.22 && it.y <= H * 0.34; });
    let tabHit = findOcr(tabItems, CONFIG.subject);
    if (tabHit) {
        jitterTap(tabHit.x, tabHit.y);
        rsleep(1000, 1400);
        _appendLog("已切换至页签: " + CONFIG.subject);
    } else {
        // 兜底三页签比例位置（实测 智力0.19W / 力量0.52W / 魅力0.81W，y≈0.275H）
        let xp = CONFIG.subject === "智力" ? 0.19 : (CONFIG.subject === "力量" ? 0.52 : 0.81);
        jitterTap(Math.round(W * xp), Math.round(H * 0.275));
        rsleep(1000, 1400);
    }

    // 3) 重新抓屏识别该页签下全部课程卡片（3 列网格，y: 0.31~0.73H）
    let img = grabScreen();
    if (!img) return false;
    let gridItems = [];
    try {
        gridItems = ocrAll(img);
    } finally {
        img.recycle();
    }
    let initBot = _readV2BottomInfo(gridItems);
    if (initBot.studyingHit) {
        _appendLog("检测到当前课程已在学习中");
        return true;
    }

    // 收集可选课程坐标（优先找紫框职业徽章，如「武术家」，再按从上到下、从左到右兜底全部卡片格位）
    let badges = (BRANCH_META[CONFIG.subject] && BRANCH_META[CONFIG.subject].jobBadges) || [];
    let cardTargets = [];
    if (CONFIG.preferJobCourse && badges.length) {
        for (let b = 0; b < badges.length; b++) {
            for (let i = 0; i < gridItems.length; i++) {
                let it = gridItems[i];
                if (it.y > H * 0.30 && it.y < H * 0.73 && it.text.indexOf(badges[b]) >= 0) {
                    // 徽章在卡片右上角，往左下偏移一点点即卡片中心
                    let tx = Math.max(Math.round(W * 0.15), Math.min(Math.round(W * 0.85), it.x - Math.round(W * 0.06)));
                    let ty = Math.min(Math.round(H * 0.70), it.y + Math.round(H * 0.06));
                    cardTargets.push({ x: tx, y: ty, tag: "职业课程:" + badges[b] });
                }
            }
        }
    }
    // 常规 3 列网格候选位置（最多两行 6 格；只点确实有文字的卡片，避免点空白）
    let cols = [0.21, 0.50, 0.80];
    let rows = [0.41, 0.59];
    for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < cols.length; c++) {
            let cx = Math.round(W * cols[c]);
            let cy = Math.round(H * rows[r]);
            let hasCardText = gridItems.some(function (it) {
                return Math.abs(it.x - cx) < W * 0.15 && it.y > cy - H * 0.08 && it.y < cy + H * 0.13 && it.text.length >= 2;
            });
            if (hasCardText) {
                cardTargets.push({ x: cx, y: cy, tag: "网格(" + (r + 1) + "," + (c + 1) + ")" });
            }
        }
    }

    // 4) 逐个点击候选课程：优先未结课的「去学习」；若本年级全部「已结课」，兜底选择「进阶学习」（不卡死！）
    let chosenBot = null;
    let fallbackAdv = null;
    for (let i = 0; i < cardTargets.length; i++) {
        let ct = cardTargets[i];
        jitterTap(ct.x, ct.y);
        rsleep(900, 1300);
        let cImg = grabScreen();
        if (!cImg) continue;
        let cItems = [];
        try {
            cItems = ocrAll(cImg);
        } finally {
            cImg.recycle();
        }
        let info = _readV2BottomInfo(cItems);
        if (info.studyingHit) {
            _appendLog("该课程已在学习中: " + ct.tag);
            return true;
        }
        if (info.locked) {
            _appendLog("跳过未解锁课程: " + ct.tag);
            continue;
        }
        if (info.coinShort || (initCoins !== null && info.cost > 0 && initCoins < info.cost)) {
            _appendLog("课程学费不足(需 " + info.cost + " / 当前 " + initCoins + ")，切换打工赚金币");
            ensureMainPage();
            let act = getActivityButton();
            if (act) { clickNode(act); rsleep(1600, 2200); }
            return startWork();
        }
        if (info.goHit) {
            chosenBot = info;
            _appendLog("选中课程 [" + ct.tag + "] 时长=" + info.durMin + "分 学费≈" + info.cost);
            break;
        }
        if (info.advHit && !fallbackAdv) {
            fallbackAdv = {
                durMin: info.durMin, goHit: info.advHit, completed: info.completed,
                fatigued: info.fatigued, cost: info.cost, tag: ct.tag
            };
        }
    }
    if (!chosenBot && fallbackAdv) {
        if (fallbackAdv.fatigued) {
            markFatiguedToday();
            // 如果距离 00:00 疲劳重置不到 2 小时，睡到 00:00:30 满收益再进阶，避免白烧 192 金币换 +4 力量
            let now = new Date();
            let secToMid = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 30).getTime() - now.getTime()) / 1000);
            if (secToMid > 30 && secToMid <= 2 * 3600) {
                _appendLog("本年级全部已结课且处于疲劳期（仅+4力量/亏192币），距 00:00 重置仅 " + formatDuration(secToMid) + "，直接熄屏等重置");
                ensureMainPage();
                sleepSmart(secToMid, "等00:00重置满收益");
                return true;
            }
        }
        chosenBot = fallbackAdv;
        _appendLog("本年级课程已全部结课，启用「进阶学习」[" + fallbackAdv.tag + "] 时长=" + fallbackAdv.durMin + "分 学费≈" + fallbackAdv.cost);
    }
    if (!chosenBot || !chosenBot.goHit) {
        setStatus("未找到可用的「去学习/进阶学习」课程");
        ensureMainPage();
        return false;
    }

    jitterTap(chosenBot.goHit.x, chosenBot.goHit.y);
    rsleep(2000, 2800);
    if (handleLowStatPopup()) return false;
    try { useBoostItems("study", chosenBot.durMin); } catch (e) { _appendLog("学习道具异常: " + e); }
    burstEncourage();
    if (chosenBot.durMin > 0) addTodayStudyMin(chosenBot.durMin);
    incStat("classes", 1);
    setStatus("已开始 " + CONFIG.subject + " 课" + (chosenBot.durMin > 0 ? "(" + chosenBot.durMin + "分)" : ""));
    logDailySummary();
    ensureMainPage();
    return true;
}

function startStudy(knownCoins) {
    setFloatyVisible(false);
    try {
        let v2Items = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
            dismissCareerPopup();
            let snap = grabScreen();
            let snapItems = [];
            if (snap) {
                try { snapItems = ocrAll(snap); } finally { snap.recycle(); }
            }
            if (_isSchoolPanelOpen(snapItems)) {
                if (_isSchoolPanelV2(snapItems)) v2Items = snapItems;
                break;
            }
            if (isMainPage()) {
                let btn = getActivityButton();
                if (btn) { clickNode(btn); rsleep(1800, 2500); }
            }
            let schoolBtn = desc("study").findOne(2000);
            if (schoolBtn) {
                clickNode(schoolBtn);
            } else {
                let img = grabScreen();
                if (img) {
                    let hit = findOcr(ocrAll(img), "宠物学园");
                    img.recycle();
                    if (hit) jitterTap(hit.x, hit.y);
                }
            }
            rsleep(2000, 2800);

            let mapImg = grabScreen();
            let items = [];
            if (mapImg) {
                try { items = ocrAll(mapImg); } finally { mapImg.recycle(); }
            }
            if (_isSchoolPanelOpen(items)) {
                if (_isSchoolPanelV2(items)) v2Items = items;
                break;
            }
            // 顺便从学园地图顶部栏自动校准最新 力量/智力/魅力（仅当数值大于本地累计时更新，零回退风险）
            try {
                ["力量", "智力", "魅力"].forEach(function (k) {
                    for (let j = 0; j < items.length; j++) {
                        if (items[j].y < H * 0.22) {
                            let ma = items[j].text.match(new RegExp(k + "\\D{0,2}(\\d{1,5})"));
                            if (ma) {
                                let nv = parseInt(ma[1], 10);
                                if (nv > _getAttr(k)) _setAttr(k, nv);
                                break;
                            }
                        }
                    }
                });
            } catch (e) {}

            // 逐一从高阶到低阶尝试所有学园建筑（锁定图标是图片，OCR 识不出「锁」字；已毕业弹窗关闭后继续试下一所）
            let order = ["进修学院", "高级学园", "中级学园", "初级学园"];
            let openedSchool = false;
            for (let k = 0; k < order.length; k++) {
                let hit = null;
                for (let j = 0; j < items.length; j++) {
                    let tx = items[j].text;
                    if (tx.indexOf(order[k]) >= 0 && tx.indexOf("锁") < 0 && tx.indexOf("未") < 0 &&
                        items[j].y > H * 0.18 && items[j].y < H * 0.85) {
                        hit = items[j];
                        break;
                    }
                }
                if (!hit) continue;
                _appendLog("学园地图尝试: " + order[k]);
                jitterTap(hit.x, hit.y);
                rsleep(1500, 2100);
                let afterImg = grabScreen();
                let afterItems = [];
                if (afterImg) {
                    try { afterItems = ocrAll(afterImg); } finally { afterImg.recycle(); }
                }
                if (_isSchoolPanelOpen(afterItems)) {
                    _appendLog("成功打开学园: " + order[k]);
                    if (_isSchoolPanelV2(afterItems)) v2Items = afterItems;
                    openedSchool = true;
                    break;
                }
                if (desc("去找同学玩").exists() || findOcr(afterItems, "去找同学玩")) {
                    _appendLog(order[k] + " 已毕业，关闭弹窗并继续查找下一所");
                    if (!closeSmallPopup()) { back(); rsleep(700, 1000); }
                    continue;
                }
                if (desc("关闭").exists()) closeSmallPopup();
            }
            if (openedSchool) break;
            _appendLog("进入学园第 " + attempt + " 次未见到课程面板，重试");
        }

        // 新版 v2 学园课程页（三页签 + 职业课程优先）
        if (v2Items) {
            return _startStudyV2(v2Items, knownCoins !== undefined ? knownCoins : null);
        }

        // 旧版 v1 兜底兼容
        if (desc("去找同学玩").exists()) {
            closeSmallPopup();
            setStatus("当前学园已毕业，暂未找到下一所可入学园");
            ensureMainPage();
            return false;
        }
        let lowCoinBtn = descContains("金币不足").findOnce() || descContains("打工补充").findOnce();
        if (lowCoinBtn) {
            _appendLog("学园提示金币不足，自动切换至打工赚学费");
            ensureMainPage();
            let act = getActivityButton();
            if (act) { clickNode(act); rsleep(1600, 2200); }
            return startWork();
        }
        selectSubjectCard();
        let durMin = readPanelDurationMin();
        let goBtn = desc("去上课").findOne(2500);
        if (!goBtn) {
            setStatus("未找到「去学习/去上课」按钮");
            ensureMainPage();
            return false;
        }
        clickNode(goBtn);
        rsleep(2000, 2800);
        if (handleLowStatPopup()) return false;
        burstEncourage();
        if (durMin > 0) addTodayStudyMin(durMin);
        incStat("classes", 1);
        setStatus("已开始 " + CONFIG.subject + " 课" + (durMin > 0 ? "(" + durMin + "分)" : ""));
        logDailySummary();
        ensureMainPage();
        return true;
    } finally {
        setFloatyVisible(true);
    }
}

// ===================== 打工 & 冒险（v2.0.0 全面适配 2×2 工作委托 + 免费刷新 + 最高金币挑选） =====================
function _isWorkPanelV2(items) {
    return Boolean(findOcr(items, "工作委托") || findOcr(items, "开始打工"));
}

function _startWorkV2(chosen) {
    let img = grabScreen();
    if (!img) return false;
    let items = [];
    try { items = ocrAll(img); } finally { img.recycle(); }

    // 1) 若遇到一次性引导「跳过」按钮，先点掉
    let skipHit = findOcr(items.filter(function (it) { return it.y < H * 0.16 && it.x > W * 0.72; }), "跳过");
    if (skipHit) {
        jitterTap(skipHit.x, skipHit.y);
        rsleep(1000, 1400);
        let sImg = grabScreen();
        if (sImg) { try { items = ocrAll(sImg); } finally { sImg.recycle(); } }
    }

    // 1.5) 工分满额检测（满额后不再累积，优先晋升）
    try {
        if (_tryAutoPromoteWork(items)) {
            let pImg = grabScreen();
            if (pImg) { try { items = ocrAll(pImg); } finally { pImg.recycle(); } }
        }
    } catch (e) {}

    // 2) 自动白嫖「今日可免费刷新一次」（严格校验含「免费」，严禁点刷新券「+」或「雇佣+」）
    if (CONFIG.useFreeWorkRefresh) {
        let refreshRow = items.filter(function (it) { return it.y >= H * 0.27 && it.y <= H * 0.39; });
        let freeRef = findOcr(refreshRow, "免费刷新");
        if (freeRef) {
            jitterTap(Math.min(Math.round(W * 0.90), freeRef.x + Math.round(W * 0.12)), freeRef.y);
            rsleep(1400, 2000);
            _appendLog("v2 打工: 已使用今日免费刷新");
            let rImg = grabScreen();
            if (rImg) { try { items = ocrAll(rImg); } finally { rImg.recycle(); } }
        }
    }

    // 3) 扫描 2×2 委托网格（y: 0.36~0.79H，1.5x 放大防 1360 丢末位 0 变 136），选最高金币委托
    let gImg = grabScreen();
    let gridItems = [];
    if (gImg) {
        try {
            gridItems = ocrRegion(gImg, 0.0, 0.36, 1.0, 0.79, 1.5);
        } finally {
            gImg.recycle();
        }
    }
    if (!gridItems.length) {
        gridItems = items.filter(function (it) { return it.y >= H * 0.36 && it.y <= H * 0.79; });
    }
    let bestQuad = { x: Math.round(W * 0.28), y: Math.round(H * 0.45), coins: -1 };
    let quadCenters = [
        [0.28, 0.45], [0.73, 0.45],
        [0.28, 0.65], [0.73, 0.65],
    ];
    for (let i = 0; i < gridItems.length; i++) {
        let it = gridItems[i];
        // 排除角标数字或标题，只匹配纯金币数字（>= 20 且 <= 20000）
        let t = it.text.replace(/[,，]/g, "");
        let m = t.match(/(\d{2,5})$/);
        if (!m) continue;
        if (t.indexOf("/") >= 0 || t.indexOf("分") >= 0 || t.indexOf("时") >= 0 || t.indexOf("券") >= 0) continue;
        let val = parseInt(m[1], 10);
        if (val < 20 || val > 20000) continue;
        let col = it.x < W * 0.5 ? 0 : 1;
        let row = it.y < H * 0.60 ? 0 : 1;
        if (val > bestQuad.coins) {
            let qc = quadCenters[row * 2 + col];
            bestQuad = { x: Math.round(W * qc[0]), y: Math.round(H * qc[1]), coins: val };
        }
    }
    if (bestQuad.coins > 0) {
        jitterTap(bestQuad.x, bestQuad.y);
        rsleep(900, 1300);
        _appendLog("v2 打工: 已选最高金币委托 (≈+" + bestQuad.coins + " 金币)");
    }

    // 4) 点底部「开始打工」按钮
    let fImg = grabScreen();
    let fItems = [];
    if (fImg) { try { fItems = ocrAll(fImg); } finally { fImg.recycle(); } }
    let startHit = findOcr(fItems.filter(function (it) { return it.y >= H * 0.78; }), "开始打工");
    if (!startHit) {
        setStatus("未找到「开始打工」按钮");
        ensureMainPage();
        return false;
    }
    let durMin = 0;
    let botJoined = fItems.filter(function (it) { return it.y >= H * 0.72; }).map(function (it) { return it.text; }).join(" ");
    let mm = botJoined.match(/(\d+)分钟/);
    if (mm) durMin = parseInt(mm[1], 10);
    jitterTap(startHit.x, startHit.y);
    rsleep(2000, 2800);
    if (handleLowStatPopup()) return false;
    try { useBoostItems("work", durMin); } catch (e) { _appendLog("打工道具异常: " + e); }
    burstEncourage();
    incStat("works", 1);
    setStatus("已开始打工(" + (chosen || "小镇") + (durMin > 0 ? "·" + durMin + "分" : "") + (bestQuad.coins > 0 ? "·+" + bestQuad.coins + "币" : "") + ")");
    logDailySummary();
    ensureMainPage();
    return true;
}

function selectWorkDuration() {
    let idx = CONFIG.workDuration === "10分钟" ? 0 : (CONFIG.workDuration === "2小时" ? 2 : 1);
    let xPct = idx === 0 ? 0.22 : (idx === 1 ? 0.56 : 0.86);
    jitterTap(Math.round(W * xPct), Math.round(H * 0.63));
    rsleep(700, 1100);
}

function _panelMatchesPlace(placeName) {
    let img = grabScreen();
    if (!img) return false;
    try {
        // 放宽至 0.12~0.80H，覆盖各种屏幕比例下的打工面板标题
        let items = ocrRegion(img, 0.0, 0.12, 1.0, 0.80, 1);
        return Boolean(findOcr(items, placeName));
    } finally {
        img.recycle();
    }
}

function _exitWorkPanel() {
    let ret = desc("返回").findOnce();
    if (ret && ret.bounds().width() > 0) clickNode(ret); else back();
    rsleep(1300, 1900);
}

function startWork() {
    let candidates = getWorkCandidates();
    let chosen = null;
    let isV2 = false;
    setFloatyVisible(false);
    try {
        for (let attempt = 1; attempt <= 2; attempt++) {
            dismissCareerPopup();
            let curImg = grabScreen();
            let curItems = [];
            if (curImg) { try { curItems = ocrAll(curImg); } finally { curImg.recycle(); } }
            // 先检查是否已打开某个打工面板（兼容 v1/v2）
            if (desc("去打工").exists() || _isWorkPanelV2(curItems)) {
                if (_panelMatchesPlace(candidates[0])) {
                    chosen = candidates[0];
                    isV2 = _isWorkPanelV2(curItems);
                    break;
                }
                _appendLog("当前打工面板不是首选 " + candidates[0] + "，退回小镇按优先级选地点");
                _exitWorkPanel();
            }
            if (isMainPage()) {
                let btn = getActivityButton();
                if (btn) { clickNode(btn); rsleep(1800, 2500); }
            }
            let townBtn = desc("work").findOne(2000);
            if (townBtn) {
                clickNode(townBtn);
            } else {
                let oImg = grabScreen();
                if (oImg) {
                    let th = findOcr(ocrAll(oImg), "职业小镇");
                    oImg.recycle();
                    if (th) jitterTap(th.x, th.y);
                }
            }
            rsleep(2000, 2800);
            let mImg = grabScreen();
            let allItems = [];
            if (mImg) { try { allItems = ocrAll(mImg); } finally { mImg.recycle(); } }
            if (desc("去打工").exists() || _isWorkPanelV2(allItems)) {
                if (_panelMatchesPlace(candidates[0])) {
                    chosen = candidates[0];
                    isV2 = _isWorkPanelV2(allItems);
                    break;
                }
                _exitWorkPanel();
                let mImg2 = grabScreen();
                if (mImg2) { try { allItems = ocrAll(mImg2); } finally { mImg2.recycle(); } }
            }
            // 在小镇地图上按优先级依次尝试（隐藏职业 > 进阶职业 > 基础兜底）
            for (let i = 0; i < candidates.length; i++) {
                let name = candidates[i];
                let hit = findOcr(allItems, name);
                if (!hit) continue;
                _appendLog("小镇地图尝试最高优先级地点: " + name);
                jitterTap(hit.x, hit.y);
                rsleep(1800, 2500);
                let aImg = grabScreen();
                let aItems = [];
                if (aImg) { try { aItems = ocrAll(aImg); } finally { aImg.recycle(); } }
                if (desc("去打工").exists() || _isWorkPanelV2(aItems)) {
                    chosen = name;
                    isV2 = _isWorkPanelV2(aItems);
                    _appendLog("成功进入打工地点: " + name + (isV2 ? " (v2)" : ""));
                    break;
                }
                _appendLog(name + " 暂未解锁或未打开打工面板，尝试下一备选");
                if (desc("关闭").exists()) closeSmallPopup();
                else if (desc("返回").exists()) _exitWorkPanel();
            }
            if (chosen) break;
            _appendLog("进入小镇第 " + attempt + " 次未选中可用地点，重试");
        }
        if (isV2) {
            return _startWorkV2(chosen);
        }
        // 旧版 v1 兜底兼容
        let goBtn = desc("去打工").findOne(2500);
        if (!goBtn) {
            setStatus("未找到「开始打工/去打工」按钮");
            ensureMainPage();
            return false;
        }
        selectWorkDuration();
        clickNode(goBtn);
        rsleep(2000, 2800);
        if (handleLowStatPopup()) return false;
        burstEncourage();
        incStat("works", 1);
        setStatus("已开始打工(" + (chosen || "默认") + "·" + CONFIG.workDuration + ")");
        logDailySummary();
        ensureMainPage();
        return true;
    } finally {
        setFloatyVisible(true);
    }
}

function startAdventure(preferMode) {
    if (!CONFIG.enableAdventure && !preferMode) return false;
    setFloatyVisible(false);
    try {
        if (isMainPage()) {
            let btn = getActivityButton();
            if (btn) { clickNode(btn); rsleep(1800, 2500); }
        }
        let advBtn = desc("adventure").findOne(2000);
        if (advBtn) {
            clickNode(advBtn);
        } else {
            let img = grabScreen();
            if (img) {
                let hit = findOcr(ocrAll(img), "冒险");
                img.recycle();
                if (hit) jitterTap(hit.x, hit.y);
            }
        }
        rsleep(2000, 2800);
        // 若指定了冒险路线（如补心情优先选「附近走走」45秒快冒险），点选对应卡片
        if (preferMode) {
            let mImg = grabScreen();
            if (mImg) {
                let mItems = ocrRegion(mImg, 0.0, 0.45, 1.0, 0.78, 1);
                mImg.recycle();
                let mHit = findOcr(mItems, preferMode);
                if (mHit) {
                    jitterTap(mHit.x, mHit.y);
                    rsleep(700, 1000);
                    _appendLog("冒险已选路线: " + preferMode);
                }
            }
        }
        let goBtn = findFirstDesc(["出发", "开始"], 2500);
        if (!goBtn) {
            let bImg = grabScreen();
            let bHit = null;
            if (bImg) {
                bHit = findOcr(ocrRegion(bImg, 0.1, 0.80, 0.9, 0.97, 1), "出发");
                bImg.recycle();
            }
            if (bHit) {
                jitterTap(bHit.x, bHit.y);
            } else {
                setStatus("未找到冒险「出发」按钮");
                ensureMainPage();
                return false;
            }
        } else {
            clickNode(goBtn);
        }
        rsleep(2000, 2800);
        if (handleLowStatPopup()) return false;
        incStat("advs", 1);
        setStatus("已开始冒险" + (preferMode ? "(" + preferMode + ")" : ""));
        logDailySummary();
        ensureMainPage();
        return true;
    } finally {
        setFloatyVisible(true);
    }
}

// ===================== 上课前心情检查（<90 严禁上课，先免费自抚摸，再「附近走走」冒险） =====================
function getTodaySelfPetCount() { return STORE.get("self_pet_" + todayKey(), 0); }
function incTodaySelfPetCount() { STORE.put("self_pet_" + todayKey(), getTodaySelfPetCount() + 1); }

function readMoodOnce() {
    if (!ensureMainPage()) return null;
    if (!ensureStatusExpanded()) return null;
    let st = readStatus();
    collapseStatusPanel();
    return st["心情"] !== undefined ? st["心情"] : null;
}

function boostMoodBySelfPet(curMood) {
    if (!CONFIG.enableSelfPet) return curMood;
    let used = getTodaySelfPetCount();
    if (used >= 10) return curMood;
    if (!ensureMainPage()) return curMood;
    setFloatyVisible(false);
    try {
        let m = curMood;
        let rounds = 0, stall = 0;
        while (running && !paused && m !== null && m < CONFIG.moodThreshold && used < 10 && rounds < 4) {
            // 轻抚自己宠物身体中部（不社交、零金币消耗）
            let px = Math.round(W * 0.5), py = Math.round(H * 0.55);
            swipe(px - 60, py, px + 60, py, 320);
            rsleep(900, 1300);
            used++;
            incTodaySelfPetCount();
            rounds++;
            let nm = readMoodOnce();
            _appendLog("抚摸自己宠物(" + used + "/10)后心情=" + nm);
            if (nm !== null && m !== null && nm <= m) {
                stall++;
                if (stall >= 2) break;
            } else {
                stall = 0;
            }
            if (nm !== null) m = nm;
        }
        return m;
    } finally {
        setFloatyVisible(true);
    }
}

// ===================== 悬浮控制条 =====================
function createFloaty() {
    try {
        floatyWin = floaty.window(
            '<vertical bg="#F2FFF8E7" padding="8 5" alpha="0.96">' +
            '  <horizontal>' +
            '    <text id="txt" text="🐾 启动中…" textColor="#5C3A12" textSize="11.5sp" maxLines="1"/>' +
            '    <text id="btn" text="  暂停" textColor="#B45309" textSize="11.5sp" textStyle="bold"/>' +
            '    <text id="cls" text="  ✕" textColor="#9A3412" textSize="11.5sp" textStyle="bold"/>' +
            '  </horizontal>' +
            '  <text id="sub" text="📊 正在读取分支预测…" textColor="#7C4D17" textSize="9.2sp" maxLines="1" paddingTop="2"/>' +
            '</vertical>'
        );
        floatyWin.setPosition(FLOATY_X, FLOATY_Y);
        floatyWin.btn.click(function () {
            paused = !paused;
            floatyWin.btn.setText(paused ? "  继续" : "  暂停");
            setStatus(paused ? "已暂停" : "已恢复运行");
        });
        floatyWin.cls.click(function () {
            running = false;
            cancelActiveAlarm();
            releaseCpuWakeLock();
            toast("QQ宠物托管已停止");
            floatyWin.close();
            exit();
        });
    } catch (e) {
        _appendLog("悬浮窗创建失败（可检查悬浮窗权限）: " + e);
    }
}

// ===================== 前台授权保障 & 主循环 =====================
function ensureCaptureReady() {
    for (let i = 0; i < 3; i++) {
        wakeAndUnlock();
        if (currentPackage() !== "org.autojs.autojs6") {
            app.launchPackage("org.autojs.autojs6");
            sleep(1200);
        }
        try {
            if (requestScreenCapture(false)) return true;
        } catch (e) {
            _appendLog("截图授权重试(" + (i + 1) + "): " + e);
            sleep(1000);
        }
    }
    return false;
}

function main() {
    auto.waitFor();
    files.write(LOG_FILE, "");
    _appendLog("启动 QQ宠物独立托管 v" + CONFIG.version + " (" + W + "x" + H + ")");
    if (!ensureCaptureReady()) {
        toast("请在 AutoJs6 前台运行并允许截图权限！");
        _appendLog("FATAL: 截图权限获取失败");
        exit();
    }
    createFloaty();
    acquireCpuWakeLock();
    events.on("exit", function () {
        cancelActiveAlarm();
        releaseCpuWakeLock();
    });
    initOcr();
    try { syncAttrsFromCareerIfNeeded(false); } catch (e) {}
    setStatus("就绪 (" + activeOcrMode + ")");

    while (running) {
        if (paused) { sleep(1500); continue; }
        if (!isActiveTime()) {
            sleepSmart(Math.min(secondsUntilActiveStart(), 30 * 60), "夜间休眠");
            continue;
        }

        try {
            wakeAndUnlock();
            ensureMainPage();

            if (CONFIG.checkModeOnly) {
                let c = readCoinsVerified();
                let st = checkAndCare(true);
                let outInfo = checkOutMap();
                ensureMainPage();
                setStatus("自检: 金币=" + c + " 体=" + st["体力"] + " 清=" + st["清洁"] + " 态=" + outInfo.state + " 剩=" + outInfo.remSec);
                sleep(4000);
                break;
            }

            // 0. 全活动省电快轨：首页底部若已显示 学习/打工/冒险 倒计时，直接深睡到结束 + 缓冲秒数
            let actNode = getActivityButton();
            let actDesc = actNode ? String(actNode.desc() || "") : "";
            if (actDesc === "学习" || actDesc === "打工" || actDesc === "冒险") {
                let remFast = readBottomCountdown();
                if (remFast !== null && remFast > 15) {
                    sleepSmart(remFast + CONFIG.wakeBufferSec, actDesc + "中(剩" + formatDuration(remFast) + ")");
                    continue;
                }
            }

            // 1. 课间/空闲：每日衣橱免费礼包 + 自己家福袋 + 低频好友福袋
            if (CONFIG.enableDailyGift && !isWardrobeDoneToday()) {
                claimDailyWardrobeGift();
            }
            if (Date.now() - lastBagAt >= CONFIG.bagIntervalMin * 60 * 1000) {
                claimHomeBag();
            }
            if (CONFIG.enableFriendBag && Date.now() - lastFriendBagAt >= CONFIG.friendBagIntervalMin * 60 * 1000) {
                scanFriendBags();
            }

            // 2. 课间/空闲手动 OCR 护理
            if (Date.now() - lastCareAt >= CONFIG.careIntervalMin * 60 * 1000) {
                checkAndCare(false);
            }

            // 3. 出门检查（结算 / 忙碌精确深睡 / 空闲）
            let outInfo = checkOutMap();
            let state = outInfo.state;
            if (state === "busy_school" || state === "busy_work" || state === "busy_adv") {
                let label = state === "busy_school" ? "学习中" : (state === "busy_work" ? "打工中" : "冒险中");
                ensureMainPage();
                if (outInfo.remSec !== null && outInfo.remSec > 0) {
                    sleepSmart(outInfo.remSec + CONFIG.wakeBufferSec, label + "(剩" + formatDuration(outInfo.remSec) + ")");
                } else {
                    sleepSmart(randInt(180, 240), label + "(未读到倒计时)");
                }
                continue;
            }

            // 4. 空闲 -> 判断学习 / 打工 / 冒险（dailyStudyHours <= 0 表示不限时全力学）
            if (CONFIG.dailyStudyHours > 0 && getTodayStudyMin() >= CONFIG.dailyStudyHours * 60) {
                if (CONFIG.enableAdventure && startAdventure()) {
                    rsleep(3500, 5000);
                    continue;
                }
                sleepSmart(30 * 60, "今日已学满 " + CONFIG.dailyStudyHours + "h");
                continue;
            }

            ensureMainPage();
            let coins = readCoinsVerified();
            // 防结算后首页金币胶囊缓存延迟（实测刚结算 +2288 后 2 秒仍读到旧值 269，误触发再打 4h 工！）
            if (lastSettledCoinGain >= 200 && (Date.now() - lastSettledCoinAt) < 45000) {
                let freshCoin = coins;
                if (freshCoin === null || freshCoin < lastSettledCoinGain) {
                    rsleep(2600, 3400);
                    let r2 = readCoinsVerified();
                    if (r2 !== null && (freshCoin === null || r2 > freshCoin)) freshCoin = r2;
                }
                if (freshCoin !== null && freshCoin < lastSettledCoinGain) {
                    let est = freshCoin + lastSettledCoinGain;
                    _appendLog("检测到金币胶囊未刷新(读到 " + freshCoin + "，刚结算+" + lastSettledCoinGain + ")，按实有≈" + est + " 判定");
                    coins = est;
                }
                lastSettledCoinGain = 0;
            }
            let fatiguedNow = isFatiguedToday();
            _appendLog("校验金币=" + coins + (fatiguedNow ? " (今日已疲劳: 全力冲力量不浪费4h打工)" : " (非疲劳满收益期)"));
            // 夜间防跨零点踩雷：若已疲劳且距 00:00 重置不到 4 小时，哪怕金币不够也不开 4h +136 币垃圾班（会吃掉 00:00 后黄金满收益窗口！）
            let nowD = new Date();
            let secToMid = Math.round((new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() + 1, 0, 0, 30).getTime() - nowD.getTime()) / 1000);
            let needWorkForReserve = (!fatiguedNow && coins !== null && coins < CONFIG.coinReserveTarget);
            if (coins !== null && (coins < CONFIG.coinThreshold || needWorkForReserve)) {
                if (fatiguedNow && coins < CONFIG.coinThreshold && secToMid > 30 && secToMid <= 4 * 3600) {
                    _appendLog("已疲劳且金币不足(" + coins + ")，距 00:00 仅 " + formatDuration(secToMid) + "，直接熄屏等重置打满收益大单（+2288币 vs +136币）");
                    sleepSmart(secToMid, "等00:00满收益打工");
                    continue;
                }
                if (needWorkForReserve && coins >= CONFIG.coinThreshold) {
                    _appendLog("趁非疲劳满收益窗口补充学费储备金 (" + coins + " < " + CONFIG.coinReserveTarget + ")");
                }
                let btn = getActivityButton();
                if (btn) { clickNode(btn); rsleep(1800, 2400); }
                if (startWork()) { rsleep(3500, 5000); continue; }
            } else {
                // 上课前强制检查心情：小于 moodThreshold（默认 90）绝不上课！先免费自抚摸，再「附近走走」冒险补心情
                let mood = readMoodOnce();
                _appendLog("上课前心情检查=" + mood + " (要求>=" + CONFIG.moodThreshold + ")");
                if (mood !== null && mood < CONFIG.moodThreshold) {
                    setStatus("心情" + mood + "<" + CONFIG.moodThreshold + "，先补心情");
                    let afterPet = boostMoodBySelfPet(mood);
                    if (afterPet !== null && afterPet >= CONFIG.moodThreshold) {
                        _appendLog("抚摸后心情已达标(" + afterPet + ")，继续上课");
                    } else {
                        _appendLog("心情仍低于 " + CONFIG.moodThreshold + "(" + afterPet + ")，禁止上课，改去「附近走走」冒险补心情");
                        let btnAdv = getActivityButton();
                        if (btnAdv) { clickNode(btnAdv); rsleep(1800, 2400); }
                        if (startAdventure("附近走走")) {
                            rsleep(3500, 5000);
                            continue;
                        }
                        // 若冒险暂时未成功出发，短暂等待再检查，严禁在低心情下偷跑上课
                        sleepSmart(180, "心情" + afterPet + "<" + CONFIG.moodThreshold + "，稍后再试");
                        continue;
                    }
                }
                let btn = getActivityButton();
                if (btn) { clickNode(btn); rsleep(1800, 2400); }
                if (startStudy(coins)) { rsleep(3500, 5000); continue; }
            }
        } catch (e) {
            _appendLog("本轮异常: " + e);
            setStatus("异常重试中…");
            rsleep(10000, 15000);
        }

        rsleep(20000, 30000);
    }
}

main();
