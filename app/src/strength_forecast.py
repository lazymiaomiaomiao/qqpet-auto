"""通用宠物主修属性实时统计与升年级全阶段精确预测（支持 力量 / 智力 / 魅力 / 夏令营）。

自动读取 config.yaml 的 school.attribute，适配任何账号、任何宠物、任何主修方向：
- 数据来源：fivepet.cn（宠物小世界）实测官方短课表（初级 → 中级 → 高级 → 进修学院）。
- 权威基线：runs/logs/*.log 最近一次职业哨兵实测三维（力/智/魅）+ 之后新结算记录累加（零延迟）。
- 同时给出「官方基础保底」与「参考评分加成（保守 ≤1.35x）」以及每阶段预计学费。
"""
from __future__ import annotations

import json
import re
from datetime import datetime

from .config import APP_ROOT, load_config

RUNS_DIR = APP_ROOT / 'runs'
REWARDS_FILE = RUNS_DIR / 'session_rewards.jsonl'
LOGS_DIR = RUNS_DIR / 'logs'
SCHOOL_PROGRESS_FILE = RUNS_DIR / 'school_progress.json'

_CAREER_ATTR_RE = re.compile(
    r'\[(\d{2}:\d{2}:\d{2})\].*职业哨兵:\s*检查完成（[^）]*力(\d+)/智(\d+)/魅(\d+)）'
)
_LOG_DATE_RE = re.compile(r'^(\d{4}-\d{2}-\d{2})\.log$')
_OVERHEAD_MIN = 1.4

# fivepet.cn 实测官方短课表：(阶段, 年级名, 满学分, 短课分钟, 学分/节, 基础属性/节, 学费金币/节)
GRADES = [
    ('初级学园', '初1', 30, 10, 10, 2, 15),
    ('初级学园', '初2', 120, 10, 10, 4, 17),
    ('初级学园', '初3', 180, 10, 10, 6, 19),
    ('初级学园', '初4', 240, 10, 10, 8, 22),
    ('初级学园', '初5', 300, 10, 10, 10, 24),
    ('中级学园', '中1', 360, 20, 20, 12, 52),
    ('中级学园', '中2', 480, 20, 20, 14, 56),
    ('中级学园', '中3', 600, 20, 20, 16, 60),
    ('中级学园', '中4', 720, 20, 20, 18, 66),
    ('中级学园', '中5', 840, 20, 20, 20, 70),
    ('高级学园', '高1', 960, 30, 30, 22, 105),
    ('高级学园', '高2', 1080, 30, 30, 24, 114),
    ('高级学园', '高3', 1200, 30, 30, 26, 123),
    ('高级学园', '高4', 1320, 30, 30, 28, 132),
    ('高级学园', '高5', 1440, 30, 30, 30, 141),
    ('进修学院', '研修生I', 1680, 45, 45, 32, 162),
    ('进修学院', '研修生II', 1920, 45, 45, 34, 175),
    ('进修学院', '研修生III', 2160, 45, 45, 36, 188),
]


def _target_attr() -> str:
    try:
        attr = str(load_config().school.attribute or '力量').strip()
        if attr in ('力量', '智力', '魅力', '夏令营'):
            return attr
    except Exception:
        pass
    return '力量'


def _latest_career_attrs() -> tuple[datetime | None, int | None, int | None, int | None]:
    if not LOGS_DIR.is_dir():
        return None, None, None, None
    files = sorted(
        (p for p in LOGS_DIR.iterdir() if _LOG_DATE_RE.match(p.name)),
        key=lambda p: p.name,
        reverse=True,
    )
    for fp in files:
        date_str = fp.stem
        try:
            lines = fp.read_text(encoding='utf-8', errors='replace').splitlines()
        except OSError:
            continue
        for line in reversed(lines):
            m = _CAREER_ATTR_RE.search(line)
            if not m:
                continue
            try:
                ts = datetime.strptime(f'{date_str} {m.group(1)}', '%Y-%m-%d %H:%M:%S')
            except ValueError:
                ts = None
            return ts, int(m.group(2)), int(m.group(3)), int(m.group(4))
    return None, None, None, None


def _load_school_sessions() -> list[dict]:
    if not REWARDS_FILE.is_file():
        return []
    items: list[dict] = []
    seen: set[str] = set()
    try:
        raw_lines = REWARDS_FILE.read_text(encoding='utf-8', errors='replace').splitlines()
    except OSError:
        return []
    for line in raw_lines:
        line = line.strip()
        if not line:
            continue
        try:
            rec = json.loads(line)
        except json.JSONDecodeError:
            continue
        if rec.get('kind') != 'school':
            continue
        sig = str(rec.get('sig') or '') or str(rec.get('ts') or '')
        if sig in seen:
            continue
        seen.add(sig)
        ts_raw = str(rec.get('ts') or '')
        try:
            ts = datetime.strptime(ts_raw, '%Y-%m-%d %H:%M:%S')
        except ValueError:
            continue
        raw_attrs = rec.get('attrs') or {}
        attrs = {}
        for k in ('力量', '智力', '魅力'):
            try:
                v = int(raw_attrs.get(k) or 0)
            except (TypeError, ValueError):
                v = 0
            if v > 0:
                attrs[k] = v
        try:
            cred_val = int(rec.get('credits') or 10)
        except (TypeError, ValueError):
            cred_val = 10
        items.append({
            'ts': ts,
            'ts_str': ts_raw,
            'attrs': attrs,
            'total_attr': sum(attrs.values()),
            'credits': cred_val,
            'course': str(rec.get('course') or '学园课程'),
        })
    items.sort(key=lambda x: x['ts'])
    return items


def _locate_grade(total_credits: int) -> tuple[int, int]:
    rem = max(0, total_credits)
    for idx, (_stage, _name, need, *_rest) in enumerate(GRADES):
        if rem < need:
            return idx, rem
        rem -= need
    last = len(GRADES) - 1
    return last, rem % GRADES[last][2]


def _simulate_from(
    grade_idx: int,
    grade_credits: int,
    start_val: float,
    hours: float,
    bonus_mult: float = 1.0,
) -> dict:
    rem_min = max(0.0, hours * 60.0)
    idx = grade_idx
    cred = grade_credits
    val = float(start_val)
    classes = 0
    tuition = 0

    while rem_min > 0:
        _stage, _name, need, dur_min, cred_gain, base_attr, fee = GRADES[idx]
        step_min = dur_min + _OVERHEAD_MIN
        if rem_min < step_min:
            frac = rem_min / step_min
            val += base_attr * bonus_mult * frac
            tuition += round(fee * frac)
            break
        rem_min -= step_min
        val += base_attr * bonus_mult
        tuition += fee
        classes += 1
        cred += cred_gain
        if cred >= need:
            cred -= need
            if idx < len(GRADES) - 1:
                idx += 1

    stage, gname, need, dur_min, cred_gain, base_attr, fee = GRADES[idx]
    return {
        'strength': round(val),
        'grade': gname,
        'stage': stage,
        'classes': classes,
        'tuition': tuition,
        'base_per_class': base_attr,
    }


def _today_study_hours() -> float:
    if not SCHOOL_PROGRESS_FILE.is_file():
        return 0.0
    try:
        data = json.loads(SCHOOL_PROGRESS_FILE.read_text(encoding='utf-8'))
    except (OSError, json.JSONDecodeError):
        return 0.0
    if data.get('date') != datetime.now().strftime('%Y-%m-%d'):
        return 0.0
    return float(data.get('study_secs') or 0) / 3600.0


def _configured_study_hours() -> float:
    try:
        sched = load_config().schedule
        q = float(sched.study_quota_hours or 0)
        lim = float(sched.daily_hour_limit or 0)
        if q > 0 and lim > 0:
            return min(q, lim)
        if q > 0:
            return q
        if lim > 0:
            return lim
    except Exception:
        pass
    return 8.0


def compute_strength_forecast() -> dict:
    target = _target_attr()
    is_camp = (target == '夏令营')
    display_label = '总属性' if is_camp else target

    base_ts, base_str, base_int, base_cha = _latest_career_attrs()
    sessions = _load_school_sessions()
    today_str = datetime.now().strftime('%Y-%m-%d')

    def gain_of(s: dict) -> int:
        return s['total_attr'] if is_camp else int(s['attrs'].get(target) or 0)

    today_sessions = [s for s in sessions if s['ts_str'].startswith(today_str) and gain_of(s) > 0]
    today_gained = sum(gain_of(s) for s in today_sessions)

    base_map = {'力量': base_str, '智力': base_int, '魅力': base_cha}
    if is_camp:
        if None not in (base_str, base_int, base_cha) and base_ts is not None:
            extra = sum(gain_of(s) for s in sessions if s['ts'] > base_ts)
            current = int(base_str) + int(base_int) + int(base_cha) + extra
            source = '职业树+实时结算' if extra > 0 else '职业树实测'
        else:
            current = 3 + sum(gain_of(s) for s in sessions)
            source = '结算累计推算'
    else:
        bval = base_map.get(target)
        if bval is not None and base_ts is not None:
            extra = sum(gain_of(s) for s in sessions if s['ts'] > base_ts)
            current = bval + extra
            source = '职业树+实时结算' if extra > 0 else '职业树实测'
        elif sessions:
            current = 1 + sum(gain_of(s) for s in sessions)
            source = '结算累计推算'
        else:
            current = 1
            source = '待首次上课/检查'

    total_credits = sum(s['credits'] for s in sessions)
    g_idx, g_cred = _locate_grade(total_credits)
    cur_stage, cur_name, cur_need, cur_dur, cur_cred_gain, cur_base_attr, cur_fee = GRADES[g_idx]
    credits_to_next = max(0, cur_need - g_cred)
    classes_to_next = (credits_to_next + cur_cred_gain - 1) // cur_cred_gain
    hours_to_next = round(classes_to_next * (cur_dur + _OVERHEAD_MIN) / 60.0, 1)

    recent_hit = [s for s in sessions[-10:] if gain_of(s) > 0]
    if recent_hit and cur_base_attr > 0:
        avg_recent = sum(gain_of(s) for s in recent_hit) / len(recent_hit)
        raw_mult = avg_recent / cur_base_attr
        bonus_mult = max(1.0, min(1.35, raw_mult))
    else:
        avg_recent = float(cur_base_attr)
        raw_mult = 1.0
        bonus_mult = 1.0

    daily_budget = _configured_study_hours()
    studied_today = _today_study_hours()
    remaining_today_h = max(0.0, daily_budget - studied_today)

    def proj(hours: float) -> dict:
        base = _simulate_from(g_idx, g_cred, current, hours, bonus_mult=1.0)
        est = _simulate_from(g_idx, g_cred, current, hours, bonus_mult=bonus_mult)
        return {
            'base': base['strength'],
            'est': est['strength'],
            'grade': base['grade'],
            'stage': base['stage'],
            'tuition': base['tuition'],
            'classes': base['classes'],
        }

    cur_rate_base = cur_base_attr * (60.0 / (cur_dur + _OVERHEAD_MIN))
    cur_rate_est = cur_rate_base * bonus_mult

    recent = [
        {
            'time': s['ts_str'][11:16],
            'gain': gain_of(s),
            'course': s['course'],
        }
        for s in reversed([s for s in sessions if gain_of(s) > 0][-5:])
    ]

    return {
        'ok': True,
        'updated_at': datetime.now().strftime('%H:%M:%S'),
        'attr_label': display_label,
        'current': current,
        'strength': base_str,
        'intelligence': base_int,
        'charm': base_cha,
        'source': source,
        'total_credits': total_credits,
        'grade': cur_name,
        'stage': cur_stage,
        'grade_credits': g_cred,
        'grade_need': cur_need,
        'credits_to_next': credits_to_next,
        'classes_to_next': classes_to_next,
        'hours_to_next': hours_to_next,
        'cur_duration_min': cur_dur,
        'cur_base_attr': cur_base_attr,
        'cur_fee': cur_fee,
        'today_classes': len(today_sessions),
        'today_gained': today_gained,
        'avg_per_class': round(avg_recent, 2),
        'bonus_mult': round(bonus_mult, 2),
        'raw_mult': round(raw_mult, 2),
        'rate_per_hour': round(cur_rate_base, 1),
        'rate_per_hour_est': round(cur_rate_est, 1),
        'daily_budget_hours': round(daily_budget, 1),
        'studied_today_hours': round(studied_today, 2),
        'remaining_today_hours': round(remaining_today_h, 2),
        'forecast': {
            'today_end': proj(remaining_today_h),
            'day_1': proj(daily_budget),
            'day_7': proj(daily_budget * 7),
            'day_30': proj(daily_budget * 30),
        },
        'recent': recent,
    }
