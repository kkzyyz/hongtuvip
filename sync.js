/* 鸿途会员树 · 后台数据同步（纯函数部分：取令牌、请求接口、解析 Excel）。依赖全局 XLSX。 */
const BASE = 'https://ht339ht.my';
const EXCLUDE_FIELDS = 'earnEnable,flowEnable,followLevel,earnLevel,totalFollowProfit,totalEarnProfit,followMixAmount,followMaxAmount,earnSingleMinAmount,earnSingleMaxAmount,minTransactionBalance,isTeamFlag,forbidFollowShare,forbidFollowShareDown';
/* rootUserId 留空 = 不限定分支（导出全部会员）；填了就只导出该会员的分支 */
function memberPath(rootId) {
  const r = String(rootId || '').trim();
  return '/api/users/export?isAllSub=' + (r ? '0' : '1') + (r ? '&rootUserId=' + encodeURIComponent(r) : '') + '&excludeFields=' + EXCLUDE_FIELDS + '&isMall=true';
}
const ORDER_PATH = '/api/mall/orders/export';
const SHOP_PATH = '/api/mall/shops/list';
const EXCLUDE_STATUS = /取消|退款|关闭/;

class AuthError extends Error {
  constructor(msg) { super(msg || '登录已失效'); this.name = 'AuthError'; }
}

/* ---------- 令牌：只读取浏览器里已经登录的后台令牌，不接触账号密码 ---------- */
function jwtExp(t) {
  try {
    const p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(p)).exp || 0) * 1000;
  } catch (e) { return 0; }
}
async function getToken() {
  const cands = [];
  try {
    const c = await chrome.cookies.get({ url: BASE + '/', name: 'x-token' });
    if (c && c.value) cands.push(c.value);
  } catch (e) { /* ignore */ }
  try {
    const tabs = await chrome.tabs.query({ url: BASE + '/*' });
    for (const t of tabs) {
      const r = await chrome.scripting.executeScript({ target: { tabId: t.id }, func: () => localStorage.getItem('token') });
      let v = r && r[0] && r[0].result;
      if (v) { v = String(v).replace(/^"|"$/g, ''); cands.push(v); }
    }
  } catch (e) { /* ignore */ }
  const now = Date.now();
  const fresh = cands.filter(t => { const e = jwtExp(t); return !e || e > now; });
  return fresh[0] || '';
}

/* ---------- 请求 ---------- */
function isAuthJson(j) {
  if (!j || typeof j !== 'object') return false;
  if (j.code === 7 || (j.data && j.data.reload)) return true;
  return /令牌|token|登录|登陆|过期|unauthor/i.test(String(j.msg || '')) && j.code !== 0;
}
async function apiFetch(path, token, binary) {
  const r = await fetch(BASE + path, { headers: { 'x-token': token, 'language': 'zh-CN' }, credentials: 'include' });
  if (r.status === 401) throw new AuthError();
  const ct = (r.headers.get('content-type') || '').toLowerCase();
  if (binary) {
    if (ct.includes('json')) {
      const j = await r.json();
      if (isAuthJson(j)) throw new AuthError(j.msg);
      throw new Error(j.msg || '接口返回了错误');
    }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return new Uint8Array(await r.arrayBuffer());
  }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  if (isAuthJson(j)) throw new AuthError(j.msg);
  if (j.code !== 0 && j.code !== undefined) throw new Error(j.msg || '接口返回了错误');
  return j;
}

/* ---------- 店铺：userId(=店主ID=会员账号) -> 店铺名称 ---------- */
async function fetchShopMap(token) {
  const map = new Map();
  const size = 1000;
  for (let page = 1; page <= 50; page++) {
    const j = await apiFetch(`${SHOP_PATH}?page=${page}&pageSize=${size}`, token, false);
    const d = j.data || {};
    const list = d.list || [];
    list.forEach(s => {
      if (s.deletedAt) return;
      const k = String(s.userId ?? '').trim().toUpperCase();
      if (k && s.name) map.set(k, String(s.name).trim());
    });
    if (list.length < size || page * size >= (d.total || 0)) break;
  }
  return map;
}

/* ---------- 工具 ---------- */
function s_clean(v) {
  if (v === undefined || v === null) return '';
  const s = String(v).trim();
  return (!s || s === '#N/A' || s === 'undefined' || s === 'null') ? '' : s;
}
function s_money(v) { return Number(String(v ?? '').replace(/[,，\s¥￥]/g, '')) || 0; }
/* “最上级ID/上级ID”形如 700830/701041：斜杠后面才是直属上级；没有斜杠就取整个值 */
function splitParent(v) {
  const s = s_clean(v);
  if (!s) return '';
  const parts = s.split('/').map(x => x.trim());
  return parts[parts.length - 1] || '';
}
/* O列“最上级ID/上级ID”：斜杠左边是祖宗账号，右边是直属父节点。
   “0/0”按 111/111 处理（父节点=111）；但会员 111 自己是 0/0 时，它挂到虚拟根节点 root。 */
const TOP_ID = '111';
function resolveParent(acc, v) {
  const s = s_clean(v);
  const parts = s ? s.split('/').map(x => x.trim()) : [];
  const isZero = x => x === '' || /^0+$/.test(x);
  const top = parts.length > 1 ? parts[0] : '', parent = parts.length ? parts[parts.length - 1] : '';
  if (parts.length && isZero(top) && isZero(parent)) return String(acc).trim() === TOP_ID ? 'root' : TOP_ID;
  if (isZero(parent)) return String(acc).trim() === TOP_ID ? 'root' : TOP_ID;
  return parent;
}
function readSheetRows(u8, needHeaders) {
  const wb = XLSX.read(u8, { type: 'array' });
  const sh = wb.Sheets[wb.SheetNames[0]];
  if (!sh) throw new Error('Excel 里没有工作表');
  const aoa = XLSX.utils.sheet_to_json(sh, { header: 1, defval: '' });
  let hi = -1;
  for (let i = 0; i < Math.min(10, aoa.length); i++) {
    const c = aoa[i].map(s_clean);
    if (needHeaders.every(n => c.includes(n))) { hi = i; break; }
  }
  if (hi < 0) throw new Error('没找到表头（需要包含：' + needHeaders.join('、') + '）。后台导出格式可能变了。');
  const head = aoa[hi].map(s_clean);
  return { head, rows: aoa.slice(hi + 1), col: n => head.indexOf(n) };
}

/* ---------- 会员 ---------- */
function parseMemberBytes(u8, shopMap) {
  const { rows, col, head } = readSheetRows(u8, ['会员ID']);
  const ip = ['最上级ID/上级ID', '上级ID', '直属上级ID'].map(col).find(i => i >= 0);
  const g = n => col(n);
  const iId = g('会员ID'), iName = g('真实姓名'), iPhone = g('手机号'), iBal = g('总余额'), iGoods = g('商品总价值');
  const iRc = g('总充值'), iWd = g('总提现'), iAwd = g('实际总提现'), iFc = g('首次充值时间'), iReg = g('注册时间');
  const iInvite = (['新邀请码','新邀請碼','邀请码','inviteCode','newInviteCode'].map(g).find(i => i >= 0)) ?? (head.length > 15 ? 15 : -1);
  const miss = [['最上级ID/上级ID', ip], ['总余额', iBal], ['总充值', iRc], ['总提现', iWd]].filter(x => x[1] === undefined || x[1] < 0).map(x => x[0]);
  const list = [];
  rows.forEach((r, idx) => {
    const acc = s_clean(r[iId]);
    if (!acc) return;
    list.push({
      account: acc,
      newInviteCode: iInvite >= 0 ? s_clean(r[iInvite]) : '',
      name: iName >= 0 ? s_clean(r[iName]) : '',
      store: (shopMap && shopMap.get(acc.toUpperCase())) || '',
      phone: iPhone >= 0 ? s_clean(r[iPhone]) : '',
      balance: iBal >= 0 ? String(Math.round((s_money(r[iBal]) + (iGoods >= 0 ? s_money(r[iGoods]) : 0)) * 100) / 100) : '',
      parentRaw: ip >= 0 ? resolveParent(acc, r[ip]) : '',
      recharge: iRc >= 0 ? s_money(r[iRc]) : 0,
      withdraw: iWd >= 0 ? s_money(r[iWd]) : 0,
      actualWithdraw: iAwd >= 0 ? s_money(r[iAwd]) : 0,
      firstCharge: iFc >= 0 ? s_clean(r[iFc]) : '',
      registered: iReg >= 0 ? s_clean(r[iReg]) : '',
      plans: {}, adjusts: [], cycle: 7, rowIndex: idx
    });
  });
  return { list, missing: miss };
}

/* ---------- 订单 ---------- */
function orderDay(v) {
  if (v instanceof Date && !isNaN(v)) {
    return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  }
  if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  const m = String(v ?? '').match(/(\d{4})\s*[-\/.年]\s*(\d{1,2})\s*[-\/.月]\s*(\d{1,2})/);
  if (!m) return null;
  return `${m[1]}-${String(+m[2]).padStart(2, '0')}-${String(+m[3]).padStart(2, '0')}`;
}
/* 返回 [{id,m,d,q,s,p,cancel}]  s=总价(分)  p=预计利润(分) */
function parseOrderRows(u8) {
  const { rows, col } = readSheetRows(u8, ['订单编号', '店主ID', '创建时间']);
  const iId = col('订单编号'), iM = col('店主ID'), iD = col('创建时间'), iQ = col('数量');
  const iTot = col('总价'), iPr = col('售价'), iEp = col('预计利润'), iSt = col('订单状态');
  const out = []; let invalid = 0;
  for (const r of rows) {
    const id = String(r[iId] ?? '').trim();
    if (!id) continue;
    const m = s_clean(r[iM]).toUpperCase();
    const d = orderDay(r[iD]);
    if (!m || !d) { invalid++; continue; }
    const q = iQ >= 0 && Number.isFinite(Number(r[iQ])) && r[iQ] !== '' ? Number(r[iQ]) : 1;
    let tot = iTot >= 0 && r[iTot] !== '' ? Number(r[iTot]) : NaN;
    if (!Number.isFinite(tot)) { const pr = iPr >= 0 ? Number(r[iPr]) : NaN; tot = Number.isFinite(pr) ? pr * q : 0; }
    const ep = iEp >= 0 && r[iEp] !== '' ? Number(r[iEp]) : 0;
    out.push({ id, m, d, t: typeof r[iD] === 'string' ? r[iD].trim() : '', q, s: Math.round(tot * 100), p: Math.round((Number.isFinite(ep) ? ep : 0) * 100),
      cancel: iSt >= 0 && EXCLUDE_STATUS.test(String(r[iSt] ?? '')), st: iSt >= 0 ? String(r[iSt] ?? '').trim() : '' });
  }
  return { rows: out, invalid };
}

/* ---------- 充值记录 / 提现记录（JSON 列表，按页读全） ---------- */
const RECHARGE_PATH = '/api/rechargeRecords/getRechargeRecordsList';
const WITHDRAW_PATH = '/api/withdrawRecords/getWithdrawRecordsList';
async function fetchAllRecords(path, token, progress) {
  const size = 1000, out = [], seen = new Set();
  let total = Infinity;
  for (let page = 1; page <= 200 && out.length < total; page++) {
    const j = await apiFetch(`${path}?page=${page}&pageSize=${size}&isCount=false`, token, false);
    const d = j.data || {};
    const list = d.list || [];
    total = Number(d.total) || 0;
    let fresh = 0;
    list.forEach(x => { if (!seen.has(x.ID)) { seen.add(x.ID); out.push(x); fresh++; } });
    if (progress) progress(out.length, total);
    if (!list.length || !fresh || out.length >= total) break;
  }
  return out;
}

/* 固定资料：这几个账号的姓名、店铺名称写死，不依赖后台抓取（同步、本地缓存、恢复备份时都会套用） */
const FIXED_PROFILES = {
  '700830': { name: '一线代理', store: '天字一号' },
  '700831': { name: '二线代理', store: '双喜临门' },
  '700832': { name: '三线代理', store: '三羊开泰' }
};
