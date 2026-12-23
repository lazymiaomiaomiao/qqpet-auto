"""注入仪表盘首页的轻量「力量预测」浮窗组件（基于官方升年级表逐节模拟）。"""

STRENGTH_WIDGET_HTML = r"""
<style>
#qp-str-pill {
  position: fixed;
  left: 12px;
  bottom: 92px;
  z-index: 9999;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 999px;
  background: rgba(255, 250, 238, 0.94);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(226, 173, 76, 0.45);
  box-shadow: 0 4px 14px rgba(133, 89, 26, 0.16);
  color: #5c3a12;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  transition: transform .15s ease, box-shadow .15s ease;
}
#qp-str-pill:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(133, 89, 26, 0.22); }
#qp-str-pill .dot {
  width: 7px; height: 7px; border-radius: 50%;
  background: #f59e0b; box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.2);
}
#qp-str-pill .tag { color: #b45309; font-weight: 500; }

#qp-str-card {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: 132px;
  max-width: 396px;
  z-index: 10000;
  padding: 13px 14px 11px;
  border-radius: 18px;
  background: rgba(255, 251, 242, 0.97);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(226, 173, 76, 0.45);
  box-shadow: 0 12px 32px rgba(92, 58, 18, 0.24);
  color: #4f3210;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  display: none;
}
#qp-str-card.open { display: block; animation: qpPop .16s ease-out; }
@keyframes qpPop { from { opacity: 0; transform: translateY(6px) scale(.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
#qp-str-card .hd { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
#qp-str-card .ttl { font-size: 13.5px; font-weight: 700; color: #5c3a12; }
#qp-str-card .cls {
  width: 24px; height: 24px; border-radius: 50%; border: none;
  background: rgba(226, 173, 76, 0.18); color: #7c4a12; font-size: 15px; line-height: 1; cursor: pointer;
}
#qp-str-card .hero {
  display: flex; align-items: center; justify-content: space-between;
  padding: 9px 11px; border-radius: 12px;
  background: linear-gradient(135deg, rgba(254, 243, 199, 0.88), rgba(253, 230, 138, 0.45));
  margin-bottom: 8px;
}
#qp-str-card .val { font-size: 27px; font-weight: 800; color: #9a3412; line-height: 1.05; }
#qp-str-card .sub { font-size: 11px; color: #7c4a12; text-align: right; line-height: 1.48; }
#qp-str-card .bar-wrap { margin-bottom: 9px; }
#qp-str-card .bar-meta { display: flex; justify-content: space-between; font-size: 10.5px; color: #7c582b; margin-bottom: 3px; }
#qp-str-card .bar { height: 6px; border-radius: 99px; background: rgba(226, 173, 76, 0.22); overflow: hidden; }
#qp-str-card .bar > i { display: block; height: 100%; background: linear-gradient(90deg, #f59e0b, #ea580c); border-radius: 99px; }
#qp-str-card .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 8px; }
#qp-str-card .box {
  padding: 7px 9px; border-radius: 11px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(226, 173, 76, 0.28);
}
#qp-str-card .box .lb { font-size: 10.5px; color: #8c6a3e; margin-bottom: 2px; display: flex; justify-content: space-between; }
#qp-str-card .box .gd { color: #b45309; font-weight: 600; }
#qp-str-card .box .nv { font-size: 15.5px; font-weight: 800; color: #5c3a12; }
#qp-str-card .box .rg { font-size: 10px; color: #9c6a2b; display: block; margin-top: 1px; }
#qp-str-card .rec {
  font-size: 10.5px; color: #7c582b; border-top: 1px dashed rgba(200, 155, 80, 0.35);
  padding-top: 6px; margin-top: 2px;
}
#qp-str-card .rec-row { display: flex; justify-content: space-between; padding: 1.5px 0; }
#qp-str-card .note { font-size: 10px; color: #9c7e56; margin-top: 5px; line-height: 1.4; }
</style>

<button id="qp-str-pill" type="button" title="点击查看主修属性升年级预测">
  <span class="dot"></span>
  <span><span id="qp-str-lbl">力量</span> <span id="qp-str-num">--</span></span>
  <span class="tag" id="qp-str-rate"></span>
</button>

<div id="qp-str-card" role="dialog" aria-label="属性升年级实时预测">
  <div class="hd">
    <div class="ttl"><span id="qp-c-lbl-hd">力量</span>成长预测（按官方升年级表）</div>
    <button class="cls" id="qp-str-close" type="button">×</button>
  </div>
  <div class="hero">
    <div>
      <div style="font-size:10.5px;color:#8c5a1a;margin-bottom:2px;">当前<span id="qp-c-lbl-sub">力量</span> · <span id="qp-c-grade">--</span></div>
      <div class="val" id="qp-c-cur">--</div>
    </div>
    <div class="sub" id="qp-c-meta">加载中…</div>
  </div>
  <div class="bar-wrap">
    <div class="bar-meta"><span id="qp-c-cred">学分 --/--</span><span id="qp-c-next">距升年级约 --</span></div>
    <div class="bar"><i id="qp-c-bar" style="width:0%"></i></div>
  </div>
  <div class="grid">
    <div class="box"><div class="lb"><span>今日收工</span><span class="gd" id="qp-g-today"></span></div><div class="nv" id="qp-v-today">--</div><span class="rg" id="qp-r-today"></span></div>
    <div class="box"><div class="lb"><span>1 天后</span><span class="gd" id="qp-g-d1"></span></div><div class="nv" id="qp-v-d1">--</div><span class="rg" id="qp-r-d1"></span></div>
    <div class="box"><div class="lb"><span>1 周后</span><span class="gd" id="qp-g-d7"></span></div><div class="nv" id="qp-v-d7">--</div><span class="rg" id="qp-r-d7"></span></div>
    <div class="box"><div class="lb"><span>1 个月后</span><span class="gd" id="qp-g-d30"></span></div><div class="nv" id="qp-v-d30">--</div><span class="rg" id="qp-r-d30"></span></div>
  </div>
  <div class="rec" id="qp-c-rec"></div>
  <div class="note" id="qp-c-note">依据 fivepet.cn 宠物学院实测表逐节模拟（不含中途打工时间）。</div>
</div>

<script>
(function(){
  const pill = document.getElementById('qp-str-pill');
  const card = document.getElementById('qp-str-card');
  const closeBtn = document.getElementById('qp-str-close');
  if (!pill || !card) return;

  pill.addEventListener('click', function(){ card.classList.toggle('open'); refresh(); });
  closeBtn.addEventListener('click', function(){ card.classList.remove('open'); });

  function setText(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
  function fillBox(k, p) {
    if (!p) return;
    setText('qp-g-' + k, p.grade);
    setText('qp-v-' + k, p.base === p.est ? String(p.base) : (p.base + '~' + p.est));
    setText('qp-r-' + k, '约耗学费 ' + p.tuition.toLocaleString() + ' 金币');
  }

  async function refresh() {
    try {
      const r = await fetch('/api/strength_forecast', { cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      if (!d || !d.ok) return;
      const lbl = d.attr_label || '力量';
      setText('qp-str-lbl', lbl);
      setText('qp-c-lbl-hd', lbl);
      setText('qp-c-lbl-sub', lbl);
      setText('qp-str-num', d.current);
      setText('qp-str-rate', d.grade + ' · +' + d.rate_per_hour + '/时');
      setText('qp-c-grade', d.stage + ' ' + d.grade);
      setText('qp-c-cur', d.current);
      document.getElementById('qp-c-meta').innerHTML =
        '今日 ' + d.today_classes + ' 节 <b>+' + d.today_gained + '</b><br>' +
        '基础 +' + d.cur_base_attr + '/节 · 实均 +' + d.avg_per_class + '<br>' +
        '日预算 ' + d.daily_budget_hours + 'h (余 ' + d.remaining_today_hours + 'h)';
      const pct = d.grade_need > 0 ? Math.min(100, Math.round(d.grade_credits / d.grade_need * 100)) : 0;
      setText('qp-c-cred', '学分 ' + d.grade_credits + '/' + d.grade_need + ' (' + pct + '%)');
      setText('qp-c-next', '还差 ' + d.classes_to_next + ' 节 ≈ ' + d.hours_to_next + 'h');
      const bar = document.getElementById('qp-c-bar');
      if (bar) bar.style.width = pct + '%';
      const f = d.forecast || {};
      fillBox('today', f.today_end);
      fillBox('d1', f.day_1);
      fillBox('d7', f.day_7);
      fillBox('d30', f.day_30);
      const recEl = document.getElementById('qp-c-rec');
      if (recEl && Array.isArray(d.recent) && d.recent.length) {
        recEl.innerHTML = d.recent.slice(0, 4).map(function(it){
          return '<div class="rec-row"><span>' + it.time + ' ' + it.course + '</span><b style="color:#b45309">+' + it.gain + '</b></div>';
        }).join('');
      }
      setText('qp-c-note', '力 ' + (d.strength ?? '-') + ' / 智 ' + (d.intelligence ?? '-') + ' / 魅 ' + (d.charm ?? '-') + ' · 加成×' + d.bonus_mult + ' · 更新 ' + d.updated_at + '。依据 fivepet.cn 实测表逐节模拟，未扣打工时间。');
    } catch (e) {}
  }

  refresh();
  setInterval(refresh, 15000);
})();
</script>
"""
