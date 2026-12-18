/**
 * 어르신 배움터 접수 시스템 (학기별 구조)
 *
 * - 학기 목록은 REGISTRY_ID 스프레드시트의 '학기목록' 탭에서 읽습니다.
 *   새 학기는 그 탭에 행을 추가하면 됩니다. (README.md 참고)
 * - 웹앱 주소에 ?term=학기ID 를 붙이면 그 학기로 열리고, 없으면 '사용'이 Y 인 학기가 열립니다.
 */

const REGISTRY_ID = '1_mRID4mwFypGU8pSFMZcwf35NDqjpTLuUUoe2a-mPvc';
const REGISTRY_TAB = '학기목록';
const CONFIG_TAB = '환경설정';
const RESTRICT_TAB = '중복제한강좌';
const BACKUP_TAB = '★접수변경_백업대장';
const PHONE_RE = /^01[016789]-\d{3,4}-\d{4}$/;

// ==========================================
// 1. 학기 정보 (학기목록 탭)
// ==========================================
function listTerms_() {
  const sheet = SpreadsheetApp.openById(REGISTRY_ID).getSheetByName(REGISTRY_TAB);
  if (!sheet) throw new Error("'" + REGISTRY_TAB + "' 탭이 없습니다.");
  const values = sheet.getDataRange().getDisplayValues();
  const h = values[0].map(x => String(x).trim());
  ['학기ID', '학기명', '신청시트ID', '강좌정보시트ID', '강좌탭', '사용'].forEach(n => {
    if (h.indexOf(n) === -1) throw new Error("'" + REGISTRY_TAB + "' 탭에 '" + n + "' 열이 없습니다.");
  });
  const get = (r, name) => {
    const i = h.indexOf(name);
    return i === -1 ? '' : String(r[i]).trim();
  };
  return values.slice(1).filter(r => get(r, '학기ID') !== '').map(r => ({
    id: get(r, '학기ID'),
    name: get(r, '학기명'),
    formId: get(r, '신청시트ID'),
    infoId: get(r, '강좌정보시트ID'),
    respTab: get(r, '신청탭') || 'Form Responses 1',
    courseTab: get(r, '강좌탭'),
    jobTab: get(r, '참여자탭') || '노인일자리참여자',
    group: ['성인', '아동'].indexOf(get(r, '대상')) !== -1 ? get(r, '대상') : '어르신',
    active: get(r, '사용').toUpperCase() === 'Y'
  }));
}

function getTerm_(termId) {
  const terms = listTerms_();
  const id = String(termId || '').trim();
  const t = id ? terms.find(x => x.id === id) : terms.find(x => x.active);
  if (!t) throw new Error('학기 정보를 찾을 수 없습니다. (' + (id || '사용 중인 학기 없음') + ')');
  return t;
}

function termInfo_(t) { return SpreadsheetApp.openById(t.infoId); }
function termForm_(t) { return SpreadsheetApp.openById(t.formId); }

function respSheet_(t) {
  const s = termForm_(t).getSheetByName(t.respTab);
  if (!s) throw new Error("신청 탭 '" + t.respTab + "'을 찾을 수 없습니다.");
  return s;
}

function courseSheet_(t) {
  const s = termInfo_(t).getSheetByName(t.courseTab);
  if (!s) throw new Error("강좌정보 탭 '" + t.courseTab + "'을 찾을 수 없습니다.");
  return s;
}

// 결과 화면 안내 문구: 환경설정 B4 수납기간, B5 문의, B6 추가 안내 (대시보드에서 입력)
function noticeOf_(t) {
  const sheet = termInfo_(t).getSheetByName(CONFIG_TAB);
  const get = a1 => sheet ? String(sheet.getRange(a1).getDisplayValue() || '').trim() : '';
  return { period: get('B4'), contact: get('B5'), extra: get('B6') };
}

// 일정: 환경설정 A2 접수 시작, B2 마감, C2 결과 발표, D2 신청 화면 주소
function scheduleOf_(t) {
  const config = termInfo_(t).getSheetByName(CONFIG_TAB);
  const at = a1 => {
    if (!config) return null;
    const v = config.getRange(a1).getValue();
    const d = v instanceof Date ? v : new Date(v);
    return isNaN(d.getTime()) ? null : d;
  };
  return {
    start: at('A2'),
    end: at('B2'),
    result: at('C2'),
    appUrl: config ? String(config.getRange('D2').getValue()).trim() : '',
    // 수납 시작일 (환경설정 B4 수납기간의 첫 날짜). 이 날 0시 이후에는 본인이 취소할 수 없음
    pay: payStartOf_(config)
  };
}

// 수납 시작일: 환경설정 B4 수납기간 문구의 첫 날짜 0시 (예: "2027. 1. 4.(월) ~ 1. 6.(수)" → 1/4 0시)
// 이 시각부터 본인 취소가 막히므로, 취소는 수납 시작 전날까지 가능. 날짜를 못 읽으면 null (접수 마감까지 취소)
function payStartOf_(config) {
  const txt = config ? String(config.getRange('B4').getDisplayValue() || '') : '';
  const m = txt.match(/(\d{4})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0) : null;
}

// 본인 취소 가능 여부: 수납 시작일(B4 기준)이 있으면 그 전날까지, 없으면 접수 마감일(B2)까지
function cancelClosed_(s) {
  const now = new Date();
  if (s.pay) return now >= s.pay;
  return !!(s.end && now > s.end);
}

// 승계 기록 (대기 → 접수완료로 자동 올라간 사람). 신청 자료 파일 안 '승계기록' 탭
const PROMO_TAB = '승계기록';

function promoSheet_(t) {
  const ss = termForm_(t);
  let sh = ss.getSheetByName(PROMO_TAB);
  if (!sh) {
    sh = ss.insertSheet(PROMO_TAB);
    sh.appendRow(['기록시각', '강좌', '성명', '생년월일', '연락처', '사유', '확인시각']);
  }
  return sh;
}

// 취소 전·후 강좌 순번을 비교해서, 대기였던 사람이 접수완료가 된 경우만 기록
function logPromotions_(t, course, before, after, reason) {
  const waiting = {};
  before.forEach(it => { if (!it.cancelled && it.status === '대기') waiting[it.ts + '|' + it.name + '|' + it.dob] = true; });
  const promoted = after.filter(it => !it.cancelled && it.status === '접수완료' && waiting[it.ts + '|' + it.name + '|' + it.dob]);
  if (!promoted.length) return 0;
  const sh = promoSheet_(t);
  const now = new Date();
  promoted.forEach(it => sh.appendRow([now, course, it.name, "'" + it.dob, "'" + it.phone, reason, '']));
  return promoted.length;
}

// 결과 화면: 이 사람에게 아직 확인하지 않은 승계 알림
function getPromotionNotices(name, dob, phone, termId) {
  try {
    const t = getTerm_(termId);
    const data = promoSheet_(t).getDataRange().getValues();
    const sName = normalizeName(name), sDob = normalizeDOBString(dob), sPhone = digitsOf_(phone);
    // 지금도 신청이 남아 있는 강좌만 알림 (올라간 뒤 그 강좌를 취소했으면 알리지 않음)
    const resp = respSheet_(t).getDataRange().getValues();
    const rh = resp[0].map(h => String(h).trim());
    const active = {};
    personRows_(resp, rh, name, dob, String(phone || '')).forEach(r => {
      rowCourses_(resp[r - 1], rh).forEach(c => { active[c] = true; });
    });
    const items = [];
    for (let i = 1; i < data.length; i++) {
      if (data[i][6]) continue;
      if (!active[String(data[i][1]).trim()]) continue;
      if (normalizeName(data[i][2]) !== sName) continue;
      if (normalizeDOBString(data[i][3]) !== sDob) continue;
      if (digitsOf_(data[i][4]) !== sPhone) continue;
      items.push({ row: i + 1, course: String(data[i][1]) });
    }
    return { success: true, items: items };
  } catch (e) {
    return { success: false, items: [], msg: e.message };
  }
}

// 승계 알림 확인: 같은 사람의 미확인 기록에만 확인 시각을 넣음
function ackPromotionNotices(name, dob, phone, termId) {
  try {
    const t = getTerm_(termId);
    const sh = promoSheet_(t);
    const data = sh.getDataRange().getValues();
    const sName = normalizeName(name), sDob = normalizeDOBString(dob), sPhone = digitsOf_(phone);
    const now = new Date();
    for (let i = 1; i < data.length; i++) {
      if (data[i][6]) continue;
      if (normalizeName(data[i][2]) !== sName) continue;
      if (normalizeDOBString(data[i][3]) !== sDob) continue;
      if (digitsOf_(data[i][4]) !== sPhone) continue;
      sh.getRange(i + 1, 7).setValue(now);
    }
    return { success: true };
  } catch (e) {
    return { success: false, msg: e.message };
  }
}

// ==========================================
// 2. 공통 유틸리티
// ==========================================
// 여러 사람이 동시에 저장할 때 한 명씩 처리. 잠금을 못 얻으면 화면이 알아보고 다시 보낼 수 있게 이 문구를 씀
const BUSY_MSG = '신청하는 분이 많아요. 잠시 뒤 다시 눌러 주세요.';

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error(BUSY_MSG);
  try {
    const result = fn();
    // 잠금을 풀기 전에 시트에 바로 반영 (다음 사람이 방금 저장한 신청을 보고 중복·정원을 확인하도록)
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function normalizeName(n) { return String(n || '').replace(/[\s ]+/g, '').trim(); }
function normalizeDOBString(s) { return String(s || '').replace(/[^0-9]/g, '').padStart(6, '0').slice(-6); }

// 연락처 비교용: 하이픈 제거, 숫자로 저장돼 0이 빠진 경우(10자리) 앞에 0 붙임
function digitsOf_(v) {
  let d = String(v || '').replace(/[^0-9]/g, '');
  if (d.length === 10 && d.charAt(0) === '1') d = '0' + d;
  return d;
}

// '[월] 강좌명 | 시간 | 수강료' → '강좌명'
function courseNameOf_(raw) {
  return String(raw || '').replace(/^\[(월|화|수|목|금)\]\s*/, '').split('|')[0].trim();
}

function dayOfHeader_(h) {
  const days = ['월', '화', '수', '목', '금'];
  for (const d of days) {
    if (h === d + '요일' || h === d || (h.indexOf(d) !== -1 && h.indexOf('요일') !== -1)) return d;
  }
  return '';
}

// 시간: 입력된 값 그대로 HH:MM 으로만 맞춤 (분 반올림 없음)
function normalizeTime_(val) {
  if (!val) return '';
  const str = String(val).trim();
  const m = str.match(/(\d{1,2}):(\d{2})/);
  return m ? String(parseInt(m[1], 10)).padStart(2, '0') + ':' + m[2] : str;
}

// 안내 문구의 특수문자를 안전하게 바꿈
function msgEsc_(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

// 안내 화면 (휴대폰에서도 크게 보이도록 화면 너비에 맞춤)
function showMessage(t, s) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>` +
    `<body style="margin:0;font-family:'Malgun Gothic','Apple SD Gothic Neo',sans-serif;background:#fff;">` +
    `<div style="text-align:center;padding:12vh 6vw;">` +
    `<h2 style="font-size:9vw;margin:0 0 4vh;line-height:1.3;">${msgEsc_(t)}</h2>` +
    `<p style="font-size:6vw;line-height:1.6;color:#333;white-space:pre-line;">${msgEsc_(s)}</p></div></body></html>`;
  return HtmlService.createHtmlOutput(html).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// 접수 중지 안내 문구: 환경설정 B20 제목, B21 문구 (비우면 기본 문구)
function pauseMsg_(t) {
  const sh = termInfo_(t).getSheetByName(CONFIG_TAB);
  const get = a1 => sh ? String(sh.getRange(a1).getDisplayValue() || '').trim() : '';
  return { title: get('B20') || '접수를 잠시 쉬고 있어요', text: get('B21') || '지금은 접수를 받지 않습니다. 담당 선생님께 문의해 주세요.' };
}

function include(filename) {
  return HtmlService.createTemplateFromFile(filename).evaluate().getContent();
}

// 강좌정보 탭 읽기 (제출 검증, 화면 표시, 수강료에 모두 사용)
// 학년 목록 (순서대로 비교: 최소~최대 범위 확인에 씀)
const GRADES_ = ['미취학', '1', '2', '3', '4', '5', '6', '중1', '중2', '중3'];
const WEEKDAY_KO_ = ['일', '월', '화', '수', '목', '금', '토'];

function gradeIdx_(g) {
  return GRADES_.indexOf(String(g || '').trim());
}

// '2027-03-03', '2027. 3. 3.' 같은 입력을 yyyy-MM-dd 목록으로
function parseDates_(text) {
  const out = [];
  String(text || '').split(/[,\n]/).forEach(x => {
    const m = x.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (m) out.push(m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0'));
  });
  return out;
}

function weekdayOf_(ymd) {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? WEEKDAY_KO_[new Date(+m[1], +m[2] - 1, +m[3]).getDay()] : '';
}

// 정규 과목 요일 문자열 → 요일 배열 ("월요일, 수요일" / "월,수" / "월/수" 모두 허용)
function parseWeekdays_(text) {
  const list = String(text || '').split(/[,\/\s]+/)
    .map(s => s.replace('요일', '').trim())
    .filter(s => ['월', '화', '수', '목', '금'].indexOf(s) !== -1);
  return list.filter((w, i, a) => a.indexOf(w) === i);
}

// 특강·학년 열 머리글 판별 (요일 열과 같은 방식으로 과목 칸을 찾음)
function isCourseHeader_(h) {
  return (h.indexOf('요일') !== -1 || h.indexOf('특강') !== -1) && h.indexOf('면제') === -1 && h.indexOf('수강료') === -1;
}

function readCourses_(t) {
  const data = courseSheet_(t).getDataRange().getDisplayValues();
  const qIdx = data[0].findIndex(h => String(h).indexOf('정원') !== -1);
  const q = qIdx === -1 ? 4 : qIdx;
  const nIdx = data[0].findIndex(h => String(h).trim() === '안내사항');
  return data.slice(1).filter(r => String(r[0]).trim() !== '').map(r => {
    const display = String(r[0]).trim();
    const parts = display.split('|');
    const type = String(r[6] || '').trim() === '특강' ? '특강' : '정규';
    const dates = type === '특강' ? parseDates_(r[9]) : [];
    const weekdays = type === '특강'
      ? dates.map(weekdayOf_).filter((w, i, a) => w && a.indexOf(w) === i)
      : parseWeekdays_(r[1]);
    return {
      display: display,
      name: parts[0].trim(),
      type: type,
      day: type === '특강' ? '특강' : (weekdays[0] || ''),
      weekdays: weekdays,
      dates: dates,
      gradeMin: String(r[7] || '').trim(),
      gradeMax: String(r[8] || '').trim(),
      start: normalizeTime_(r[2]),
      end: normalizeTime_(r[3]),
      quota: parseInt(r[q], 10) || 20,
      feeText: parts.length > 1 ? parts[parts.length - 1].trim() : '시트 확인',
      courseNotice: nIdx === -1 ? '' : String(r[nIdx] || '').trim()
    };
  });
}

// ==========================================
// 과목 안내 확인 (합격자가 결과 조회에서 안내를 읽고 '확인'을 누른 기록)
// 기록은 신청 시트의 '안내확인' 탭에 남음
// ==========================================
const ACK_TAB = '안내확인';

function ackSheet_(t) {
  const ss = termForm_(t);
  let sh = ss.getSheetByName(ACK_TAB);
  if (!sh) {
    sh = ss.insertSheet(ACK_TAB);
    sh.appendRow(['확인시각', '성명', '생년월일', '연락처', '강좌']);
    sh.setFrozenRows(1);
  }
  return sh;
}

// 이 사람이 확인한 강좌 목록 { 강좌명: true }
function ackSet_(t, sName, sDob, sPhone) {
  const out = {};
  const sh = termForm_(t).getSheetByName(ACK_TAB);
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getDataRange().getValues().slice(1).forEach(r => {
    if (normalizeName(r[1]) === sName && normalizeDOBString(r[2]) === sDob && digitsOf_(r[3]) === sPhone) {
      out[String(r[4]).trim()] = true;
    }
  });
  return out;
}

// 합격(또는 선착순 접수 완료) 상태인지
function isPassedStatus_(status) {
  const s = String(status || '');
  if (s.indexOf('접수완료') !== -1) return true;
  return s.indexOf('합격') !== -1 && s.indexOf('불합격') === -1;
}

// 합격한 강좌의 안내를 확인했다고 기록 (서버에서 다시 합격 여부를 확인한 뒤에만 기록)
function confirmCourseNotice(name, dob, phone, courseName, termId) {
  // 조회는 잠금 밖에서 함 (접수가 몰릴 때 신청이 기다리지 않게). 기록 한 줄만 잠금 안에서 추가
  const d = checkTotalStatus(name, phone, dob, termId);
  const r = (d.results || []).find(x => x.course === courseName);
  if (!r) return { success: false, msg: '해당 강좌의 신청 내역이 없어요.' };
  if (!r.passed) return { success: false, msg: '합격한 강좌만 확인할 수 있어요.' };
  if (!r.courseNotice) return { success: true, msg: '안내사항이 없는 강좌예요.' };
  if (r.acked) return { success: true, msg: '이미 확인하셨어요.' };
  const t = getTerm_(termId);
  return withLock_(() => {
    ackSheet_(t).appendRow([new Date(), d.applied.name, "'" + normalizeDOBString(dob), "'" + digitsOf_(phone), courseName]);
    return { success: true, msg: '안내를 확인했어요.' };
  });
}

// 신청 시트에서 성명·생년월일(·연락처)이 맞는 행 번호(1부터) 찾기. phone 이 undefined 면 연락처는 보지 않음
function findRow_(data, hdrs, name, dob, phone) {
  const nIdx = hdrs.findIndex(h => h.indexOf('성명') !== -1);
  const dIdx = hdrs.findIndex(h => h.indexOf('생년월일') !== -1);
  const pIdx = hdrs.findIndex(h => h.indexOf('연락처') !== -1);
  if (nIdx === -1 || dIdx === -1) throw new Error('신청 시트에 성명/생년월일 열이 없습니다.');
  if (phone !== undefined && pIdx === -1) throw new Error('신청 시트에 연락처 열이 없습니다.');
  const sName = normalizeName(name), sDob = normalizeDOBString(dob), sPhone = digitsOf_(phone);
  for (let i = 1; i < data.length; i++) {
    if (normalizeName(data[i][nIdx]) !== sName || normalizeDOBString(data[i][dIdx]) !== sDob) continue;
    if (phone !== undefined && digitsOf_(data[i][pIdx]) !== sPhone) continue;
    return i + 1;
  }
  return -1;
}

// ==========================================
// 3. 웹앱 진입점
// ==========================================
function doGet(e) {
  const mode = e.parameter.mode;

  // 추첨·통계·합격자 대장은 개인정보가 있어 '복지관 통합 관리 대시보드'로 옮김
  if (mode === 'lottery' || mode === 'stats' || mode === 'winners') {
    return showMessage('관리 화면이 옮겨졌습니다', '추첨·통계·합격자 대장은 복지관 통합 관리 대시보드에서 이용해 주세요.');
  }

  let t;
  try {
    t = getTerm_(e.parameter.term);
  } catch (err) {
    return showMessage('접수 정보를 찾을 수 없습니다', err.message);
  }

  // 강좌별 접수 현황 (누구나 볼 수 있음, 이름·연락처는 가려서 보여 줌)
  if (e.parameter.page === 'status') {
    const tpl = HtmlService.createTemplateFromFile('status');
    tpl.termId = t.id;
    tpl.termName = t.name;
    const url = scheduleOf_(t).appUrl || ScriptApp.getService().getUrl();
    return HtmlService.createHtmlOutput(tpl.evaluate().getContent().replace(/__WEB_APP_URL__/g, url))
      .setTitle(t.name + ' 접수 현황')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  const s = scheduleOf_(t);
  const now = new Date();
  let fileName, pageTitle;
  let offNotice = null;
  if (mode === 'check' || (s.end && now > s.end)) {
    fileName = 'check';
    pageTitle = t.name + ' 신청 및 결과 조회';
  } else if (isAcceptOff_(t)) {
    // 접수 중지(마감)여도 이미 신청한 사람은 결과 확인과 강좌 취소를 할 수 있게 조회 화면을 보여 줌
    // 신청 자체는 서버에서 막혀 있음 (submitForm)
    fileName = 'check';
    pageTitle = t.name + ' 신청 및 결과 조회';
    offNotice = pauseMsg_(t);
  } else if (s.start && now < s.start) {
    const when = Utilities.formatDate(s.start, 'Asia/Seoul', 'yyyy. MM. dd. HH시 mm분');
    return showMessage('접수 준비 중', when + '부터 접수합니다. 그때 다시 방문해 주세요.');
  } else {
    fileName = 'index';
    pageTitle = t.name + ' 신청';
  }

  const template = HtmlService.createTemplateFromFile(fileName);
  template.termId = t.id;
  template.termName = t.name;
  // 대상(어르신·성인·아동)을 처음부터 넣어서, 화면이 기본값(어르신)으로 잠깐 보이지 않게 함
  template.groupName = t.group || '어르신';
  template.offNotice = offNotice;
  const webAppUrl = s.appUrl || ScriptApp.getService().getUrl();
  const html = template.evaluate().getContent().replace(/__WEB_APP_URL__/g, webAppUrl);

  return HtmlService.createHtmlOutput(html)
    .setTitle(pageTitle)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ==========================================
// 접수 방식 · 공통 도우미
// 방식: 환경설정 B7 = '선착순' 이면 선착순, 그 밖(비움 포함)은 추첨
// 신청은 제출할 때마다 새 행으로 쌓고, 취소도 백업 탭에 남겨 접수 순번이 바뀌지 않게 함
// ==========================================
function modeOf_(t) {
  const sheet = termInfo_(t).getSheetByName(CONFIG_TAB);
  const v = sheet ? String(sheet.getRange('B7').getDisplayValue() || '').trim() : '';
  return v === '선착순' ? '선착순' : '추첨';
}

// 머리글: 정확히 같은 이름을 먼저 찾고, 없으면 포함된 이름을 찾음
function headerIdx_(hdrs, key) {
  const exact = hdrs.indexOf(key);
  if (exact !== -1) return exact;
  return hdrs.findIndex(h => h.indexOf(key) !== -1);
}

// 생년월일 6자리(yymmdd)로 만 나이 계산 (한국 시간 기준)
// 기준일(yyyy-MM-dd, 없으면 오늘) 기준 만 나이
// 생년월일 앞 두 자리 → 출생연도. 어르신은 모두 1900년대로 봄 (99세 이상 어르신을 2000년대생으로 잘못 보지 않게)
function birthYearOf_(yy, refY, group) {
  if (group === '어르신') return 1900 + yy;
  return (yy > refY % 100 ? 1900 : 2000) + yy;
}

// 실제로 있는 날짜인지 (예: 501301, 500230 은 막음)
function validDob_(dob6, refY, group) {
  if (!/^\d{6}$/.test(String(dob6 || ''))) return false;
  const yy = +dob6.slice(0, 2), mm = +dob6.slice(2, 4), dd = +dob6.slice(4, 6);
  const y = birthYearOf_(yy, refY, group);
  const d = new Date(y, mm - 1, dd);
  return d.getFullYear() === y && d.getMonth() === mm - 1 && d.getDate() === dd;
}

function ageOf_(dob6, refStr, group) {
  const yy = parseInt(dob6.slice(0, 2), 10), mm = parseInt(dob6.slice(2, 4), 10), dd = parseInt(dob6.slice(4, 6), 10);
  if (isNaN(yy) || isNaN(mm) || isNaN(dd)) return NaN;
  const ref = parseRef_(refStr);
  const by = birthYearOf_(yy, ref.y, group);
  let age = ref.y - by;
  if (ref.m < mm || (ref.m === mm && ref.d < dd)) age--;
  return age;
}

// 기준일 문자열을 {y, m, d} 로 (형식이 아니면 오늘)
function parseRef_(refStr) {
  const m = String(refStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  const n = new Date();
  return {
    y: Number(Utilities.formatDate(n, 'GMT+9', 'yyyy')),
    m: Number(Utilities.formatDate(n, 'GMT+9', 'M')),
    d: Number(Utilities.formatDate(n, 'GMT+9', 'd'))
  };
}

// 학기별 신청 조건: 환경설정 B8 나이 최소, B9 나이 최대, B10 최대 신청 과목 수 (비우면 대상별 기본값)
const DEFAULT_AGE_ = { '어르신': [60, 120], '성인': [20, 64], '아동': [6, 13] };

const DEFAULT_BENEFITS_ = ['해당없음', '기초생활수급자', '차상위계층', '국가유공자', '중증장애인'];

// 학기별 신청 조건 전부 (B8 나이 최소, B9 나이 최대, B10 최대 과목 수, B11 면제 항목, B12 대기 허용)
function conditionsOf_(t) {
  const sheet = termInfo_(t).getSheetByName(CONFIG_TAB);
  const txt = a1 => sheet ? String(sheet.getRange(a1).getDisplayValue() || '').trim() : '';
  const num = a1 => {
    if (!sheet) return NaN;
    const v = String(sheet.getRange(a1).getDisplayValue() || '').trim();
    return v === '' ? NaN : Number(v);
  };
  const def = DEFAULT_AGE_[t.group] || DEFAULT_AGE_['어르신'];
  let min = num('B8'), max = num('B9');
  if (isNaN(min)) min = def[0];
  if (isNaN(max)) max = def[1];
  let maxCourses = num('B10');
  if (isNaN(maxCourses) || maxCourses < 1) maxCourses = 5;
  let benefits = txt('B11').split(/[,\n]/).map(x => x.trim()).filter(Boolean);
  if (!benefits.length) benefits = DEFAULT_BENEFITS_.slice();
  const waitAllowed = txt('B12') !== 'N';
  // 기준일 방식: 접수시작(기본) / 과정시작(B15) / 직접(B13)
  const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
  const method = txt('B14');
  let refDate = '';
  if (method === '과정시작' && isDate(txt('B15'))) refDate = txt('B15');
  else if (method === '직접' && isDate(txt('B13'))) refDate = txt('B13');
  if (!refDate) {
    const start = scheduleOf_(t).start;
    refDate = start ? Utilities.formatDate(start, 'GMT+9', 'yyyy-MM-dd') : '';
  }
  const cond = { ageMin: min, ageMax: max, maxCourses: maxCourses, benefits: benefits, waitAllowed: waitAllowed, refDate: refDate, group: t.group || '어르신' };
  // 출생연도 방식이면 '2012년 1월 1일 ~ 2018년 12월 31일 출생' 형식으로 안내
  const bMode = txt('B16');
  const bFrom = parseInt(txt('B17'), 10), bTo = parseInt(txt('B18'), 10);
  if (bMode === '출생연도' && !isNaN(bFrom) && !isNaN(bTo) && bFrom <= bTo) {
    cond.birthFrom = bFrom;
    cond.birthTo = bTo;
    cond.cutoffText = bFrom + '년 1월 1일 ~ ' + bTo + '년 12월 31일 출생';
  } else {
    cond.cutoffText = cutoffText_(cond);
  }
  return cond;
}

// 한 강좌에 지금 신청되어 있는 인원 (행 기준)
function countCourse_(data, hdrs, courseName) {
  let n = 0;
  for (let i = 1; i < data.length; i++) {
    if (rowCourses_(data[i], hdrs).indexOf(courseName) !== -1) n++;
  }
  return n;
}

// 나이 확인 (기준일 기준 만 나이)
// 접수 받기 스위치: 환경설정 B19 가 'OFF' 이면 접수 중지 (QR로 들어와도 신청 화면 대신 안내만 보임)
function isAcceptOff_(t) {
  const sh = termInfo_(t).getSheetByName(CONFIG_TAB);
  return !!sh && String(sh.getRange('B19').getDisplayValue() || '').trim().toUpperCase() === 'OFF';
}

function checkAge_(cond, dob6) {
  // 출생연도 방식: 출생연도가 시작~끝 사이인지만 확인 (예: 2012 ~ 2018)
  if (cond.birthFrom && cond.birthTo) {
    const yy = parseInt(String(dob6).slice(0, 2), 10);
    const by = birthYearOf_(yy, parseRef_(cond.refDate).y, cond.group);
    if (isNaN(by) || by < cond.birthFrom || by > cond.birthTo) {
      throw new Error('이 배움터는 ' + cond.cutoffText + ' 신청할 수 있어요.');
    }
    return;
  }
  const age = ageOf_(dob6, cond.refDate, cond.group);
  if (isNaN(age) || age < cond.ageMin || age > cond.ageMax) {
    throw new Error('이 배움터는 ' + cond.cutoffText + ' 신청할 수 있어요.\n(만 ' + cond.ageMin + '세 이상' + (cond.ageMax >= 120 ? '' : ' ~ ' + cond.ageMax + '세 이하') + ', 기준일 ' + cond.refDate + ')');
  }
}

// 기준일 기준 출생 날짜 안내 (예: 1946년 8월 9일 ~ 1966년 8월 8일 출생)
function cutoffText_(cond) {
  const r = parseRef_(cond.refDate);
  const fmt = (y, m, d) => y + '년 ' + m + '월 ' + d + '일';
  const latest = fmt(r.y - cond.ageMin, r.m, r.d) + ' 이전 출생';
  if (cond.ageMax >= 120) return latest;
  const e = new Date(r.y - cond.ageMax - 1, r.m - 1, r.d + 1);
  return fmt(e.getFullYear(), e.getMonth() + 1, e.getDate()) + ' 이후 출생 ~ ' + latest;
}

function toTs_(v) {
  if (v instanceof Date) return v.getTime();
  const d = new Date(v);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

// 한 행의 강좌 칸에 적힌 항목 원문 ("[월] 강좌 | 시간 | 수강료")
function rowCellItems_(row, hdrs) {
  const items = [];
  hdrs.forEach((h, idx) => {
    if (isCourseHeader_(h) && row[idx]) {
      String(row[idx]).split(', ').forEach(c => { if (c.trim()) items.push(c.trim()); });
    }
  });
  return items;
}

function rowCourses_(row, hdrs) {
  const out = [];
  rowCellItems_(row, hdrs).forEach(c => {
    const n = courseNameOf_(c);
    if (n && out.indexOf(n) === -1) out.push(n);
  });
  return out;
}

// 같은 사람(이름+생년월일+연락처)의 활성 신청 행 번호들 (1부터)
function personRows_(data, hdrs, name, dob, phone) {
  const nIdx = headerIdx_(hdrs, '성명'), dIdx = headerIdx_(hdrs, '생년월일'), pIdx = headerIdx_(hdrs, '연락처');
  if (nIdx === -1 || dIdx === -1 || pIdx === -1) throw new Error('신청 시트에 성명·생년월일·연락처 열이 없습니다.');
  const sName = normalizeName(name), sDob = normalizeDOBString(dob), sPhone = digitsOf_(phone);
  const out = [];
  for (let i = 1; i < data.length; i++) {
    if (normalizeName(data[i][nIdx]) !== sName) continue;
    if (normalizeDOBString(data[i][dIdx]) !== sDob) continue;
    if (digitsOf_(data[i][pIdx]) !== sPhone) continue;
    out.push(i + 1);
  }
  return out;
}

function backupSheet_(t) {
  return termForm_(t).getSheetByName(BACKUP_TAB);
}

function queueItem_(row, hdrs, cancelled) {
  const nIdx = headerIdx_(hdrs, '성명'), dIdx = headerIdx_(hdrs, '생년월일'), pIdx = headerIdx_(hdrs, '연락처');
  const ts = toTs_(row[0]);
  return {
    ts: ts,
    time: ts ? Utilities.formatDate(new Date(ts), 'GMT+9', 'MM-dd HH:mm') : '',
    name: String(row[nIdx] || '').trim(),
    dob: String(row[dIdx] || '').trim(),
    phone: String(row[pIdx] || '').trim(),
    cancelled: cancelled
  };
}

// 강좌 한 과목의 접수 순번 목록 (활성 신청 + 취소 기록을 함께 보고 순번을 매김)
// 순번은 신청 시각 순으로 한 번 정해지면 취소해도 바뀌지 않음. 상태는 취소를 뺀 순서로 계산 (앞 사람이 취소하면 대기자가 올라감)
function courseQueue_(t, courseName) {
  const data = respSheet_(t).getDataRange().getValues();
  const hdrs = data[0].map(h => String(h).trim());
  const items = [];
  for (let i = 1; i < data.length; i++) {
    if (rowCourses_(data[i], hdrs).indexOf(courseName) === -1) continue;
    items.push(queueItem_(data[i], hdrs, false));
  }
  const bk = backupSheet_(t);
  if (bk && bk.getLastRow() > 1) {
    const bdata = bk.getDataRange().getValues();
    const bh = bdata[0].slice(2).map(h => String(h).trim());
    for (let i = 1; i < bdata.length; i++) {
      if (String(bdata[i][1]).indexOf('취소') === -1) continue;
      const orig = bdata[i].slice(2);
      if (rowCourses_(orig, bh).indexOf(courseName) === -1) continue;
      items.push(queueItem_(orig, bh, true));
    }
  }
  items.sort((a, b) => a.ts - b.ts);
  items.forEach((it, i) => { it.seq = i + 1; });
  const course = readCourses_(t).find(c => c.name === courseName);
  const quota = course ? course.quota : 0;
  let pos = 0;
  items.forEach(it => {
    if (it.cancelled) { it.status = '취소'; return; }
    pos++;
    if (pos <= quota) it.status = '접수완료';
    else { it.status = '대기'; it.waitNo = pos - quota; }
  });
  return items;
}

// 공개 화면용 가리기: 김원민 → 김*민, 010-3333-4444 → ****-4444 (뒤 4자리만 보여 본인은 찾고 남은 알아보기 어렵게)
function maskName_(name) {
  const n = String(name || '').replace(/\s/g, '');
  if (n.length <= 1) return n;
  if (n.length === 2) return n.charAt(0) + '*';
  return n.charAt(0) + '*'.repeat(n.length - 2) + n.charAt(n.length - 1);
}

function maskPhone_(phone) {
  const d = digitsOf_(phone);
  return d.length >= 10 ? '****-' + d.slice(-4) : '';
}

// 공개 접수 현황 (이름 가리기, 연락처 가리기, 신청일시·순번·상태)
function getPublicStatus(termId, courseName) {
  const t = getTerm_(termId);
  const course = readCourses_(t).find(c => c.name === String(courseName || ''));
  if (!course) throw new Error('강좌를 찾을 수 없습니다.');
  const mode = modeOf_(t);
  const list = courseQueue_(t, course.name);
  return {
    course: course.name,
    quota: course.quota,
    mode: mode,
    active: list.filter(x => !x.cancelled && x.status === '접수완료').length,
    waiting: list.filter(x => x.status === '대기').length,
    cancelled: list.filter(x => x.cancelled).length,
    rows: list.map(x => ({
      seq: x.seq,
      time: x.time,
      name: maskName_(x.name),
      phone: maskPhone_(x.phone),
      status: x.status === '대기' ? '대기 ' + x.waitNo + '번' : x.status,
      cancelled: !!x.cancelled
    })),
    checkedAt: Utilities.formatDate(new Date(), 'GMT+9', 'MM-dd HH:mm')
  };
}

// ==========================================
// 4. 수강신청 제출 (같은 강좌 중복 차단, 다른 강좌는 추가 신청)
// ==========================================
// 생년월일로 본 학년 번호 (GRADES_ 와 같은 순서: 0=미취학, 1~6=초등, 7~9=중). 해당 없으면 -1
// 학년도 = 기준일이 3월 이후면 그 해, 1~2월이면 전년도 (예: 2027년 1월 특강 → 2026학년도)
function expectedGradeIdx_(dob6, refStr) {
  const yy = parseInt(String(dob6).slice(0, 2), 10);
  if (isNaN(yy)) return -1;
  const ref = parseRef_(refStr);
  const by = (yy > ref.y % 100 ? 1900 : 2000) + yy;
  const schoolYear = ref.m >= 3 ? ref.y : ref.y - 1;
  const g = schoolYear - by - 5;
  return g < 0 || g > 9 ? -1 : g;
}

// ==========================================
// 노인일자리 시간 · 강좌 겹침 · 함께 못 듣는 강좌 (서버에서 확인)
// ==========================================
// 노인일자리 참여자 한 사람의 활동 시간 (이름+생년월일이 맞을 때만, 없으면 null)
function jobTimeOf_(t, name, dob) {
  const sh = termInfo_(t).getSheetByName(t.jobTab);
  if (!sh || sh.getLastRow() < 2) return null;
  const data = sh.getDataRange().getDisplayValues();
  const headers = data[0].map(h => String(h).trim());
  const nameIdx = headers.findIndex(h => h.indexOf('성명') !== -1);
  const dobIdx = headers.findIndex(h => h.indexOf('생년월일') !== -1);
  if (nameIdx === -1 || dobIdx === -1) return null;
  const sName = normalizeName(name), sDob = normalizeDOBString(dob);
  for (let i = 1; i < data.length; i++) {
    if (normalizeName(data[i][nameIdx]) !== sName || normalizeDOBString(data[i][dobIdx]) !== sDob) continue;
    const start = normalizeTime_(data[i][4]), end = normalizeTime_(data[i][5]);
    return start && end ? { start: start, end: end } : null;
  }
  return null;
}

// 신청 화면용: 본인 활동 시간만 돌려줌 (명단 전체는 보내지 않음)
function getMyJobTime(name, dob, termId) {
  try {
    return jobTimeOf_(getTerm_(termId), name, dob);
  } catch (e) {
    return null;
  }
}

// 중복제한강좌 탭: 한 줄에 함께 들을 수 없는 강좌 이름들
function readRestrictions_(t) {
  const out = [];
  const sh = termInfo_(t).getSheetByName(RESTRICT_TAB);
  if (!sh) return out;
  sh.getDataRange().getDisplayValues().forEach(row => {
    const group = row.map(cell => String(cell).trim()).filter(cell => cell !== '');
    if (group.length > 1) out.push(group);
  });
  return out;
}

// 두 강좌의 시간이 겹치는지 (신청 화면의 conflict 와 같은 계산)
function coursesConflict_(a, b) {
  if (!a.start || !a.end || !b.start || !b.end) return false;
  if (!(a.start < b.end && a.end > b.start)) return false;
  if (a.type === '특강' && b.type === '특강') return (a.dates || []).some(d => (b.dates || []).indexOf(d) !== -1);
  const wa = a.weekdays && a.weekdays.length ? a.weekdays : [a.day];
  const wb = b.weekdays && b.weekdays.length ? b.weekdays : [b.day];
  return wa.some(w => wb.indexOf(w) !== -1);
}

// 새로 고른 강좌가 노인일자리 시간과 겹치는지
function checkJobTime_(job, newCourses) {
  if (!job) return;
  newCourses.forEach(c => {
    if (c.start && c.end && c.start < job.end && c.end > job.start) {
      throw new Error('"' + c.name + '" 강좌는 노인일자리 활동 시간(' + job.start + '~' + job.end + ')과 겹쳐요.');
    }
  });
}

// 새로 고른 강좌끼리, 그리고 이미 신청한 강좌와 시간이 겹치거나 함께 들을 수 없는 강좌인지
function checkCourseRules_(newCourses, oldCourses, restrictions) {
  const all = newCourses.concat(oldCourses);
  newCourses.forEach((a, i) => {
    all.forEach((b, j) => {
      if (j <= i && j < newCourses.length) return;
      if (coursesConflict_(a, b)) {
        throw new Error('"' + a.name + '" 강좌와 "' + b.name + '" 강좌는 시간이 겹쳐요.' + (j >= newCourses.length ? ' (이미 신청한 강좌)' : ''));
      }
    });
  });
  (restrictions || []).forEach(group => {
    const hits = all.map((c, idx) => ({ c: c, isNew: idx < newCourses.length, g: group.find(g => c.display.indexOf(g) !== -1) }))
      .filter(x => x.g);
    for (let i = 0; i < hits.length; i++) {
      for (let j = i + 1; j < hits.length; j++) {
        if (hits[i].g === hits[j].g || !(hits[i].isNew || hits[j].isNew)) continue;
        throw new Error("'" + hits[i].g + "' 강좌는 '" + hits[j].g + "' 강좌와 함께 들을 수 없어요.");
      }
    }
  });
}

function submitForm(f) {
  // 잠금 밖: 학기·조건·강좌 읽기와 입력 확인. 시간이 걸리는 일을 미리 해서 잠금 안 처리를 짧게 함
  // (잠금 안에서는 신청 시트 읽기, 중복·정원 확인, 한 줄 저장만 함)
  const t = getTerm_(f.term);
  if (isAcceptOff_(t)) throw new Error('지금은 접수를 받지 않습니다. 담당 선생님께 문의해 주세요.');
  // 접수 기간은 화면을 열 때만 보지 말고 신청을 누른 순간에도 확인
  // (마감 전에 열어 둔 화면에서 마감 뒤에 눌러도 들어가지 않게, 결과 발표 전 학기 주소로 미리 넣지 못하게)
  const sch = scheduleOf_(t);
  const pressedAt = new Date();
  if (sch.start && pressedAt < sch.start) {
    throw new Error('아직 접수 시작 전이에요. ' + Utilities.formatDate(sch.start, 'GMT+9', 'M월 d일 HH시 mm분') + '부터 신청할 수 있어요.');
  }
  if (sch.end && pressedAt > sch.end) {
    throw new Error('접수가 마감되었어요. 이미 신청하신 내용은 신청 조회에서 확인해 주세요.');
  }
  const name = String(f.name || '').trim();
  const dob = normalizeDOBString(f.dob);
  const phone = String(f.phone || '').trim();
  const guardian = String(f.guardian || '').trim();
  if (!name) throw new Error('성명을 입력해 주세요.');
  if (String(f.dob || '').replace(/[^0-9]/g, '').length !== 6) throw new Error('생년월일 6자리를 입력해 주세요.');
  if (!PHONE_RE.test(phone)) throw new Error('연락처는 010-0000-0000 형식으로 입력해 주세요.');
  if (t.group === '아동' && !guardian) throw new Error('보호자 성함을 입력해 주세요.');
  const cond = conditionsOf_(t);
  if (!validDob_(dob, parseRef_(cond.refDate).y, cond.group)) throw new Error('생년월일을 다시 확인해 주세요. (예: 1950년 1월 1일 → 500101)');
  checkAge_(cond, dob);

  const selected = Array.isArray(f.selectedCourses) ? f.selectedCourses : [];
  if (selected.length === 0) throw new Error('과목을 선택해 주세요.');
  if (selected.length > cond.maxCourses) throw new Error('한 번에 최대 ' + cond.maxCourses + '개까지 신청할 수 있어요.');
  if (cond.benefits.indexOf(String(f.benefit || '')) === -1) throw new Error('수강료 면제 항목을 다시 선택해 주세요.');

  const byDisplay = {};
  readCourses_(t).forEach(c => { byDisplay[c.display] = c; });
  selected.forEach(d => {
    if (!byDisplay[d]) throw new Error('강좌 정보가 변경되었습니다. 새로고침 후 다시 선택해 주세요.');
  });

  // 학년: 아동 학기는 학년을 꼭 고르고, 강좌의 학년 범위에 맞아야 신청할 수 있음
  const grade = String(f.grade || '').trim();
  const gi = gradeIdx_(grade);
  const needGrade = t.group === '아동' || selected.some(d => byDisplay[d].gradeMin || byDisplay[d].gradeMax);
  if (needGrade && gi === -1) throw new Error('학년을 골라 주세요.');
  selected.forEach(d => {
    const c = byDisplay[d];
    if (!c.gradeMin && !c.gradeMax) return;
    const lo = c.gradeMin ? gradeIdx_(c.gradeMin) : 0;
    const hi = c.gradeMax ? gradeIdx_(c.gradeMax) : GRADES_.length - 1;
    if (gi < lo || gi > hi) throw new Error('"' + c.name + '" 강좌는 선택한 학년이 대상이 아니에요.');
  });
  // 아동: 생년월일로 본 학년과 고른 학년 비교. 한 학년 차이는 '학년 확인 필요'로 남기고, 두 학년 이상은 막음
  let gradeNote = '';
  if (t.group === '아동' && gi !== -1) {
    const exp = expectedGradeIdx_(dob, cond.refDate);
    if (exp !== -1) {
      const diff = Math.abs(exp - gi);
      if (diff >= 2) throw new Error('생년월일과 선택한 학년이 많이 달라요. 담당 선생님께 문의해 주세요.');
      if (diff === 1) gradeNote = '학년 확인 필요 (생년월일 기준 ' + GRADES_[exp] + ')';
    }
  }
  // 노인일자리 활동 시간과 겹치는지 (본인 시간만 읽음)
  checkJobTime_(jobTimeOf_(t, name, dob), selected.map(d => byDisplay[d]));
  const mode = modeOf_(t);
  const restrictions = readRestrictions_(t);

  return withLock_(() => {
    const sheet = respSheet_(t);
    const data = sheet.getDataRange().getValues();
    const hdrs = data[0].map(h => String(h).trim());

    if (gradeNote && !hdrs.some(h => h.indexOf('학년확인') !== -1)) {
      sheet.getRange(1, hdrs.length + 1).setValue('학년확인');
      hdrs.push('학년확인');
    }
    // 예전에 만든 신청 시트에 '특강'·'학년' 열이 없으면 맨 오른쪽에 머리글만 추가 (기존 데이터는 그대로)
    if (selected.some(d => byDisplay[d].type === '특강') && !hdrs.some(h => h.indexOf('특강') !== -1)) {
      sheet.getRange(1, hdrs.length + 1).setValue('특강');
      hdrs.push('특강');
    }
    if (needGrade && !hdrs.some(h => h.indexOf('학년') !== -1)) {
      sheet.getRange(1, hdrs.length + 1).setValue('학년');
      hdrs.push('학년');
    }

    // 같은 사람이 이미 신청한 강좌는 막음 (다른 강좌는 추가 신청 가능)
    const already = {};
    personRows_(data, hdrs, name, dob, phone).forEach(r => {
      rowCourses_(data[r - 1], hdrs).forEach(c => { already[c] = true; });
    });
    const dup = selected.map(d => byDisplay[d].name).filter(n => already[n]);
    if (dup.length) {
      throw new Error('이미 신청한 강좌입니다: ' + dup.join(', ') + '\n다른 강좌는 추가로 신청할 수 있어요.');
    }
    // 시간 겹침·함께 못 듣는 강좌: 이번에 고른 강좌끼리와, 예전에 신청한 강좌까지 함께 확인
    const byName = {};
    Object.keys(byDisplay).forEach(k => { byName[byDisplay[k].name] = byDisplay[k]; });
    checkCourseRules_(selected.map(d => byDisplay[d]), Object.keys(already).map(n => byName[n]).filter(Boolean), restrictions);
    if (!cond.waitAllowed) {
      const full = selected.map(d => byDisplay[d]).filter(c => countCourse_(data, hdrs, c.name) >= c.quota).map(c => c.name);
      if (full.length) throw new Error('정원이 마감된 강좌예요: ' + full.join(', '));
    }
    const total = Object.keys(already).length + selected.length;
    if (total > cond.maxCourses) {
      throw new Error('신청할 수 있는 최대 과목 수는 ' + cond.maxCourses + '개예요. (지금 ' + Object.keys(already).length + '개 신청 중)');
    }

    const nRow = new Array(hdrs.length).fill('');
    hdrs.forEach((h, i) => {
      if (h === '타임스탬프') { nRow[i] = new Date(); return; }
      if (h.indexOf('보호자') !== -1) { nRow[i] = guardian; return; }
      if (h.indexOf('학년확인') !== -1) { nRow[i] = gradeNote; return; }
      if (h.indexOf('학년') !== -1) { nRow[i] = grade; return; }
      if (h.indexOf('특강') !== -1) { nRow[i] = selected.filter(d => byDisplay[d].type === '특강').join(', '); return; }
      if (h.indexOf('성명') !== -1) { nRow[i] = name; return; }
      if (h.indexOf('생년월일') !== -1) { nRow[i] = "'" + dob; return; }
      if (h.indexOf('성별') !== -1) { nRow[i] = String(f.gender || ''); return; }
      if (h.indexOf('연락처') !== -1) { nRow[i] = "'" + phone; return; }
      if (h.indexOf('면제') !== -1) { nRow[i] = String(f.benefit || ''); return; }
      if (h.indexOf('동의') !== -1) { nRow[i] = '동의'; return; }
      if (h.indexOf('수강료') !== -1) return;
      const day = dayOfHeader_(h);
      if (day) nRow[i] = selected.filter(d => byDisplay[d].type !== '특강' && (byDisplay[d].weekdays || []).indexOf(day) !== -1).join(', ');
    });
    // 강좌별 결과: 선착순이면 지금 내 순서로 접수완료 / 대기 몇 번 (취소한 사람은 이미 시트에서 빠져 있어 순번 계산과 같음)
    const items = selected.map(d => {
      const c = byDisplay[d];
      if (mode !== '선착순') return { course: c.name, status: '신청' };
      const pos = countCourse_(data, hdrs, c.name) + 1;
      return { course: c.name, status: pos <= c.quota ? '접수완료' : '대기 ' + (pos - c.quota) + '번' };
    });
    sheet.appendRow(nRow);
    return { msg: '접수가 완료되었습니다.', mode: mode, items: items };
  });
}

// ==========================================
// 5. 신청 내역 및 결과 조회 (이름 + 생년월일 + 연락처)
// ==========================================
function checkTotalStatus(name, phone, dob, termId) {
  const t = getTerm_(termId);
  const s = scheduleOf_(t);
  const mode = modeOf_(t);
  const data = respSheet_(t).getDataRange().getValues();
  const hdrs = data[0].map(h => String(h).trim());
  const rows = personRows_(data, hdrs, name, dob, String(phone || ''));

  const feeByName = {};
  readCourses_(t).forEach(c => { feeByName[c.name] = c.feeText; });

  if (!rows.length) {
    return { applied: null, results: [], isResultOpen: false, openTimeText: '', mode: mode, notice: noticeOf_(t) };
  }

  // 여러 번 나눠 신청했어도 한 사람의 신청으로 합쳐서 보여 줌
  const items = [];
  let earliest = 0;
  rows.forEach(r => {
    const row = data[r - 1];
    rowCellItems_(row, hdrs).forEach(raw => { if (items.indexOf(raw) === -1) items.push(raw); });
    const ts = toTs_(row[0]);
    if (!earliest || (ts && ts < earliest)) earliest = ts;
  });
  const nIdx = headerIdx_(hdrs, '성명');
  const courses = [];
  items.forEach(raw => { const n = courseNameOf_(raw); if (courses.indexOf(n) === -1) courses.push(n); });

  const isOpen = mode === '선착순' ? true : (!!s.result && new Date() >= s.result);
  const sName = normalizeName(name), sDob = normalizeDOBString(dob), sPhone = digitsOf_(phone);
  const results = [];
  if (isOpen) {
    if (mode === '선착순') {
      courses.forEach(course => {
        const me = courseQueue_(t, course).find(x => !x.cancelled &&
          normalizeName(x.name) === sName && normalizeDOBString(x.dob) === sDob && digitsOf_(x.phone) === sPhone);
        const status = !me ? '확인 중' : (me.status === '대기' ? '대기 ' + me.waitNo + '번' : me.status);
        results.push({ course: course, status: status, fee: feeByName[course] || '수강료 정보 없음' });
      });
    } else {
      const ss = termForm_(t);
      const sheetNames = ss.getSheets().map(x => x.getName());
      courses.forEach(course => {
        const targetSName = '결과_' + course.substring(0, 15);
        const feeText = feeByName[course] || '수강료 정보 없음';
        if (sheetNames.indexOf(targetSName) !== -1) {
          const resData = ss.getSheetByName(targetSName).getDataRange().getValues();
          let matched = false;
          resData.slice(1).forEach(r => {
            if (normalizeName(r[1]) === sName && normalizeDOBString(r[2]) === sDob) {
              results.push({ course: course, status: r[4], fee: feeText });
              matched = true;
            }
          });
          if (!matched) results.push({ course: course, status: '대기/명단확인', fee: feeText });
        } else {
          results.push({ course: course, status: '합격자', fee: feeText });
        }
      });
    }
  }

  // 강좌별 안내사항과 합격 여부, 확인 여부를 결과에 붙임
  const noticeByCourse = {};
  readCourses_(t).forEach(c => { noticeByCourse[c.name] = c.courseNotice || ''; });
  const acks = ackSet_(t, sName, sDob, sPhone);
  results.forEach(r => {
    r.courseNotice = noticeByCourse[r.course] || '';
    r.passed = isPassedStatus_(r.status);
    r.acked = !!acks[r.course];
  });
  const ackPending = results.filter(r => r.passed && r.courseNotice && !r.acked).length;

  const first = data[rows[0] - 1];
  return {
    ackPending: ackPending,
    applied: {
      name: nIdx === -1 ? name : String(first[nIdx] || '').trim(),
      date: earliest ? Utilities.formatDate(new Date(earliest), 'GMT+9', 'yyyy-MM-dd HH:mm') : '',
      appliedCourses: items.join(', ')
    },
    results: results,
    isResultOpen: isOpen,
    openTimeText: s.result ? Utilities.formatDate(s.result, 'GMT+9', 'MM월 dd일 HH시') : '',
    mode: mode,
    notice: noticeOf_(t)
  };
}

// ==========================================
// 6. 접수 화면 초기 데이터 (정원/잔여, 노인일자리 시간, 중복제한, 접수 방식)
// ==========================================
function getInitialData(termId) {
  const t = getTerm_(termId);
  const courses = readCourses_(t);

  const appCounts = {};
  const appData = respSheet_(t).getDataRange().getDisplayValues();
  if (appData.length > 1) {
    const headers = appData[0].map(h => String(h).trim());
    const colIdx = [];
    headers.forEach((h, i) => {
      if (isCourseHeader_(h)) colIdx.push(i);
    });
    // 주 2~3일 강좌는 요일 칸마다 들어가 있으므로 한 신청에서 강좌마다 한 번만 셈
    appData.slice(1).forEach(row => {
      rowCourses_(row, headers).forEach(n => { appCounts[n] = (appCounts[n] || 0) + 1; });
    });
  }

  const cs = courses.map(c => {
    const current = appCounts[c.name] || 0;
    return {
      name: c.name,
      day: c.day,
      type: c.type,
      weekdays: c.weekdays,
      dates: c.dates,
      gradeMin: c.gradeMin,
      gradeMax: c.gradeMax,
      display: c.display,
      courseNotice: c.courseNotice,
      start: c.start,
      end: c.end,
      quota: c.quota,
      current: current,
      remaining: Math.max(0, c.quota - current)
    };
  });

  // 노인일자리 참여자 명단(이름·생년월일·활동 시간)은 화면으로 보내지 않음 (개인정보).
  // 신청 화면은 이름·생년월일을 적은 뒤 getMyJobTime 으로 본인 시간만 받고, 최종 확인은 submitForm 에서 함
  const jobTimes = {};
  const restrictions = readRestrictions_(t);

  const cond = conditionsOf_(t);
  return { courses: cs, jobTimes: jobTimes, restrictions: restrictions, mode: modeOf_(t), group: t.group,
    ageMin: cond.ageMin, ageMax: cond.ageMax, birthFrom: cond.birthFrom || null, birthTo: cond.birthTo || null, maxCourses: cond.maxCourses,
    benefits: cond.benefits, waitAllowed: cond.waitAllowed, refDate: cond.refDate, cutoffText: cond.cutoffText };
}

// ==========================================
// 7. 신청 취소 (같은 사람의 모든 신청을 취소 기록으로 남기고 뺌, 접수 마감 전만)
// ==========================================
function deleteApplicantByVerification(name, dob, phone, termId) {
  try {
    return withLock_(() => {
      const t = getTerm_(termId);
      const s = scheduleOf_(t);
      if (cancelClosed_(s)) {
        return { success: false, msg: s.pay ? '수납 시작 후에는 본인이 취소할 수 없습니다. 담당 선생님께 문의해 주세요.' : '접수 마감 후에는 취소할 수 없습니다.' };
      }
      if (!PHONE_RE.test(String(phone || '').trim())) {
        return { success: false, msg: '연락처를 010-0000-0000 형식으로 입력해 주세요.' };
      }

      const sheet = respSheet_(t);
      const data = sheet.getDataRange().getValues();
      const hdrs = data[0].map(h => String(h).trim());
      const rows = personRows_(data, hdrs, name, dob, String(phone).trim());
      if (!rows.length) {
        return { success: false, msg: '❌ 신청 내역을 찾을 수 없습니다. 입력 정보를 다시 확인해 주세요.' };
      }

      // 지우기 전에 이 사람이 신청한 강좌별 순번을 기억해 둠 (대기자 승계 기록용)
      const courseList = [];
      rows.forEach(r => rowCourses_(data[r - 1], hdrs).forEach(c => { if (courseList.indexOf(c) === -1) courseList.push(c); }));
      const beforeMap = {};
      courseList.forEach(c => { beforeMap[c] = courseQueue_(t, c); });

      // 취소 기록을 먼저 남기고, 아래 행부터 지움 (행 번호가 밀리지 않게)
      // 행마다: 백업 기록 (실패하면 지우지 않고 멈춤) → 지우기 직전에 같은 신청인 행을 다시 찾아 지움
      // (대시보드에서 같은 때 다른 행을 지우면 행 번호가 밀릴 수 있어서 번호를 그대로 쓰지 않음)
      rows.slice().reverse().forEach(r => {
        const snap = data[r - 1];
        backupRowValues_(sheet, snap, '본인직접취소');
        deleteSameRow_(sheet, snap);
      });
      courseList.forEach(c => logPromotions_(t, c, beforeMap[c], courseQueue_(t, c), '본인취소(전체) · 취소한 분: ' + name));
      return { success: true, msg: '✅ 접수가 취소되었습니다. 접수 순번은 취소 기록으로 남아요.' };
    });
  } catch (e) {
    return { success: false, msg: '❌ 서버 삭제 오류 발생: ' + e.message };
  }
}

// 백업 대장에 값 목록 그대로 한 줄 추가 (백업일시, 변경구분, 원래 행)
function backupRowValues_(sheet, values, type) {
  const ss = sheet.getParent();
  const srcHdrs = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  let bk = ss.getSheetByName(BACKUP_TAB);
  if (!bk) {
    bk = ss.insertSheet(BACKUP_TAB);
    bk.appendRow(['백업일시', '변경구분'].concat(srcHdrs));
  } else {
    syncBackupHeader_(bk, srcHdrs);
  }
  bk.appendRow([Utilities.formatDate(new Date(), 'GMT+9', 'yyyy-MM-dd HH:mm:ss'), type].concat(values));
}

// 백업대장 머리글을 신청 시트에 맞춰 오른쪽으로 늘림
// (접수 중에 '특강'·'학년' 열이 새로 생기면 그 뒤 취소 기록의 강좌를 못 읽어 순번이 밀리던 것을 막음)
function syncBackupHeader_(bk, srcHdrs) {
  const cur = bk.getRange(1, 1, 1, Math.max(bk.getLastColumn(), 1)).getDisplayValues()[0];
  let n = cur.length;
  while (n > 0 && String(cur[n - 1]).trim() === '') n--;
  const have = Math.max(n - 2, 0);
  if (n >= 2 && have < srcHdrs.length) bk.getRange(1, n + 1, 1, srcHdrs.length - have).setValues([srcHdrs.slice(have)]);
}

// 신청 한 건을 알아보는 열쇠: 신청시각 + 이름 + 생년월일 + 연락처
function rowKey_(row, hdrs) {
  const nIdx = headerIdx_(hdrs, '성명'), dIdx = headerIdx_(hdrs, '생년월일'), pIdx = headerIdx_(hdrs, '연락처');
  return toTs_(row[0]) + '|' + normalizeName(row[nIdx]) + '|' + normalizeDOBString(row[dIdx]) + '|' + digitsOf_(row[pIdx]);
}

// 시트를 다시 읽어 snap 과 같은 신청인 행 번호(1부터)를 찾음. 없으면 오류
function locateSameRow_(sheet, snap) {
  const data = sheet.getDataRange().getValues();
  const hdrs = data[0].map(h => String(h).trim());
  const key = rowKey_(snap, hdrs);
  for (let i = data.length - 1; i >= 1; i--) {
    if (rowKey_(data[i], hdrs) === key) return i + 1;
  }
  throw new Error('그 사이에 신청 명단이 바뀌었어요. 다시 조회한 뒤 취소해 주세요.');
}

function deleteSameRow_(sheet, snap) {
  sheet.deleteRow(locateSameRow_(sheet, snap));
}

// 신청 행들에서 강좌 한 개만 빼기 (다른 강좌는 그대로).
// 백업에는 취소한 강좌만 담긴 행을 남기고, 강좌가 하나도 안 남은 행만 지움
function removeCourseFromRows_(sheet, hdrs, data, rowNums, cname, type) {
  const colIdx = [];
  hdrs.forEach((h, i) => { if (isCourseHeader_(h)) colIdx.push(i); });
  const toDelete = [];
  rowNums.forEach(r => {
    const row = data[r - 1];
    const backupRow = row.slice();
    const newRow = row.slice();
    let hit = false, remain = 0;
    colIdx.forEach(i => {
      const items = String(row[i] || '').split(', ').map(x => x.trim()).filter(Boolean);
      const mine = items.filter(x => courseNameOf_(x) === cname);
      const rest = items.filter(x => courseNameOf_(x) !== cname);
      if (mine.length) hit = true;
      backupRow[i] = mine.join(', ');
      newRow[i] = rest.join(', ');
      remain += rest.length;
    });
    if (!hit) return;
    backupRowValues_(sheet, backupRow, type);
    // 지우거나 고치기 직전에 같은 신청인 행을 다시 찾음 (대시보드에서 같은 때 행을 지우면 번호가 밀릴 수 있음)
    if (remain === 0) { toDelete.push(row); return; }
    const at = locateSameRow_(sheet, row);
    colIdx.forEach(i => {
      if (newRow[i] !== String(row[i] || '')) sheet.getRange(at, i + 1).setValue(newRow[i]);
    });
  });
  toDelete.forEach(row => deleteSameRow_(sheet, row));
}

// 신청자 본인: 강좌 한 개만 취소 (나머지 강좌 신청은 유지)
function cancelCourseByVerification(name, dob, phone, courseName, termId) {
  try {
    return withLock_(() => {
      const t = getTerm_(termId);
      const s = scheduleOf_(t);
      if (cancelClosed_(s)) {
        return { success: false, msg: s.pay ? '수납 시작 후에는 본인이 취소할 수 없습니다. 담당 선생님께 문의해 주세요.' : '접수 마감 후에는 취소할 수 없습니다.' };
      }
      if (!PHONE_RE.test(String(phone || '').trim())) {
        return { success: false, msg: '연락처를 010-0000-0000 형식으로 입력해 주세요.' };
      }
      const cname = String(courseName || '').trim();
      const sheet = respSheet_(t);
      const data = sheet.getDataRange().getValues();
      const hdrs = data[0].map(h => String(h).trim());
      const rows = personRows_(data, hdrs, name, dob, String(phone).trim())
        .filter(r => rowCourses_(data[r - 1], hdrs).indexOf(cname) !== -1);
      if (!rows.length) {
        return { success: false, msg: '❌ 취소할 강좌를 찾을 수 없습니다. 새로고침 후 다시 시도해 주세요.' };
      }
      const beforeQueue = courseQueue_(t, cname);
      removeCourseFromRows_(sheet, hdrs, data, rows, cname, '본인직접취소(' + cname + ')');
      logPromotions_(t, cname, beforeQueue, courseQueue_(t, cname), '본인취소 · 취소한 분: ' + name);
      return { success: true, msg: '✅ "' + cname + '" 강좌 접수를 취소했습니다. 다른 강좌 신청은 그대로예요.' };
    });
  } catch (e) {
    return { success: false, msg: '❌ 서버 취소 오류 발생: ' + e.message };
  }
}

// ==========================================
// 8. 로고 이미지, 기타 유틸
// ==========================================
const LOGO_FILE_ID = '1m_ltSywU1E038aSWEgoyBBsJ3qOPbnfm';

function getWelfareLogoData() {
  try {
    const blob = DriveApp.getFileById(LOGO_FILE_ID).getBlob();
    return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  } catch (e) {
    throw new Error('구글 드라이브 에러 발생: ' + e.toString());
  }
}

function getDriveLogoBase64() {
  try {
    const blob = DriveApp.getFileById(LOGO_FILE_ID).getBlob();
    return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  } catch (e) {
    return '';
  }
}

function getScriptUrl() { return ScriptApp.getService().getUrl(); }

function getRealWebAppUrl() {
  return scheduleOf_(getTerm_()).appUrl;
}

// 신청 화면 등에서 쓰는 중복 제한 그룹 (사용 중인 학기 기준)
function getDuplicateRestrictions() {
  const sheet = termInfo_(getTerm_()).getSheetByName(RESTRICT_TAB);
  if (!sheet) return [];
  const groups = [];
  sheet.getDataRange().getDisplayValues().forEach(row => {
    const cleaned = row.map(cell => String(cell).trim()).filter(cell => cell !== '');
    if (cleaned.length > 1) groups.push(cleaned);
  });
  return groups;
}

/**
 * 수정·삭제 직전의 데이터를 백업 시트에 기록 (실패하면 오류를 그대로 알려서, 기록 없이 지워지는 일이 없게 함)
 */
function moveOldDataToBackup(sourceSheet, rowNum, type) {
  const rowData = sourceSheet.getRange(rowNum, 1, 1, sourceSheet.getLastColumn()).getValues()[0];
  backupRowValues_(sourceSheet, rowData, type);
}
