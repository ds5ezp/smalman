/**
 * 거제시종합사회복지관 통합 관리 대시보드 - 백엔드 (Code.gs)
 * 1단계: 로비 디지털사이니지 관리
 * 2단계: 각 실 디지털사이니지 관리
 * 3단계: 공유트럭(나눔드림트럭) 현황 요약 + 관리자 화면
 * 4단계: 어르신 배움터 접수 관리 (현황, 명단, 추첨, 합격자 대장, 일정)
 *        셔틀버스 운행 현황 + 관리자 화면
 *
 * 배포: 실행 계정 = 나(viewer@geojecwc.kr), 액세스 = geojecwc.kr 도메인 사용자
 * 접근 허용: 프로젝트 설정 > 스크립트 속성 > ALLOWED_EMAILS (쉼표로 구분)
 *           비워두면 대시보드 소유자만 사용할 수 있습니다.
 */

// =================================================================
// 1. 설정
// =================================================================

const LOBBY = {
  SHEET_ID: '1LS0Rbcw8U0LeTRLr-9O4HtWu2FJURPVe4bGepC2fMsY',
  DISPLAY_URL: 'https://script.google.com/macros/s/AKfycbz7aY7yK7oyzYGVLe8d0siaRFydsV54ZB9CQwBwe57dhSRKSEPMUndZA0MEhaIa_Cw_Gg/exec',
  // 운영설정 시트에서 로비 사이니지가 읽는 칸
  CELL_EMERGENCY: 'B3',
  CELL_EMERGENCY_MSG: 'B4',
  CELL_HOURS: 'B6'
};

// 로비 사이니지 Code.gs의 폴더 ID와 같아야 합니다.
// images/videos: 로비 화면에서 실제로 재생되는 파일 종류
const LOBBY_FOLDERS = {
  general: {
    id: '1UO0beDOiD-J7g08WhL9ave12ZXxknQyo', name: '일반 홍보', images: true, videos: true,
    note: '로비 사이니지와 각 실 사이니지에 함께 나옵니다.'
  },
  webzine: {
    id: '1xpX4z7zMC3TjWVkZ46-r2Eb8F3uMwXrJ', name: '웹진', images: true, videos: false,
    note: '파일 이름 순서대로 나옵니다. 이미지만 나옵니다.'
  },
  fullscreen: {
    id: '1k7GgfHzgojubwxkL1twkN6XV-24v-35a', name: '전체화면', images: true, videos: false,
    note: '화면 전체를 덮어 나옵니다. 영상은 재생되지 않으니 이미지만 올려주세요.'
  },
  welcome: {
    id: '1wAUUTEmmiCUhJNgdr1DNcJE6btU32drJ', name: '기관방문 환영', images: true, videos: false,
    note: '기관방문 일정 시간에만 나옵니다. 이미지만 나옵니다.'
  }
};

// 각 실 사이니지 (각실디지털사이니지 Code.gs의 ID와 같아야 합니다)
const ROOM = {
  SHEET_ID: '1hoLiTcra5mFmBTtcZzlBXpPbFc4KEL0_FWWJQx_hXDs',
  DISPLAY_URL: 'https://script.google.com/macros/s/AKfycbzwaGM4DO4QGiBreobGOm2wUDU3PLFgzkXEousEIaDNFIAvro4QdydkUz9BVI1T3dgo/exec',
  CALENDAR_ID: 'calendar@geojecwc.kr',
  TYPES: ['자율', '문의']
};

// perRoom: 파일 이름이 '실이름_' 으로 시작해야 그 실에 나옴 (올릴 때 자동으로 붙임)
// keyword: 파일 이름(기간 제외)이 캘린더 일정 제목에 들어 있으면 그 수업 중에 나옴
const ROOM_FOLDERS = {
  roomFull: {
    id: '18PjgVNfCeNsDI8dI_9Htg1Ugv-UNVJR0', name: '단독 풀화면', images: true, videos: false, perRoom: true,
    note: '이 실 이미지가 하나라도 있으면 일정·주간표 없이 이미지만 화면 가득 나옵니다.'
  },
  roomRotation: {
    id: '1Kq0kTS4N28jHAwWA01p1O5-92lvvr8RT', name: '순환', images: true, videos: false, perRoom: true,
    note: '일정·주간표와 번갈아 나옵니다. 단독 풀화면 이미지가 있으면 나오지 않아요.'
  },
  roomCommon: {
    id: '1mFYuJhDn7KETIIz9NPWvZizSSk71c6Mg', name: '각 실 공통', images: true, videos: false,
    note: '실 전용 이미지가 없는 모든 실에 나옵니다. (로비의 일반 홍보 폴더 이미지도 함께 나와요)'
  },
  emergency: {
    id: '1dIfxfS-ZUCABGpye0DbsALmUOa1W2_pA', name: '긴급 전체화면', images: true, videos: false,
    note: '노출 기간 안의 이미지가 하나라도 있으면 모든 실 화면이 긴급 이미지로 바뀝니다.'
  },
  program: {
    id: '1s4DHrHgSiR27y322LjL_61nRmt69UtWX', name: '프로그램 이미지', images: true, videos: false, keyword: true,
    note: '파일 이름이 캘린더 수업 제목에 들어 있으면 그 수업 시간에 나옵니다.'
  }
};

// 공유트럭 (sharetruck@geojecwc.kr 소유)
// SHEET_ID: 공유트럭 구글 시트 주소의 /d/ 와 /edit 사이 값. viewer 계정에 '뷰어' 이상으로 공유되어 있어야 함
// 예약 승인·반려 같은 관리 작업은 공유트럭 앱의 관리자 화면(비밀번호)을 대시보드 안에 띄워서 함
const TRUCK = {
  SHEET_ID: '1GxaBRZywbBc7ITWlXtuzvGHpZpgZt7iMq73aqP8JgSA',
  APP_URL: 'https://script.google.com/macros/s/AKfycbzdDYIuqctUoMyxx--eqWEDjTXFVTDSfTpfz5-wUpQjAO7FgcKSLqVl9u6wuWQSgyXo/exec'
};

// 어르신 배움터 (학기별): 학기 목록은 배움터 접수 시스템과 같은 학기목록 탭을 읽음
const LEARN_REGISTRY_ID = '1_mRID4mwFypGU8pSFMZcwf35NDqjpTLuUUoe2a-mPvc';
const LEARN_REGISTRY_TAB = '학기목록';
const LEARN_BACKUP_SHEET = '★접수변경_백업대장';
// 접수 웹앱 주소 (학기와 상관없이 하나). 대시보드의 '신청 화면' 링크는 여기에 ?term=학기ID 를 붙여서 엶
const LEARN_APP_URL = 'https://script.google.com/a/macros/geojecwc.kr/s/AKfycbz1ImibOVN-r0qQiBouGDvBs8jALzy24FGW0CqyxqR1MtQ4khOWgmUIrcRqGcsTCkqUUQ/exec';
const LEARN_RESTRICT_TAB = '중복제한강좌';
const LEARN_COURSE_HEADERS = ['강좌(표시)', '요일', '시작', '종료', '정원', '강의실'];
const LEARN_JOB_HEADERS = ['연번', '성명', '생년월일', '사업', '활동시작', '활동종료'];
const LEARN_FORM_DEFAULT_HEADERS = ['타임스탬프', '성명', '생년월일', '성별', '연락처', '수강료 면제 사유', '개인정보 동의', '월요일', '화요일', '수요일', '목요일', '금요일', '학년', '특강'];
const LEARN_GRADES = ['미취학', '1', '2', '3', '4', '5', '6', '중1', '중2', '중3'];

// 셔틀버스 (GitHub Pages + Firebase). 운행 현황은 승객 화면과 같은 공개 경로(publicLiveStatus)를 화면에서 바로 읽음
const SHUTTLE = {
  FIREBASE_URL: 'https://gjcwbus-default-rtdb.asia-southeast1.firebasedatabase.app',
  MAP_URL: 'https://ds5ezp.github.io/geoje-shuttle/',
  ADMIN_URL: 'https://ds5ezp.github.io/geoje-shuttle/admin',
  SHEET_ID: '1QlfkQgzaIqB8gRSkFgQowxXV9pQU507050R2hv7CTyw'
};

// 직원 목록: Workspace 디렉터리에서 가져옴 (Apps Script 고급 서비스 AdminDirectory 필요)
const STAFF = {
  DOMAIN: 'geojecwc.kr',
  TEAM_GROUP: 'serviceteam@gjcw.or.kr',
  TEAM_NAME: '복지사업팀'
};

const SLIDE_TYPES = ['IMAGE', 'PROGRAM', 'VIDEO', 'FULLSCREEN', 'SLIDES'];
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const LOG_SHEET_NAME = '대시보드변경기록';

// =================================================================
// 2. 진입점 / 접근 권한
// =================================================================

function doGet(e) {
  const email = currentUser_();
  if (!isAllowed_(email)) {
    // 이메일이 비어 있으면 구글이 접속자 계정을 알려주지 않은 경우 (배포 액세스 설정 또는 여러 계정 로그인 문제)
    const reason = email
      ? '<p><b>' + escapeHtml_(email) + '</b> 계정은 허용 목록(ALLOWED_EMAILS)에 없습니다.</p>'
      : '<p>접속한 계정을 확인할 수 없습니다.</p>' +
        '<ul style="display:inline-block;text-align:left;line-height:1.8">' +
        '<li>배포 설정의 액세스 권한이 <b>geojecwc.kr 내 모든 사용자</b>인지 확인해 주세요. (\'모든 사용자\'이면 계정을 알 수 없습니다)</li>' +
        '<li>브라우저에 여러 구글 계정이 로그인되어 있으면 시크릿 창에서 복지관 계정 하나로만 로그인해 열어 보세요.</li></ul>';
    return HtmlService.createHtmlOutput(
      include('Style') +
      '<div style="max-width:560px;margin:80px auto;padding:32px;background:#fff;border-radius:24px;text-align:center;line-height:1.7">' +
      '<h4>접근 권한이 없습니다</h4>' + reason + '</div>'
    ).setTitle('통합 관리 대시보드');
  }
  // 시설기사용 휴대폰 입력 페이지 (?page=repair)
  if (e && e.parameter && e.parameter.page === 'repair') {
    return HtmlService.createTemplateFromFile('Repair').evaluate()
      .setTitle('시설 보수 기록')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  // Index.html 안의 <?!= include('Style'); ?> 로 공통 스타일(Style.html)을 넣기 위해 템플릿으로 엶
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle('복지관 통합 관리 대시보드')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

// 다른 HTML 파일 내용을 그대로 끼워 넣음 (공통 스타일, 이후 단계의 공통 조각용)
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function currentUser_() {
  try {
    return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  } catch (e) {
    return '';
  }
}

function isAllowed_(email) {
  if (!email) return false;
  const raw = PropertiesService.getScriptProperties().getProperty('ALLOWED_EMAILS') || '';
  const list = raw.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
  if (owner) list.push(owner);
  if (list.indexOf(email) !== -1) return true;
  // 복지사업팀 그룹 회원이면 자동으로 허용 (그룹에 추가하면 바로 로그인 가능)
  return teamEmails_().indexOf(email) !== -1;
}

function requireUser_() {
  const email = currentUser_();
  if (!isAllowed_(email)) throw new Error('접근 권한이 없습니다. (' + (email || '로그인 정보 없음') + ')');
  return email;
}

// 행 추가/삭제처럼 행 번호가 바뀌는 작업만 잠금 (한 칸 덮어쓰기는 잠금 없이 처리)
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('다른 사람이 저장 중입니다. 잠시 후 다시 시도해 주세요.');
  try {
    const result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function getBootstrap() {
  const email = requireUser_();
  const folderList = defs => Object.keys(defs).map(key => {
    const f = defs[key];
    return {
      key: key, name: f.name, note: f.note, images: f.images, videos: f.videos,
      perRoom: !!f.perRoom, keyword: !!f.keyword, url: 'https://drive.google.com/drive/folders/' + f.id
    };
  });
  return {
    user: email,
    profile: userProfile_(email),
    appUrl: ScriptApp.getService().getUrl(),
    lobby: {
      displayUrl: LOBBY.DISPLAY_URL,
      sheetUrl: 'https://docs.google.com/spreadsheets/d/' + LOBBY.SHEET_ID + '/edit',
      folders: folderList(LOBBY_FOLDERS),
      slideTypes: SLIDE_TYPES
    },
    rooms: {
      displayUrl: ROOM.DISPLAY_URL,
      sheetUrl: 'https://docs.google.com/spreadsheets/d/' + ROOM.SHEET_ID + '/edit',
      folders: folderList(ROOM_FOLDERS),
      types: ROOM.TYPES
    },
    truck: {
      appUrl: TRUCK.APP_URL,
      sheetUrl: TRUCK.SHEET_ID ? 'https://docs.google.com/spreadsheets/d/' + TRUCK.SHEET_ID + '/edit' : ''
    },
    // 어르신 배움터 링크는 학기별로 달라서 getLearnStatus 에서 가져옴
    shuttle: {
      firebaseUrl: SHUTTLE.FIREBASE_URL,
      mapUrl: SHUTTLE.MAP_URL,
      adminUrl: SHUTTLE.ADMIN_URL,
      sheetUrl: 'https://docs.google.com/spreadsheets/d/' + SHUTTLE.SHEET_ID + '/edit'
    }
  };
}

// =================================================================
// 3. 공통 도구
// =================================================================

function tz_() {
  return Session.getScriptTimeZone() || 'Asia/Seoul';
}

function fmt_(date, pattern) {
  return Utilities.formatDate(date, tz_(), pattern);
}

function escapeHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function lobbySs_() {
  return SpreadsheetApp.openById(LOBBY.SHEET_ID);
}

function lobbySheet_(name) {
  const sheet = lobbySs_().getSheetByName(name);
  if (!sheet) throw new Error("로비 사이니지 시트에 '" + name + "' 탭이 없습니다.");
  return sheet;
}

// 저장 직전에 해당 행이 화면에서 본 행과 같은지 확인 (다른 사람이 먼저 지우거나 바꾼 경우 방지)
function checkRow_(sheet, row, col, expected) {
  if (!row || row < 2 || row > sheet.getLastRow()) {
    throw new Error('대상 행을 찾을 수 없습니다. 새로고침 후 다시 시도해 주세요.');
  }
  const actual = String(sheet.getRange(row, col).getDisplayValue()).trim();
  if (expected != null && actual !== String(expected).trim()) {
    throw new Error('그 사이에 내용이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.');
  }
}

function log_(action, detail) {
  try {
    const ss = lobbySs_();
    let sheet = ss.getSheetByName(LOG_SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(LOG_SHEET_NAME);
      sheet.appendRow(['일시', '사용자', '작업', '내용']);
    }
    sheet.appendRow([new Date(), currentUser_(), action, detail]);
  } catch (e) {
    console.error('변경기록 저장 실패: ' + e);
  }
}

// 로비 사이니지 checkWelcomeMode()와 같은 방식으로 날짜 문자열을 yyyy-MM-dd로 맞춤
function normalizeDate_(value) {
  let s = String(value || '').trim().replace(/[\.\/]/g, '-').replace(/\s+/g, '');
  if (s.endsWith('-')) s = s.slice(0, -1);
  const parts = s.split('-');
  if (parts.length === 3) s = parts[0] + '-' + parts[1].padStart(2, '0') + '-' + parts[2].padStart(2, '0');
  return s;
}

function toMinutes_(timeStr) {
  const p = String(timeStr || '').trim().split(':');
  if (p.length < 2) return NaN;
  return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
}

function validDate_(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function validTime_(s) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

// =================================================================
// 4. 현황
// =================================================================

function getLobbyStatus() {
  requireUser_();
  const now = new Date();
  const today = fmt_(now, 'yyyy-MM-dd');
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const settings = readSettings_();
  const visits = readVisits_();
  const todayVisits = visits.filter(v => v.date === today);
  const activeVisit = todayVisits.find(v => v.use === 'Y' && nowMin >= toMinutes_(v.start) && nowMin <= toMinutes_(v.end)) || null;
  const upcomingVisits = visits
    .filter(v => v.use === 'Y' && v.date >= today)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
    .slice(0, 5);

  const folders = Object.keys(LOBBY_FOLDERS).map(key => {
    const files = listFiles_(key);
    const count = { active: 0, scheduled: 0, expired: 0, hidden: 0 };
    files.forEach(f => {
      if (!f.playable) count.hidden++;
      else count[f.status === 'always' ? 'active' : f.status]++;
    });
    return { key: key, name: LOBBY_FOLDERS[key].name, total: files.length, count: count };
  });

  const slideCount = readSlides_().length;
  const welcomeFolder = folders.find(f => f.key === 'welcome');

  return {
    checkedAt: fmt_(now, 'yyyy-MM-dd HH:mm'),
    emergency: settings.emergency,
    emergencyMsg: settings.emergencyMsg,
    hours: settings.hours,
    activeVisit: activeVisit,
    welcomeImagesActive: welcomeFolder ? welcomeFolder.count.active : 0,
    todayVisits: todayVisits,
    upcomingVisits: upcomingVisits,
    folders: folders,
    slideCount: slideCount
  };
}

// =================================================================
// 5. 운영설정
// =================================================================

function readSettings_() {
  const sheet = lobbySheet_('운영설정');
  const lastRow = Math.max(sheet.getLastRow(), 6);
  const values = sheet.getRange(1, 1, lastRow, 3).getDisplayValues();
  const rows = values.map((r, i) => ({ row: i + 1, key: r[0], value: r[1], note: r[2] })).slice(1);
  return {
    emergency: String(sheet.getRange(LOBBY.CELL_EMERGENCY).getDisplayValue()).trim().toUpperCase() === 'ON',
    emergencyMsg: sheet.getRange(LOBBY.CELL_EMERGENCY_MSG).getDisplayValue(),
    hours: sheet.getRange(LOBBY.CELL_HOURS).getDisplayValue(),
    pressCount: pressCountFrom_(rows),
    rows: rows
  };
}

// TV 아래쪽 '복지관 언론보도'에 보여줄 최근 기사 수
// 로비 사이니지 getPressCount()가 운영설정 A열의 이 이름으로 찾음 (없으면 4, 0이면 안 보임)
const PRESS_COUNT_LABEL = '언론보도 표시 개수';
const PRESS_COUNT_DEFAULT = 4;

function pressCountFrom_(rows) {
  const r = rows.find(x => String(x.key).trim() === PRESS_COUNT_LABEL);
  const n = r ? parseInt(r.value, 10) : NaN;
  return isNaN(n) || n < 0 ? PRESS_COUNT_DEFAULT : Math.min(n, 20);
}

function savePressCount(count) {
  requireUser_();
  const n = Number(count);
  if (!(Number.isInteger(n) && n >= 0 && n <= 20)) throw new Error('언론보도 개수는 0~20 사이로 입력해 주세요.');
  return withLock_(() => {
    const sheet = lobbySheet_('운영설정');
    const labels = sheet.getRange(1, 1, Math.max(sheet.getLastRow(), 1), 1).getDisplayValues();
    const idx = labels.findIndex(r => String(r[0]).trim() === PRESS_COUNT_LABEL);
    if (idx === -1) {
      sheet.appendRow([PRESS_COUNT_LABEL, n, 'TV 아래쪽 언론보도에 보여줄 최근 기사 수 (0이면 안 보임)']);
    } else {
      sheet.getRange(idx + 1, 2).setValue(n);
    }
    log_('언론보도 표시 개수', String(n));
    return readNews_();
  });
}

function getLobbySettings() {
  requireUser_();
  return readSettings_();
}

function saveEmergency(isOn, message) {
  requireUser_();
  const sheet = lobbySheet_('운영설정');
  sheet.getRange(LOBBY.CELL_EMERGENCY).setValue(isOn ? 'ON' : 'OFF');
  if (message != null) sheet.getRange(LOBBY.CELL_EMERGENCY_MSG).setValue(String(message).trim());
  SpreadsheetApp.flush();
  log_('비상모드', (isOn ? 'ON' : 'OFF') + ' / ' + String(message || ''));
  return readSettings_();
}

function saveSettingValue(row, value) {
  requireUser_();
  row = Number(row);
  const sheet = lobbySheet_('운영설정');
  if (!row || row < 2 || row > Math.max(sheet.getLastRow(), 6)) throw new Error('잘못된 설정 행입니다.');
  if (row === 3) throw new Error('비상모드는 위의 비상모드 스위치로 바꿔 주세요.');
  sheet.getRange(row, 2).setNumberFormat('@').setValue(String(value == null ? '' : value).trim());
  SpreadsheetApp.flush();
  log_('운영설정', sheet.getRange(row, 1).getDisplayValue() + ' = ' + value);
  return readSettings_();
}

// =================================================================
// 6. 기관방문 일정
// =================================================================

function readVisits_() {
  const sheet = lobbySheet_('기관방문');
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 1, lastRow - 1, 5).getDisplayValues()
    .map((r, i) => ({
      row: i + 2,
      raw: String(r[0]).trim(),
      date: normalizeDate_(r[0]),
      start: String(r[1]).trim().slice(0, 5),
      end: String(r[2]).trim().slice(0, 5),
      use: String(r[3] || 'Y').trim().toUpperCase() === 'Y' ? 'Y' : 'N',
      name: String(r[4] || '').trim()
    }))
    .filter(v => v.raw !== '');
}

function getVisits() {
  requireUser_();
  return readVisits_().sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start));
}

function saveVisit(visit) {
  requireUser_();
  const date = String(visit.date || '').trim();
  const start = String(visit.start || '').trim();
  const end = String(visit.end || '').trim();
  const use = visit.use === 'N' ? 'N' : 'Y';
  const name = String(visit.name || '').trim().slice(0, 40);
  if (!validDate_(date)) throw new Error('날짜를 선택해 주세요.');
  if (!validTime_(start) || !validTime_(end)) throw new Error('시작/종료 시간을 선택해 주세요.');
  if (toMinutes_(start) >= toMinutes_(end)) throw new Error('종료 시간은 시작 시간보다 늦어야 합니다.');

  return withLock_(() => {
    const sheet = lobbySheet_('기관방문');
    const rowValues = [[date, start, end, use, name]];
    let row;
    let oldVisit = null;
    if (visit.row) {
      row = Number(visit.row);
      checkRow_(sheet, row, 1, visit.raw);
      const old = sheet.getRange(row, 1, 1, 4).getDisplayValues()[0];
      oldVisit = { date: normalizeDate_(old[0]), start: String(old[1]).trim().slice(0, 5), end: String(old[2]).trim().slice(0, 5) };
    } else {
      row = sheet.getLastRow() + 1;
    }
    // 시트가 날짜/시간을 자동 변환하지 않도록 텍스트로 저장 (로비 사이니지는 표시값을 읽음)
    sheet.getRange(row, 1, 1, 5).setNumberFormat('@').setValues(rowValues);
    log_(visit.row ? '기관방문 수정' : '기관방문 추가', [date, start, end, use].join(' '));
    // 일정 시간이 바뀌었으면, 이 일정으로 올린 환영 사진의 시간도 같이 바꿈
    if (oldVisit) moveVisitPhotos_(oldVisit, { date: date, start: start, end: end });
    return getVisits();
  });
}

// 일정의 날짜·시간이 바뀌면, 이전 시간으로 올라간 환영 사진의 기간을 새 시간으로 바꿈
function moveVisitPhotos_(oldVisit, newVisit) {
  const oldToken = periodToken_({ start: oldVisit.date, end: oldVisit.date, startTime: oldVisit.start, endTime: oldVisit.end });
  const newPeriod = { start: newVisit.date, end: newVisit.date, startTime: newVisit.start, endTime: newVisit.end };
  const newToken = periodToken_(newPeriod);
  if (oldToken === newToken) return 0;
  const it = DriveApp.getFolderById(folderDef_('welcome').id).getFiles();
  let n = 0;
  while (it.hasNext()) {
    const file = it.next();
    if (file.getName().indexOf(oldToken) === -1) continue;
    file.setName(buildName_(file.getName(), newPeriod));
    n++;
  }
  if (n) log_('기관방문 사진 시간 변경', n + '장 / ' + oldToken + ' → ' + newToken);
  return n;
}

function deleteVisit(row, raw) {
  requireUser_();
  return withLock_(() => {
    const sheet = lobbySheet_('기관방문');
    row = Number(row);
    checkRow_(sheet, row, 1, raw);
    const values = sheet.getRange(row, 1, 1, 4).getDisplayValues()[0];
    sheet.deleteRow(row);
    log_('기관방문 삭제', values.join(' '));
    return getVisits();
  });
}

// =================================================================
// 7. 이미지 / 영상 폴더
// =================================================================

const PERIOD_12 = /(\d{12})-(\d{12})/;
const PERIOD_8 = /(\d{8})-(\d{8})/;

function folderDef_(key) {
  const f = LOBBY_FOLDERS[key] || ROOM_FOLDERS[key] || CAFE_FOLDERS[key];
  if (!f) throw new Error('알 수 없는 폴더입니다.');
  return f;
}

// 각 실 사이니지 isMatchingRoomFile()과 같은 규칙: '실이름', '실이름-…', '실이름_…'
function isRoomFile_(name, room) {
  const base = splitExt_(name).base.trim();
  const r = String(room).trim();
  return base === r || base.indexOf(r + '-') === 0 || base.indexOf(r + '_') === 0;
}

// 로비 사이니지 isMediaActive()와 같은 규칙으로 파일 이름의 노출 기간을 해석
function parsePeriod_(name) {
  const toDate = (s, endOfDay) => {
    const y = +s.substr(0, 4), m = +s.substr(4, 2) - 1, d = +s.substr(6, 2);
    if (s.length === 12) return new Date(y, m, d, +s.substr(8, 2), +s.substr(10, 2), endOfDay ? 59 : 0);
    return endOfDay ? new Date(y, m, d, 23, 59, 59) : new Date(y, m, d, 0, 0, 0);
  };
  let m = String(name).match(PERIOD_12);
  if (m) return { start: toDate(m[1], false), end: toDate(m[2], true), hasTime: true };
  m = String(name).match(PERIOD_8);
  if (m) return { start: toDate(m[1], false), end: toDate(m[2], true), hasTime: false };
  return null;
}

function stripPeriod_(base) {
  return String(base)
    .replace(/[_\s-]*\d{12}-\d{12}/, '')
    .replace(/[_\s-]*\d{8}-\d{8}/, '')
    .trim() || '이미지';
}

function splitExt_(name) {
  const i = name.lastIndexOf('.');
  if (i <= 0) return { base: name, ext: '' };
  return { base: name.slice(0, i), ext: name.slice(i) };
}

// period: null(상시) 또는 { start:'yyyy-MM-dd', end:'yyyy-MM-dd', startTime:'HH:mm'|'', endTime:'HH:mm'|'' }
function periodToken_(period) {
  if (!period) return '';
  const start = String(period.start || '').trim();
  const end = String(period.end || '').trim();
  if (!validDate_(start) || !validDate_(end)) throw new Error('노출 시작일과 종료일을 선택해 주세요.');
  const st = String(period.startTime || '').trim();
  const et = String(period.endTime || '').trim();
  const useTime = st || et;
  if (useTime && (!validTime_(st) || !validTime_(et))) throw new Error('시간을 쓰려면 시작/종료 시간을 모두 선택해 주세요.');
  const s = start.replace(/-/g, '') + (useTime ? st.replace(':', '') : '');
  const e = end.replace(/-/g, '') + (useTime ? et.replace(':', '') : '');
  if (s > e) throw new Error('종료가 시작보다 빠릅니다.');
  return s + '-' + e;
}

function buildName_(originalName, period) {
  const parts = splitExt_(originalName);
  const base = stripPeriod_(parts.base).replace(/[\\\/:*?"<>|]/g, '_');
  const token = periodToken_(period);
  return base + (token ? '_' + token : '') + parts.ext;
}

function fileInfo_(file, folder) {
  const name = file.getName();
  const mime = file.getMimeType();
  const isVideo = mime.indexOf('video/') === 0;
  const p = parsePeriod_(name);
  const now = new Date();
  let status = 'always';
  if (p) status = now < p.start ? 'scheduled' : (now > p.end ? 'expired' : 'active');
  return {
    id: file.getId(),
    name: name,
    title: stripPeriod_(splitExt_(name).base),
    isVideo: isVideo,
    playable: isVideo ? folder.videos : folder.images,
    size: file.getSize(),
    updated: fmt_(file.getLastUpdated(), 'yyyy-MM-dd HH:mm'),
    status: status,
    period: p ? {
      start: fmt_(p.start, 'yyyy-MM-dd'), end: fmt_(p.end, 'yyyy-MM-dd'),
      startTime: p.hasTime ? fmt_(p.start, 'HH:mm') : '', endTime: p.hasTime ? fmt_(p.end, 'HH:mm') : ''
    } : null,
    thumb: 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w400',
    url: file.getUrl()
  };
}

// room: 실 전용 폴더(perRoom)에서 그 실 파일만 보고 싶을 때
function listFiles_(key, room) {
  const folder = folderDef_(key);
  const it = DriveApp.getFolderById(folder.id).getFiles();
  const out = [];
  while (it.hasNext()) {
    const file = it.next();
    const mime = file.getMimeType();
    if (mime.indexOf('image/') !== 0 && mime.indexOf('video/') !== 0) continue;
    if (folder.perRoom && room && !isRoomFile_(file.getName(), room)) continue;
    out.push(fileInfo_(file, folder));
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
}

function getFolderFiles(key, room) {
  requireUser_();
  return listFiles_(key, room);
}

// 다른 폴더의 파일을 실수로 건드리지 않도록 폴더 소속 확인
function fileInFolder_(fileId, key) {
  const folder = folderDef_(key);
  const file = DriveApp.getFileById(fileId);
  const parents = file.getParents();
  while (parents.hasNext()) {
    if (parents.next().getId() === folder.id) return file;
  }
  throw new Error('이 폴더의 파일이 아닙니다.');
}

// payload: { name, mime, data(base64), period, room(실 전용 폴더), keyword(프로그램 이미지) }
function uploadFile(key, payload) {
  requireUser_();
  const folder = folderDef_(key);
  const mime = String(payload.mime || '');
  const isVideo = mime.indexOf('video/') === 0;
  if (mime.indexOf('image/') !== 0 && !isVideo) throw new Error('이미지나 영상 파일만 올릴 수 있습니다.');
  if (isVideo && !folder.videos) throw new Error("'" + folder.name + "' 폴더에서는 영상이 나오지 않습니다.");
  const bytes = Utilities.base64Decode(payload.data);
  if (bytes.length > MAX_UPLOAD_BYTES) throw new Error('파일이 너무 큽니다. 20MB 이하로 올려 주세요.');

  let original = String(payload.name || 'image');
  const ext = splitExt_(original).ext;
  if (folder.perRoom) {
    const room = validRoomName_(payload.room);
    if (!isRoomFile_(original, room)) original = room + '_' + original;
  }
  if (folder.keyword) {
    // 각 실 사이니지는 기간을 뺀 파일 이름 전체가 수업 제목에 들어 있는지 봄 → 이름을 키워드 그대로
    const keyword = String(payload.keyword || '').trim();
    if (!keyword) throw new Error('수업 제목에 들어가는 키워드를 입력해 주세요.');
    original = keyword + ext;
  }

  const name = buildName_(original, payload.period || null);
  const file = DriveApp.getFolderById(folder.id).createFile(Utilities.newBlob(bytes, mime, name));
  log_('파일 업로드', folder.name + ' / ' + name);
  return fileInfo_(file, folder);
}

function setFilePeriod(key, fileId, period) {
  requireUser_();
  const folder = folderDef_(key);
  const file = fileInFolder_(fileId, key);
  const before = file.getName();
  const after = buildName_(before, period || null);
  file.setName(after);
  log_('노출기간 변경', folder.name + ' / ' + before + ' → ' + after);
  return fileInfo_(file, folder);
}

// 휴지통으로 이동 (구글 드라이브 휴지통에서 30일 동안 복구 가능)
function trashFile(key, fileId) {
  requireUser_();
  const folder = folderDef_(key);
  const file = fileInFolder_(fileId, key);
  const name = file.getName();
  file.setTrashed(true);
  log_('파일 휴지통 이동', folder.name + ' / ' + name);
  return true;
}

// 여러 파일을 한 번에 휴지통으로 이동, 옮긴 개수를 돌려줌
function trashFiles(key, fileIds) {
  requireUser_();
  const folder = folderDef_(key);
  if (!Array.isArray(fileIds) || !fileIds.length) return 0;
  const names = [];
  fileIds.forEach(id => {
    const file = fileInFolder_(id, key);
    names.push(file.getName());
    file.setTrashed(true);
  });
  log_('파일 휴지통 이동', folder.name + ' / ' + names.length + '개: ' + names.join(', '));
  return names.length;
}

// =================================================================
// 7-1. 복지관 공지사항 (로비 TV 아래쪽에 나오는 목록과 같음)
// 홈페이지가 앱스 스크립트 요청을 403으로 막아서, 로비 시트 '홈페이지RSS' 탭의
// IMPORTFEED 수식이 가져온 결과를 읽음 (로비 사이니지 readFeedSheet()와 같은 방식)
// =================================================================

const NOTICE_FEED_SHEET = '홈페이지RSS';

function getLobbyNotices() {
  requireUser_();
  const sheet = lobbySs_().getSheetByName(NOTICE_FEED_SHEET);
  if (!sheet) throw new Error("로비 시트에 '" + NOTICE_FEED_SHEET + "' 탭이 없습니다.");
  if (sheet.getLastRow() < 2) return [];

  const values = sheet.getDataRange().getValues();
  const head = values[0].map(h => String(h).trim().toLowerCase());
  const col = (keys, fallback) => {
    const i = head.findIndex(h => keys.some(k => h.indexOf(k) !== -1));
    return i === -1 ? fallback : i;
  };
  const cTitle = col(['title', '제목'], -1);
  if (cTitle === -1) {
    throw new Error("'" + NOTICE_FEED_SHEET + "' 탭 1행에 제목(Title) 머리글이 없습니다. 로비 사이니지 편집기에서 setupHomepageFeedSheets를 실행해 주세요.");
  }
  const cUrl = col(['url', 'link', '링크'], -1);
  const cDate = col(['date', '날짜'], -1);

  // 로비 사이니지와 같이 최근 6건
  return values.slice(1)
    .filter(r => { const t = String(r[cTitle] || '').trim(); return t !== '' && t.charAt(0) !== '#'; })
    .slice(0, 6)
    .map(r => {
      const link = cUrl === -1 ? '' : String(r[cUrl] || '').trim();
      const m = link.match(/uid=(\d+)/) || link.match(/kboard_content_redirect=(\d+)/);
      const rawDate = cDate === -1 ? '' : r[cDate];
      let date = '';
      const d = rawDate instanceof Date ? rawDate : new Date(rawDate);
      if (rawDate !== '' && !isNaN(d.getTime())) date = fmt_(d, 'yyyy.MM.dd');
      return {
        title: String(r[cTitle]).trim(),
        date: date,
        link: m ? 'http://gjcw.or.kr/sub07-1/?uid=' + m[1] + '&mod=document' : link
      };
    });
}

// =================================================================
// 8. 슬라이드설정
// =================================================================

function readSlides_() {
  const sheet = lobbySheet_('슬라이드설정');
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 1, lastRow - 1, 6).getDisplayValues()
    .map((r, i) => ({
      row: i + 2,
      order: r[0],
      type: String(r[1] || 'IMAGE').trim().toUpperCase(),
      path: String(r[2]).trim(),
      seconds: r[3],
      qr: String(r[4]).trim(),
      priority: String(r[5] || 'N').trim().toUpperCase() === 'Y' ? 'Y' : 'N'
    }))
    .filter(s => s.path !== '');
}

function getSlides() {
  requireUser_();
  return readSlides_();
}

function saveSlide(slide) {
  requireUser_();
  const type = String(slide.type || 'IMAGE').toUpperCase();
  const path = String(slide.path || '').trim();
  const seconds = Number(slide.seconds || 6);
  if (SLIDE_TYPES.indexOf(type) === -1) throw new Error('알 수 없는 타입입니다.');
  if (!path) throw new Error('콘텐츠 주소(URL 또는 파일 ID)를 입력해 주세요.');
  if (!(seconds > 0 && seconds <= 600)) throw new Error('노출 시간은 1~600초 사이로 입력해 주세요.');

  return withLock_(() => {
    const sheet = lobbySheet_('슬라이드설정');
    let row;
    if (slide.row) {
      row = Number(slide.row);
      checkRow_(sheet, row, 3, slide.originalPath);
    } else {
      row = sheet.getLastRow() + 1;
    }
    const order = slide.order !== '' && slide.order != null ? slide.order : row - 1;
    sheet.getRange(row, 1, 1, 6).setValues([[order, type, path, seconds, String(slide.qr || '').trim(), slide.priority === 'Y' ? 'Y' : 'N']]);
    log_(slide.row ? '슬라이드 수정' : '슬라이드 추가', type + ' / ' + path);
    return readSlides_();
  });
}

function deleteSlide(row, originalPath) {
  requireUser_();
  return withLock_(() => {
    const sheet = lobbySheet_('슬라이드설정');
    row = Number(row);
    checkRow_(sheet, row, 3, originalPath);
    sheet.deleteRow(row);
    log_('슬라이드 삭제', originalPath);
    return readSlides_();
  });
}

// =================================================================
// 9. 언론보도 (로비 사이니지가 자동 수집, 최근 '언론보도 표시 개수'건이 TV 아래쪽에 나옴)
// =================================================================

// { count: 표시 개수, items: 최신순 기사 목록 }
function readNews_() {
  const count = readSettings_().pressCount;
  const sheet = lobbySheet_('언론보도');
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { count: count, items: [] };
  const rows = sheet.getRange(2, 1, lastRow - 1, 6).getDisplayValues()
    .map((r, i) => ({ row: i + 2, source: r[0], title: r[1], summary: r[2], date: r[3], link: r[4], thumb: r[5] }))
    .filter(n => String(n.title).trim() !== '');
  // 로비 사이니지는 시트 아래쪽부터 표시 개수만큼 보여줌
  rows.forEach((n, i) => { n.onScreen = count > 0 && i >= rows.length - count; });
  return { count: count, items: rows.reverse() };
}

function getNews() {
  requireUser_();
  return readNews_();
}

function deleteNews(row, link) {
  requireUser_();
  return withLock_(() => {
    const sheet = lobbySheet_('언론보도');
    row = Number(row);
    checkRow_(sheet, row, 5, link);
    const title = sheet.getRange(row, 2).getDisplayValue();
    sheet.deleteRow(row);
    log_('언론보도 삭제', title);
    return readNews_();
  });
}

// =================================================================
// 10. 변경기록
// =================================================================

function getChangeLog() {
  requireUser_();
  const sheet = lobbySs_().getSheetByName(LOG_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const lastRow = sheet.getLastRow();
  const start = Math.max(2, lastRow - 49);
  return sheet.getRange(start, 1, lastRow - start + 1, 4).getValues()
    .map(r => ({ at: r[0] instanceof Date ? fmt_(r[0], 'yyyy-MM-dd HH:mm') : String(r[0]), user: r[1], action: r[2], detail: r[3] }))
    .reverse();
}

// =================================================================
// 11. 각 실 사이니지 (2단계)
// 실 목록·멘트·프로그램 이미지는 각 실 시트, 이미지는 드라이브 폴더(ROOM_FOLDERS)
// =================================================================

function roomSs_() {
  return SpreadsheetApp.openById(ROOM.SHEET_ID);
}

function roomSheet_(name) {
  const sheet = roomSs_().getSheetByName(name);
  if (!sheet) throw new Error("각 실 사이니지 시트에 '" + name + "' 탭이 없습니다.");
  return sheet;
}

// 각 실 사이니지는 공지(A1)·긴급(B1='긴급')·긴급문구(C1)를 '공지사항' 탭에서 읽음 (없으면 첫 번째 탭)
function roomNoticeSheet_() {
  const ss = roomSs_();
  return ss.getSheetByName('공지사항') || ss.getSheets()[0];
}

function validRoomName_(room) {
  const r = String(room || '').trim();
  if (!r) throw new Error('실 이름을 선택해 주세요.');
  if (/[\[\]\\\/:*?"<>|]/.test(r)) throw new Error('실 이름에는 [ ] / : * ? " < > | 를 쓸 수 없습니다.');
  return r;
}

// 시트 탭별 표 (첫 칸이 이름/키워드)
const ROOM_TABLES = {
  rooms: { sheet: '룸별설정', cols: 3, label: '실', unique: true },
  ments: { sheet: '프로그램실별 맨트', cols: 2, label: '프로그램 멘트', unique: true },
  progImages: { sheet: '프로그램이미지', cols: 2, label: '프로그램 이미지 링크', unique: false }
};

function roomTableDef_(name) {
  const t = ROOM_TABLES[name];
  if (!t) throw new Error('알 수 없는 표입니다.');
  return t;
}

function readRoomTable_(name) {
  const t = roomTableDef_(name);
  const sheet = roomSheet_(t.sheet);
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, t.cols).getDisplayValues()
    .map((r, i) => ({ row: i + 2, values: r.map(v => String(v).trim()) }))
    .filter(x => x.values[0] !== '');
}

function getRoomTable(name) {
  requireUser_();
  return readRoomTable_(name);
}

// item: { row(수정할 때), original(수정 전 첫 칸), values: [...] }
function saveRoomTableRow(name, item) {
  requireUser_();
  const t = roomTableDef_(name);
  const values = (item.values || []).slice(0, t.cols).map(v => String(v == null ? '' : v).trim());
  while (values.length < t.cols) values.push('');
  if (!values[0]) throw new Error('첫 칸을 입력해 주세요.');
  if (name === 'rooms') {
    validRoomName_(values[0]);
    if (ROOM.TYPES.indexOf(values[1]) === -1) values[1] = ROOM.TYPES[0];
  } else if (!values[1]) {
    throw new Error('두 번째 칸도 입력해 주세요.');
  }

  return withLock_(() => {
    const sheet = roomSheet_(t.sheet);
    if (t.unique && readRoomTable_(name).some(x => x.values[0] === values[0] && x.row !== Number(item.row))) {
      throw new Error("'" + values[0] + "' 은(는) 이미 있습니다.");
    }
    let row;
    if (item.row) {
      row = Number(item.row);
      checkRow_(sheet, row, 1, item.original);
    } else {
      row = sheet.getLastRow() + 1;
    }
    sheet.getRange(row, 1, 1, t.cols).setValues([values]);
    log_('각 실 ' + t.label + (item.row ? ' 수정' : ' 추가'), values.join(' / '));
    return readRoomTable_(name);
  });
}

function deleteRoomTableRow(name, row, original) {
  requireUser_();
  const t = roomTableDef_(name);
  return withLock_(() => {
    const sheet = roomSheet_(t.sheet);
    row = Number(row);
    checkRow_(sheet, row, 1, original);
    sheet.deleteRow(row);
    log_('각 실 ' + t.label + ' 삭제', original);
    return readRoomTable_(name);
  });
}

// 시트의 시간 표시값(예: 8:30:00)을 HH:mm 으로
function toHHmm_(value, fallback) {
  const m = String(value || '').trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? m[1].padStart(2, '0') + ':' + m[2] : fallback;
}

function readRoomNotice_() {
  const sheet = roomNoticeSheet_();
  const v = sheet.getRange(1, 1, 1, 3).getDisplayValues()[0];
  const setting = roomSs_().getSheetByName('설정');
  return {
    sheetName: sheet.getName(),
    notice: v[0],
    emergency: String(v[1]).trim() === '긴급',
    emergencyText: v[2],
    start: setting ? toHHmm_(setting.getRange('A1').getDisplayValue(), '09:00') : '09:00',
    end: setting ? toHHmm_(setting.getRange('B1').getDisplayValue(), '18:00') : '18:00'
  };
}

function getRoomNotice() {
  requireUser_();
  return readRoomNotice_();
}

function saveRoomNotice(text) {
  requireUser_();
  roomNoticeSheet_().getRange('A1').setValue(String(text || '').trim());
  SpreadsheetApp.flush();
  log_('각 실 공지', String(text || ''));
  return readRoomNotice_();
}

function saveRoomEmergency(isOn, text) {
  requireUser_();
  const sheet = roomNoticeSheet_();
  sheet.getRange('B1').setValue(isOn ? '긴급' : '');
  if (text != null) sheet.getRange('C1').setValue(String(text).trim());
  SpreadsheetApp.flush();
  log_('각 실 긴급모드', (isOn ? 'ON' : 'OFF') + ' / ' + String(text || ''));
  return readRoomNotice_();
}

function saveRoomHours(start, end) {
  requireUser_();
  if (!validTime_(start) || !validTime_(end)) throw new Error('시작/종료 시간을 선택해 주세요.');
  if (toMinutes_(start) >= toMinutes_(end)) throw new Error('종료 시간은 시작 시간보다 늦어야 합니다.');
  const sheet = roomSheet_('설정');
  // 각 실 사이니지는 표시값을 읽으므로 글자로 저장
  sheet.getRange('A1:B1').setNumberFormat('@').setValues([[start, end]]);
  SpreadsheetApp.flush();
  log_('각 실 운영시간', start + ' - ' + end);
  return readRoomNotice_();
}

// =================================================================
// 12. 공유트럭 (3단계) - 예약 현황 요약 (읽기 전용)
// Reservations 열: 0 예약번호, 2 기관, 3 담당자, 4 연락처, 5 운전자, 10 시작, 11 종료, 12 목적, 14 목적지, 20 상태
// =================================================================

// 복지관 앞 시내버스 도착 계산 (정류장 스프레드시트의 '복지관도착계산' 탭)
const BUS_ARRIVAL = {
  SHEET_ID: '1SXeX2gTf3gPm_41YDfI_cAQxLrHNGCBXpBqBPw0-52Q',
  TAB: '복지관도착계산',
  STALE_SEC: 300        // 계산 시각이 5분 넘게 지났으면 계산이 멈춘 것으로 봄
};

function getBusArrivals() {
  requireUser_();
  if (!BUS_ARRIVAL.SHEET_ID || BUS_ARRIVAL.SHEET_ID.indexOf('여기에') === 0) {
    return { ready: false, message: 'Code.gs 의 BUS_ARRIVAL.SHEET_ID 에 정류장 스프레드시트 ID 를 넣어 주세요.' };
  }
  let sh;
  try {
    sh = SpreadsheetApp.openById(BUS_ARRIVAL.SHEET_ID).getSheetByName(BUS_ARRIVAL.TAB);
  } catch (e) {
    return { ready: false, message: '버스 계산 시트를 열 수 없습니다. 이 계정에 시트 공유를 확인해 주세요.' };
  }
  if (!sh || sh.getLastRow() < 2) return { ready: true, rows: [], checkedAt: '', stale: true };

  const values = sh.getRange(2, 1, sh.getLastRow() - 1, 8).getDisplayValues();
  const checkedAt = String(values[0][7] || '').trim(); // 계산시각 HH:mm:ss
  const toSec = s => { const m = s.match(/^(\d{1,2}):(\d{2}):(\d{2})$/); return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : null; };
  const calcSec = toSec(checkedAt);
  const nowSec = toSec(Utilities.formatDate(new Date(), 'Asia/Seoul', 'HH:mm:ss'));
  const age = calcSec === null || nowSec === null ? null : (nowSec - calcSec + 86400) % 86400;
  const rows = values.filter(r => String(r[0]).trim() !== '').map(r => ({
    target: String(r[0]).trim(), bus: String(r[1]).trim(), code: String(r[2]).trim(),
    stop: String(r[3]).trim(), left: Number(r[4]), minutes: String(r[5]).trim(), status: String(r[6]).trim()
  }));
  return { ready: true, rows: rows, checkedAt: checkedAt, stale: age === null || age > BUS_ARRIVAL.STALE_SEC };
}

const TRUCK_DAYS = ['일', '월', '화', '수', '목', '금', '토'];

function truckTime_(d) {
  return d ? fmt_(d, 'MM/dd') + '(' + TRUCK_DAYS[d.getDay()] + ') ' + fmt_(d, 'HH:mm') : '';
}

function getTruckSummary() {
  requireUser_();
  if (!TRUCK.SHEET_ID) {
    return { ready: false, message: '대시보드 Code.gs 위쪽 TRUCK.SHEET_ID 에 공유트럭 구글 시트의 ID를 넣어 주세요.' };
  }
  let ss;
  try {
    ss = SpreadsheetApp.openById(TRUCK.SHEET_ID);
  } catch (e) {
    return { ready: false, message: '공유트럭 시트를 열 수 없습니다. sharetruck 계정에서 시트를 ' + Session.getEffectiveUser().getEmail() + ' 에 공유해 주세요.' };
  }
  const sheet = ss.getSheetByName('Reservations');
  if (!sheet) return { ready: false, message: "공유트럭 시트에 'Reservations' 탭이 없습니다." };

  const toDate = v => { const d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? null : d; };
  const now = new Date();
  const items = sheet.getDataRange().getValues().slice(1)
    .filter(r => String(r[0] || '').trim() !== '')
    .map(r => ({
      id: String(r[0]), agency: String(r[2] || ''), manager: String(r[3] || ''), phone: String(r[4] || ''),
      start: toDate(r[10]), end: toDate(r[11]), purpose: String(r[12] || ''), destination: String(r[14] || ''),
      status: String(r[20] || '').trim() || '접수대기'
    }));

  const used = ['승인', '반납검토대기', '반납완료'];
  const counts = {
    pending: items.filter(x => x.status === '접수대기').length,
    returnReview: items.filter(x => x.status === '반납검토대기').length,
    inUse: items.filter(x => x.status === '승인' && x.start && x.end && x.start <= now && now <= x.end).length,
    overdue: items.filter(x => x.status === '승인' && x.end && x.end < now).length,
    thisMonth: items.filter(x => used.indexOf(x.status) !== -1 && x.start &&
      x.start.getFullYear() === now.getFullYear() && x.start.getMonth() === now.getMonth()).length
  };

  // 처리해야 할 것(접수대기·반납검토대기·반납지연)과 앞으로의 승인 예약
  const view = x => ({
    id: x.id, agency: x.agency, manager: x.manager, phone: x.phone, purpose: x.purpose, destination: x.destination,
    status: x.status === '승인' && x.end && x.end < now ? '반납지연' : x.status,
    start: truckTime_(x.start), end: truckTime_(x.end)
  });
  const todo = items.filter(x => x.status === '접수대기' || x.status === '반납검토대기' || (x.status === '승인' && x.end && x.end < now))
    .sort((a, b) => (a.start || 0) - (b.start || 0)).map(view);
  const upcoming = items.filter(x => x.status === '승인' && x.end && x.end >= now)
    .sort((a, b) => (a.start || 0) - (b.start || 0)).slice(0, 10).map(view);
  // 지금 사용 중인 차량 (기관, 시작일·종료일) — 처리할 일 띠에 표시
  const inUse = items.filter(x => x.status === '승인' && x.start && x.end && x.start <= now && now <= x.end)
    .map(x => ({ agency: x.agency, from: fmt_(x.start, 'MM/dd'), to: fmt_(x.end, 'MM/dd') }));

  let restricted = 0;
  const agencies = ss.getSheetByName('Agencies');
  if (agencies && agencies.getLastRow() > 1) {
    restricted = agencies.getRange(2, 8, agencies.getLastRow() - 1, 1).getDisplayValues()
      .filter(r => String(r[0]).indexOf('제한') !== -1).length;
  }

  return { ready: true, checkedAt: fmt_(now, 'yyyy-MM-dd HH:mm'), counts: counts, todo: todo, upcoming: upcoming, inUse: inUse, restricted: restricted };
}

// =================================================================
// 13. 어르신 배움터 (학기별)
// 학기 목록: LEARN_REGISTRY_ID 스프레드시트의 '학기목록' 탭 (배움터 접수 시스템과 같은 탭)
// 신청: 학기의 신청 시트 (신청탭), 강좌: 학기의 강좌정보 탭 (강좌탭), 참여자 탭은 학기목록에서 읽음
// 일정: 학기 강좌정보 스프레드시트 '환경설정' A2 접수시작, B2 마감, C2 결과발표, D2 신청 화면 주소
// 추첨 결과: 학기 신청 시트 '결과_강좌명(15자)' 탭 (순번, 성명, 생년월일, 전화번호, 결과)
// =================================================================

function listLearnTerms_() {
  const sheet = SpreadsheetApp.openById(LEARN_REGISTRY_ID).getSheetByName(LEARN_REGISTRY_TAB);
  if (!sheet) throw new Error("'" + LEARN_REGISTRY_TAB + "' 탭이 없습니다.");
  const values = sheet.getDataRange().getDisplayValues();
  const h = values[0].map(x => String(x).trim());
  ['학기ID', '학기명', '신청시트ID', '강좌정보시트ID', '강좌탭', '사용'].forEach(n => {
    if (h.indexOf(n) === -1) throw new Error("'" + LEARN_REGISTRY_TAB + "' 탭에 '" + n + "' 열이 없습니다.");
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
    group: ['성인', '아동'].indexOf(get(r, '대상')) !== -1 ? get(r, '대상') : '어르신',
    active: get(r, '사용').toUpperCase() === 'Y'
  }));
}

// termId 가 없으면 '사용' 이 Y 인 학기
function getLearnTerm_(termId) {
  const terms = listLearnTerms_();
  const id = String(termId || '').trim();
  const t = id ? terms.find(x => x.id === id) : terms.find(x => x.active);
  if (!t) throw new Error('학기 정보를 찾을 수 없습니다. (' + (id || '사용 중인 학기 없음') + ')');
  return t;
}

function listLearnTerms() {
  requireUser_();
  return listLearnTerms_().map(t => ({
    id: t.id, name: t.name, group: t.group, active: t.active,
    url: LEARN_APP_URL + '?term=' + encodeURIComponent(t.id),
    statusUrl: LEARN_APP_URL + '?page=status&term=' + encodeURIComponent(t.id)
  }));
}

function learnForm_(t) {
  return SpreadsheetApp.openById(t.formId);
}

function learnInfo_(t) {
  return SpreadsheetApp.openById(t.infoId);
}

function learnNormName_(n) {
  return String(n || '').replace(/[\s ]+/g, '').trim();
}

function learnNormDob_(s) {
  return String(s || '').replace(/[^0-9]/g, '').padStart(6, '0').slice(-6);
}

// 연락처 키: 시트가 앞의 0을 지운 경우(1077778888)도 010 형태로 맞춤
function learnPhoneKey_(v) {
  let d = String(v || '').replace(/[^0-9]/g, '');
  if (d.length === 10 && d.charAt(0) === '1') d = '0' + d;
  return d;
}

// '[월] 강좌명 | 시간 | 수강료' → '강좌명' (배움터 접수 시스템과 같은 규칙)
function learnCourseName_(raw) {
  return String(raw || '').replace(/^\[(월|화|수|목|금)\]\s*/, '').split('|')[0].trim();
}

function learnResultSheetName_(course) {
  return '결과_' + course.substring(0, 15);
}

function learnIsExempt_(benefit) {
  const b = String(benefit || '').replace(/\s+/g, '');
  return b !== '' && b.indexOf('해당없음') === -1 && b !== '일반';
}

// 이름 가운데 가리기: 홍길동 → 홍*동, 생년월일 앞 2자리, 전화 뒤 4자리
function learnMask_(a) {
  const n = String(a.name || '');
  const masked = n.length <= 2 ? n.charAt(0) + '*' : n.charAt(0) + '*'.repeat(n.length - 2) + n.slice(-1);
  const phone = String(a.phone || '').replace(/[^0-9]/g, '');
  return masked + ' (' + String(a.dob || '').slice(0, 2) + '**** / ' + phone.slice(-4) + ')';
}

function learnCourses_(info, t) {
  const sheet = info.getSheetByName(t.courseTab);
  if (!sheet) throw new Error("배움터 강좌정보 탭을 찾을 수 없습니다. (" + t.courseTab + ")");
  const data = sheet.getDataRange().getDisplayValues();
  const qIdx = data[0].indexOf('정원') !== -1 ? data[0].indexOf('정원') : 4;
  const nIdx = data[0].findIndex(h => String(h).trim() === '안내사항');
  return data.slice(1)
    .filter(r => String(r[0]).trim() !== '')
    .map(r => {
      const parts = String(r[0]).split('|');
      return {
        name: parts[0].trim(),
        display: String(r[0]).trim(),
        day: learnWeekdays_(r[1]).join(', '),
        start: String(r[2] || '').trim(),
        end: String(r[3] || '').trim(),
        quota: parseInt(r[qIdx], 10) || 20,
        fee: parseInt(String(parts[parts.length - 1] || '0').replace(/[^0-9]/g, ''), 10) || 0,
        notice: nIdx === -1 ? '' : String(r[nIdx] || '').trim()
      };
    });
}

// 신청자 전체를 읽어 사람별 신청 강좌 목록으로
function learnApplicants_(form, t) {
  const sheet = form.getSheetByName(t.respTab);
  if (!sheet) throw new Error("배움터 신청 시트에 '" + t.respTab + "' 탭이 없습니다.");
  const range = sheet.getDataRange();
  const values = range.getValues();
  const disp = range.getDisplayValues();
  const h = disp[0].map(x => String(x).trim());
  const find = test => h.findIndex(test);
  const iName = find(x => x.indexOf('성명') !== -1);
  const iDob = find(x => x.indexOf('생년월일') !== -1);
  const iGender = find(x => x.indexOf('성별') !== -1);
  const iPhone = find(x => x.indexOf('연락처') !== -1);
  const iBenefit = find(x => x.indexOf('면제') !== -1 || x.indexOf('수강료') !== -1);
  const iGradeNote = find(x => x.indexOf('학년확인') !== -1);
  const courseCols = [];
  h.forEach((x, i) => { if ((x.indexOf('요일') !== -1 || x.indexOf('특강') !== -1) && x.indexOf('면제') === -1 && x.indexOf('수강료') === -1) courseCols.push(i); });

  const list = [];
  for (let i = 1; i < disp.length; i++) {
    const r = disp[i];
    const name = iName === -1 ? '' : String(r[iName]).trim();
    if (!name) continue;
    const courses = [];
    courseCols.forEach(c => {
      String(r[c] || '').split(', ').forEach(item => {
        const cn = learnCourseName_(item);
        if (cn && courses.indexOf(cn) === -1) courses.push(cn);
      });
    });
    const rawTs = values[i][0] instanceof Date ? values[i][0] : new Date(values[i][0]);
    const ts = isNaN(rawTs.getTime()) ? null : rawTs;
    list.push({
      row: i + 1,
      ts: ts,
      date: ts ? fmt_(ts, 'yyyy-MM-dd HH:mm') : String(r[0]),
      name: name,
      dob: iDob === -1 ? '' : String(r[iDob]).trim(),
      gender: iGender === -1 ? '' : String(r[iGender]).trim(),
      phone: iPhone === -1 ? '' : String(r[iPhone]).trim(),
      benefit: iBenefit === -1 ? '' : String(r[iBenefit]).trim(),
      gradeNote: iGradeNote === -1 ? '' : String(r[iGradeNote] || '').trim(),
      courses: courses
    });
  }
  return list;
}

function learnSchedule_(info) {
  const config = info.getSheetByName('환경설정');
  const at = a1 => {
    if (!config) return null;
    const v = config.getRange(a1).getValue();
    const d = v instanceof Date ? v : new Date(v);
    return isNaN(d.getTime()) ? null : d;
  };
  const start = at('A2'), end = at('B2'), result = at('C2');
  const now = new Date();
  let phase = '알 수 없음';
  if (start && end) phase = now < start ? '접수 전' : now <= end ? '접수 중' : (result && now >= result ? '결과 발표됨' : '접수 마감');
  const text = d => d ? fmt_(d, 'yyyy-MM-dd HH:mm') : '-';
  const input = d => d ? fmt_(d, "yyyy-MM-dd'T'HH:mm") : '';
  return {
    phase: phase,
    start: text(start), end: text(end), result: text(result),
    startInput: input(start), endInput: input(end), resultInput: input(result),
    appUrl: LEARN_APP_URL
  };
}

// 강좌의 나이: 생년월일 앞 2자리 기준
// 어르신 학기는 출생연도를 1900년대로 봄 (1925년생이 2025년생으로 잡혀 '60세 미만'에 들어가지 않게)
function learnAgeGroup_(dob, group) {
  const yy = parseInt(String(dob || '').replace(/[^0-9]/g, '').substring(0, 2), 10);
  if (isNaN(yy)) return '';
  const thisYear = new Date().getFullYear();
  const born = (group || '어르신') === '어르신' ? 1900 + yy : (yy > thisYear % 100 ? 1900 + yy : 2000 + yy);
  const age = thisYear - born;
  return age >= 90 ? '90대 이상' : age >= 80 ? '80대' : age >= 70 ? '70대' : age >= 60 ? '60대' : '60세 미만';
}

// 접수 방식: 환경설정 B7 = '선착순' 이면 선착순, 그 밖은 추첨
function learnAcceptMode_(info) {
  const sh = info.getSheetByName('환경설정');
  return sh && String(sh.getRange('B7').getDisplayValue() || '').trim() === '선착순' ? '선착순' : '추첨';
}

function getLearnStatus(termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const form = learnForm_(t), info = learnInfo_(t);
  const courses = learnCourses_(info, t);
  const apps = learnApplicants_(form, t);
  const sheetNames = form.getSheets().map(s => s.getName());

  const stat = {};
  courses.forEach(c => { stat[c.name] = { count: 0, exempt: 0 }; });
  const gender = { '남': 0, '여': 0 };
  const ages = { '60세 미만': 0, '60대': 0, '70대': 0, '80대': 0, '90대 이상': 0 };
  const benefit = {};
  const daily = {};
  const finance = { potential: 0, exemption: 0, net: 0 };
  const feeOf = {};
  courses.forEach(c => { feeOf[c.name] = c.fee; });
  let enrollment = 0;

  // 성별·연령대·면제는 사람별로 한 번씩 셈 (같은 사람이 여러 행이면 처음 신청한 행 기준). 행은 그대로 둠
  const personKey = a => learnNormName_(a.name) + '_' + learnNormDob_(a.dob) + '_' + String(a.phone).replace(/[^0-9]/g, '');
  const firstRowOf = {};
  apps.forEach(a => { const k = personKey(a); if (!firstRowOf[k]) firstRowOf[k] = a; });
  Object.keys(firstRowOf).forEach(k => {
    const a = firstRowOf[k];
    if (a.gender.indexOf('남') === 0) gender['남']++; else if (a.gender.indexOf('여') === 0) gender['여']++;
    const g = learnAgeGroup_(a.dob, t.group);
    if (g) ages[g]++;
    const exempt = learnIsExempt_(a.benefit);
    const b = exempt ? a.benefit : '일반';
    benefit[b] = (benefit[b] || 0) + 1;
  });

  apps.forEach(a => {
    const exempt = learnIsExempt_(a.benefit);
    const day = a.ts ? fmt_(a.ts, 'yyyy-MM-dd') : '날짜 없음';
    daily[day] = (daily[day] || 0) + 1;
    a.courses.forEach(cn => {
      enrollment++;
      if (!stat[cn]) stat[cn] = { count: 0, exempt: 0, unknown: true };
      stat[cn].count++;
      const fee = feeOf[cn] || 0;
      finance.potential += fee;
      if (exempt) { stat[cn].exempt++; finance.exemption += fee; } else { finance.net += fee; }
    });
  });

  const isLottery = learnAcceptMode_(info) !== '선착순';
  const courseRows = courses.map(c => ({
    name: c.name, day: c.day, time: c.start + (c.end ? ' ~ ' + c.end : ''), quota: c.quota, fee: c.fee,
    count: stat[c.name].count, exempt: stat[c.name].exempt,
    over: isLottery ? Math.max(0, stat[c.name].count - c.quota) : 0,
    waiting: isLottery ? 0 : Math.max(0, stat[c.name].count - c.quota),
    lotteryDone: sheetNames.indexOf(learnResultSheetName_(c.name)) !== -1
  }));

  return {
    checkedAt: fmt_(new Date(), 'yyyy-MM-dd HH:mm'),
    mode: isLottery ? '추첨' : '선착순',
    term: t.name,
    termId: t.id,
    links: {
      formUrl: 'https://docs.google.com/spreadsheets/d/' + t.formId + '/edit',
      infoUrl: 'https://docs.google.com/spreadsheets/d/' + t.infoId + '/edit'
    },
    schedule: learnSchedule_(info),
    actual: Object.keys(firstRowOf).length,
    enrollment: enrollment,
    gender: gender,
    ages: ages,
    benefit: benefit,
    daily: Object.keys(daily).sort().map(d => ({ date: d, count: daily[d] })),
    finance: finance,
    courses: courseRows
  };
}

function getLearnApplicants(termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const form = learnForm_(t);
  const active = learnApplicants_(form, t)
    .map(a => ({ row: a.row, date: a.date, name: a.name, dob: a.dob, gender: a.gender, phone: a.phone, benefit: a.benefit, courses: a.courses, cancelled: false }))
    .reverse();
  // 취소한 사람은 뒤에 "취소" 표시로 함께 보여 줌 (백업대장의 취소 기록 기준, 최근 취소가 위)
  return active.concat(learnCancelledList_(form, t).reverse());
}

// 백업대장에서 취소 기록을 명단 형식으로 읽기
function learnCancelledList_(form, t) {
  const bk = form.getSheetByName(LEARN_BACKUP_SHEET);
  if (!bk || bk.getLastRow() < 2) return [];
  const data = bk.getDataRange().getDisplayValues();
  const h = data[0].slice(2).map(x => String(x).trim());
  const find = test => h.findIndex(test);
  const iName = find(x => x.indexOf('성명') !== -1);
  const iDob = find(x => x.indexOf('생년월일') !== -1);
  const iGender = find(x => x.indexOf('성별') !== -1);
  const iPhone = find(x => x.indexOf('연락처') !== -1);
  const iBenefit = find(x => x.indexOf('면제') !== -1 || x.indexOf('수강료') !== -1);
  const iGradeNote = find(x => x.indexOf('학년확인') !== -1);
  const courseCols = [];
  h.forEach((x, i) => { if ((x.indexOf('요일') !== -1 || x.indexOf('특강') !== -1) && x.indexOf('면제') === -1 && x.indexOf('수강료') === -1) courseCols.push(i); });
  const out = [];
  for (let i = 1; i < data.length; i++) {
    const type = String(data[i][1] || '');
    if (type.indexOf('취소') === -1) continue;
    const r = data[i].slice(2);
    const name = iName === -1 ? '' : String(r[iName]).trim();
    if (!name) continue;
    const courses = [];
    courseCols.forEach(c => {
      String(r[c] || '').split(', ').forEach(item => {
        const cn = learnCourseName_(item);
        if (cn && courses.indexOf(cn) === -1) courses.push(cn);
      });
    });
    out.push({
      row: null,
      cancelled: true,
      cancelAt: String(data[i][0] || ''),
      cancelType: type,
      date: String(r[0] || ''),
      name: name,
      dob: iDob === -1 ? '' : String(r[iDob]).trim(),
      gender: iGender === -1 ? '' : String(r[iGender]).trim(),
      phone: iPhone === -1 ? '' : String(r[iPhone]).trim(),
      benefit: iBenefit === -1 ? '' : String(r[iBenefit]).trim(),
      gradeNote: iGradeNote === -1 ? '' : String(r[iGradeNote] || '').trim(),
      courses: courses
    });
  }
  return out;
}

// 백업대장 머리글을 신청 시트에 맞춰 오른쪽으로 늘림 (접수 앱의 syncBackupHeader_ 와 같음)
// 접수 중에 '특강'·'학년' 열이 새로 생겨도 취소 기록의 강좌를 읽을 수 있게 함
function learnSyncBackupHeader_(bk, srcHdrs) {
  const cur = bk.getRange(1, 1, 1, Math.max(bk.getLastColumn(), 1)).getDisplayValues()[0];
  let n = cur.length;
  while (n > 0 && String(cur[n - 1]).trim() === '') n--;
  const have = Math.max(n - 2, 0);
  if (n >= 2 && have < srcHdrs.length) bk.getRange(1, n + 1, 1, srcHdrs.length - have).setValues([srcHdrs.slice(have)]);
}

// 지우기 전에 배움터 접수 시스템과 같은 백업대장 탭에 그대로 옮겨 적음
function learnBackupRow_(sheet, row, type) {
  const ss = sheet.getParent();
  let backup = ss.getSheetByName(LEARN_BACKUP_SHEET);
  const lastCol = sheet.getLastColumn();
  const srcHdrs = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  if (!backup) {
    backup = ss.insertSheet(LEARN_BACKUP_SHEET);
    backup.appendRow(['백업일시', '변경구분'].concat(srcHdrs));
  } else {
    learnSyncBackupHeader_(backup, srcHdrs);
  }
  backup.appendRow([fmt_(new Date(), 'yyyy-MM-dd HH:mm:ss'), type].concat(sheet.getRange(row, 1, 1, lastCol).getValues()[0]));
}

// 지우거나 고치기 직전에 같은 신청(신청시각+이름+생년월일+연락처)을 다시 찾아 지금 행 번호를 돌려줌
// (배움터 접수 앱에서 같은 때 본인 취소로 행을 지우면 번호가 밀릴 수 있어서 번호를 그대로 쓰지 않음)
function learnLocate_(form, t, target) {
  const key = a => (a.ts ? a.ts.getTime() : 0) + '|' + learnNormName_(a.name) + '|' + learnNormDob_(a.dob) + '|' + String(a.phone).replace(/[^0-9]/g, '');
  const k = key(target);
  const hit = learnApplicants_(form, t).find(a => key(a) === k);
  if (!hit) throw new Error('그 사이에 명단이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.');
  return hit.row;
}

// 신청 한 건에서 강좌 한 개만 취소 (나머지 강좌는 유지). 강좌가 하나도 안 남으면 그 행을 지움
function cancelLearnCourse(row, courseName, name, dob, termId, reason) {
  requireUser_();
  const why = learnReasonOk_(reason);
  return withLock_(() => {
    const t = getLearnTerm_(termId);
    const form = learnForm_(t);
    const sheet = form.getSheetByName(t.respTab);
    const target = learnApplicants_(form, t).find(a => a.row === Number(row));
    if (!target || learnNormName_(target.name) !== learnNormName_(name) || learnNormDob_(target.dob) !== learnNormDob_(dob)) {
      throw new Error('그 사이에 명단이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.');
    }
    const cname = String(courseName || '').trim();
    if (target.courses.indexOf(cname) === -1) throw new Error('이 신청에 해당 강좌가 없습니다.');
    const info = learnInfo_(t);
    const beforeQueue = learnQueueSnapshot_(form, t, info, cname);

    const lastCol = sheet.getLastColumn();
    const hdrs = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(x => String(x).trim());
    const vals = sheet.getRange(learnLocate_(form, t, target), 1, 1, lastCol).getValues()[0];
    const colIdx = [];
    hdrs.forEach((h, i) => {
      if ((h.indexOf('요일') !== -1 || h.indexOf('특강') !== -1) && h.indexOf('면제') === -1 && h.indexOf('수강료') === -1) colIdx.push(i);
    });
    const backupRow = vals.slice(), newRow = vals.slice();
    let remain = 0;
    colIdx.forEach(i => {
      const items = String(vals[i] || '').split(', ').map(x => x.trim()).filter(Boolean);
      const mine = items.filter(x => learnCourseName_(x) === cname);
      const rest = items.filter(x => learnCourseName_(x) !== cname);
      backupRow[i] = mine.join(', ');
      newRow[i] = rest.join(', ');
      remain += rest.length;
    });

    // 백업: 취소한 강좌만 담긴 행을 남김 (취소 기록으로 순번·대기 계산에 쓰임)
    const ss = sheet.getParent();
    let backup = ss.getSheetByName(LEARN_BACKUP_SHEET);
    if (!backup) {
      backup = ss.insertSheet(LEARN_BACKUP_SHEET);
      backup.appendRow(['백업일시', '변경구분'].concat(hdrs));
    } else {
      learnSyncBackupHeader_(backup, hdrs);
    }
    backup.appendRow([fmt_(new Date(), 'yyyy-MM-dd HH:mm:ss'), '관리자강좌취소(대시보드) ' + cname + ' 사유: ' + why].concat(backupRow));

    const at = learnLocate_(form, t, target);
    if (remain === 0) {
      sheet.deleteRow(at);
    } else {
      colIdx.forEach(i => {
        if (newRow[i] !== String(vals[i] || '')) sheet.getRange(at, i + 1).setValue(newRow[i]);
      });
    }
    learnLogPromotions_(form, cname, beforeQueue, learnQueueSnapshot_(form, t, info, cname), '관리자 취소(' + name + '): ' + why);
    log_('배움터 강좌 취소', t.name + ' / ' + target.name + ' (' + target.dob + ') ' + cname);
    return getLearnApplicants(t.id);
  });
}

function cancelLearnApplicant(row, name, dob, termId, reason) {
  requireUser_();
  const why = learnReasonOk_(reason);
  return withLock_(() => {
    const t = getLearnTerm_(termId);
    const form = learnForm_(t);
    const sheet = form.getSheetByName(t.respTab);
    const target = learnApplicants_(form, t).find(a => a.row === Number(row));
    if (!target || learnNormName_(target.name) !== learnNormName_(name) || learnNormDob_(target.dob) !== learnNormDob_(dob)) {
      throw new Error('그 사이에 명단이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.');
    }
    const info = learnInfo_(t);
    const beforeMap = {};
    target.courses.forEach(c => { beforeMap[c] = learnQueueSnapshot_(form, t, info, c); });
    learnBackupRow_(sheet, learnLocate_(form, t, target), '관리자접수취소(대시보드) 사유: ' + why);
    sheet.deleteRow(learnLocate_(form, t, target));
    target.courses.forEach(c => learnLogPromotions_(form, c, beforeMap[c], learnQueueSnapshot_(form, t, info, c), '관리자 취소(' + name + '): ' + why));
    log_('배움터 접수 취소', t.name + ' / ' + target.name + ' (' + target.dob + ') ' + target.courses.join(', '));
    return getLearnApplicants(t.id);
  });
}

// ---------- 대기 승계 기록 (취소로 대기자가 정원 안에 들어오면 기록 → 배움터 결과 화면에서 알려 줌) ----------
const LEARN_PROMO_TAB = '승계기록';

function learnReasonOk_(reason) {
  const r = String(reason || '').trim();
  if (!r) throw new Error('취소 사유를 입력해 주세요.');
  return r;
}

function learnPromoSheet_(form) {
  let sh = form.getSheetByName(LEARN_PROMO_TAB);
  if (!sh) {
    sh = form.insertSheet(LEARN_PROMO_TAB);
    sh.appendRow(['기록시각', '강좌', '성명', '생년월일', '연락처', '사유', '확인시각']);
  }
  return sh;
}

// 강좌의 현재 신청 순서 (취소한 사람은 빠짐). 정원 밖이면 대기
function learnQueueSnapshot_(form, t, info, courseName) {
  const course = learnCourses_(info, t).find(c => c.name === courseName);
  const quota = course ? course.quota : 0;
  return learnApplicants_(form, t)
    .filter(a => a.ts && a.courses.indexOf(courseName) !== -1)
    .sort((a, b) => a.ts - b.ts)
    .map((a, i) => ({
      key: a.ts.getTime() + '|' + learnNormName_(a.name) + '|' + learnNormDob_(a.dob),
      waiting: i >= quota,
      name: a.name,
      dob: a.dob,
      phone: a.phone
    }));
}

// 취소 전에는 대기였고, 취소 후 정원 안으로 들어온 사람만 기록
function learnLogPromotions_(form, courseName, before, after, reason) {
  const waited = {};
  before.forEach(x => { if (x.waiting) waited[x.key] = true; });
  const promoted = after.filter(x => !x.waiting && waited[x.key]);
  if (!promoted.length) return 0;
  const sh = learnPromoSheet_(form);
  const now = new Date();
  promoted.forEach(x => sh.appendRow([now, courseName, x.name, "'" + x.dob, "'" + x.phone, reason, '']));
  return promoted.length;
}

// 최근 3일 안의 승계 기록 수 (처리할 일 띠에 표시)
function learnPromoRecent_(t) {
  const sh = learnForm_(t).getSheetByName(LEARN_PROMO_TAB);
  if (!sh || sh.getLastRow() < 2) return 0;
  const since = Date.now() - 3 * 86400000;
  return sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().filter(r => r[0] instanceof Date && r[0].getTime() >= since).length;
}

// 최근 3일 승계 목록: 강좌별로 묶고, 강좌 안에서 사람별로 정리 (처리할 일 칩 팝업용)
function getLearnPromoList() {
  requireUser_();
  const since = Date.now() - 3 * 86400000;
  const byCourse = {};
  listLearnTerms_().forEach(lt => {
    try {
      const t = getLearnTerm_(lt.id);
      const sh = learnForm_(t).getSheetByName(LEARN_PROMO_TAB);
      if (!sh || sh.getLastRow() < 2) return;
      sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(r => {
        if (!(r[0] instanceof Date) || r[0].getTime() < since) return;
        const course = String(r[1] || '').trim() || '(강좌 없음)';
        const name = String(r[2] || '').trim();
        const dob = String(r[3] || '').replace(/^'/, '');
        const key = name + '|' + dob.replace(/[^0-9]/g, '');
        const c = byCourse[course] || (byCourse[course] = { course: course, people: {} });
        const p = c.people[key] || (c.people[key] = { name: name, dob: dob, term: lt.name, items: [] });
        p.items.push({ time: fmt_(r[0], 'MM/dd HH:mm'), reason: String(r[5] || '') });
      });
    } catch (e) {
      // 한 학기 설정이 잘못되어도 나머지 학기는 계속 확인
    }
  });
  return Object.keys(byCourse).sort().map(k => ({
    course: k,
    people: Object.keys(byCourse[k].people).map(pk => byCourse[k].people[pk]).sort((a, b) => a.name.localeCompare(b.name))
  }));
}

// ---------- 추첨 ----------

function learnCourseApplicants_(form, course, t) {
  return learnApplicants_(form, t).filter(a => a.courses.indexOf(course) !== -1);
}

function getLotteryCourses(termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  if (learnModeOf_(t) === '선착순') return [];
  const form = learnForm_(t);
  const apps = learnApplicants_(form, t);
  const sheetNames = form.getSheets().map(s => s.getName());
  return learnCourses_(learnInfo_(t), t).map(c => {
    const count = apps.filter(a => a.courses.indexOf(c.name) !== -1).length;
    return { name: c.name, day: c.day, quota: c.quota, count: count, needed: count > c.quota, done: sheetNames.indexOf(learnResultSheetName_(c.name)) !== -1 };
  }).filter(c => c.needed || c.done);
}

// 서버에서 섞고 30분 동안 보관 → 저장할 때 그대로 씀 (화면에서 순서를 바꿀 수 없음)
function drawLottery(course, termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const c = learnCourses_(learnInfo_(t), t).find(x => x.name === course);
  if (!c) throw new Error('강좌를 찾을 수 없습니다.');
  const pool = learnCourseApplicants_(learnForm_(t), course, t).map(a => ({ name: a.name, dob: a.dob, phone: a.phone }));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
  }
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('lottery_' + token, JSON.stringify({ termId: t.id, course: course, quota: c.quota, list: pool }), 1800);
  log_('배움터 추첨', t.name + ' / ' + course + ' (정원 ' + c.quota + ' / 신청 ' + pool.length + ')');
  return {
    token: token, course: course, quota: c.quota, total: pool.length,
    list: pool.map((a, i) => ({ pass: i < c.quota, label: i < c.quota ? '합격 ' + (i + 1) + '번' : '대기 ' + (i - c.quota + 1) + '번', display: learnMask_(a) }))
  };
}

function saveLottery(token, overwrite) {
  requireUser_();
  const raw = CacheService.getScriptCache().get('lottery_' + token);
  if (!raw) throw new Error('추첨한 지 30분이 지나 결과가 만료되었습니다. 다시 추첨해 주세요.');
  const draw = JSON.parse(raw);
  return withLock_(() => {
    const t = getLearnTerm_(draw.termId);
    const form = learnForm_(t);
    const name = learnResultSheetName_(draw.course);
    let sheet = form.getSheetByName(name);
    if (sheet && !overwrite) return { exists: true };
    if (!sheet) sheet = form.insertSheet(name);
    sheet.clear();
    const rows = draw.list.map((a, i) => [i + 1, a.name, a.dob, "'" + String(a.phone).replace(/[^0-9]/g, ''), i < draw.quota ? '합격자' : '대기자(' + (i - draw.quota + 1) + '번)']);
    sheet.getRange(1, 1, rows.length + 1, 5).setValues([['순번', '성명', '생년월일', '전화번호', '결과']].concat(rows))
      .setHorizontalAlignment('center').setBorder(true, true, true, true, true, true);
    log_('배움터 추첨 결과 저장', t.name + ' / ' + draw.course + ' (' + rows.length + '명)');
    return { saved: true, sheetName: name };
  });
}

function getLotteryResult(course, termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const sheet = learnForm_(t).getSheetByName(learnResultSheetName_(course));
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getDisplayValues().map(r => ({
    pass: String(r[4]).indexOf('합격') !== -1,
    label: r[4],
    display: learnMask_({ name: r[1], dob: r[2], phone: r[3] })
  }));
}

// ---------- 합격자 대장 (배움터 접수 시스템 getAllPassList 와 같은 규칙) ----------

function getLearnWinners(termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const form = learnForm_(t);
  const feeOf = {};
  const noticeOf = {};
  const quotaOf = {};
  learnCourses_(learnInfo_(t), t).forEach(c => { feeOf[c.name] = c.fee; noticeOf[c.name] = c.notice; quotaOf[c.name] = c.quota; });
  // 안내 확인 기록 (신청 시트의 '안내확인' 탭: 확인시각, 성명, 생년월일, 연락처, 강좌)
  const ackMap = {};
  const ackSh = form.getSheetByName('안내확인');
  if (ackSh && ackSh.getLastRow() > 1) {
    ackSh.getDataRange().getValues().slice(1).forEach(r => {
      const k = learnNormName_(r[1]) + '_' + learnNormDob_(r[2]) + '_' + learnPhoneKey_(r[3]);
      if (!ackMap[k]) ackMap[k] = {};
      ackMap[k][String(r[4]).trim()] = true;
    });
  }
  const results = {};
  form.getSheets().forEach(s => {
    if (s.getName().indexOf('결과_') === 0) results[s.getName().replace('결과_', '').trim()] = s.getDataRange().getValues();
  });

  // 선착순: 결과 탭이 없으므로 신청 시각 순서로 정원 안은 합격, 밖은 대기 (접수 앱의 순번 계산과 같음)
  const apps = learnApplicants_(form, t);
  const firstCome = learnModeOf_(t) === '선착순';
  const posOf = {}; // 강좌명 → { 행 번호: 순서(0부터) }
  if (firstCome) {
    const tsOf = a => (a.ts ? a.ts.getTime() : Number.MAX_SAFE_INTEGER);
    Object.keys(quotaOf).forEach(cn => {
      posOf[cn] = {};
      apps.filter(a => a.courses.indexOf(cn) !== -1)
        .sort((x, y) => tsOf(x) - tsOf(y))
        .forEach((a, i) => { posOf[cn][a.row] = i; });
    });
  }

  const people = {};
  apps.forEach(a => {
    const key = learnNormName_(a.name) + '_' + learnNormDob_(a.dob) + '_' + learnPhoneKey_(a.phone);
    if (!people[key]) people[key] = { key: key, name: a.name, dob: a.dob, phone: a.phone, benefit: a.benefit, passed: [], waiting: [], fee: 0 };
    const p = people[key];
    a.courses.forEach(cn => {
      // 결과 탭이 없으면 정원 안이라 추첨 없이 합격, 있는데 명단에 없으면 탈락
      let status = '비추첨';
      const lr = results[cn.substring(0, 15)];
      if (firstCome && posOf[cn] && posOf[cn][a.row] !== undefined) {
        const pos = posOf[cn][a.row], q = quotaOf[cn];
        status = pos < q ? '합격자' : '대기자(' + (pos - q + 1) + '번)';
      } else if (lr) {
        status = '탈락';
        for (let j = 1; j < lr.length; j++) {
          if (learnNormName_(lr[j][1]) === learnNormName_(a.name) && learnNormDob_(lr[j][2]) === learnNormDob_(a.dob)) { status = String(lr[j][4] || '').trim(); break; }
        }
      }
      if (status === '합격자' || status === '비추첨') {
        if (p.passed.indexOf(cn) === -1) { p.passed.push(cn); p.fee += feeOf[cn] || 0; }
      } else if (status.indexOf('대기') !== -1) {
        p.waiting.push(cn + ' ' + status.replace('대기자', '대기').trim());
      }
    });
  });

  const list = Object.keys(people).map(k => people[k]).map(p => {
    const exempt = learnIsExempt_(p.benefit);
    // 안내사항이 있는 합격 강좌 중 아직 확인하지 않은 강좌
    const acked = ackMap[p.key] || {};
    const ackNeeded = p.passed.filter(cn => noticeOf[cn]);
    const ackMissing = ackNeeded.filter(cn => !acked[cn]);
    return { name: p.name, dob: p.dob, phone: p.phone, benefit: exempt ? p.benefit : '', passed: p.passed, waiting: p.waiting, originalFee: p.fee, fee: exempt ? 0 : p.fee, ackNeeded: ackNeeded, ackMissing: ackMissing };
  }).filter(p => p.passed.length || p.waiting.length)
    .sort((a, b) => a.name.localeCompare(b.name));
  const original = list.reduce((s, p) => s + p.originalFee, 0);
  const revenue = list.reduce((s, p) => s + p.fee, 0);
  return { list: list, fees: feeOf, stats: { count: list.filter(p => p.passed.length).length, original: original, exemption: original - revenue, revenue: revenue } };
}

// ---------- 일정 / 시트 만들기 ----------

function getLearnSettings(termId) {
  requireUser_();
  return learnSchedule_(learnInfo_(getLearnTerm_(termId)));
}

// 수납 시작일: 환경설정 B4 수납기간 문구의 첫 날짜 0시 (예: "2027. 1. 4.(월) ~ 1. 6.(수)" → 1/4 0시)
// 이 시각부터 본인 취소가 막히므로, 취소는 수납 시작 전날까지 가능. 날짜를 못 읽으면 null (접수 마감까지 취소)
function payStartOf_(config) {
  const txt = config ? String(config.getRange('B4').getDisplayValue() || '') : '';
  const m = txt.match(/(\d{4})\s*\.\s*(\d{1,2})\s*\.\s*(\d{1,2})/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0) : null;
}

// 'yyyy-MM-ddTHH:mm' (스크립트 시간대 기준)
function learnParseInput_(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], 0);
}

function saveLearnSchedule(start, end, result, termId) {
  requireUser_();
  const s = learnParseInput_(start), e = learnParseInput_(end), r = learnParseInput_(result);
  if (!s || !e || !r) throw new Error('접수 시작, 마감, 결과 발표 일시를 모두 선택해 주세요.');
  if (s >= e) throw new Error('마감은 접수 시작보다 늦어야 합니다.');
  if (r < e) throw new Error('결과 발표는 마감 이후여야 합니다.');
  const t = getLearnTerm_(termId);
  const config = learnInfo_(t).getSheetByName('환경설정');
  if (!config) throw new Error("강좌정보 시트에 '환경설정' 탭이 없습니다.");
  config.getRange('A2:C2').setValues([[s, e, r]]);
  SpreadsheetApp.flush();
  log_('배움터 일정', t.name + ' / ' + fmt_(s, 'MM/dd HH:mm') + ' ~ ' + fmt_(e, 'MM/dd HH:mm') + ', 발표 ' + fmt_(r, 'MM/dd HH:mm'));
  return learnSchedule_(learnInfo_(t));
}

// 접수 분석 보고서 탭 (★보고서_MMdd) - 배움터 접수 시스템의 보고서와 같은 내용
function createLearnReport(termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const s = getLearnStatus(t.id);
  const form = learnForm_(t);
  const name = '★보고서_' + fmt_(new Date(), 'MMdd');
  const sheet = form.getSheetByName(name) || form.insertSheet(name);
  sheet.clear();
  sheet.getRange('A1').setValue('📊 ' + t.name + ' 접수 분석 보고 (' + fmt_(new Date(), 'MM월 dd일') + ')').setFontSize(14).setFontWeight('bold');
  sheet.getRange('A2').setValue('※ 기준시각 ' + s.checkedAt).setFontSize(9).setFontColor('#8b95a1');

  const block = (row, col, title, pairs) => {
    sheet.getRange(row, col).setValue(title).setFontWeight('bold');
    if (pairs.length) sheet.getRange(row + 1, col, pairs.length, 2).setValues(pairs).setBorder(true, true, true, true, true, true);
  };
  block(4, 1, '접수 기본 실황', [['실인원(명)', s.actual], ['연인원(건)', s.enrollment], ['남성', s.gender['남']], ['여성', s.gender['여']]]);
  block(4, 4, '일자별 접수', s.daily.map(d => [d.date, d.count]));
  block(4, 7, '연령대', Object.keys(s.ages).map(k => [k, s.ages[k]]));

  const top = 6 + Math.max(4, s.daily.length, 5);
  sheet.getRange(top, 1).setValue('강좌별 현황').setFontWeight('bold');
  const head = ['강좌명', '요일', '정원', '접수', '접수율', '정원초과', '면제자', '유료인원', '추첨'];
  const rows = s.courses.map(c => [c.name, c.day, c.quota, c.count, c.quota ? c.count / c.quota : 0, c.over, c.exempt, c.count - c.exempt, c.lotteryDone ? '완료' : (c.over ? '필요' : '-')]);
  sheet.getRange(top + 1, 1, 1, head.length).setValues([head]).setBackground('#191f28').setFontColor('#ffffff').setFontWeight('bold');
  if (rows.length) {
    sheet.getRange(top + 2, 1, rows.length, head.length).setValues(rows).setBorder(true, true, true, true, true, true);
    sheet.getRange(top + 2, 5, rows.length, 1).setNumberFormat('0.0%');
  }
  sheet.autoResizeColumns(1, head.length);
  log_('배움터 보고서', t.name + ' / ' + name);
  return name;
}

// 강좌별 신청자 명단 탭 (★전체마감명단) - 배움터 접수 시스템의 '전체 마감 명단 생성'과 같은 형식
function createLearnFinalLists(termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const form = learnForm_(t);
  const apps = learnApplicants_(form, t);
  const sheet = form.getSheetByName('★전체마감명단') || form.insertSheet('★전체마감명단');
  sheet.clear();
  const rows = [['강좌 정보', '접수 일시', '성 명', '성 별', '생년월일', '연락처', '비고']];
  learnCourses_(learnInfo_(t), t).forEach(c => {
    const list = apps.filter(a => a.courses.indexOf(c.name) !== -1);
    if (!list.length) rows.push([c.name, '-', '신청자 없음', '-', '-', '-', '정원 미달 자동 확정']);
    list.forEach(a => rows.push([c.name, a.date, a.name, a.gender, a.dob, a.phone, '']));
    rows.push(['', '', '', '', '', '', '']);
  });
  sheet.getRange(1, 1, rows.length, 7).setValues(rows);
  sheet.getRange(1, 1, 1, 7).setBackground('#f1c40f').setFontWeight('bold');
  sheet.autoResizeColumns(1, 7);
  log_('배움터 전체마감명단', t.name + ' / ' + (rows.length - 1) + '줄');
  return '★전체마감명단';
}

// ---------- 학기·과목·조건 설정 (대시보드에서 직접 관리) ----------

function learnHHMM_(v) {
  const m = String(v || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  return m ? String(parseInt(m[1], 10)).padStart(2, '0') + ':' + m[2] : '';
}

function learnCountApplicants_(t, courseName) {
  return learnApplicants_(learnForm_(t), t).filter(a => a.courses.indexOf(courseName) !== -1).length;
}

function learnCourseSheet_(t) {
  const sheet = learnInfo_(t).getSheetByName(t.courseTab);
  if (!sheet) throw new Error("강좌정보 탭 '" + t.courseTab + "'을 찾을 수 없습니다.");
  return sheet;
}

// 과목 입력값 검사 + 강좌정보 시트 한 행 모양으로 바꿈 (표시 형식: 강좌명 | 시간 | 수강료)
// 날짜 문자열 목록 (yyyy-MM-dd)
function learnDates_(text) {
  const out = [];
  String(text || '').split(/[,\n]/).forEach(x => {
    const m = x.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (m) out.push(m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0'));
  });
  return out;
}

// "월요일, 수요일" / "월,수" / ["월","수"] → ["월","수"] (월~금만)
function learnWeekdays_(text) {
  return String(text || '').split(/[,\/\s]+/)
    .map(s => s.replace('요일', '').trim())
    .filter((s, i, a) => ['월', '화', '수', '목', '금'].indexOf(s) !== -1 && a.indexOf(s) === i);
}

function learnCourseInput_(c) {
  const name = String(c.name || '').trim();
  const type = String(c.type || '').trim() === '특강' ? '특강' : '정규';
  const dates = type === '특강' ? learnDates_(c.dates) : [];
  const gradeMin = LEARN_GRADES.indexOf(String(c.gradeMin || '')) !== -1 ? String(c.gradeMin) : '';
  const gradeMax = LEARN_GRADES.indexOf(String(c.gradeMax || '')) !== -1 ? String(c.gradeMax) : '';
  const days = type === '특강' ? [] : learnWeekdays_(Array.isArray(c.days) ? c.days.join(',') : c.day);
  const day = type === '특강' ? '특강' : days.join(', ');
  const start = learnHHMM_(c.start), end = learnHHMM_(c.end);
  const quota = parseInt(c.quota, 10);
  const fee = parseInt(String(c.fee || '0').replace(/[^0-9]/g, ''), 10) || 0;
  const room = String(c.room || '').trim();
  if (!name) throw new Error('과목명을 입력해 주세요.');
  if (name.indexOf('|') !== -1) throw new Error('과목명에는 | 기호를 쓸 수 없습니다.');
  if (type === '정규' && days.length === 0) throw new Error('요일을 한 개 이상 골라 주세요.');
  if (type === '특강' && dates.length === 0) throw new Error('특강 날짜를 yyyy-MM-dd 형식으로 한 개 이상 입력해 주세요. 예) 2027-03-03, 2027-03-05');
  if (gradeMin && gradeMax && LEARN_GRADES.indexOf(gradeMin) > LEARN_GRADES.indexOf(gradeMax)) throw new Error('최소 학년이 최대 학년보다 높아요.');
  if (!start || !end) throw new Error('시작·종료 시간을 HH:MM 형식으로 입력해 주세요. 예) 10:00');
  if (start >= end) throw new Error('종료 시간은 시작 시간보다 늦어야 합니다.');
  if (!(quota > 0)) throw new Error('정원은 1명 이상이어야 합니다.');
  const feeText = String(fee).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '원';
  return { name: name, day: day, days: days, type: type, dates: dates, gradeMin: gradeMin, gradeMax: gradeMax,
    start: start, end: end, quota: quota, fee: fee, room: room,
    display: name + ' | ' + start + '~' + end + ' | ' + feeText };
}

// 강좌정보 탭의 '안내사항' 열 번호(1부터). 없으면 맨 뒤에 머리글을 만들어 줌
function learnNoticeCol_(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(h => String(h).trim());
  let idx = headers.indexOf('안내사항');
  if (idx === -1) {
    idx = headers.length;
    sheet.getRange(1, idx + 1).setValue('안내사항');
  }
  return idx + 1;
}

function learnCourseRowsAdmin_(t) {
  const data = learnCourseSheet_(t).getDataRange().getDisplayValues();
  const nIdx = data[0].findIndex(h => String(h).trim() === '안내사항');
  return data.slice(1).map((r, i) => {
    const raw = String(r[0] || '').trim();
    const parts = raw.split('|');
    return {
      row: i + 2,
      notice: nIdx === -1 ? '' : String(r[nIdx] || '').trim(),
      display: raw,
      name: parts[0].trim(),
      type: String(r[6] || '').trim() === '특강' ? '특강' : '정규',
      day: String(r[6] || '').trim() === '특강' ? '특강' : learnWeekdays_(r[1]).join(', '),
      days: String(r[6] || '').trim() === '특강' ? [] : learnWeekdays_(r[1]),
      dates: learnDates_(r[9]),
      gradeMin: String(r[7] || '').trim(),
      gradeMax: String(r[8] || '').trim(),
      start: String(r[2] || '').trim(),
      end: String(r[3] || '').trim(),
      quota: parseInt(r[4], 10) || 0,
      room: String(r[5] || '').trim(),
      fee: parts.length > 1 ? (parseInt(parts[parts.length - 1].replace(/[^0-9]/g, ''), 10) || 0) : 0
    };
  }).filter(c => c.name);
}

function getLearnCourseList(termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const apps = learnApplicants_(learnForm_(t), t);
  return learnCourseRowsAdmin_(t).map(c => {
    c.count = apps.filter(a => a.courses.indexOf(c.name) !== -1).length;
    return c;
  });
}

// row 가 없으면 추가, 있으면 그 행 수정
function saveLearnCourse(termId, c, row) {
  requireUser_();
  return withLock_(() => {
    const t = getLearnTerm_(termId);
    const v = learnCourseInput_(c);
    const sheet = learnCourseSheet_(t);
    const existing = learnCourseRowsAdmin_(t);
    if (existing.some(x => x.name === v.name && x.row !== Number(row))) throw new Error('같은 이름의 강좌가 이미 있습니다.');
    const values = v.type === '특강'
      ? [v.display, '특강', "'" + v.start, "'" + v.end, v.quota, v.room, '특강', v.gradeMin, v.gradeMax, v.dates.join(', ')]
      : [v.display, v.days.map(d => d + '요일').join(', '), "'" + v.start, "'" + v.end, v.quota, v.room, '정규', v.gradeMin, v.gradeMax, ''];
    if (row) {
      const old = existing.find(x => x.row === Number(row));
      if (!old) throw new Error('수정할 강좌를 찾을 수 없습니다. 새로고침 후 다시 시도해 주세요.');
      if (old.name !== v.name && learnCountApplicants_(t, old.name) > 0) {
        throw new Error('신청자가 있는 강좌는 과목명을 바꿀 수 없습니다. (신청 기록과 맞지 않게 됩니다)');
      }
      // 선착순에서 정원을 바꿀 때: 이미 접수 완료된 분이 대기로 밀리지 않게 막고,
      // 정원을 늘려 대기자가 올라가면 승계 기록에 남겨 결과 화면과 처리할 일 띠에 알림
      let quotaCheck = null;
      if (old.name === v.name && old.quota !== v.quota && learnModeOf_(t) === '선착순') {
        const form = learnForm_(t), info = learnInfo_(t);
        const before = learnQueueSnapshot_(form, t, info, v.name);
        const inside = before.filter(x => !x.waiting).length;
        if (v.quota < inside) {
          throw new Error('이미 접수 완료된 분이 ' + inside + '명이라 정원을 ' + v.quota + '명으로 줄일 수 없습니다. 줄이려면 먼저 신청을 취소해 주세요.');
        }
        quotaCheck = { form: form, info: info, before: before };
      }
      sheet.getRange(Number(row), 1, 1, values.length).setValues([values]);
      learnSetNotice_(sheet, Number(row), c.notice);
      if (quotaCheck) {
        SpreadsheetApp.flush();
        const after = learnQueueSnapshot_(quotaCheck.form, t, quotaCheck.info, v.name);
        learnLogPromotions_(quotaCheck.form, v.name, quotaCheck.before, after, '정원 변경 ' + old.quota + '→' + v.quota + '명');
      }
      log_('배움터 과목 수정', t.name + ' / ' + v.display);
    } else {
      sheet.appendRow(values);
      learnSetNotice_(sheet, sheet.getLastRow(), c.notice);
      log_('배움터 과목 추가', t.name + ' / ' + v.display);
    }
    return getLearnCourseList(t.id);
  });
}

// 안내사항 칸 저장 (수식으로 해석되지 않도록 = + - @ 로 시작하면 앞에 ' 를 붙임)
function learnSetNotice_(sheet, row, notice) {
  const text = String(notice || '').trim();
  sheet.getRange(row, learnNoticeCol_(sheet)).setValue(/^[=+\-@]/.test(text) ? "'" + text : text);
}

function deleteLearnCourse(termId, row) {
  requireUser_();
  return withLock_(() => {
    const t = getLearnTerm_(termId);
    const old = learnCourseRowsAdmin_(t).find(x => x.row === Number(row));
    if (!old) throw new Error('삭제할 강좌를 찾을 수 없습니다. 새로고침 후 다시 시도해 주세요.');
    if (learnCountApplicants_(t, old.name) > 0) throw new Error('신청자가 있는 강좌는 삭제할 수 없습니다.');
    learnCourseSheet_(t).deleteRow(old.row);
    log_('배움터 과목 삭제', t.name + ' / ' + old.name);
    return getLearnCourseList(t.id);
  });
}

// 중복 신청 제한: 한 줄이 한 묶음, 묶음 안 강좌명은 、 (또는 ,) 로 구분
function getLearnRestrictions(termId) {
  requireUser_();
  const sheet = learnInfo_(getLearnTerm_(termId)).getSheetByName(LEARN_RESTRICT_TAB);
  if (!sheet) return '';
  return sheet.getDataRange().getDisplayValues()
    .map(r => r.filter(x => String(x).trim() !== '').map(x => String(x).trim()).join('、'))
    .filter(line => line !== '')
    .join('\n');
}

function saveLearnRestrictions(termId, text) {
  requireUser_();
  return withLock_(() => {
    const t = getLearnTerm_(termId);
    const groups = String(text || '').split('\n')
      .map(line => line.split(/[、,]/).map(x => x.trim()).filter(x => x !== ''))
      .filter(g => g.length > 1);
    const info = learnInfo_(t);
    const sheet = info.getSheetByName(LEARN_RESTRICT_TAB) || info.insertSheet(LEARN_RESTRICT_TAB);
    sheet.clearContents();
    if (groups.length) {
      const width = Math.max.apply(null, groups.map(g => g.length));
      const rows = groups.map(g => { const r = g.slice(); while (r.length < width) r.push(''); return r; });
      sheet.getRange(1, 1, rows.length, width).setValues(rows);
    }
    log_('배움터 중복 제한 저장', t.name + ' / ' + groups.length + '그룹');
    return groups.length;
  });
}

// 노인일자리 참여자: 한 줄에 '성명,생년월일,사업,활동시작,활동종료'
function getLearnJobCount(termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const sheet = learnInfo_(t).getSheetByName(t.jobTab);
  if (!sheet) return 0;
  return Math.max(0, sheet.getLastRow() - 1);
}

function saveLearnJobList(termId, text) {
  requireUser_();
  return withLock_(() => {
    const t = getLearnTerm_(termId);
    const rows = String(text || '').split('\n').map(l => l.trim()).filter(l => l !== '').map((line, i) => {
      const p = line.split(',').map(x => x.trim());
      const dob = (p[1] || '').replace(/[^0-9]/g, '').slice(-6);
      const start = learnHHMM_(p[3]), end = learnHHMM_(p[4]);
      if (!p[0] || dob.length !== 6 || !start || !end) {
        throw new Error('"' + line + '" 형식이 맞지 않습니다. 성명,생년월일,사업,활동시작,활동종료 (예: 홍길동,500101,노인일자리A,09:00,13:00)');
      }
      return [i + 1, p[0], "'" + dob, p[2] || '', "'" + start, "'" + end];
    });
    const info = learnInfo_(t);
    const sheet = info.getSheetByName(t.jobTab) || info.insertSheet(t.jobTab);
    sheet.clearContents();
    sheet.getRange(1, 1, 1, LEARN_JOB_HEADERS.length).setValues([LEARN_JOB_HEADERS]).setFontWeight('bold');
    if (rows.length) sheet.getRange(2, 1, rows.length, LEARN_JOB_HEADERS.length).setValues(rows);
    log_('배움터 참여자 명단 저장', t.name + ' / ' + rows.length + '명');
    return rows.length;
  });
}

// 사용 중 학기 바꾸기: 선택한 학기만 Y, 나머지는 N
function setLearnActiveTerm(termId) {
  requireUser_();
  return withLock_(() => {
    const reg = SpreadsheetApp.openById(LEARN_REGISTRY_ID).getSheetByName(LEARN_REGISTRY_TAB);
    const values = reg.getDataRange().getValues();
    const h = values[0].map(x => String(x).trim());
    const iId = h.indexOf('학기ID'), iUse = h.indexOf('사용');
    if (iId === -1 || iUse === -1) throw new Error("학기목록 탭에 '학기ID' 또는 '사용' 열이 없습니다.");
    const target = String(termId || '').trim();
    let found = false;
    for (let i = 1; i < values.length; i++) {
      const id = String(values[i][iId]).trim();
      if (!id) continue;
      if (id === target) {
        reg.getRange(i + 1, iUse + 1).setValue('Y');
        found = true;
      } else if (String(values[i][iUse]).trim().toUpperCase() === 'Y') {
        reg.getRange(i + 1, iUse + 1).setValue('N');
      }
    }
    if (!found) throw new Error('학기를 찾을 수 없습니다.');
    log_('배움터 사용 학기 변경', target);
    return listLearnTerms();
  });
}

// 새 학기: 신청 시트와 강좌정보 시트를 만들고 학기목록에 추가 (양식은 지금 사용 중인 학기에서 복사)
function createLearnTerm(data) {
  requireUser_();
  return withLock_(() => {
    const termId = String(data.termId || '').trim();
    const name = String(data.name || '').trim();
    const group = ['성인', '아동'].indexOf(data.group) !== -1 ? data.group : '어르신';
    if (!/^[A-Za-z0-9_-]{4,20}$/.test(termId)) throw new Error('학기ID는 영문·숫자 4~20자로 입력해 주세요. 예) 2027H1');
    if (!name) throw new Error('학기명을 입력해 주세요.');
    const s = learnParseInput_(data.start), e = learnParseInput_(data.end), r = learnParseInput_(data.result);
    if (!s || !e || !r) throw new Error('접수 시작, 마감, 결과 발표 일시를 모두 입력해 주세요.');
    if (s >= e) throw new Error('마감은 접수 시작보다 늦어야 합니다.');
    if (r < e) throw new Error('결과 발표는 마감 이후여야 합니다.');
    if (listLearnTerms_().some(x => x.id === termId)) throw new Error('이미 있는 학기ID입니다.');

    const base = getLearnTerm_();
    const baseForm = learnForm_(base), baseInfo = learnInfo_(base);
    const folder = DriveApp.getFileById(LEARN_REGISTRY_ID).getParents().next();

    const formSs = SpreadsheetApp.create(name + ' - 신청');
    const infoSs = SpreadsheetApp.create(name + ' - 강좌정보');
    DriveApp.getFileById(formSs.getId()).moveTo(folder);
    DriveApp.getFileById(infoSs.getId()).moveTo(folder);

    // 신청 시트 헤더: 지금 학기와 같은 항목
    let header = LEARN_FORM_DEFAULT_HEADERS;
    const baseResp = baseForm.getSheetByName(base.respTab);
    if (baseResp && baseResp.getLastColumn() > 0) {
      header = baseResp.getRange(1, 1, 1, baseResp.getLastColumn()).getValues()[0];
    }
    // 아동 학기는 보호자 항목을 추가
    if (group === '아동' && !header.some(x => String(x).indexOf('보호자') !== -1)) {
      header = header.concat(['보호자 성함']);
    }
    ['학년', '특강'].forEach(name => {
      if (!header.some(x => String(x).indexOf(name) !== -1)) header = header.concat([name]);
    });
    const respSheet = formSs.getSheets()[0].setName('Form Responses 1');
    respSheet.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    respSheet.setFrozenRows(1);

    // 강좌정보 시트: 강좌, 환경설정(일정 + 신청 화면 주소), 참여자, 중복 제한
    const courseTab = '강좌정보_' + termId;
    const jobTab = '참여자_' + termId;
    const courseSheet = infoSs.getSheets()[0].setName(courseTab);
    courseSheet.getRange(1, 1, 1, LEARN_COURSE_HEADERS.length).setValues([LEARN_COURSE_HEADERS]).setFontWeight('bold');
    courseSheet.setFrozenRows(1);

    const cfg = infoSs.insertSheet('환경설정');
    cfg.getRange(1, 1, 1, 4).setValues([['접수시작', '접수마감', '결과발표', '신청화면주소']]).setFontWeight('bold');
    cfg.getRange(2, 1, 1, 4).setValues([[s, e, r, learnSchedule_(baseInfo).appUrl]]);
    // 접수 방식은 지금 사용 중인 학기와 같게 넣어 둠 (비워 두면 안내 설정을 저장하기 전까지 추첨으로 동작함)
    cfg.getRange('A7:B7').setValues([['접수 방식', learnModeOf_(base)]]);

    infoSs.insertSheet(jobTab).getRange(1, 1, 1, LEARN_JOB_HEADERS.length).setValues([LEARN_JOB_HEADERS]).setFontWeight('bold');
    infoSs.insertSheet(LEARN_RESTRICT_TAB);

    // 학기목록에 한 행 추가 (사용은 N: 접수 시작 전에는 기본 주소가 바뀌지 않음)
    const reg = SpreadsheetApp.openById(LEARN_REGISTRY_ID).getSheetByName(LEARN_REGISTRY_TAB);
    const h = reg.getRange(1, 1, 1, reg.getLastColumn()).getValues()[0].map(x => String(x).trim());
    if (h.indexOf('대상') === -1) {
      reg.getRange(1, h.length + 1).setValue('대상').setFontWeight('bold');
      h.push('대상');
    }
    const row = new Array(h.length).fill('');
    const put = (k, v) => { const i = h.indexOf(k); if (i !== -1) row[i] = v; };
    put('학기ID', termId);
    put('학기명', name);
    put('신청시트ID', formSs.getId());
    put('강좌정보시트ID', infoSs.getId());
    put('신청탭', 'Form Responses 1');
    put('강좌탭', courseTab);
    put('참여자탭', jobTab);
    put('대상', group);
    put('사용', 'N');
    reg.appendRow(row);

    log_('배움터 학기 생성', termId + ' ' + name);
    return { termId: termId, formUrl: formSs.getUrl(), infoUrl: infoSs.getUrl() };
  });
}

// 접수 방식: 환경설정 B7 이 '선착순'이면 선착순, 그 밖은 추첨
function learnModeOf_(t) {
  const sheet = learnInfo_(t).getSheetByName('환경설정');
  const v = sheet ? String(sheet.getRange('B7').getDisplayValue() || '').trim() : '';
  return v === '선착순' ? '선착순' : '추첨';
}

// ---------- 접수 결과 화면 안내 문구 (신청자가 조회할 때 보이는 수납기간·문의·추가 안내) ----------
// 환경설정 탭 A4:A6 항목명, B4:B6 내용 (접수 웹앱 noticeOf_ 가 같은 칸을 읽음)
// 접수 초기화: 비밀번호(스크립트 속성 LEARN_RESET_PW)가 맞을 때만 실행. 지우기 전에 신청 내용을 백업 탭으로 복사
function resetLearnData(termId, password) {
  requireUser_();
  const pw = PropertiesService.getScriptProperties().getProperty('LEARN_RESET_PW');
  if (!pw) throw new Error('초기화 비밀번호가 아직 없어요. 스크립트 속성 LEARN_RESET_PW 에 비밀번호를 넣어 주세요.');
  if (String(password || '') !== pw) throw new Error('비밀번호가 맞지 않아요.');
  return withLock_(() => {
    const t = getLearnTerm_(termId);
    const form = learnForm_(t);
    const stamp = fmt_(new Date(), 'MMdd_HHmm');
    const clearBody = sh => { if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent(); };
    const resp = form.getSheetByName(t.respTab);
    if (resp && resp.getLastRow() > 1) {
      resp.copyTo(form).setName('초기화전_' + stamp);
      clearBody(resp);
    }
    clearBody(form.getSheetByName('안내확인'));
    clearBody(form.getSheetByName('★접수변경_백업대장'));
    clearBody(form.getSheetByName(LEARN_PROMO_TAB)); // 시험 때 생긴 '대기 → 접수완료' 알림이 남지 않게
    form.getSheets().forEach(s => { if (s.getName().indexOf('결과_') === 0) form.deleteSheet(s); });
    SpreadsheetApp.flush();
    log_('배움터 접수 초기화', t.name + ' / 백업 ' + stamp);
    return { ok: true, backup: resp ? '초기화전_' + stamp : '' };
  });
}

function getLearnNotice(termId) {
  requireUser_();
  const t = getLearnTerm_(termId);
  const sheet = learnInfo_(t).getSheetByName('환경설정');
  const get = a1 => sheet ? String(sheet.getRange(a1).getDisplayValue() || '') : '';
  return { period: get('B4'), contact: get('B5'), extra: get('B6'), mode: get('B7') === '선착순' ? '선착순' : '추첨',
    ageMin: get('B8'), ageMax: get('B9'), maxCourses: get('B10'),
    refMode: get('B14') || '접수', refDate: get('B13'), courseStart: get('B15'),
    startDate: (function () { const v = sheet ? sheet.getRange('A2').getValue() : ''; return v instanceof Date ? Utilities.formatDate(v, 'GMT+9', 'yyyy-MM-dd') : ''; })(),
    benefits: get('B11') || '해당없음\n기초생활수급자\n차상위계층\n국가유공자\n중증장애인',
    waitAllowed: get('B12') !== 'N',
    birthMode: get('B16') === '출생연도' ? '출생연도' : '만 나이', birthFrom: get('B17'), birthTo: get('B18'),
    acceptOn: get('B19').trim().toUpperCase() !== 'OFF',
    pauseTitle: get('B20'), pauseText: get('B21') };
}

function saveLearnNotice(termId, data) {
  requireUser_();
  return withLock_(() => {
    const t = getLearnTerm_(termId);
    const sheet = learnInfo_(t).getSheetByName('환경설정');
    if (!sheet) throw new Error("강좌정보 시트에 '환경설정' 탭이 없습니다.");
    const clean = v => String(v == null ? '' : v).replace(/\r/g, '').trim().slice(0, 500);
    sheet.getRange('A4:A21').setValues([['수납기간'], ['문의'], ['추가 안내'], ['접수 방식'], ['나이 최소'], ['나이 최대'], ['최대 신청 과목 수'], ['수강료 면제 항목'], ['정원 초과 시 대기 허용'], ['나이 기준일(직접)'], ['나이 기준 방식'], ['과정 시작일'], ['나이 기준 방식(출생연도)'], ['출생연도 시작'], ['출생연도 끝'], ['접수 받기(OFF=중지)'], ['접수 중지 안내 제목'], ['접수 중지 안내 문구']]);
    const isD = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
    const refMode = ['과정', '직접'].indexOf(data.refMode) !== -1 ? data.refMode : '접수';
    const num = v => { const n = parseInt(v, 10); return isNaN(n) || n < 0 ? '' : String(n); };
    const benefits = clean(data.benefits).split(/[,\n]/).map(x => x.trim()).filter(Boolean).join('\n');
    const year = v => { const n = parseInt(v, 10); return isNaN(n) || n < 1900 || n > 2100 ? '' : String(n); };
    sheet.getRange('B4:B21').setNumberFormat('@').setValues([
      [clean(data.period)], [clean(data.contact)], [clean(data.extra)], [data.mode === '선착순' ? '선착순' : '추첨'],
      [num(data.ageMin)], [num(data.ageMax)], [num(data.maxCourses)],
      [benefits], [data.waitAllowed === false ? 'N' : 'Y'],
      [isD(data.refDate)], [refMode], [isD(data.courseStart)],
      [data.birthMode === '출생연도' ? '출생연도' : '만 나이'], [year(data.birthFrom)], [year(data.birthTo)],
      [data.acceptOn === false ? 'OFF' : ''],
      [clean(data.pauseTitle)], [clean(data.pauseText)]
    ]);
    SpreadsheetApp.flush();
    log_('배움터 결과 안내 문구', t.name);
    return getLearnNotice(t.id);
  });
}

// 부서: 직장 정보(조직 정보)의 부서를 먼저 쓰고, 없으면 조직 단위(OU) 마지막 이름을 씀
// 예) 조직 단위 '/거제시종합사회복지관/5.사례관리팀' → '5.사례관리팀'
function deptOf_(user, org) {
  if (org && org.department) return String(org.department);
  const path = String(user.orgUnitPath || '').replace(/^\/+|\/+$/g, '');
  if (!path) return '';
  const parts = path.split('/');
  return parts[parts.length - 1];
}

// 직원 목록: 정지되었거나 보관된 계정은 뺌. 이름 순으로 정렬됨
function getStaffList() {
  requireUser_();
  const users = [];
  let pageToken;
  do {
    const res = AdminDirectory.Users.list({
      domain: STAFF.DOMAIN,
      maxResults: 500,
      orderBy: 'givenName',
      projection: 'full',
      pageToken: pageToken
    });
    (res.users || []).forEach(u => {
      if (u.suspended || u.archived) return;
      const orgs = u.organizations || [];
      const org = orgs.find(o => o.primary) || orgs[0] || {};
      users.push({
        email: String(u.primaryEmail || '').toLowerCase(),
        name: (u.name && u.name.fullName) || u.primaryEmail,
        dept: deptOf_(u, org),
        title: org.title || ''
      });
    });
    pageToken = res.nextPageToken;
  } while (pageToken);
  const team = teamEmails_();
  return users.map(u => Object.assign(u, { team: team.indexOf(u.email) !== -1 }));
}

// 상단에 보여줄 로그인한 사람의 이름·부서 (Workspace 디렉터리). 6시간 동안 저장해 두고 씀
// 디렉터리를 읽지 못하면 이름 없이 이메일만 보여줌
function userProfile_(email) {
  const cache = CacheService.getScriptCache();
  const key = 'PROFILE_' + email;
  const cached = cache.get(key);
  if (cached) return JSON.parse(cached);
  let profile = { name: '', dept: '', title: '' };
  try {
    const u = AdminDirectory.Users.get(email, { projection: 'full' });
    const orgs = u.organizations || [];
    const org = orgs.find(o => o.primary) || orgs[0] || {};
    profile = { name: (u.name && u.name.fullName) || '', dept: deptOf_(u, org), title: org.title || '' };
    cache.put(key, JSON.stringify(profile), 21600);
  } catch (e) {
    Logger.log('사용자 정보 조회 실패 (' + email + '): ' + e.message);
  }
  return profile;
}

// 팀 구분: 복지사업팀 Google 그룹의 회원 이메일 목록. 그룹을 읽지 못하면 빈 목록 (직원 목록은 그대로 나옴)
// 10분 동안 저장해 두고 씀. 조회에 실패한 결과는 저장하지 않음
function teamEmails_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('TEAM_EMAILS');
  if (cached) return JSON.parse(cached);

  const emails = [];
  try {
    let pageToken;
    do {
      const res = AdminDirectory.Members.list(STAFF.TEAM_GROUP, { maxResults: 200, pageToken: pageToken });
      (res.members || []).forEach(m => emails.push(String(m.email || '').toLowerCase()));
      pageToken = res.nextPageToken;
    } while (pageToken);
    cache.put('TEAM_EMAILS', JSON.stringify(emails), 600);
  } catch (e) {
    Logger.log('팀 그룹 조회 실패: ' + e.message);
  }
  return emails;
}

// 편집기에서 직접 실행해 디렉터리 권한 승인과 목록 조회를 확인하는 용도 (오류를 숨기지 않음)
function checkStaffDirectory() {
  const list = getStaffList();
  Logger.log('직원 목록 조회 성공 - ' + list.length + '명');
}

// =====================================================================
// 월례회 자료: 직원 월례회(본인 결과·계획), 재단 월례회(사업별 전월·다음월 특이사항)
// 기록은 '월례회기록' 시트에 한 줄씩 쌓고, 로그인한 본인이 쓴 줄만 고칠 수 있음
// =====================================================================

const MEETING = {
  SHEET_NAME: '월례회기록',
  FILE_NAME: '복지관 월례회 기록',
  HEADERS: ['회의월', '구분', '사업명', '항목', '내용', '작성자이메일', '작성자이름', '작성일시'],
  ASSIGN_SHEET_NAME: '담당사업',
  ASSIGN_HEADERS: ['이메일', '사업명', '등록일시'],
  STAFF: '직원',
  FOUNDATION: '재단'
};

// 파일 ID는 스크립트 속성(MEETING_SHEET_ID)에 저장. 없거나 열 수 없으면 새로 만듦
function meetingSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  let ss = null;
  const id = props.getProperty('MEETING_SHEET_ID');
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(MEETING.FILE_NAME);
    ss.getSheets()[0].setName(MEETING.SHEET_NAME);
    props.setProperty('MEETING_SHEET_ID', ss.getId());
  }
  return ss;
}

// 이름의 탭이 없으면 만들고 머리글을 씀
function meetingTab_(name, headers) {
  const ss = meetingSpreadsheet_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function meetingRecordSheet_() {
  return meetingTab_(MEETING.SHEET_NAME, MEETING.HEADERS);
}

function assignSheet_() {
  return meetingTab_(MEETING.ASSIGN_SHEET_NAME, MEETING.ASSIGN_HEADERS);
}

function checkMonth_(month) {
  if (!/^\d{4}-\d{2}$/.test(String(month || ''))) throw new Error('회의월을 확인해 주세요. (예: 2026-10)');
}

// 시트는 '2026-10' 같은 값을 날짜로 바꾸기도 해서 문자열로 맞춤
function monthText_(v) {
  return v instanceof Date ? fmt_(v, 'yyyy-MM') : String(v || '').trim();
}

function meetingRows_() {
  const values = meetingRecordSheet_().getDataRange().getValues();
  return values.slice(1).map((v, i) => ({
    row: i + 2,
    month: monthText_(v[0]),
    kind: String(v[1] || ''),
    biz: String(v[2] || ''),
    item: String(v[3] || ''),
    text: String(v[4] || ''),
    email: String(v[5] || '').toLowerCase(),
    name: String(v[6] || ''),
    at: v[7] instanceof Date ? fmt_(v[7], 'yyyy-MM-dd HH:mm') : String(v[7] || '')
  })).filter(r => r.month && r.kind);
}

// row 를 주면 그 줄을 고치고, 0 이면 맨 아래에 추가. 값은 글자로 저장
function writeMeetingRow_(sheet, row, values) {
  const target = row || sheet.getLastRow() + 1;
  sheet.getRange(target, 1, 1, values.length).setNumberFormat('@').setValues([values]);
  return target;
}

// 같은 회의월·구분·사업명·항목의 본인 줄을 찾아 고치고, 내용이 비면 지움
function upsertMeetingItem_(month, kind, biz, item, text, email, name) {
  const sheet = meetingRecordSheet_();
  const mine = meetingRows_().filter(r =>
    r.month === month && r.kind === kind && r.biz === biz && r.item === item && r.email === email)[0];
  if (!String(text || '').trim()) {
    if (mine) sheet.deleteRow(mine.row);
    return;
  }
  const at = fmt_(new Date(), 'yyyy-MM-dd HH:mm');
  writeMeetingRow_(sheet, mine ? mine.row : 0, [month, kind, biz, item, String(text).trim(), email, name, at]);
}

function staffName_(email) {
  const hit = getStaffList().filter(s => s.email === email)[0];
  return hit ? hit.name : email;
}

// 화면에 보여줄 회의월 자료 (직원 월례회 + 재단 월례회), 본인 줄 표시 포함
function getMeetingData(month) {
  const email = requireUser_();
  checkMonth_(month);
  const all = meetingRows_();
  const rows = all.filter(r => r.month === month).map(r => ({
    kind: r.kind, biz: r.biz, item: r.item, text: r.text,
    email: r.email, name: r.name, at: r.at, mine: r.email === email
  }));
  return { me: email, rows: rows, myBiz: myBusinesses_(email) };
}

// 직원 월례회: 본인 이름으로 주요결과(전월 활동), 주요계획(이번 달 계획) 저장
function saveStaffMonth(month, results, plans) {
  const email = requireUser_();
  checkMonth_(month);
  const name = staffName_(email);
  return withLock_(() => {
    upsertMeetingItem_(month, MEETING.STAFF, '', '결과', results, email, name);
    upsertMeetingItem_(month, MEETING.STAFF, '', '계획', plans, email, name);
    log_('월례회 직원', month + ' ' + name);
    return true;
  });
}

// 재단 월례회: 사업별 전월·다음월 특이사항. 같은 사업이라도 작성자마다 따로 저장됨
function saveFoundation(month, biz, prev, next) {
  const email = requireUser_();
  checkMonth_(month);
  biz = String(biz || '').trim();
  if (!biz) throw new Error('사업명을 입력해 주세요.');
  if (myBusinesses_(email).indexOf(biz) === -1) throw new Error('담당 사업에 먼저 추가해 주세요. (' + biz + ')');
  const name = staffName_(email);
  return withLock_(() => {
    upsertMeetingItem_(month, MEETING.FOUNDATION, biz, '전월', prev, email, name);
    upsertMeetingItem_(month, MEETING.FOUNDATION, biz, '다음월', next, email, name);
    log_('월례회 재단', month + ' ' + biz);
    return true;
  });
}

// 담당 사업: 직원별로 등록. 재단 월례회 입력과 목록은 이 사업들만 보여줌
function assignRows_() {
  const values = assignSheet_().getDataRange().getValues();
  return values.slice(1).map((v, i) => ({
    row: i + 2,
    email: String(v[0] || '').trim().toLowerCase(),
    biz: String(v[1] || '').trim()
  })).filter(r => r.email && r.biz);
}

function myBusinesses_(email) {
  return assignRows_().filter(r => r.email === email).map(r => r.biz);
}

function addMyBusiness(biz) {
  const email = requireUser_();
  biz = String(biz || '').trim();
  if (!biz) throw new Error('사업명을 입력해 주세요.');
  return withLock_(() => {
    if (myBusinesses_(email).indexOf(biz) !== -1) return true;
    writeMeetingRow_(assignSheet_(), 0, [email, biz, fmt_(new Date(), 'yyyy-MM-dd HH:mm')]);
    log_('담당사업 추가', email + ' ' + biz);
    return true;
  });
}

// 담당 사업에서만 뺌. 이미 입력한 월례회 내용은 그대로 남김
function removeMyBusiness(biz) {
  const email = requireUser_();
  return withLock_(() => {
    const sheet = assignSheet_();
    assignRows_().filter(r => r.email === email && r.biz === biz).reverse().forEach(r => sheet.deleteRow(r.row));
    log_('담당사업 삭제', email + ' ' + biz);
    return true;
  });
}

// 월별 자료를 새 구글 시트로 만들어 링크를 돌려줌. 열어서 파일 > 다운로드 > Microsoft Excel(.xlsx) 로 받으면 됨
function exportMeetingMonth(month) {
  requireUser_();
  checkMonth_(month);
  const rows = meetingRows_().filter(r => r.month === month);
  const team = getStaffList().filter(s => s.team);
  const ss = SpreadsheetApp.create('월례회 ' + month + ' 자료');

  const staffRows = [['팀', '담당자', '주요결과 (전월 활동)', '주요계획 (이번 달)']].concat(team.map(s => {
    const mine = rows.filter(r => r.kind === MEETING.STAFF && r.email === s.email);
    const textOf = item => (mine.filter(r => r.item === item)[0] || {}).text || '';
    return [STAFF.TEAM_NAME, s.name, textOf('결과'), textOf('계획')];
  }));
  const staffSheet = ss.getSheets()[0];
  staffSheet.setName('직원 월례회');
  writeExportTable_(staffSheet, staffRows);

  const groups = {};
  rows.filter(r => r.kind === MEETING.FOUNDATION).forEach(r => {
    const key = r.biz + '|' + r.email;
    groups[key] = groups[key] || { biz: r.biz, name: r.name, prev: '', next: '' };
    if (r.item === '전월') groups[key].prev = r.text;
    if (r.item === '다음월') groups[key].next = r.text;
  });
  const bizBody = Object.keys(groups).map(k => groups[k])
    .sort((a, b) => a.biz.localeCompare(b.biz, 'ko'))
    .map(g => [g.biz, g.prev, g.next, g.name]);
  const bizSheet = ss.insertSheet('재단 월례회');
  writeExportTable_(bizSheet, [['사업명', '전월 특이사항', '다음월 특이사항', '작성자']].concat(bizBody));

  // 같은 도메인 직원이 링크로 열어 받을 수 있게 함
  DriveApp.getFileById(ss.getId()).setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
  log_('월례회 내보내기', month);
  return ss.getUrl();
}

// ---------- 제출용 파일 (한글 .docx / 엑셀 .xlsx) ----------
// 양식: 직원 월례회 표(부서명·구분·담당자·내용), 재단 주요업무실적·계획 표(제목·내용·비고)

function buildMeetingData_(month) {
  const rows = meetingRows_().filter(r => r.month === month);
  const m = Number(month.split('-')[1]);
  const prevM = m === 1 ? 12 : m - 1;
  const staff = getStaffList().filter(s => s.team).map(s => {
    const mine = rows.filter(r => r.kind === MEETING.STAFF && r.email === s.email);
    const textOf = item => (mine.filter(r => r.item === item)[0] || {}).text || '';
    return { name: s.name, result: textOf('결과'), plan: textOf('계획') };
  });
  // 재단: 사업별로 작성자 내용을 모아서 한 칸에 넣음
  const groups = {};
  rows.filter(r => r.kind === MEETING.FOUNDATION).forEach(r => {
    groups[r.biz] = groups[r.biz] || { biz: r.biz, prev: [], next: [] };
    if (r.item === '전월' && r.text) groups[r.biz].prev.push(r.name + ': ' + r.text);
    if (r.item === '다음월' && r.text) groups[r.biz].next.push(r.name + ': ' + r.text);
  });
  const biz = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'ko')).map(k => ({
    biz: k, prev: groups[k].prev.join('\n'), next: groups[k].next.join('\n')
  }));
  const y = Number(month.split('-')[0]);
  const prevY = m === 1 ? y - 1 : y;
  return { y: y, m: m, prevY: prevY, prevM: prevM, staff: staff, biz: biz, team: STAFF.TEAM_NAME };
}

// 표 1: 전월 주요결과 (직원별), 표 2: 이번 달 주요계획 (직원별) - 각각 따로 나옴
function resultTableValues_(d) {
  const values = [['부서명', '담당자', '내용']];
  d.staff.forEach((s, i) => values.push([i === 0 ? d.team : '', s.name, s.result]));
  return values;
}

function planTableValues_(d) {
  const values = [['부서명', '담당자', '내용']];
  d.staff.forEach((s, i) => values.push([i === 0 ? d.team : '', s.name, s.plan]));
  return values;
}

// 재단 표: 입력이 없어도 표가 보이도록 안내 줄을 넣음
function bizTableValues_(list) {
  const rows = list.map(b => [b.biz, b.text, '']);
  if (!rows.length) rows.push(['(이번 달 입력 없음)', '', '']);
  return [['제목', '내용', '비고']].concat(rows);
}

function buildMeetingDocx_(d) {
  const doc = DocumentApp.create('월례회 자료 ' + d.y + '-' + d.m);
  const body = doc.getBody();
  const heading = (t, level) => body.appendParagraph(t).setHeading(level);
  const table = values => {
    const t = body.appendTable(values);
    const header = t.getRow(0);
    for (let i = 0; i < header.getNumCells(); i++) header.getCell(i).setBackgroundColor('#dfe6f0');
    body.appendParagraph('');
    return t;
  };
  heading('거제시종합사회복지관 ' + d.y + '년 ' + d.m + '월 직원 월례회', DocumentApp.ParagraphHeading.HEADING2);
  heading(d.prevY + '년 ' + d.prevM + '월 주요결과 (전월 활동)', DocumentApp.ParagraphHeading.HEADING3);
  table(resultTableValues_(d));
  heading(d.y + '년 ' + d.m + '월 주요계획 (이번 달 계획)', DocumentApp.ParagraphHeading.HEADING3);
  table(planTableValues_(d));
  heading('거제시종합사회복지관 ' + d.prevY + '년 ' + d.prevM + '월 주요업무실적', DocumentApp.ParagraphHeading.HEADING2);
  table(bizTableValues_(d.biz.map(b => ({ biz: b.biz, text: b.prev }))));
  heading(d.y + '년 ' + d.m + '월 주요업무계획', DocumentApp.ParagraphHeading.HEADING2);
  table(bizTableValues_(d.biz.map(b => ({ biz: b.biz, text: b.next }))));
  doc.saveAndClose();
  // 구글 문서를 한글(.docx) 형식으로 내보내는 주소를 직접 불러옴 (getAs 가 막히는 경우를 피함)
  const res = UrlFetchApp.fetch('https://docs.google.com/document/d/' + doc.getId() + '/export?format=docx', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  });
  DriveApp.getFileById(doc.getId()).setTrashed(true);
  if (res.getResponseCode() !== 200) throw new Error('한글 파일을 만들지 못했습니다. (HTTP ' + res.getResponseCode() + ')');
  return res.getBlob();
}

// 시트 한 블록: 제목 한 줄, 표 (첫 열은 세로로 합침)
function writeMeetingBlock_(sheet, startRow, title, values, mergeFirstCol) {
  sheet.getRange(startRow, 1).setValue(title).setFontWeight('bold').setFontSize(13);
  const top = startRow + 1;
  const width = values[0].length;
  const range = sheet.getRange(top, 1, values.length, width);
  range.setNumberFormat('@').setValues(values).setWrap(true).setVerticalAlignment('top')
    .setBorder(true, true, true, true, true, true);
  sheet.getRange(top, 1, 1, width).setFontWeight('bold').setBackground('#dfe6f0').setHorizontalAlignment('center');
  if (mergeFirstCol && values.length > 2) {
    sheet.getRange(top + 1, 1, values.length - 1, 1).merge().setVerticalAlignment('middle').setHorizontalAlignment('center');
  }
  return top + values.length + 1;
}

function buildMeetingXlsx_(d) {
  const ss = SpreadsheetApp.create('월례회 자료 ' + d.y + '-' + d.m);
  const s1 = ss.getSheets()[0];
  s1.setName('직원 월례회');
  [120, 110, 520].forEach((w, i) => s1.setColumnWidth(i + 1, w));
  s1.getRange(1, 1).setValue('거제시종합사회복지관 ' + d.y + '년 ' + d.m + '월 직원 월례회').setFontWeight('bold').setFontSize(14);
  let row = writeMeetingBlock_(s1, 3, d.prevY + '년 ' + d.prevM + '월 주요결과 (전월 활동)', resultTableValues_(d), true);
  writeMeetingBlock_(s1, row, d.y + '년 ' + d.m + '월 주요계획 (이번 달 계획)', planTableValues_(d), true);

  const s2 = ss.insertSheet('재단 월례회');
  [260, 520, 160].forEach((w, i) => s2.setColumnWidth(i + 1, w));
  s2.getRange(1, 1).setValue('거제시종합사회복지관 재단 월례회 (' + d.y + '년 ' + d.m + '월)').setFontWeight('bold').setFontSize(14);
  row = writeMeetingBlock_(s2, 3, '거제시종합사회복지관 ' + d.prevY + '년 ' + d.prevM + '월 주요업무실적',
    bizTableValues_(d.biz.map(b => ({ biz: b.biz, text: b.prev }))), false);
  writeMeetingBlock_(s2, row, d.y + '년 ' + d.m + '월 주요업무계획',
    bizTableValues_(d.biz.map(b => ({ biz: b.biz, text: b.next }))), false);

  // 두 탭의 내용을 모두 저장한 뒤에 내보내야 빠지지 않음
  SpreadsheetApp.flush();
  // 구글 시트를 엑셀 형식으로 내보내는 주소를 직접 불러옴 (getAs 는 엑셀 변환을 지원하지 않음)
  const res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + ss.getId() + '/export?format=xlsx', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  });
  DriveApp.getFileById(ss.getId()).setTrashed(true);
  if (res.getResponseCode() !== 200) throw new Error('엑셀 파일을 만들지 못했습니다. (HTTP ' + res.getResponseCode() + ')');
  return res.getBlob();
}

// 편집기에서 한 번 실행하면 '문서' 권한 승인 창이 뜸 (한글 파일 만들기에 필요)
function authorizeDocs() {
  const doc = DocumentApp.create('권한 확인용 (삭제해도 됨)');
  DriveApp.getFileById(doc.getId()).setTrashed(true);
  return '문서 권한이 확인되었습니다.';
}

// 화면에서 받을 파일 (base64). format 은 'docx' 또는 'xlsx'
function meetingDocumentFile(month, format) {
  requireUser_();
  checkMonth_(month);
  const d = buildMeetingData_(month);
  const blob = format === 'xlsx' ? buildMeetingXlsx_(d) : buildMeetingDocx_(d);
  log_('월례회 파일 받기', month + ' ' + format);
  return {
    name: '월례회 자료 ' + month + '.' + (format === 'xlsx' ? 'xlsx' : 'docx'),
    mime: blob.getContentType(),
    data: Utilities.base64Encode(blob.getBytes())
  };
}

function writeExportTable_(sheet, rows) {
  const width = rows[0].length;
  sheet.getRange(1, 1, rows.length, width).setNumberFormat('@').setValues(rows).setWrap(true).setVerticalAlignment('top');
  sheet.getRange(1, 1, 1, width).setFontWeight('bold').setBackground('#f1c40f');
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, width);
}

// =====================================================================
// 시설보수대장: 시설기사가 보수할 때마다 입력 (사진 여러 장). 기록은 '월례회 기록' 파일의 '시설보수대장' 탭
// 사진은 '시설보수 사진' 드라이브 폴더에 저장되고, 시트에는 사진 링크가 들어감
// =====================================================================

const REPAIR = {
  SHEET_NAME: '시설보수대장',
  // 사진: '사진(이전 기록)'은 조치 전·후를 나누기 전 기록, 이후 기록은 '조치 전 사진'·'조치 후 사진'에 들어감
  HEADERS: ['번호', '보수일자', '분야', '위치', '보수 내용', '원인·비고', '조치결과', '비용(원)', '작성자', '작성자이메일', '작성일시', '사진(이전 기록)', '조치 전 사진', '조치 후 사진'],
  FIELDS: ['전기', '설비(급배수·냉난방)', '건축(벽·바닥·천장)', '창호·문', '소방', '가구·비품', '기타'],
  RESULTS: ['완료', '진행중', '이월'],
  FOLDER_NAME: '시설보수 사진',
  MAX_PHOTO_BYTES: 5 * 1024 * 1024
};

function repairSheet_() {
  const sheet = meetingTab_(REPAIR.SHEET_NAME, REPAIR.HEADERS);
  // 조치 전·후 칸이 생기기 전에 만든 시트면 머리글을 새로 채워 넣음
  if (String(sheet.getRange(1, REPAIR.HEADERS.length).getValue()) !== REPAIR.HEADERS[REPAIR.HEADERS.length - 1]) {
    sheet.getRange(1, 1, 1, REPAIR.HEADERS.length).setValues([REPAIR.HEADERS]).setFontWeight('bold');
  }
  return sheet;
}

function splitPhotos_(text) {
  return String(text || '').split('\n').filter(Boolean);
}

function repairFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('REPAIR_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* 폴더가 없으면 새로 만듦 */ }
  }
  const folder = DriveApp.createFolder(REPAIR.FOLDER_NAME);
  folder.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
  props.setProperty('REPAIR_FOLDER_ID', folder.getId());
  return folder;
}

function repairRows_() {
  const values = repairSheet_().getDataRange().getValues();
  return values.slice(1).map((v, i) => ({
    row: i + 2,
    no: Number(v[0]) || 0,
    date: v[1] instanceof Date ? fmt_(v[1], 'yyyy-MM-dd') : String(v[1] || ''),
    field: String(v[2] || ''),
    place: String(v[3] || ''),
    content: String(v[4] || ''),
    cause: String(v[5] || ''),
    result: String(v[6] || ''),
    cost: String(v[7] || ''),
    name: String(v[8] || ''),
    email: String(v[9] || '').toLowerCase(),
    legacy: splitPhotos_(v[11]),
    before: splitPhotos_(v[12]),
    after: splitPhotos_(v[13])
  })).filter(r => r.no);
}

// 휴대폰 입력 페이지에 필요한 목록 (분야, 조치결과)
function repairConfig_() {
  return { fields: REPAIR.FIELDS, results: REPAIR.RESULTS };
}

// 드라이브 이름에 쓸 수 없는 글자를 빼고 길이를 줄임
function repairSafeName_(text) {
  return String(text || '').replace(/[\\\/:*?"<>|#%{}~&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
}

// 보수 한 건의 사진 폴더: '시설보수 사진' 안에 '날짜_분야_위치' (예: 2026-10-24_전기_1층 화장실)
// 같은 이름의 폴더가 있으면 그 안에 이어서 넣음
function repairRecordFolder_(date, field, place) {
  const root = repairFolder_();
  const name = [date, repairSafeName_(field), repairSafeName_(place) || '위치없음'].join('_');
  const found = root.getFoldersByName(name);
  return found.hasNext() ? found.next() : root.createFolder(name);
}

// 사진 파일 이름: '날짜_분야_조치전_01.jpg' (조치 후는 '조치후'). 같은 이름이 있으면 번호를 다음으로 올림
function repairPhotoName_(folder, date, field, section) {
  const base = [date, repairSafeName_(field), section === 'after' ? '조치후' : '조치전'].join('_');
  let max = 0;
  const files = folder.getFiles();
  while (files.hasNext()) {
    const fileName = files.next().getName();
    if (fileName.indexOf(base + '_') !== 0 || fileName.slice(-4) !== '.jpg') continue;
    const n = parseInt(fileName.slice(base.length + 1, -4), 10);
    if (!isNaN(n)) max = Math.max(max, n);
  }
  return base + '_' + String(max + 1).padStart(2, '0') + '.jpg';
}

// 사진 한 장 저장. 휴대폰에서 줄인 사진을 한 장씩 올림. info = { section: 'before'|'after', date, field, place }
// 폴더·파일 이름은 여기서 정함. 저장된 사진 링크를 돌려줌
function uploadRepairPhoto(mime, data, info) {
  requireUser_();
  info = info || {};
  mime = String(mime || '');
  if (mime.indexOf('image/') !== 0) throw new Error('사진 파일만 올릴 수 있습니다.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(info.date || ''))) throw new Error('보수일자를 확인해 주세요.');
  if (REPAIR.FIELDS.indexOf(info.field) === -1) throw new Error('분야를 골라 주세요.');
  const bytes = Utilities.base64Decode(data);
  if (bytes.length > REPAIR.MAX_PHOTO_BYTES) throw new Error('사진이 너무 큽니다. 다시 찍어 주세요.');
  const folder = repairRecordFolder_(info.date, info.field, info.place);
  const name = repairPhotoName_(folder, info.date, info.field, info.section);
  const file = folder.createFile(Utilities.newBlob(bytes, mime, name));
  file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

// 사진 링크 목록 정리: 빈 값·중복 제외, 최대 30장
function cleanPhotoList_(list) {
  return (Array.isArray(list) ? list : []).map(u => String(u || '').trim())
    .filter((u, i, arr) => u && arr.indexOf(u) === i).slice(0, 30);
}

// 보수 기록 1건 저장. 번호는 자동으로 이어 붙임. entry.no 가 있으면 본인 기록을 고침
// (사진은 화면에 남긴 기존 사진 + 새로 올린 사진 전체 목록으로 받아 그대로 씀)
function saveRepair(entry) {
  const email = requireUser_();
  const date = String(entry.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('보수일자를 확인해 주세요.');
  if (REPAIR.FIELDS.indexOf(entry.field) === -1) throw new Error('분야를 골라 주세요.');
  if (!String(entry.content || '').trim()) throw new Error('보수 내용을 적어 주세요.');
  const name = staffName_(email);
  const result = REPAIR.RESULTS.indexOf(entry.result) === -1 ? '완료' : entry.result;
  const before = cleanPhotoList_(entry.beforePhotos).join('\n');
  const after = cleanPhotoList_(entry.afterPhotos).join('\n');
  return withLock_(() => {
    const sheet = repairSheet_();
    if (entry.no) {
      const hit = repairRows_().filter(r => r.no === Number(entry.no))[0];
      if (!hit) throw new Error('해당 기록을 찾을 수 없습니다.');
      if (hit.email !== email) throw new Error('본인이 쓴 기록만 고칠 수 있습니다.');
      sheet.getRange(hit.row, 2, 1, 7).setNumberFormat('@').setValues([[
        date, entry.field, String(entry.place || '').trim(), String(entry.content).trim(),
        String(entry.cause || '').trim(), result, String(Number(entry.cost) || 0)
      ]]);
      sheet.getRange(hit.row, 13, 1, 2).setNumberFormat('@').setValues([[before, after]]);
      log_('시설보수 수정', date + ' ' + entry.field + ' ' + hit.no + '번');
      return hit.no;
    }
    const no = repairRows_().reduce((max, r) => Math.max(max, r.no), 0) + 1;
    writeMeetingRow_(sheet, 0, [
      no, date, entry.field, String(entry.place || '').trim(), String(entry.content).trim(),
      String(entry.cause || '').trim(), result, String(Number(entry.cost) || 0),
      name, email, fmt_(new Date(), 'yyyy-MM-dd HH:mm'), '', before, after
    ]);
    log_('시설보수 등록', date + ' ' + entry.field + ' ' + no + '번');
    return no;
  });
}

// 해당 연도의 보수 기록 (최신 보수일 순). mine 은 본인이 쓴 기록 여부
function getRepairList(year) {
  const email = requireUser_();
  return repairRows_()
    .filter(r => r.date.indexOf(String(year)) === 0)
    .sort((a, b) => (b.date.localeCompare(a.date)) || (b.no - a.no))
    .map(r => ({
      no: r.no, date: r.date, field: r.field, place: r.place, content: r.content,
      cause: r.cause, result: r.result, cost: r.cost, name: r.name,
      before: r.before, after: r.after,
      // 세부 창에서 한꺼번에 넘겨 보도록 조치 전 → 조치 후 → 이전 기록 순서로 모은 목록
      photos: r.before.concat(r.after, r.legacy),
      mine: r.email === email
    }));
}

// 본인이 쓴 기록만 지울 수 있음 (사진 파일은 드라이브에 그대로 남음)
function deleteRepair(no) {
  const email = requireUser_();
  return withLock_(() => {
    const hit = repairRows_().filter(r => r.no === Number(no))[0];
    if (!hit) throw new Error('해당 기록을 찾을 수 없습니다.');
    if (hit.email !== email) throw new Error('본인이 쓴 기록만 지울 수 있습니다.');
    repairSheet_().deleteRow(hit.row);
    log_('시설보수 삭제', hit.date + ' ' + hit.field + ' ' + hit.no + '번');
    return true;
  });
}

// 파일이 시설보수 사진 폴더 안에 있는지 확인 (바로 아래, 또는 보수 건별 폴더 한 단계 안)
function isInRepairFolder_(file, rootId) {
  const parents = file.getParents();
  while (parents.hasNext()) {
    const p = parents.next();
    if (p.getId() === rootId) return true;
    const grand = p.getParents();
    while (grand.hasNext()) { if (grand.next().getId() === rootId) return true; }
  }
  return false;
}

// 보수 사진을 화면에 보여줄 이미지 데이터로 돌려줌
// 대시보드 화면은 구글의 별도 주소 안에서 열려 drive.google.com 미리보기 주소가 로그인 문제로 막히므로 서버에서 읽어 보냄
// thumb=true 면 작은 미리보기(드라이브 썸네일), 아니면 원본(입력할 때 이미 1600px로 줄여 둔 사진)
function getRepairPhotoData(url, thumb) {
  requireUser_();
  const m = String(url || '').match(/\/d\/([\w-]+)/) || String(url || '').match(/[?&]id=([\w-]+)/);
  if (!m) throw new Error('사진 주소를 확인할 수 없습니다.');
  const file = DriveApp.getFileById(m[1]);
  // 시설보수 사진 폴더의 파일만 보여줌 (다른 드라이브 파일을 읽는 데 쓰이지 않도록)
  // 사진은 '시설보수 사진' 폴더 바로 아래(이전 기록)나 그 안의 '날짜_분야_위치' 폴더 안에 있음
  if (!isInRepairFolder_(file, repairFolder_().getId())) throw new Error('시설보수 사진이 아닙니다.');
  let blob = null;
  if (thumb) { try { blob = file.getThumbnail(); } catch (e) { blob = null; } }
  if (!blob) blob = file.getBlob();
  return 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

// 대시보드에서 쓸 링크: 휴대폰 입력 페이지, 시트
function getRepairInfo() {
  requireUser_();
  return {
    pageUrl: ScriptApp.getService().getUrl() + '?page=repair',
    sheetUrl: meetingSpreadsheet_().getUrl()
  };
}

// 상단 로고: Drive 파일을 서버에서 읽어 이미지 데이터로 돌려줌 (파일 공유 설정과 상관없이 대시보드 계정이 읽을 수 있으면 나옴)
const BRAND = {
  LOGO_FILE_ID: '1m_ltSywU1E038aSWEgoyBBsJ3qOPbnfm'
};

function getBrandLogo() {
  requireUser_();
  try {
    const blob = DriveApp.getFileById(BRAND.LOGO_FILE_ID).getBlob();
    return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  } catch (e) {
    Logger.log('로고를 읽지 못했습니다: ' + e.message);
    return '';
  }
}

// =====================================================================
// 업무포털 홈: 이번 달 현황 요약 + 바로가기 목록 ('바로가기' 탭에서 관리)
// =====================================================================

const PORTAL = {
  LINK_TAB: '바로가기',
  LINK_HEADERS: ['구분', '이름', '주소', '설명']
};

function portalLinkSheet_() {
  const sheet = meetingTab_(PORTAL.LINK_TAB, PORTAL.LINK_HEADERS);
  if (sheet.getLastRow() === 1) {
    // 처음 만들 때 기본 항목을 넣음. 주소가 비어 있는 항목은 홈에 나오지 않음
    sheet.getRange(2, 1, 5, 4).setValues([
      ['차량', '공유트럭 관리', TRUCK.APP_URL, '공유트럭 예약 승인·반려 관리 화면'],
      ['차량', '셔틀버스 승객 노선도', SHUTTLE.MAP_URL, '승객용 노선과 실시간 위치'],
      ['행정', '그룹웨어', 'http://gw.gjcw.or.kr', '복지관 그룹웨어'],
      ['행정', '근태 시스템', '', '주소를 입력하면 홈에 표시됩니다'],
      ['행정', '전자문서', '', '주소를 입력하면 홈에 표시됩니다']
    ]);
  }
  return sheet;
}

function getPortalLinks() {
  requireUser_();
  return portalLinkSheet_().getDataRange().getValues().slice(1)
    .map(v => ({
      group: String(v[0] || '').trim(),
      name: String(v[1] || '').trim(),
      url: String(v[2] || '').trim(),
      desc: String(v[3] || '').trim()
    }))
    .filter(l => l.name && /^https?:\/\//.test(l.url));
}

// 홈 요약: 이번 달 직원 월례회 작성 현황, 재단 입력 사업 수, 시설 보수 건수
function getHomeSummary() {
  requireUser_();
  const now = new Date();
  const month = fmt_(now, 'yyyy-MM');
  const year = fmt_(now, 'yyyy');

  const team = getStaffList().filter(s => s.team);
  const thisMonth = meetingRows_().filter(r => r.month === month);
  const wroteStaff = {};
  thisMonth.filter(r => r.kind === MEETING.STAFF).forEach(r => { wroteStaff[r.email] = true; });
  const businesses = {};
  thisMonth.filter(r => r.kind === MEETING.FOUNDATION).forEach(r => { businesses[r.biz] = true; });

  const repairs = repairRows_().filter(r => r.date.indexOf(year) === 0);
  const lastRepair = repairs.map(r => r.date).sort().pop() || '';

  return {
    today: fmt_(now, 'M월 d일'),
    month: month,
    teamTotal: team.length,
    staffWritten: team.filter(s => wroteStaff[s.email]).length,
    businesses: Object.keys(businesses).length,
    repairThisMonth: repairs.filter(r => r.date.indexOf(month) === 0).length,
    repairThisYear: repairs.length,
    lastRepair: lastRepair
  };
}

// 홈: 최근 6개월 시설보수 건수·비용, 이번 달 비용, 올해 '조치 전 사진만 있는' 기록 수
// (예전 방식으로 올린 기록은 조치 전·후 구분이 없어서 세지 않음)
function getRepairTrend() {
  requireUser_();
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) months.push(fmt_(new Date(now.getFullYear(), now.getMonth() - i, 1), 'yyyy-MM'));
  const rows = repairRows_();
  const toNumber = v => Number(String(v || '').replace(/[^0-9.-]/g, '')) || 0;
  const trend = months.map(m => {
    const hit = rows.filter(r => r.date.indexOf(m) === 0);
    return { month: m, count: hit.length, cost: hit.reduce((sum, r) => sum + toNumber(r.cost), 0) };
  });
  const year = fmt_(now, 'yyyy');
  const noAfter = rows.filter(r => r.date.indexOf(year) === 0 && r.before.length > 0 && r.after.length === 0).length;
  return { trend: trend, thisMonthCost: trend[trend.length - 1].cost, noAfter: noAfter };
}

// =====================================================================
// 제출 자료 센터: 월별 제출 현황 점검 + 시설보수 목록 엑셀용 시트
// (월례회 자료 엑셀은 exportMeetingMonth 를 그대로 사용)
// =====================================================================

// 제출 전 점검: 직원 월례회 작성 여부, 재단 사업 입력 수, 시설보수 건수
function getSubmissionStatus(month) {
  requireUser_();
  checkMonth_(month);
  const team = getStaffList().filter(s => s.team);
  const rows = meetingRows_().filter(r => r.month === month);
  const wroteStaff = {};
  rows.filter(r => r.kind === MEETING.STAFF).forEach(r => { wroteStaff[r.email] = true; });
  const businesses = {};
  rows.filter(r => r.kind === MEETING.FOUNDATION).forEach(r => { businesses[r.biz] = true; });
  const missing = team.filter(s => !wroteStaff[s.email]).map(s => s.name);
  return {
    teamTotal: team.length,
    wrote: team.length - missing.length,
    missing: missing,
    businesses: Object.keys(businesses).length,
    repairs: repairRows_().filter(r => r.date.indexOf(month) === 0).length
  };
}

// 해당 월의 시설보수 목록을 새 구글 시트로 만들어 링크를 돌려줌 (엑셀로 받기)
function exportRepairMonth(month) {
  requireUser_();
  checkMonth_(month);
  const rows = repairRows_()
    .filter(r => r.date.indexOf(month) === 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.no - b.no);
  const body = rows.map(r => [
    r.no, r.date, r.field, r.place, r.content, r.cause, r.result, r.cost, r.name,
    r.before.length, r.after.length, r.before.join('\n'), r.after.join('\n'), r.legacy.join('\n')
  ]);
  const ss = SpreadsheetApp.create('시설보수 ' + month + ' 자료');
  const sheet = ss.getSheets()[0];
  sheet.setName('시설보수');
  writeExportTable_(sheet, [['번호', '보수일자', '분야', '위치', '보수 내용', '원인·비고', '조치결과', '비용(원)', '작성자', '조치 전 사진 수', '조치 후 사진 수', '조치 전 사진 링크', '조치 후 사진 링크', '이전 기록 사진 링크']].concat(body));
  DriveApp.getFileById(ss.getId()).setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
  log_('시설보수 내보내기', month);
  return ss.getUrl();
}

// =====================================================================
// 사업 관리: 사업별 담당자와 이번 달 재단 특이사항 현황 (입력은 재단 월례회 탭에서)
// =====================================================================

// 담당 사업 등록(assignRows_)과 이번 달 재단 입력(meetingRows_)을 사업명 기준으로 합쳐서 돌려줌
function getBusinessBoard(month) {
  const me = requireUser_();
  checkMonth_(month);
  const nameOf = {};
  getStaffList().forEach(s => { nameOf[s.email] = s.name; });

  const boards = {};
  const boardOf = biz => {
    if (!boards[biz]) boards[biz] = { biz: biz, owners: [], entries: [] };
    return boards[biz];
  };
  assignRows_().forEach(r => {
    const owner = nameOf[r.email] || r.email;
    const board = boardOf(r.biz);
    if (board.owners.indexOf(owner) === -1) board.owners.push(owner);
  });
  meetingRows_().filter(r => r.month === month && r.kind === MEETING.FOUNDATION).forEach(r => {
    boardOf(r.biz).entries.push({
      item: r.item,
      text: r.text,
      name: nameOf[r.email] || r.name || r.email,
      mine: r.email === me
    });
  });
  return Object.keys(boards).map(k => boards[k]).sort((a, b) => a.biz.localeCompare(b.biz, 'ko'));
}

// =====================================================================
// 셔틀 지연 알림: 운행 중인데 위치가 10분 넘게 안 들어오거나, 기사 앱이 응답하지 않으면 메일 발송
// 5분마다 실행되는 시간 트리거(installShuttleAlertTrigger)로 동작. 대시보드를 열어 둘 필요 없음
// 알림 받을 주소: 프로젝트 설정 > 스크립트 속성 > SHUTTLE_ALERT_EMAILS (쉼표로 구분)
// =====================================================================

const SHUTTLE_ALERT = {
  STALE_MS: 3 * 60 * 1000,       // 위치 미수신 기준 (운행 중 빠르게 알리려고 3분)
  APP_STALE_MS: 90 * 1000,       // 기사 앱 응답 없음 기준
  REMIND_MS: 30 * 60 * 1000,     // 같은 문제는 이 간격마다 한 번씩만 다시 알림
  HOUR_FROM: 6,                  // 운행 시간대 (KST). 이 밖에는 알리지 않음
  HOUR_TO: 20,
  STATE_KEY: 'SHUTTLE_ALERT_STATE',
  EMAILS_KEY: 'SHUTTLE_ALERT_EMAILS'
};

// 일시적인 네트워크 오류는 몇 번 다시 시도하고, 끝내 실패하면 null을 돌려줌 (예외로 알림 전체가 멈추지 않도록)
function fetchFirebaseJson_(path) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = UrlFetchApp.fetch(SHUTTLE.FIREBASE_URL + '/' + path + '.json', { muteHttpExceptions: true });
      if (res.getResponseCode() === 200) return JSON.parse(res.getContentText() || 'null');
      Logger.log('[셔틀 알림] ' + path + ' 응답 코드 ' + res.getResponseCode() + ' (' + (i + 1) + '/3)');
    } catch (e) {
      Logger.log('[셔틀 알림] ' + path + ' 읽기 실패 (' + (i + 1) + '/3): ' + e);
    }
    Utilities.sleep(2000);
  }
  return null;
}

// 지금 운행 상황과 문제 목록. 지연 알림과 홈 화면이 같은 기준을 씀
function shuttleStatus_(now) {
  const problems = [];
  const runningList = [];

  const live = fetchFirebaseJson_('publicLiveStatus') || {};
  Object.keys(live).forEach(course => {
    Object.keys(live[course] || {}).forEach(round => {
      const pos = (live[course][round] || {}).busPosition || {};
      const operating = pos.isOperating === true || pos.isOperating === 'true';
      const updated = Number(pos.updatedAt) || 0;
      if (!operating || !updated) return;
      if (now - updated >= SHUTTLE_ALERT.STALE_MS) {
        problems.push({
          key: 'gps|' + course + '|' + round,
          text: course + ' ' + round + ' (' + (pos.busNumber || '차량 미상') + ') · 위치 미수신 ' + Math.round((now - updated) / 60000) + '분째'
        });
      } else if (now - updated < 45000) {
        runningList.push({ label: (pos.busNumber || '차량 미상') + ' · ' + course + ' ' + round });
      }
    });
  });

  // 기사 앱 상태 (읽기 권한이 막혀 있으면 이 부분만 건너뜀)
  const health = fetchFirebaseJson_('driverHealth') || {};
  Object.keys(health).forEach(vehicle => {
    const h = health[vehicle] || {};
    const updated = Number(h.updatedAt) || 0;
    if (h.active && updated && now - updated >= SHUTTLE_ALERT.APP_STALE_MS) {
      problems.push({
        key: 'app|' + vehicle,
        text: vehicle + ' · 기사 앱 응답 없음 ' + Math.round((now - updated) / 1000) + '초째'
      });
    }
  });

  return { running: runningList.length, runningList: runningList, problems: problems };
}

function checkShuttleAlerts() {
  const now = Date.now();
  const hour = Number(Utilities.formatDate(new Date(now), 'Asia/Seoul', 'H'));
  if (hour < SHUTTLE_ALERT.HOUR_FROM || hour >= SHUTTLE_ALERT.HOUR_TO) return;
  sendShuttleAlerts_(shuttleStatus_(Date.now()).problems, now);
}

// 홈 화면용 셔틀 요약: 정상 운행 대수와 확인이 필요한 문제 목록
function getShuttleSummary() {
  requireUser_();
  const now = Date.now();
  const status = shuttleStatus_(now);
  return {
    running: status.running,
    runningList: status.runningList.map(r => r.label),
    problems: status.problems.map(p => p.text),
    checkedAt: Utilities.formatDate(new Date(now), 'Asia/Seoul', 'HH:mm')
  };
}

// 같은 문제는 REMIND_MS 간격으로만 다시 알리고, 해결된 문제는 기록에서 지움 (해결 후 재발하면 바로 알림)
function sendShuttleAlerts_(problems, now) {
  const props = PropertiesService.getScriptProperties();
  // 기록 값이 깨져 있어도(예: 주소가 잘못 들어간 경우) 알림이 멈추지 않도록 빈 기록으로 다시 시작
  let state = {};
  try {
    const parsed = JSON.parse(props.getProperty(SHUTTLE_ALERT.STATE_KEY) || '{}');
    if (parsed && typeof parsed === 'object') state = parsed;
  } catch (e) {
    Logger.log('[셔틀 알림] 기록 값을 읽을 수 없어 초기화합니다: ' + e);
  }
  const current = {};
  problems.forEach(p => { current[p.key] = true; });
  Object.keys(state).forEach(key => { if (!current[key]) delete state[key]; });

  const fresh = problems.filter(p => !state[p.key] || now - state[p.key] >= SHUTTLE_ALERT.REMIND_MS);
  if (fresh.length) {
    const recipients = (props.getProperty(SHUTTLE_ALERT.EMAILS_KEY) || '').split(',').map(s => s.trim()).filter(Boolean);
    if (recipients.length) {
      MailApp.sendEmail(
        recipients.join(','),
        '[셔틀버스] 운행 확인 필요 (' + fresh.length + '건)',
        fresh.map(p => '· ' + p.text).join('\n') +
          '\n\n확인 시각: ' + Utilities.formatDate(new Date(now), 'Asia/Seoul', 'M/d HH:mm') +
          '\n통합 대시보드 > 셔틀버스 운행 현황에서 확인해 주세요.'
      );
    }
    fresh.forEach(p => { state[p.key] = now; });
  }
  props.setProperty(SHUTTLE_ALERT.STATE_KEY, JSON.stringify(state));
}

// 편집기에서 한 번 실행: 1분마다 checkShuttleAlerts 를 돌리는 트리거를 만듦 (이미 있으면 다시 만들어 중복 방지)
function installShuttleAlertTrigger() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'checkShuttleAlerts') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('checkShuttleAlerts').timeBased().everyMinutes(1).create();
  Logger.log('셔틀 지연 알림 트리거를 설정했습니다. (1분마다 확인, 운행 시간대에만 발송)');
}

// 셔틀 화면에 보여 줄 알림 설정 상태: 알림 주소가 있는지, 트리거가 설치되어 있는지
function getShuttleAlertSetup() {
  requireUser_();
  const recipients = (PropertiesService.getScriptProperties().getProperty(SHUTTLE_ALERT.EMAILS_KEY) || '')
    .split(',').map(s => s.trim()).filter(Boolean);
  const triggerOn = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'checkShuttleAlerts');
  return { recipients: recipients.length, triggerOn: triggerOn };
}

// 편집기에서 실행해 알림 받을 주소로 테스트 메일이 가는지 확인
function testShuttleAlertMail() {
  const recipients = (PropertiesService.getScriptProperties().getProperty(SHUTTLE_ALERT.EMAILS_KEY) || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!recipients.length) throw new Error('스크립트 속성 SHUTTLE_ALERT_EMAILS 에 알림 받을 주소를 먼저 입력해 주세요.');
  MailApp.sendEmail(recipients.join(','), '[셔틀버스] 알림 테스트', '이 메일이 도착하면 지연 알림 설정이 정상입니다.');
  Logger.log('테스트 메일을 보냈습니다: ' + recipients.join(', '));
}

// 편집기에서 직접 실행해 캘린더 권한 승인과 읽기 여부를 확인하는 용도 (오류를 숨기지 않음)
function checkCalendarAccess() {
  let cal = CalendarApp.getCalendarById(ROOM.CALENDAR_ID);
  if (!cal) cal = CalendarApp.subscribeToCalendar(ROOM.CALENDAR_ID, { hidden: false });
  const now = new Date();
  const events = cal.getEventsForDay(now);
  Logger.log(cal.getName() + ' 캘린더 읽기 성공 - 오늘 일정 ' + events.length + '건');
}

// 홈 화면용: 오늘 대관일정 전체와 가장 최근 언론보도 한 건
// 올해 '조치 후' 사진이 없는 시설보수 기록 목록 (홈 화면에서 바로 확인용, 최근 것부터)
function getRepairNoAfter() {
  requireUser_();
  const year = fmt_(new Date(), 'yyyy');
  return repairRows_()
    .filter(r => r.date.indexOf(year) === 0 && r.before.length > 0 && r.after.length === 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(r => ({ date: r.date, place: r.place, content: r.content, name: r.name }));
}

// 알림 띠 추가 항목: 배움터 접수 마감 3일 이내, 직원 월례회 미작성 인원
function getBandExtras() {
  requireUser_();
  const now = new Date();
  const learnDeadline = [];
  listLearnTerms_().forEach(t => {
    try {
      const info = learnSchedule_(learnInfo_(getLearnTerm_(t.id)));
      const end = learnParseInput_(info.endInput);
      const msLeft = end ? end.getTime() - now.getTime() : -1;
      if (info.phase === '접수 중' && msLeft > 0 && msLeft <= 3 * 86400000) {
        learnDeadline.push({ name: t.name, days: Math.max(1, Math.ceil(msLeft / 86400000)) });
      }
    } catch (e) {
      // 한 학기 설정이 잘못되어도 나머지 항목은 계속 확인
    }
  });
  let learnPromo = 0;
  listLearnTerms_().forEach(t => { try { learnPromo += learnPromoRecent_(getLearnTerm_(t.id)); } catch (e) {} });
  const home = getHomeSummary();
  return {
    learnDeadline: learnDeadline,
    learnPromo: learnPromo,
    staffUnwritten: Math.max(0, (home.teamTotal || 0) - (home.staffWritten || 0)),
    staffTotal: home.teamTotal || 0
  };
}

function getHomeExtras() {
  requireUser_();
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

  let rentals = [];
  let week = [];
  let rentalError = '';
  try {
    let cal = CalendarApp.getCalendarById(ROOM.CALENDAR_ID);
    if (!cal) {
      try { cal = CalendarApp.subscribeToCalendar(ROOM.CALENDAR_ID, { hidden: false }); } catch (e) {}
    }
    if (!cal) throw new Error('대관 캘린더를 내 캘린더 목록에 추가해 주세요.');
    rentals = cal.getEvents(dayStart, dayEnd)
      .map(e => ({
        title: e.getTitle(),
        allDay: e.isAllDayEvent(),
        start: e.isAllDayEvent() ? '' : fmt_(e.getStartTime(), 'HH:mm'),
        end: e.isAllDayEvent() ? '' : fmt_(e.getEndTime(), 'HH:mm'),
        startMs: e.getStartTime().getTime(),
        endMs: e.getEndTime().getTime()
      }))
      .sort((a, b) => a.startMs - b.startMs);
    // 이번 주(오늘부터 7일): 날짜별로 묶음
    // 오늘은 위 목록에 있으니, 내일부터 7일 동안의 일정을 보여 줌
    const weekStart = new Date(dayStart.getTime() + 86400000);
    const weekEnd = new Date(dayStart.getTime() + 8 * 86400000);
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    week = cal.getEvents(weekStart, weekEnd)
      .map(e => {
        const s = e.getStartTime();
        return {
          date: fmt_(s, 'M/d') + ' (' + dayNames[s.getDay()] + ')',
          title: e.getTitle(),
          allDay: e.isAllDayEvent(),
          time: e.isAllDayEvent() ? '' : fmt_(s, 'HH:mm') + ' ~ ' + fmt_(e.getEndTime(), 'HH:mm'),
          startMs: s.getTime()
        };
      })
      .sort((a, b) => a.startMs - b.startMs);
  } catch (e) {
    rentalError = e.message;
  }

  let press = null;
  let pressError = '';
  try {
    const data = getPressMonitor(false);
    const a = data.articles && data.articles[0];
    if (a) press = {
      title: a.title, source: a.source || '', published: a.published || a.date || '', link: a.link || '',
      summary: (a.summary || []).slice(0, 8), notes: (a.notes || []).slice(0, 3), fetchedAt: data.fetchedAt
    };
  } catch (e) {
    pressError = e.message;
  }

  return { today: fmt_(now, 'yyyy-MM-dd'), rentals: rentals, week: week, rentalError: rentalError, press: press, pressError: pressError };
}

// 실별로 지금 수업, 다음 수업, 화면에 나오는 이미지 종류를 각 실 사이니지와 같은 규칙으로 계산
function getRoomsStatus() {
  requireUser_();
  const now = new Date();
  const rooms = readRoomTable_('rooms');

  let events = [];
  let calendarError = '';
  try {
    // 공유받은 캘린더라도 내 캘린더 목록에 추가(구독)되어 있지 않으면 null 이 나와서, 없으면 한 번 구독
    let cal = CalendarApp.getCalendarById(ROOM.CALENDAR_ID);
    if (!cal) {
      try { cal = CalendarApp.subscribeToCalendar(ROOM.CALENDAR_ID, { hidden: false }); } catch (e) {}
    }
    if (!cal) throw new Error(ROOM.CALENDAR_ID + ' 캘린더를 내 캘린더 목록에 추가해 주세요.');
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    events = cal.getEvents(dayStart, dayEnd)
      .map(e => ({ title: e.getTitle(), start: e.getStartTime(), end: e.getEndTime() }))
      .sort((a, b) => a.start - b.start);
  } catch (e) {
    calendarError = '캘린더를 읽지 못했습니다: ' + e.message;
  }

  const shown = key => listFiles_(key).filter(f => !f.isVideo && (f.status === 'always' || f.status === 'active'));
  const full = shown('roomFull');
  const rotation = shown('roomRotation');
  const shared = shown('roomCommon').concat(shown('general'));
  const emergencyImages = shown('emergency').length;
  const ev = e => e ? { title: e.title, start: fmt_(e.start, 'HH:mm'), end: fmt_(e.end, 'HH:mm') } : null;

  const list = rooms.map(r => {
    const name = r.values[0];
    const mine = events.filter(e => e.title.indexOf('[' + name + ']') !== -1);
    const fullN = full.filter(f => isRoomFile_(f.name, name)).length;
    const rotN = rotation.concat(shared).filter(f => isRoomFile_(f.name, name)).length;
    const commonN = shared.filter(f => !isRoomFile_(f.name, name)).length;
    return {
      name: name,
      type: r.values[1] || ROOM.TYPES[0],
      message: r.values[2],
      current: ev(mine.find(e => now >= e.start && now <= e.end)),
      next: ev(mine.find(e => e.start > now)),
      images: fullN ? { mode: 'full', count: fullN } : rotN ? { mode: 'rotation', count: rotN } : { mode: 'common', count: commonN },
      url: ROOM.DISPLAY_URL + '?room=' + encodeURIComponent(name)
    };
  });

  return {
    checkedAt: fmt_(now, 'yyyy-MM-dd HH:mm'),
    notice: readRoomNotice_(),
    emergencyImages: emergencyImages,
    calendarError: calendarError,
    rooms: list
  };
}

// =====================================================================
// 전광판 관리: 1층 현관 / 3층 대강당 LED 전광판 (NovaStar Taurus T30, ViPlex '웹 페이지' 위젯)
// 콘텐츠는 '전광판 관리' 시트(콘텐츠 탭)와 '전광판 이미지' 드라이브 폴더에 저장
// 전광판은 GitHub의 표시 페이지(LED.PAGE_URL)를 열고, 그 페이지가 '전광판 API' 프로젝트에서 목록을 받아 감
// 화면 해상도·플레이어 IP·접속 키는 시트의 '화면' 탭에 있음
// =====================================================================

const LED = {
  FILE_NAME: '전광판 관리',
  SCREEN_TAB: '화면',
  SCREEN_HEADERS: ['화면코드', '이름', '가로', '세로', '플레이어IP', '키'],
  DEFAULT_SCREENS: [
    ['lobby', '1층 현관', 1152, 160, '10.10.10.12'],
    ['hall', '3층 대강당', 2304, 256, '10.10.10.11']
  ],
  ITEM_TAB: '콘텐츠',
  ITEM_HEADERS: ['ID', '종류', '제목', '대상', '순서', '사용', '시작', '종료', '표시초', '문구', '글자색', '배경색', '글자크기', '효과', '맞춤', '원본파일', '화면파일', '원본크기', '등록자', '수정일시', '로고', '그라데이션', '그라데이션 색', '문구 띠'],
  TYPES: ['이미지', '문구'],
  EFFECTS: ['고정', '흐름', '깜빡임', '확대·축소', '글자 타자', '무지개'],
  GRADS: ['없음', '가로', '세로', '대각선'],
  FITS: ['맞춤', '채움', '늘림'],
  FOLDER_NAME: '전광판 이미지',
  // GitHub에 올린 표시 페이지 주소 (전광판에 등록할 주소의 앞부분)
  PAGE_URL: 'https://ds5ezp.github.io/gjcw-sign/',
  // '전광판 API' 프로젝트의 웹 앱 주소 (연결 확인 버튼에서 사용). 배포 후 입력
  API_URL: 'https://script.google.com/macros/s/AKfycbxX7Oxvmz2owgDoTmdVsrLBOHo3NTB7AE-x-gOsDGL20J-wg8mK9lsqBIH8_5eXZbxP/exec'
};

function ledSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  let ss = null;
  const id = props.getProperty('LED_SHEET_ID');
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(LED.FILE_NAME);
    ss.getSheets()[0].setName(LED.ITEM_TAB);
    props.setProperty('LED_SHEET_ID', ss.getId());
  }
  return ss;
}

function ledTab_(name, headers) {
  const ss = ledSpreadsheet_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function newLedKey_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 20);
}

// 화면 탭이 비어 있으면 현관·대강당을 넣고 화면마다 접속 키를 만듦
function ledScreenSheet_() {
  const sheet = ledTab_(LED.SCREEN_TAB, LED.SCREEN_HEADERS);
  if (sheet.getLastRow() === 1) {
    const rows = LED.DEFAULT_SCREENS.map(s => s.concat([newLedKey_()]));
    sheet.getRange(2, 1, rows.length, LED.SCREEN_HEADERS.length).setNumberFormat('@').setValues(rows);
  }
  return sheet;
}

function ledItemSheet_() {
  const sheet = ledTab_(LED.ITEM_TAB, LED.ITEM_HEADERS);
  // 예전에 만든 콘텐츠 시트에 새 머리글(로고 등)이 없으면 오른쪽에 채움
  const cur = sheet.getLastColumn();
  if (cur < LED.ITEM_HEADERS.length) {
    sheet.getRange(1, cur + 1, 1, LED.ITEM_HEADERS.length - cur).setValues([LED.ITEM_HEADERS.slice(cur)]).setFontWeight('bold');
  }
  return sheet;
}

function ledScreens_() {
  return ledScreenSheet_().getDataRange().getValues().slice(1).map((v, i) => ({
    row: i + 2,
    code: String(v[0] || '').trim(),
    name: String(v[1] || '').trim(),
    w: Number(v[2]) || 0,
    h: Number(v[3]) || 0,
    ip: String(v[4] || '').trim(),
    key: String(v[5] || '').trim()
  })).filter(s => s.code && s.w && s.h);
}

function ledFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('LED_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* 폴더가 없으면 새로 만듦 */ }
  }
  const folder = DriveApp.createFolder(LED.FOLDER_NAME);
  props.setProperty('LED_FOLDER_ID', folder.getId());
  return folder;
}

// 시트 칸 값을 'yyyy-MM-dd HH:mm' 로 (시트에서 직접 고쳐 날짜 형식이 된 경우도 처리)
function ledTime_(value) {
  if (value instanceof Date) return fmt_(value, 'yyyy-MM-dd HH:mm');
  return String(value || '').trim();
}

// '화면파일' 칸: lobby:파일ID,hall:파일ID
function parseLedFiles_(text) {
  const files = {};
  String(text || '').split(',').forEach(part => {
    const i = part.indexOf(':');
    if (i > 0) files[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  });
  return files;
}

function ledItems_() {
  return ledItemSheet_().getDataRange().getValues().slice(1).map((v, i) => ({
    row: i + 2,
    id: String(v[0] || '').trim(),
    type: String(v[1] || '').trim(),
    title: String(v[2] || ''),
    targets: String(v[3] || '').split(',').map(s => s.trim()).filter(Boolean),
    order: Number(v[4]) || 0,
    enabled: String(v[5] || '').trim().toUpperCase() !== 'N',
    start: ledTime_(v[6]),
    end: ledTime_(v[7]),
    seconds: Number(v[8]) || 10,
    text: String(v[9] || ''),
    color: String(v[10] || '#ffffff'),
    bg: String(v[11] || '#000000'),
    size: Number(v[12]) || 60,
    effect: String(v[13] || '고정'),
    fit: String(v[14] || '맞춤'),
    original: String(v[15] || '').trim(),
    files: parseLedFiles_(v[16]),
    originalSize: String(v[17] || ''),
    author: String(v[18] || ''),
    updatedAt: ledTime_(v[19]),
    logos: parseLedLogos_(v[20]),
    grad: LED.GRADS.indexOf(String(v[21] || '').trim()) === -1 ? '없음' : String(v[21]).trim(),
    grad2: String(v[22] || '').trim(),
    band: String(v[23] || '').trim().toUpperCase() === 'Y'
  })).filter(r => r.id).sort((a, b) => a.order - b.order || a.row - b.row);
}

function ledItemValues_(it) {
  return [
    it.id, it.type, it.title, it.targets.join(','), String(it.order), it.enabled ? 'Y' : 'N', it.start, it.end,
    String(it.seconds), it.text, it.color, it.bg, String(it.size), it.effect, it.fit, it.original,
    Object.keys(it.files).map(k => k + ':' + it.files[k]).join(','), it.originalSize, it.author, it.updatedAt,
    JSON.stringify(it.logos || []), it.grad || '없음', it.grad2 || '', it.band ? 'Y' : 'N'
  ];
}

// 로고 목록: 항목마다 최대 2개. 위치·크기·투명도는 화면 비율 %로 저장 (해상도가 달라도 같은 자리)
function clampNum_(v, lo, hi, dflt) {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || isNaN(n)) return dflt;
  return Math.min(hi, Math.max(lo, Math.round(n)));
}

function sanitizeLedLogos_(list) {
  return (Array.isArray(list) ? list : []).slice(0, 2).map(l => ({
    file: String((l && l.file) || '').trim(),
    x: clampNum_(l && l.x, 0, 100, 0),
    y: clampNum_(l && l.y, 0, 100, 0),
    size: clampNum_(l && l.size, 5, 100, 20),
    role: l && l.role === '배경' ? '배경' : '위',
    opacity: clampNum_(l && l.opacity, 0, 100, 100)
  })).filter(l => l.file);
}

function parseLedLogos_(text) {
  try {
    return sanitizeLedLogos_(JSON.parse(String(text || '[]')));
  } catch (e) {
    return [];
  }
}

function ledPageUrl_(screen) {
  return LED.PAGE_URL + '?screen=' + encodeURIComponent(screen.code) + '&key=' + encodeURIComponent(screen.key);
}

// 관리 화면에 필요한 전체 자료
function getLedData() {
  requireUser_();
  const ss = ledSpreadsheet_();
  const screens = ledScreens_().map(s => ({
    code: s.code, name: s.name, w: s.w, h: s.h, ip: s.ip, key: s.key, url: ledPageUrl_(s)
  }));
  return {
    screens: screens,
    items: ledItems_().map(r => {
      const copy = Object.assign({}, r);
      delete copy.row;
      return copy;
    }),
    sheetId: ss.getId(),
    sheetUrl: ss.getUrl(),
    folderUrl: ledFolder_().getUrl(),
    apiReady: !!LED.API_URL,
    now: fmt_(new Date(), 'yyyy-MM-dd HH:mm')
  };
}

// 이미지 한 장 저장 (원본, 또는 화면 해상도에 맞춘 사진). 저장된 파일 ID를 돌려줌
function uploadLedImage(name, mime, data) {
  requireUser_();
  mime = String(mime || '');
  if (mime.indexOf('image/') !== 0) throw new Error('이미지 파일만 올릴 수 있습니다.');
  const bytes = Utilities.base64Decode(data);
  if (bytes.length > MAX_UPLOAD_BYTES) throw new Error('이미지가 너무 큽니다. (20MB 이하)');
  return ledFolder_().createFile(Utilities.newBlob(bytes, mime, String(name || 'image'))).getId();
}

function isLedFile_(file) {
  const folderId = ledFolder_().getId();
  const parents = file.getParents();
  while (parents.hasNext()) { if (parents.next().getId() === folderId) return true; }
  return false;
}

// 미리보기용 이미지 데이터 (전광판 이미지 폴더의 파일만)
function getLedImage(fileId) {
  requireUser_();
  const file = DriveApp.getFileById(String(fileId || ''));
  if (!isLedFile_(file)) throw new Error('전광판 이미지가 아닙니다.');
  const blob = file.getBlob();
  return 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

// 더 이상 쓰지 않는 이미지는 드라이브 휴지통으로 (30일 안에 되살릴 수 있음)
function trashLedFiles_(ids) {
  ids.filter(Boolean).forEach(id => {
    try {
      const file = DriveApp.getFileById(id);
      if (isLedFile_(file)) file.setTrashed(true);
    } catch (e) {
      Logger.log('전광판 이미지 정리 실패 (' + id + '): ' + e.message);
    }
  });
}

function checkLedTime_(value, label) {
  const s = String(value || '').trim();
  if (s && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s)) throw new Error(label + ' 일시를 확인해 주세요.');
  return s;
}

function checkLedColor_(value, fallback) {
  const s = String(value || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
}

// 콘텐츠 저장 (id 가 없으면 새로 등록, 맨 뒤 순서). 이미지 파일은 uploadLedImage 로 먼저 올린 뒤 ID만 넘김
function saveLedItem(input) {
  const email = requireUser_();
  const screens = ledScreens_();
  const codes = screens.map(s => s.code);
  const type = LED.TYPES.indexOf(input.type) === -1 ? '' : input.type;
  if (!type) throw new Error('종류를 골라 주세요.');
  const targets = (input.targets || []).filter(t => codes.indexOf(t) !== -1);
  if (!targets.length) throw new Error('표시할 화면을 하나 이상 골라 주세요.');
  const start = checkLedTime_(input.start, '시작');
  const end = checkLedTime_(input.end, '종료');
  if (start && end && end <= start) throw new Error('종료 일시가 시작 일시보다 뒤여야 합니다.');
  const seconds = Math.round(Number(input.seconds));
  if (!(seconds >= 1 && seconds <= 3600)) throw new Error('표시 시간은 1~3600초로 입력해 주세요.');
  const text = String(input.text || '').trim();
  if (type === '문구' && !text) throw new Error('문구를 입력해 주세요.');
  const files = {};
  if (type === '이미지') {
    targets.forEach(t => {
      const id = String((input.files || {})[t] || '').trim();
      if (!id) throw new Error('화면에 맞춘 이미지가 없습니다. 이미지를 다시 골라 주세요.');
      files[t] = id;
    });
    if (!input.original) throw new Error('이미지를 골라 주세요.');
  }

  return withLock_(() => {
    const sheet = ledItemSheet_();
    const items = ledItems_();
    const old = input.id ? items.filter(r => r.id === input.id)[0] : null;
    if (input.id && !old) throw new Error('해당 콘텐츠를 찾을 수 없습니다. 새로고침해 주세요.');
    const item = {
      id: old ? old.id : 'L' + fmt_(new Date(), 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10),
      type: type,
      title: String(input.title || '').trim(),
      targets: targets,
      order: old ? old.order : items.reduce((max, r) => Math.max(max, r.order), 0) + 1,
      enabled: input.enabled !== false,
      start: start,
      end: end,
      seconds: seconds,
      text: type === '문구' ? text : '',
      color: checkLedColor_(input.color, '#ffffff'),
      bg: checkLedColor_(input.bg, '#000000'),
      size: Math.min(100, Math.max(10, Math.round(Number(input.size) || 60))),
      effect: LED.EFFECTS.indexOf(input.effect) === -1 ? '고정' : input.effect,
      fit: LED.FITS.indexOf(input.fit) === -1 ? '맞춤' : input.fit,
      original: type === '이미지' ? String(input.original) : '',
      files: files,
      originalSize: type === '이미지' ? String(input.originalSize || '') : '',
      logos: sanitizeLedLogos_(input.logos),
      grad: type === '문구' && LED.GRADS.indexOf(input.grad) !== -1 ? input.grad : '없음',
      grad2: type === '문구' && /^#[0-9a-fA-F]{6}$/.test(String(input.grad2 || '')) ? String(input.grad2).toLowerCase() : '',
      band: type === '문구' && !!input.band,
      author: old ? old.author : staffName_(email),
      updatedAt: fmt_(new Date(), 'yyyy-MM-dd HH:mm')
    };
    const row = old ? old.row : sheet.getLastRow() + 1;
    sheet.getRange(row, 1, 1, LED.ITEM_HEADERS.length).setNumberFormat('@').setValues([ledItemValues_(item)]);
    if (old) {
      // 바뀐 이미지의 예전 파일 정리
      const keep = [item.original].concat(Object.keys(files).map(k => files[k])).concat(item.logos.map(l => l.file));
      trashLedFiles_([old.original].concat(Object.keys(old.files).map(k => old.files[k])).concat((old.logos || []).map(l => l.file)).filter(id => keep.indexOf(id) === -1));
    }
    log_(old ? '전광판 수정' : '전광판 등록', item.type + ' ' + (item.title || item.text.slice(0, 20)) + ' → ' + targets.join(','));
    return item.id;
  });
}

// 순서 저장: 화면에 보이는 순서대로 ID 목록을 받아 1부터 다시 매김
function setLedOrder(ids) {
  requireUser_();
  return withLock_(() => {
    const sheet = ledItemSheet_();
    const items = ledItems_();
    const pos = {};
    (ids || []).forEach((id, i) => { pos[id] = i + 1; });
    let next = (ids || []).length;
    items.forEach(r => {
      const order = pos[r.id] || ++next;
      if (order !== r.order) sheet.getRange(r.row, 5).setNumberFormat('@').setValue(String(order));
    });
    log_('전광판 순서 변경', (ids || []).length + '개');
    return true;
  });
}

function setLedEnabled(id, enabled) {
  requireUser_();
  const hit = ledItems_().filter(r => r.id === id)[0];
  if (!hit) throw new Error('해당 콘텐츠를 찾을 수 없습니다. 새로고침해 주세요.');
  ledItemSheet_().getRange(hit.row, 6).setValue(enabled ? 'Y' : 'N');
  log_('전광판 ' + (enabled ? '사용' : '중지'), hit.type + ' ' + (hit.title || hit.text.slice(0, 20)));
  return true;
}

function deleteLedItem(id) {
  requireUser_();
  return withLock_(() => {
    const hit = ledItems_().filter(r => r.id === id)[0];
    if (!hit) throw new Error('해당 콘텐츠를 찾을 수 없습니다. 새로고침해 주세요.');
    ledItemSheet_().deleteRow(hit.row);
    trashLedFiles_([hit.original].concat(Object.keys(hit.files).map(k => hit.files[k])).concat((hit.logos || []).map(l => l.file)));
    log_('전광판 삭제', hit.type + ' ' + (hit.title || hit.text.slice(0, 20)));
    return true;
  });
}

// ---------- 자동 안내 (오늘 방문 기관, 접수 마감 D-day) · 긴급 안내 ----------

// 자동 항목 한 줄 저장 (같은 ID가 있으면 고치고, 없으면 추가)
function upsertLedAuto_(id, fields) {
  const sheet = ledItemSheet_();
  const hit = ledItems_().filter(r => r.id === id)[0];
  const item = Object.assign({
    id: id, type: '문구', title: '', targets: [], order: 40, enabled: true,
    start: '', end: '', seconds: 10, text: '', color: '#ffffff', bg: '#000000', size: 60,
    effect: '고정', fit: '맞춤', original: '', files: {}, originalSize: '', author: '자동',
    updatedAt: fmt_(new Date(), 'yyyy-MM-dd HH:mm'), logos: [], grad: '없음', grad2: '', band: false
  }, fields);
  // 사람이 붙인 그림(로고, 예: QR)은 동기화할 때 지우지 않고 그대로 둠
  if (hit && !('logos' in fields)) item.logos = hit.logos || [];
  const row = hit ? hit.row : sheet.getLastRow() + 1;
  sheet.getRange(row, 1, 1, LED.ITEM_HEADERS.length).setNumberFormat('@').setValues([ledItemValues_(item)]);
}

// 오늘 방문 기관 + 접수 마감 D-day 를 콘텐츠로 맞춤 (없는 날은 자동 항목을 끔)
function syncLedAuto_() {
  return withLock_(() => {
    const today = fmt_(new Date(), 'yyyy-MM-dd');
    const now = new Date();
    const screens = ledScreens_().map(s => s.code);
    // 배움터 접수 마감 안내는 1층 현관(lobby)에만 띄움 (3층 대강당 제외)
    const learnScreens = screens.filter(c => c === 'lobby');

    // 1) 오늘 방문 기관 (기관방문 목록에서 사용 Y 인 것)
    const names = [];
    readVisits_().forEach(v => {
      if (v.date === today && v.use === 'Y' && v.name && names.indexOf(v.name) === -1) names.push(v.name);
    });
    if (names.length) {
      upsertLedAuto_('AUTO_VISIT', {
        title: '(자동) 오늘 방문 기관', targets: screens, order: 30, enabled: true,
        start: today + ' 00:00', end: today + ' 23:59',
        text: '환영합니다\n' + names.join(' · '), bg: '#0b3d91', size: 45, seconds: 12
      });
    } else {
      upsertLedAuto_('AUTO_VISIT', { title: '(자동) 오늘 방문 기관', targets: screens, order: 30, enabled: false, text: '환영합니다' });
    }

    // 2) 배움터 접수 마감 D-day (접수 중이고 마감까지 7일 이내인 학기)
    listLearnTerms_().forEach(t => {
      const id = 'AUTO_LEARN_' + t.id;
      try {
        const info = learnSchedule_(learnInfo_(getLearnTerm_(t.id)));
        const end = learnParseInput_(info.endInput);
        const msLeft = end ? end.getTime() - now.getTime() : -1;
        if (info.phase === '접수 중' && msLeft > 0 && msLeft <= 7 * 86400000) {
          const days = Math.max(1, Math.ceil(msLeft / 86400000));
          upsertLedAuto_(id, {
            title: '(자동) ' + t.name + ' 접수 마감', targets: learnScreens, order: 40, enabled: true,
            start: fmt_(now, 'yyyy-MM-dd HH:mm'), end: fmt_(end, 'yyyy-MM-dd HH:mm'),
            text: t.name + ' 접수 마감 D-' + days + '\n' + fmt_(end, 'M월 d일 HH:mm') + '까지 접수합니다',
            bg: '#7c2d12', size: 45, seconds: 12
          });
        } else {
          upsertLedAuto_(id, { title: '(자동) ' + t.name + ' 접수 마감', targets: learnScreens, order: 40, enabled: false, text: t.name });
        }
      } catch (e) {
        // 한 학기 설정이 잘못되어도 나머지 자동 안내는 계속 만듦
        console.error('자동 안내 오류 (' + t.id + '): ' + e.message);
      }
    });
    log_('전광판 자동 안내 갱신', today);
    return true;
  });
}

// 관리 화면의 '지금 갱신' 버튼
function syncLedAuto() {
  requireUser_();
  return syncLedAuto_();
}

// 1시간마다 실행되는 트리거 (편집기에서 installLedAutoTrigger 를 한 번 실행하면 설정됨)
function runLedAutoSync() {
  try { syncLedAuto_(); } catch (e) { console.error('자동 안내 실패: ' + e.message); }
}

function installLedAutoTrigger() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'runLedAutoSync') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('runLedAutoSync').timeBased().everyHours(1).create();
  syncLedAuto_();
  return '1시간마다 자동 안내를 갱신하도록 설정했습니다.';
}

// 긴급 안내: 순서 0, 지정한 분 동안만 표시
function saveLedUrgent(input) {
  const email = requireUser_();
  const text = String(input.text || '').trim();
  if (!text) throw new Error('긴급 안내 문구를 입력해 주세요.');
  const minutes = Math.round(Number(input.minutes));
  if (!(minutes >= 1 && minutes <= 1440)) throw new Error('표시 시간은 1~1440분으로 입력해 주세요.');
  const codes = ledScreens_().map(s => s.code);
  const targets = (input.targets || []).filter(t => codes.indexOf(t) !== -1);
  if (!targets.length) throw new Error('표시할 화면을 하나 이상 골라 주세요.');
  return withLock_(() => {
    const now = new Date();
    const id = 'URGENT_' + Utilities.formatDate(now, 'GMT+9', 'yyyyMMddHHmmss');
    upsertLedAuto_(id, {
      title: '(긴급) ' + text.slice(0, 20), targets: targets, order: 0, enabled: true,
      start: fmt_(now, 'yyyy-MM-dd HH:mm'), end: fmt_(new Date(now.getTime() + minutes * 60000), 'yyyy-MM-dd HH:mm'),
      text: text, color: '#ffffff', bg: '#b91c1c', size: 55, seconds: 15, author: staffName_(email)
    });
    log_('전광판 긴급 안내', minutes + '분 ' + text.slice(0, 30));
    return id;
  });
}

// 접속 키를 새로 만듦. 예전 주소로 열린 전광판은 다음 확인 때 검은 화면이 되므로 ViPlex 주소도 바꿔야 함
function resetLedKey(code) {
  requireUser_();
  const hit = ledScreens_().filter(s => s.code === code)[0];
  if (!hit) throw new Error('해당 화면을 찾을 수 없습니다.');
  const key = newLedKey_();
  ledScreenSheet_().getRange(hit.row, 6).setNumberFormat('@').setValue(key);
  log_('전광판 키 변경', hit.name);
  return ledPageUrl_({ code: hit.code, key: key });
}

// 전광판 API 가 목록을 제대로 돌려주는지 확인 (전광판이 받는 것과 같은 요청)
function checkLedApi(code) {
  requireUser_();
  if (!LED.API_URL) throw new Error('Code.gs 위쪽 LED.API_URL 에 전광판 API 주소를 먼저 넣어 주세요.');
  const hit = ledScreens_().filter(s => s.code === code)[0];
  if (!hit) throw new Error('해당 화면을 찾을 수 없습니다.');
  const res = UrlFetchApp.fetch(LED.API_URL + '?fn=list&screen=' + encodeURIComponent(code) + '&key=' + encodeURIComponent(hit.key), { muteHttpExceptions: true });
  let body = null;
  try { body = JSON.parse(res.getContentText()); } catch (e) { body = null; }
  if (!body) return { ok: false, message: 'API 응답이 올바르지 않습니다. (HTTP ' + res.getResponseCode() + ') 배포 액세스가 \'모든 사용자\'인지 확인해 주세요.' };
  if (!body.ok) return { ok: false, message: 'API가 키를 거부했습니다. API 프로젝트의 SHEET_ID 가 이 시트와 같은지 확인해 주세요.' };
  // API 안에서 오류가 난 경우 (권한, 시트 ID 등). 전광판은 이때 보던 화면을 그대로 유지함
  if (body.error) return { ok: false, message: 'API 오류: ' + body.error + ' (API 프로젝트를 새 버전으로 다시 배포했는지 확인해 주세요)' };
  return { ok: true, message: '정상 · 지금 받을 수 있는 콘텐츠 ' + body.items.length + '개' };
}

// =====================================================================
// 냉난방 현황 (읽기 전용): 삼성 DMS2.5 / LG ACP5 실내기 상태와 오늘 스케줄
// 현황은 '냉난방 API' 프로젝트가 받아 '냉난방 현황' 시트에 넣고, 여기서는 그 시트를 읽기만 함
// 켜기·끄기는 각 관리 화면(HVAC.LINKS)에서 함
// =====================================================================

const HVAC = {
  FILE_NAME: '냉난방 현황',
  STATUS_TAB: '현황',
  SETTING_TAB: '설정',
  STALE_SEC: 180,   // 이 시간 넘게 새 값이 안 오면 '연결 끊김'
  LINKS: [
    { name: '삼성 에어컨 관리(DMS)', url: 'https://10.10.10.120/dms2/main/main.jsp' },
    { name: 'LG 에어컨 관리(ACP5)', url: 'https://10.10.10.145' }
  ]
};

function hvacSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  let ss = null;
  const id = props.getProperty('HVAC_SHEET_ID');
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(HVAC.FILE_NAME);
    ss.getSheets()[0].setName(HVAC.STATUS_TAB);
    props.setProperty('HVAC_SHEET_ID', ss.getId());
  }
  // 설정 탭: B1 = 냉난방 API 접속 키 (처음 한 번 만듦)
  let setting = ss.getSheetByName(HVAC.SETTING_TAB);
  if (!setting) {
    setting = ss.insertSheet(HVAC.SETTING_TAB);
    setting.getRange('A1:B1').setNumberFormat('@').setValues([['접속 키', newLedKey_()]]);
  }
  return ss;
}

function hvacKey_(ss) {
  return String(ss.getSheetByName(HVAC.SETTING_TAB).getRange('B1').getValue() || '').trim();
}

// 마지막으로 받은 현황 (현황 탭 2행: 받은 시각, 수집 시각, JSON 조각들)
function getHvacData() {
  requireUser_();
  const ss = hvacSpreadsheet_();
  const sheet = ss.getSheetByName(HVAC.STATUS_TAB);
  let snapshot = null;
  let receivedAt = '';
  if (sheet && sheet.getLastRow() >= 2) {
    const row = sheet.getRange(2, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
    receivedAt = row[0];
    try { snapshot = JSON.parse(row.slice(2).join('')); } catch (e) { snapshot = null; }
  }
  const ageSec = receivedAt ? Math.round((Date.now() - new Date(receivedAt + '+09:00').getTime()) / 1000) : null;
  return {
    receivedAt: receivedAt,
    ageSec: ageSec,
    stale: ageSec === null || ageSec > HVAC.STALE_SEC,
    staleSec: HVAC.STALE_SEC,
    collectedAt: snapshot ? snapshot.collectedAt : '',
    units: snapshot ? snapshot.units : [],
    schedules: snapshot ? snapshot.schedules : [],
    links: HVAC.LINKS
  };
}

// 연결 설정 탭: 냉난방 API 에 넣을 시트 ID, 보내는 쪽에 넣을 접속 키
function getHvacSetup() {
  requireUser_();
  const ss = hvacSpreadsheet_();
  return { sheetId: ss.getId(), sheetUrl: ss.getUrl(), key: hvacKey_(ss) };
}

// 접속 키를 새로 만듦. 보내는 쪽 설정도 새 키로 바꿔야 다시 받음
function resetHvacKey() {
  requireUser_();
  const ss = hvacSpreadsheet_();
  const key = newLedKey_();
  ss.getSheetByName(HVAC.SETTING_TAB).getRange('B1').setNumberFormat('@').setValue(key);
  log_('냉난방 키 변경', '');
  return key;
}

// =====================================================================
// 사이니지 셔틀 지도 설정 (대시보드 셔틀 탭의 스위치·표시 시작 시점)
// 운영설정 시트의 세 칸: '셔틀 지도 표시' (ON/OFF), '셔틀 표시 시작(분 전)' (5/10/15/20/30),
// '셔틀 표시 기준' (출발/도착)
// =====================================================================

const SHUTTLE_SIGNAGE_LABEL = '셔틀 지도 표시';
const SHUTTLE_LEAD_LABEL = '셔틀 표시 시작(분 전)';
const SHUTTLE_BASE_LABEL = '셔틀 표시 기준';

function readSettingValue_(label) {
  const row = readSettings_().rows.find(x => String(x.key).trim() === label);
  return row ? String(row.value).trim() : '';
}

function getShuttleSignageOn() {
  requireUser_();
  const lead = parseInt(readSettingValue_(SHUTTLE_LEAD_LABEL), 10);
  return {
    on: readSettingValue_(SHUTTLE_SIGNAGE_LABEL).toUpperCase() === 'ON',
    lead: isNaN(lead) ? 10 : Math.min(Math.max(lead, 0), 60),
    base: readSettingValue_(SHUTTLE_BASE_LABEL) === '도착' ? '도착' : '출발'
  };
}

// 운영설정 한 칸을 찾아 값을 바꾸고, 없으면 맨 아래에 한 줄 추가
function upsertSettingRow_(sheet, label, value, note) {
  const labels = sheet.getRange(1, 1, Math.max(sheet.getLastRow(), 1), 1).getDisplayValues();
  const idx = labels.findIndex(r => String(r[0]).trim() === label);
  if (idx === -1) {
    sheet.appendRow([label, value, note]);
  } else {
    sheet.getRange(idx + 1, 2).setNumberFormat('@').setValue(value);
  }
}

function saveShuttleSignage(on, lead, base) {
  requireUser_();
  return withLock_(() => {
    const sheet = lobbySheet_('운영설정');
    const minutes = Math.min(Math.max(parseInt(lead, 10) || 10, 0), 60);
    const baseLabel = base === '도착' ? '도착' : '출발';
    upsertSettingRow_(sheet, SHUTTLE_SIGNAGE_LABEL, on ? 'ON' : 'OFF', '셔틀 실시간 지도를 전관 사이니지 위쪽에 띄울지 (ON/OFF)');
    upsertSettingRow_(sheet, SHUTTLE_LEAD_LABEL, String(minutes), '기준 시각 몇 분 전부터 지도에 나올지 (5/10/15/20/30)');
    upsertSettingRow_(sheet, SHUTTLE_BASE_LABEL, baseLabel, '지도 표시 기준: 출발 (첫 출발 전부터) / 도착 (마지막 도착 전부터)');
    SpreadsheetApp.flush();
    log_('셔틀 지도 사이니지 표시', (on ? 'ON' : 'OFF') + ' / ' + baseLabel + ' ' + minutes + '분 전');
    return { on: !!on, lead: minutes, base: baseLabel };
  });
}


// =================================================================
// 8. 회의 안내 (회의 시간과 화면에 나오는 표출 기간을 따로 정함)
// =================================================================

const MEETING_HEADERS_ = ['회의명', '장소', '회의날짜', '회의시작', '회의종료', '표출시작날짜', '표출시작시간', '표출종료날짜', '표출종료시간', '사용'];

function meetingSheet_() {
  const ss = lobbySs_();
  let sheet = ss.getSheetByName('회의안내');
  if (!sheet) {
    sheet = ss.insertSheet('회의안내');
    sheet.getRange(1, 1, 1, MEETING_HEADERS_.length).setValues([MEETING_HEADERS_]);
  }
  return sheet;
}

function readMeetings_() {
  const sheet = meetingSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 1, lastRow - 1, 10).getDisplayValues()
    .map((r, i) => ({
      row: i + 2,
      raw: String(r[0]).trim(),
      name: String(r[0]).trim(),
      place: String(r[1]).trim(),
      date: normalizeDate_(r[2]),
      start: String(r[3]).trim().slice(0, 5),
      end: String(r[4]).trim().slice(0, 5),
      showStartDate: normalizeDate_(r[5]),
      showStartTime: String(r[6]).trim().slice(0, 5),
      showEndDate: normalizeDate_(r[7]),
      showEndTime: String(r[8]).trim().slice(0, 5),
      use: String(r[9] || 'Y').trim().toUpperCase() === 'N' ? 'N' : 'Y'
    }))
    .filter(m => m.raw !== '');
}

function getMeetingNotices() {
  requireUser_();
  return readMeetings_().sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start));
}

function saveMeetingNotice(m) {
  requireUser_();
  const name = String(m.name || '').trim().slice(0, 60);
  const place = String(m.place || '').trim().slice(0, 60);
  const date = String(m.date || '').trim();
  const start = String(m.start || '').trim();
  const end = String(m.end || '').trim();
  const showStartDate = String(m.showStartDate || '').trim();
  const showStartTime = String(m.showStartTime || '').trim();
  const showEndDate = String(m.showEndDate || '').trim();
  const showEndTime = String(m.showEndTime || '').trim();
  const use = m.use === 'N' ? 'N' : 'Y';
  if (!name) throw new Error('회의명을 적어 주세요.');
  if (!validDate_(date)) throw new Error('회의 날짜를 선택해 주세요.');
  if (!validTime_(start) || !validTime_(end) || toMinutes_(start) >= toMinutes_(end)) throw new Error('회의 시작과 종료 시간을 확인해 주세요.');
  if (!validDate_(showStartDate) || !validTime_(showStartTime) || !validDate_(showEndDate) || !validTime_(showEndTime)) {
    throw new Error('표출 시작과 종료 날짜·시간을 모두 선택해 주세요.');
  }
  const showStartStamp = showStartDate + ' ' + showStartTime;
  const showEndStamp = showEndDate + ' ' + showEndTime;
  if (showStartStamp >= showEndStamp) throw new Error('표출 종료는 표출 시작보다 늦어야 합니다.');

  return withLock_(() => {
    const sheet = meetingSheet_();
    let row;
    if (m.row) {
      row = Number(m.row);
      checkRow_(sheet, row, 1, m.raw);
    } else {
      row = sheet.getLastRow() + 1;
    }
    const values = [[name, place, date, start, end, showStartDate, showStartTime, showEndDate, showEndTime, use]];
    sheet.getRange(row, 1, 1, 10).setNumberFormat('@').setValues(values);
    log_(m.row ? '회의 안내 수정' : '회의 안내 추가', name + ' / 표출 ' + showStartStamp + '~' + showEndStamp + ' / ' + use);
    return getMeetingNotices();
  });
}

function deleteMeetingNotice(row, raw) {
  requireUser_();
  return withLock_(() => {
    const sheet = meetingSheet_();
    row = Number(row);
    checkRow_(sheet, row, 1, raw);
    const name = sheet.getRange(row, 1).getDisplayValue();
    sheet.deleteRow(row);
    log_('회의 안내 삭제', name);
    return getMeetingNotices();
  });
}

// =====================================================================
// 만족도 조사: 터치 사이니지 스티커 설문 (그렇다 / 아니다 칸에 스티커를 끌어다 붙임)
// 조사 화면은 별도 프로젝트 '만족도 조사 화면'(저장소 만족도조사-화면 폴더)이 '웹 앱 주소?s=키' 로 보여 줌.
// 여기서는 조사를 만들고 문구를 고치고, 결과를 보고 리셋합니다. 두 프로젝트가 같은 시트를 씀.
// =====================================================================

const SURVEY = {
  FILE_NAME: '만족도 조사 (업무포털)',
  LIST_TAB: '조사',
  LIST_HEADERS: ['키', '이름', '템플릿', '상태', '설정', '회차', '만든사람', '만든일시', '수정일시'],
  RESPONSE_TAB: '응답',
  RESPONSE_HEADERS: ['키', '회차', '칸', '스티커', 'x', 'y', '회전', '시각', '응답ID'],
  TEMPLATES: ['festival', 'thanks', 'custom'],
  STATUS: ['진행', '종료'],
  // 직접 꾸미기: 저장해 둔 디자인(내 템플릿)과 올린 그림
  DESIGN_TAB: '내 템플릿',
  DESIGN_HEADERS: ['이름', '디자인', '만든사람', '만든일시'],
  FOLDER_NAME: '만족도 조사 그림',
  BUILTIN_STICKERS: ['heart', 'pinkheart', 'star', 'smile', 'flower', 'thumb', 'clover', 'blueheart', 'snowflake', 'maple', 'sun', 'gift', 'balloon'],
  MAX_IMAGE_BYTES: 3 * 1024 * 1024,
  // 배경 프리셋·글씨체 이름은 조사 화면(만족도조사-화면/Survey.html)의 BG_PRESETS, FONT_OPTIONS 와 같아야 함
  BG_PRESETS: ['sunset', 'mint', 'sky', 'forest', 'spring', 'ocean', 'autumn', 'winter', 'night', 'party', 'gold', 'pastel', 'thanks', 'paper'],
  FONTS: ['default', 'do-hyeon', 'gowun-dodum', 'gowun-batang', 'song-myung', 'yeon-sung', 'nanum-pen', 'gamja', 'single-day']
};

// 배경 종류: 기본 무늬, 사진(업로드), 외부 주소, 프리셋(preset:이름)만 허용
function cleanBgPattern_(p) {
  p = String(p || '');
  if (['plain', 'dots', 'grid', 'stripes', 'image', 'url'].indexOf(p) !== -1) return p;
  if (p.indexOf('preset:') === 0 && SURVEY.BG_PRESETS.indexOf(p.slice(7)) !== -1) return p;
  return 'dots';
}

// 외부 배경 주소: https 만 허용. 따옴표·괄호 등은 막아서 화면의 CSS가 깨지지 않게 함
function cleanBgUrl_(u) {
  u = String(u || '').trim();
  return /^https:\/\/[^\s"'()<>\\]{8,500}$/.test(u) ? u : '';
}

// 파일 ID는 스크립트 속성(SURVEY_SHEET_ID)에 저장. 없거나 열 수 없으면 새로 만듦
function surveySpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  let ss = null;
  const id = props.getProperty('SURVEY_SHEET_ID');
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(SURVEY.FILE_NAME);
    ss.getSheets()[0].setName(SURVEY.LIST_TAB);
    props.setProperty('SURVEY_SHEET_ID', ss.getId());
  }
  return ss;
}

function surveyTab_(name, headers) {
  const ss = surveySpreadsheet_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function surveyListSheet_() {
  return surveyTab_(SURVEY.LIST_TAB, SURVEY.LIST_HEADERS);
}

function surveyResponseSheet_() {
  return surveyTab_(SURVEY.RESPONSE_TAB, SURVEY.RESPONSE_HEADERS);
}

function surveyTime_(value) {
  if (value instanceof Date) return fmt_(value, 'yyyy-MM-dd HH:mm');
  return String(value || '').trim();
}

// 조사 목록 (삭제한 조사는 빼고)
function surveys_() {
  return surveyListSheet_().getDataRange().getValues().slice(1).map((v, i) => {
    let config = {};
    try { config = JSON.parse(String(v[4] || '{}')); } catch (e) { config = {}; }
    return {
      row: i + 2,
      key: String(v[0] || '').trim(),
      name: String(v[1] || ''),
      template: String(v[2] || 'festival'),
      status: String(v[3] || '진행').trim(),
      config: config,
      round: Number(v[5]) || 1,
      author: String(v[6] || ''),
      createdAt: surveyTime_(v[7]),
      updatedAt: surveyTime_(v[8])
    };
  }).filter(s => s.key && s.status !== '삭제' && s.status !== '미리보기');
}

function findSurveyRow_(key) {
  const s = surveys_().find(x => x.key === String(key || ''));
  if (!s) throw new Error('조사를 찾을 수 없습니다. 새로고침 후 다시 시도해 주세요.');
  return s;
}

// 응답 행 전체 [{ row, key, round, zone, type, time }]
function surveyResponses_() {
  const sheet = surveyResponseSheet_();
  if (sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, SURVEY.RESPONSE_HEADERS.length).getValues().map((v, i) => ({
    row: i + 2,
    key: String(v[0] || '').trim(),
    round: Number(v[1]) || 1,
    zone: String(v[2] || ''),
    type: String(v[3] || ''),
    time: v[7] instanceof Date ? fmt_(v[7], 'yyyy-MM-dd HH:mm:ss') : String(v[7] || '')
  }));
}

function surveyDisplayUrl_() {
  return PropertiesService.getScriptProperties().getProperty('SURVEY_DISPLAY_URL') || '';
}

function surveyLink_(key, preview) {
  const base = surveyDisplayUrl_();
  if (!base) return '';
  return base + (base.indexOf('?') === -1 ? '?' : '&') + 's=' + encodeURIComponent(key) + (preview ? '&preview=1' : '');
}

// 관리 화면 전체 자료: 조사 목록 + 현재 회차 결과 수
function getSurveyData() {
  requireUser_();
  const ss = surveySpreadsheet_();
  surveyResponseSheet_();
  const counts = {};
  const list = surveys_();
  const roundOf = {};
  list.forEach(s => { roundOf[s.key] = s.round; counts[s.key] = { yes: 0, no: 0 }; });
  surveyResponses_().forEach(r => {
    if (counts[r.key] && r.round === roundOf[r.key] && (r.zone === 'yes' || r.zone === 'no')) counts[r.key][r.zone]++;
  });
  return {
    surveys: list.map(s => ({
      key: s.key, name: s.name, template: s.template, status: s.status, config: s.config, round: s.round,
      author: s.author, createdAt: s.createdAt, updatedAt: s.updatedAt,
      yes: counts[s.key].yes, no: counts[s.key].no,
      url: surveyLink_(s.key, false), previewUrl: surveyLink_(s.key, true)
    })).reverse(),
    designs: surveyDesigns_().map(t => ({ name: t.name, design: t.design, author: t.author, createdAt: t.createdAt })),
    displayUrl: surveyDisplayUrl_(),
    sheetId: ss.getId(),
    sheetUrl: ss.getUrl()
  };
}

// 화면 설정 값 정리 (글자 수 제한, 숫자 범위)
function cleanSurveyConfig_(c) {
  c = c || {};
  const str = (v, max) => String(v == null ? '' : v).replace(/\r/g, '').slice(0, max);
  const lines = (v) => String(v == null ? '' : v).replace(/\r/g, '').split('\n')
    .map(x => x.trim()).filter(Boolean).slice(0, 12).map(x => x.slice(0, 80));
  const num = (v, lo, hi, def) => { const n = Number(v); return isNaN(n) ? def : Math.min(hi, Math.max(lo, n)); };
  const musicUrl = str(c.musicUrl, 500).trim();
  return {
    subTitle: str(c.subTitle, 80),
    titleLead: str(c.titleLead, 20),
    titleMain: str(c.titleMain, 30),
    titleTail: str(c.titleTail, 40),
    question: str(c.question, 200),
    yesLabel: str(c.yesLabel, 12) || '그렇다',
    noLabel: str(c.noLabel, 12) || '아니다',
    orgName: str(c.orgName, 40),
    thanksYes: lines(c.thanksYes),
    thanksNo: lines(c.thanksNo),
    idleSec: Math.round(num(c.idleSec, 0, 600, 15)),
    sound: !!c.sound,
    voice: !!c.voice,
    voiceGender: c.voiceGender === 'male' ? 'male' : 'female',
    music: !!c.music,
    musicUrl: /^https:\/\//.test(musicUrl) ? musicUrl : '',
    showCount: !!c.showCount,
    soundVolume: num(c.soundVolume, 0, 1, 0.6),
    musicVolume: num(c.musicVolume, 0, 1, 0.25),
    design: cleanSurveyDesign_(c.design)
  };
}

// 직접 꾸미기 설정 정리. 그림은 '만족도 조사 그림' 폴더에 올린 파일만 허용
// (조사 화면은 로그인 없이 열리므로, 다른 드라이브 파일이 들어가지 않게)
function cleanSurveyDesign_(d) {
  d = d || {};
  const hex = v => /^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v).toLowerCase() : '';
  const folderId = surveyFolder_().getId();
  const okIds = {};
  const img = v => {
    v = String(v || '');
    if (!/^[\w-]{10,80}$/.test(v)) return '';
    if (!(v in okIds)) {
      try {
        const parents = DriveApp.getFileById(v).getParents();
        okIds[v] = false;
        while (parents.hasNext()) if (parents.next().getId() === folderId) okIds[v] = true;
      } catch (e) { okIds[v] = false; }
    }
    return okIds[v] ? v : '';
  };
  const pal = d.palette || {}, deco = d.deco || {}, st = d.stickers || {}, bg = d.background || {}, hd = d.header || {};
  const headerImage = img(hd.imageId);
  return {
    header: { mode: hd.mode === 'image' && headerImage ? 'image' : 'text', imageId: headerImage },
    palette: { main: hex(pal.main), yes: hex(pal.yes), no: hex(pal.no), ink: hex(pal.ink), bg: hex(pal.bg) },
    background: { pattern: cleanBgPattern_(bg.pattern), imageId: img(bg.imageId), url: cleanBgUrl_(bg.url) },
    font: SURVEY.FONTS.indexOf(d.font) !== -1 ? d.font : 'default',
    deco: {
      bunting: !!deco.bunting, burst: !!deco.burst, confetti: !!deco.confetti, chars: !!deco.chars,
      snow: !!deco.snow, petals: !!deco.petals, hearts: !!deco.hearts
    },
    stickers: {
      builtin: (Array.isArray(st.builtin) ? st.builtin : []).filter(x => SURVEY.BUILTIN_STICKERS.indexOf(x) !== -1),
      custom: (Array.isArray(st.custom) ? st.custom : []).map(img).filter(Boolean).slice(0, 8),
      // 올린 그림 중 실제로 쓰는 것 (없으면 올린 그림을 모두 씀). 올린 목록에 있는 것만 허용
      customOn: (function () {
        const pool = (Array.isArray(st.custom) ? st.custom : []).map(img).filter(Boolean).slice(0, 8);
        const on = Array.isArray(st.customOn) ? st.customOn.map(img) : pool;
        return on.filter(x => x && pool.indexOf(x) !== -1);
      })()
    },
    ratio: ['1:1', '3:2', '2:1'].indexOf(d.ratio) !== -1 ? d.ratio : '3:2'
  };
}

// 그림을 올리는 드라이브 폴더 (ID는 스크립트 속성 SURVEY_FOLDER_ID)
function surveyFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SURVEY_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* 없으면 새로 만듦 */ }
  }
  const folder = DriveApp.createFolder(SURVEY.FOLDER_NAME);
  props.setProperty('SURVEY_FOLDER_ID', folder.getId());
  return folder;
}

// 꾸미기 창에서 고른 그림 저장 (화면에서 미리 크기를 줄여 보냄). 파일 ID를 돌려줌
function uploadSurveyImage(name, mime, data) {
  requireUser_();
  mime = String(mime || '');
  if (!/^image\/(png|jpeg|gif|webp)$/.test(mime)) throw new Error('그림 파일(PNG, JPG)만 올릴 수 있습니다.');
  const bytes = Utilities.base64Decode(String(data || ''));
  if (bytes.length > SURVEY.MAX_IMAGE_BYTES) throw new Error('그림이 너무 큽니다. 3MB 이하로 올려 주세요.');
  const file = surveyFolder_().createFile(Utilities.newBlob(bytes, mime, String(name || '그림').slice(0, 80)));
  return file.getId();
}

// 꾸미기 창의 작은 그림 보기용
function getSurveyImage(fileId) {
  requireUser_();
  if (!cleanSurveyDesign_({ stickers: { custom: [fileId] } }).stickers.custom.length) throw new Error('그림을 찾을 수 없습니다.');
  const blob = DriveApp.getFileById(fileId).getBlob();
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

// ---------- 내 템플릿 (저장해 둔 디자인) ----------
function surveyDesignSheet_() {
  return surveyTab_(SURVEY.DESIGN_TAB, SURVEY.DESIGN_HEADERS);
}

function surveyDesigns_() {
  return surveyDesignSheet_().getDataRange().getValues().slice(1).map((v, i) => {
    let design = {};
    try { design = JSON.parse(String(v[1] || '{}')); } catch (e) { design = {}; }
    return { row: i + 2, name: String(v[0] || '').trim(), design: design, author: String(v[2] || ''), createdAt: surveyTime_(v[3]) };
  }).filter(t => t.name);
}

// 같은 이름이 있으면 덮어씀
function saveSurveyDesign(name, design) {
  const email = requireUser_();
  name = String(name || '').trim().slice(0, 30);
  if (!name) throw new Error('템플릿 이름을 입력해 주세요.');
  const json = JSON.stringify(cleanSurveyDesign_(design));
  return withLock_(() => {
    const sheet = surveyDesignSheet_();
    const old = surveyDesigns_().find(t => t.name === name);
    if (old) sheet.getRange(old.row, 2, 1, 3).setValues([[json, email, new Date()]]);
    else sheet.appendRow([name, json, email, new Date()]);
    log_('만족도 조사 템플릿 저장', name);
    return name;
  });
}

function deleteSurveyDesign(name) {
  requireUser_();
  return withLock_(() => {
    const t = surveyDesigns_().find(x => x.name === String(name || ''));
    if (!t) throw new Error('템플릿을 찾을 수 없습니다.');
    surveyDesignSheet_().deleteRow(t.row);
    log_('만족도 조사 템플릿 삭제', t.name);
    return true;
  });
}

// ---------- 꾸미기 창 미리보기 ----------
// 저장하기 전 내용을 사람마다 하나씩 있는 '미리보기' 줄에 넣고, 그 줄을 조사 화면 주소(&preview=1)로 보여 줌
function saveSurveyPreview(input) {
  const email = requireUser_();
  if (!surveyDisplayUrl_()) throw new Error('처음 설정 탭에서 조사 화면 주소를 먼저 저장해 주세요.');
  input = input || {};
  const template = SURVEY.TEMPLATES.indexOf(input.template) !== -1 ? input.template : 'festival';
  const config = JSON.stringify(cleanSurveyConfig_(input.config));
  const propKey = 'SURVEY_PREVIEW_' + email;
  const props = PropertiesService.getScriptProperties();
  return withLock_(() => {
    const sheet = surveyListSheet_();
    let key = props.getProperty(propKey);
    const rows = sheet.getDataRange().getValues();
    let row = 0;
    if (key) rows.forEach((v, i) => { if (i && String(v[0]).trim() === key && String(v[3]).trim() === '미리보기') row = i + 1; });
    if (!row) {
      key = 'p' + Utilities.getUuid().replace(/-/g, '').slice(0, 11);
      props.setProperty(propKey, key);
      sheet.appendRow([key, '(미리보기) ' + email, template, '미리보기', config, 1, email, new Date(), new Date()]);
    } else {
      sheet.getRange(row, 2, 1, 4).setValues([['(미리보기) ' + email, template, '미리보기', config]]);
      sheet.getRange(row, 9).setValue(new Date());
    }
    return surveyLink_(key, true);
  });
}

// 새 조사 만들기 / 고치기. input = { key(고칠 때), name, template, config }
function saveSurvey(input) {
  const email = requireUser_();
  input = input || {};
  const name = String(input.name || '').trim().slice(0, 60);
  if (!name) throw new Error('조사 이름을 입력해 주세요.');
  const template = SURVEY.TEMPLATES.indexOf(input.template) !== -1 ? input.template : 'festival';
  const config = JSON.stringify(cleanSurveyConfig_(input.config));
  return withLock_(() => {
    const sheet = surveyListSheet_();
    const now = new Date();
    if (input.key) {
      const s = findSurveyRow_(input.key);
      sheet.getRange(s.row, 2, 1, 4).setValues([[name, template, s.status, config]]);
      sheet.getRange(s.row, 9).setValue(now);
      log_('만족도 조사 수정', name);
      return s.key;
    }
    // 글자로 시작해야 시트가 숫자(예: 12e45)로 바꾸지 않음
    const key = 'q' + Utilities.getUuid().replace(/-/g, '').slice(0, 11);
    sheet.appendRow([key, name, template, '진행', config, 1, email, now, now]);
    log_('만족도 조사 추가', name);
    return key;
  });
}

// 진행 / 종료 (종료하면 조사 화면에 '끝났습니다' 가 나오고 스티커를 붙일 수 없음)
function setSurveyStatus(key, open) {
  requireUser_();
  return withLock_(() => {
    const s = findSurveyRow_(key);
    const status = open ? '진행' : '종료';
    surveyListSheet_().getRange(s.row, 4).setValue(status);
    log_('만족도 조사 ' + status, s.name);
    return status;
  });
}

// 리셋: 회차를 올려 화면의 스티커를 모두 비움 (이전 응답은 시트에 회차별로 남음)
function resetSurvey(key) {
  requireUser_();
  return withLock_(() => {
    const s = findSurveyRow_(key);
    surveyListSheet_().getRange(s.row, 6).setValue(s.round + 1);
    log_('만족도 조사 리셋', s.name + ' (' + s.round + '회차 → ' + (s.round + 1) + '회차)');
    return s.round + 1;
  });
}

// 마지막에 붙은 스티커 1개 지우기 (현재 회차)
function undoSurveyResponse(key) {
  requireUser_();
  return withLock_(() => {
    const s = findSurveyRow_(key);
    const mine = surveyResponses_().filter(r => r.key === s.key && r.round === s.round);
    if (!mine.length) throw new Error('지울 스티커가 없습니다.');
    const last = mine[mine.length - 1];
    surveyResponseSheet_().deleteRow(last.row);
    log_('만족도 조사 스티커 1개 취소', s.name);
    return true;
  });
}

// 같은 내용으로 새 조사 만들기 (해마다 비슷한 행사에 다시 쓸 때)
function copySurvey(key) {
  requireUser_();
  const s = findSurveyRow_(key);
  return saveSurvey({ name: s.name + ' (복사)', template: s.template, config: Object.assign({}, s.config, {
    thanksYes: (s.config.thanksYes || []).join('\n'),
    thanksNo: (s.config.thanksNo || []).join('\n')
  }) });
}

// 삭제: 목록에서 숨기고 주소를 막음 (응답 기록은 시트에 남음)
function deleteSurvey(key) {
  requireUser_();
  return withLock_(() => {
    const s = findSurveyRow_(key);
    surveyListSheet_().getRange(s.row, 4).setValue('삭제');
    log_('만족도 조사 삭제', s.name);
    return true;
  });
}

// 결과: 현재 회차 응답 목록과 회차별 합계 (엑셀 파일은 화면에서 만듦)
function getSurveyResults(key) {
  requireUser_();
  const s = findSurveyRow_(key);
  const all = surveyResponses_().filter(r => r.key === s.key);
  const rounds = {};
  all.forEach(r => {
    rounds[r.round] = rounds[r.round] || { round: r.round, yes: 0, no: 0 };
    if (r.zone === 'yes' || r.zone === 'no') rounds[r.round][r.zone]++;
  });
  return {
    name: s.name,
    question: String(s.config.question || ''),
    yesLabel: s.config.yesLabel || '그렇다',
    noLabel: s.config.noLabel || '아니다',
    round: s.round,
    responses: all.filter(r => r.round === s.round).map(r => ({ zone: r.zone, type: r.type, time: r.time })),
    rounds: Object.keys(rounds).map(k => rounds[k]).sort((a, b) => a.round - b.round)
  };
}

// '만족도 조사 화면' 프로젝트의 웹 앱 주소 저장 (처음 설정 탭)
function saveSurveyDisplayUrl(url) {
  requireUser_();
  url = String(url || '').trim();
  if (url && !/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
    throw new Error('웹 앱 주소는 https://script.google.com/ 으로 시작하고 /exec 로 끝나야 합니다.');
  }
  PropertiesService.getScriptProperties().setProperty('SURVEY_DISPLAY_URL', url);
  log_('만족도 조사 화면 주소', url || '(비움)');
  return url;
}
