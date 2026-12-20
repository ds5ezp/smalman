/**
 * 가족 대시보드 - Google Apps Script 백엔드
 * 이 파일 하나와 Index.html 을 Apps Script 프로젝트에 넣고 웹앱으로 배포하세요.
 * 자세한 순서는 설치가이드.md 를 보세요.
 */

// ===================== 설정 =====================
var CONFIG = {
  // 대시보드 주소 끝에 ?key=값 으로 붙일 비밀 키. 꼭 바꾸세요. (예: 'kim-family-7429')
  ACCESS_KEY: 'change-me-1234',

  // 날씨 위치 (기본: 거제시청). 구글 지도에서 집을 길게 눌러 나오는 숫자로 바꾸면 더 정확해요.
  LATITUDE: 34.8806,
  LONGITUDE: 128.6211,
  PLACE_NAME: '거제',

  // 급식 (나이스 교육정보 개방 포털). label 은 화면에 나올 짧은 이름, region 은 같은 이름 학교를 구분할 시·도.
  SCHOOLS: [
    { label: '기성초', name: '기성초등학교', region: '경상남도' },
    { label: '둔덕중', name: '둔덕중학교', region: '경상남도' }
  ],
  // 시간표를 볼 아이들. 설정 시트를 만들면 '학생' 탭으로 옮겨지고, 그 뒤로는 시트에서 바꾸면 됩니다.
  STUDENTS: [
    { name: '정민', school: '둔덕중학교', grade: 1, cls: 2, region: '경상남도' },
    { name: '정욱', school: '기성초등학교', grade: 6, cls: 3, region: '경상남도' },
    { name: '하윤', school: '기성초등학교', grade: 5, cls: 4, region: '경상남도' }
  ],
  // open.neis.go.kr 에서 무료로 받는 인증키. 비워도 동작하지만(샘플 모드) 넣는 걸 권장합니다.
  NEIS_KEY: '',

  // 일정: 보여줄 캘린더 ID 목록. 비워두면 내 계정에 보이는 모든 캘린더를 보여줍니다.
  // 가족 캘린더 ID 예: 'family0123456789@group.calendar.google.com'
  CALENDAR_IDS: [],
  CALENDAR_DAYS: 14,

  // 사진: 둘 중 하나를 채우세요.
  // 1) 구글 드라이브 폴더 ID (폴더 주소의 /folders/ 뒤 문자열) - 가장 안정적
  PHOTO_DRIVE_FOLDER_ID: '',
  // 2) 구글 포토 공유 앨범 링크 (https://photos.app.goo.gl/...) - 편하지만 비공식 방식
  PHOTO_SHARED_ALBUM_URL: '',
  PHOTO_SECONDS: 20,

  // 스마트싱스: 아래 중 하나
  // A) 고정 토큰 (2024-12-30 이전에 만든 장기 토큰만 의미 있음)
  ST_TOKEN: '',
  // B) OAuth 앱 (개발자 플랜에서 만든 API 앱의 client id / secret)
  ST_CLIENT_ID: '',
  ST_CLIENT_SECRET: '',
  // 보여줄 기기 ID 목록. 비워두면 스위치/센서 기기를 모두 보여줍니다.
  ST_DEVICE_IDS: [],

  // 탭에 말하기(TTS) 목소리. 위에서부터 키가 있는 것을 씁니다. 둘 다 비우면 탭에 깔린 음성 엔진으로 읽어요.
  // 1) 제미나이 API 키 (Google AI Studio 에서 발급) - 가장 자연스럽고, 말투(다정하게 등)도 지정 가능
  GEMINI_API_KEY: '',
  GEMINI_TTS_MODEL: 'gemini-3.8-flash-tts',
  GEMINI_STYLE: '가족에게 말하듯 다정하고 자연스럽게',
  // 2) 구글 클라우드 Text-to-Speech API 키 (결제 계정 필요, 월 100만 자 무료)
  GCP_TTS_KEY: '',
  // 보낸 사람별 목소리. 제미나이는 Kore·Aoede·Leda(여성), Charon·Orus·Puck(남성) 등, 클라우드는 ko-KR-Chirp3-HD-이름.
  TTS_VOICES: { '엄마': 'Aoede', '아빠': 'Charon', '기본': 'Kore' },
  TTS_RATE: 1.0,

  // 밤 시간 화면 어둡게 (24시간제)
  NIGHT_START: 22,
  NIGHT_END: 6
};
// ================================================

var ST_API = 'https://api.smartthings.com/v1';

function doGet(e) {
  var p = (e && e.parameter) || {};

  // 스마트싱스 OAuth 로그인 콜백
  if (p.code) return stHandleCallback_(p.code, p.state);
  if (p.st === 'auth') {
    if (p.key !== CONFIG.ACCESS_KEY) return plain_('키가 맞지 않습니다.');
    return stAuthPage_();
  }

  if (p.key !== CONFIG.ACCESS_KEY) {
    return plain_('주소 끝에 ?key=비밀키 를 붙여서 열어주세요.');
  }
  if (p.page === 'say') {
    return HtmlService.createHtmlOutputFromFile('Say')
      .setTitle('탭에 말하기')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('우리집')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function plain_(msg) {
  return HtmlService.createHtmlOutput('<div style="font:20px sans-serif;padding:40px">' + msg + '</div>');
}

function check_(key) {
  if (key !== CONFIG.ACCESS_KEY) throw new Error('접근 키가 올바르지 않습니다.');
  applySheet_();
}

// ---------- 구글 시트 설정 ----------
// setupSheet() 를 한 번 실행하면 '가족 대시보드 설정' 시트가 만들어지고, 그 뒤로는 시트 값이 위 CONFIG 보다 우선합니다.
var SCREEN_IDS = { '모아보기': 'overview', '영어단어': 'wordCard', '날씨': 'weather', '급식': 'mealsCard', '학교소식': 'notices', '일정': 'eventsCard', '사진': 'photo', '기기': 'devs', '메모': 'memos-card' };
var GENERAL_KEYS = [
  ['자동 넘김', true, '체크하면 아래 "화면 순서" 탭 순서대로 화면이 자동으로 바뀝니다.'],
  ['글자 크기(%)', 100, '소파에서 잘 안 보이면 110~120 으로 키워보세요 (80~140). 너무 키우면 칸 아래쪽이 잘릴 수 있어요.'],
  ['하루 영어 단어 수', 2, '오늘의 영어 단어를 하루에 몇 개 보여줄지 (1~3)'],
  ['영어 단어 자동 발음', false, '체크하면 자동 넘김으로 영어단어 화면이 나올 때마다 발음을 읽어줘요'],
  ['손으로 누른 뒤 멈춤(초)', 60, '누군가 화면을 누르면 이 시간 동안 자동 넘김을 멈춥니다.'],
  ['사진 넘김 간격(초)', 20, '사진 슬라이드쇼가 다음 사진으로 바뀌는 간격'],
  ['지역 이름', '거제', '날씨 칸 제목에 나오는 이름'],
  ['위도', 34.8806, '구글 지도에서 집을 길게 눌러 나오는 첫 번째 숫자'],
  ['경도', 128.6211, '두 번째 숫자'],
  ['일정 보여줄 날 수', 14, '오늘부터 며칠 뒤까지 일정을 보여줄지'],
  ['급식 다음 날로 넘기는 시각', '13:30', '이 시각이 지나면 다음 급식일 메뉴를 보여줘요'],
  ['시간표 다음 날로 넘기는 시각', '15:00', '이 시각이 지나면 다음 등교일 시간표를 보여줘요'],
  ['학사일정 보이기', true, '학교 학사일정(방학, 시험, 행사)을 일정 칸에 같이 보여줘요'],
  ['학교 소식 개수', 2, '학교마다 최근 소식 몇 개를 보여줄지 (공지사항·가정통신문 합쳐서)'],
  ['사진 개수 (최근 것부터)', 10, '사진 칸에 최근 사진 몇 장만 보여줄지. 0 이면 전부'],
  ['아침 안내 켜기', true, '체크하면 정한 시각에 오늘 날씨·급식·아이별 과목을 소리로 읽어줘요. 탭 화면의 🔊 오늘 안내 버튼으로 언제든 들어볼 수 있어요'],
  ['아침 안내 시각', '07:30', '아침 안내를 읽을 시각 (예: 07:30)'],
  ['아침 안내 요일', '평일', '매일 / 평일 / 주말 / 월,수,금 처럼'],
  ['학교 사진첩 주소', '', '학교 홈페이지 사진첩(갤러리) 목록 화면의 주소. 최근 학교 사진을 사진 칸에 같이 보여줘요'],
  ['학교 사진 개수', 6, '학교 사진첩에서 최근 몇 장을 가져올지'],
  ['구글 포토 공유 앨범 주소', '', '구글 포토 앨범 → 공유 → 링크 만들기로 나온 https://photos.app.goo.gl/... 주소. 앨범에 사진을 넣으면 1시간 안에 화면에 나와요']
];
var DIM_ROWS = [
  ['평일', '08:30', '16:00', 10, '출근·등교한 낮 시간: 거의 어둡게'],
  ['매일', '22:30', '06:30', 3, '밤: 거의 꺼진 것처럼'],
  ['주말', '13:00', '14:00', 100, '예시) 100 은 그대로 밝게 = 사실상 규칙 없음']
];
var SCREEN_ROWS = [['모아보기', 20, true], ['날씨', 10, true], ['급식', 10, true], ['학교소식', 10, true], ['영어단어', 10, true], ['일정', 10, true], ['사진', 10, true], ['기기', 10, false], ['메모', 10, false]];

function setupSheet() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SETTINGS_SHEET_ID');
  var ss;
  try { ss = id && SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  if (!ss) {
    ss = SpreadsheetApp.create('가족 대시보드 설정');
    props.setProperty('SETTINGS_SHEET_ID', ss.getId());
  }
  var sh = ss.getSheetByName('화면 순서') || ss.getSheets()[0].setName('화면 순서');
  if (sh.getLastRow() < 2) {
    sh.getRange(1, 1, 1, 4).setValues([['화면', '보여줄 시간(초)', '사용', '설명']]).setFontWeight('bold').setBackground('#f2b45a');
    sh.getRange(2, 1, SCREEN_ROWS.length, 3).setValues(SCREEN_ROWS);
    sh.getRange(2, 3, SCREEN_ROWS.length, 1).insertCheckboxes();
    sh.getRange(2, 4).setValue('모든 칸이 한 화면에 보이는 기본 화면');
    sh.getRange(3, 4).setValue('위에서 아래 순서대로 돌아갑니다. 행 순서를 바꾸면 순서가 바뀌어요.');
    sh.getRange(4, 4).setValue('화면 이름은 모아보기·날씨·급식(급식+시간표)·학교소식·영어단어·일정·사진·기기·메모 중 하나');
    sh.getRange(2, 1, SCREEN_ROWS.length, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(SCREEN_IDS), true).build());
    sh.setColumnWidth(1, 110); sh.setColumnWidth(2, 120); sh.setColumnWidth(4, 420); sh.setFrozenRows(1);
  }
  var g = ss.getSheetByName('기본 설정') || ss.insertSheet('기본 설정');
  if (g.getLastRow() < 2) {
    g.getRange(1, 1, 1, 3).setValues([['항목', '값', '설명']]).setFontWeight('bold').setBackground('#f2b45a');
    g.getRange(2, 1, GENERAL_KEYS.length, 3).setValues(GENERAL_KEYS);
    GENERAL_KEYS.forEach(function (k, i) { if (typeof k[1] === 'boolean') g.getRange(2 + i, 2).insertCheckboxes(); });
    g.setColumnWidth(1, 190); g.setColumnWidth(3, 460); g.setFrozenRows(1);
  } else {
    // 예전에 만든 시트에는 새로 생긴 항목만 아래에 더해요.
    var have = g.getRange(2, 1, g.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]).trim(); });
    GENERAL_KEYS.forEach(function (k) { if (have.indexOf(k[0]) < 0) { g.appendRow(k); if (typeof k[1] === 'boolean') g.getRange(g.getLastRow(), 2).insertCheckboxes(); } });
  }
  var dm = ss.getSheetByName('화면 밝기') || ss.insertSheet('화면 밝기');
  if (dm.getLastRow() < 2) {
    dm.getRange(1, 1, 1, 5).setValues([['요일', '시작', '끝', '밝기(%)', '설명']]).setFontWeight('bold').setBackground('#f2b45a');
    dm.getRange(2, 2, 20, 2).setNumberFormat('@');  // 시간을 글자 그대로 (예: 08:30)
    dm.getRange(2, 1, DIM_ROWS.length, 5).setValues(DIM_ROWS);
    dm.getRange(2, 1, 20, 1).setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInList(['매일', '평일', '주말', '월', '화', '수', '목', '금', '토', '일'], false).setAllowInvalid(true).build());
    dm.getRange(DIM_ROWS.length + 3, 1).setValue('요일: 매일 / 평일 / 주말 / 월,수,금 처럼 쉼표로 여러 개. 시작이 끝보다 늦으면 자정을 넘는 규칙. 0 = 완전히 어둡게, 100 = 원래 밝기. 겹치면 더 어두운 쪽. 화면을 누르면 2분간 밝아져요.');
    dm.setColumnWidth(1, 90); dm.setColumnWidth(5, 360); dm.setFrozenRows(1);
  }
  var sc = ss.getSheetByName('학교') || ss.insertSheet('학교');
  if (sc.getLastRow() < 2) {
    sc.getRange(1, 1, 1, 3).setValues([['학교 정식 이름', '화면에 쓸 이름', '시·도']]).setFontWeight('bold').setBackground('#f2b45a');
    sc.getRange(2, 1, CONFIG.SCHOOLS.length, 3).setValues(CONFIG.SCHOOLS.map(function (x) { return [x.name, x.label, x.region]; }));
    sc.setColumnWidth(1, 180); sc.setColumnWidth(2, 130); sc.setFrozenRows(1);
  }
  var nt = ss.getSheetByName('학교 공지') || ss.insertSheet('학교 공지');
  if (nt.getLastRow() < 2) {
    nt.getRange(1, 1, 1, 3).setValues([['학교 정식 이름', '게시판 이름', '게시판 주소 (비우면 자동으로 찾기)']]).setFontWeight('bold').setBackground('#f2b45a');
    var rows = [];
    CONFIG.SCHOOLS.forEach(function (x) { rows.push([x.name, '공지사항', ''], [x.name, '가정통신문', '']); });
    nt.getRange(2, 1, rows.length, 3).setValues(rows);
    nt.getRange(rows.length + 3, 1).setValue('자동으로 못 찾으면: 학교 홈페이지에서 그 게시판 목록을 열고 주소창의 주소를 복사해 C열에 붙여넣으세요.');
    nt.setColumnWidth(1, 150); nt.setColumnWidth(2, 110); nt.setColumnWidth(3, 520); nt.setFrozenRows(1);
  }
  var mw = ss.getSheetByName('내 영어 단어') || ss.insertSheet('내 영어 단어', 0);
  if (mw.getLastRow() < 1) {
    mw.getRange(1, 1, 1, 4).setValues([['단어', '뜻', '예문 (선택)', '예문 뜻 (선택)']]).setFontWeight('bold').setBackground('#f2b45a');
    mw.getRange(1, 6).setValue('여기에 단어를 적으면 다음 날부터(오늘 화면이 아직 안 바뀌었으면 2~3분 안에) 기본 단어보다 먼저 나와요. 한 번 소개된 단어는 기본 단어와 섞여 다시 돌아옵니다.');
    mw.setColumnWidth(1, 130); mw.setColumnWidth(2, 150); mw.setColumnWidth(3, 360); mw.setColumnWidth(4, 300); mw.setFrozenRows(1);
  }
  var wd = ss.getSheetByName('영어 단어') || ss.insertSheet('영어 단어');
  if (wd.getLastRow() < 2) {
    wd.getRange(1, 1, 1, 5).setValues([['단어', '뜻', '예문', '예문 뜻', '수준']]).setFontWeight('bold').setBackground('#f2b45a');
    wd.getRange(1, 7).setValue('기본 단어 목록 (초·중 번갈아). 새 단어는 \'내 영어 단어\' 탭에 적으세요.');
    wd.getRange(2, 1, DEFAULT_WORDS.length, 5).setValues(DEFAULT_WORDS);
    wd.setColumnWidth(1, 120); wd.setColumnWidth(2, 140); wd.setColumnWidth(3, 380); wd.setColumnWidth(4, 320); wd.setFrozenRows(1);
  }
  var st = ss.getSheetByName('학생') || ss.insertSheet('학생');
  if (st.getLastRow() < 2) {
    st.getRange(1, 1, 1, 5).setValues([['이름', '학교 정식 이름', '학년', '반', '시·도']]).setFontWeight('bold').setBackground('#f2b45a');
    st.getRange(2, 1, CONFIG.STUDENTS.length, 5).setValues(CONFIG.STUDENTS.map(function (x) { return [x.name, x.school, x.grade, x.cls, x.region]; }));
    st.getRange(CONFIG.STUDENTS.length + 3, 1).setValue('이름은 시간표 칸 제목에 그대로 나와요. 새 학년이 되면 학년·반만 고치세요.');
    st.setColumnWidth(2, 160); st.setFrozenRows(1);
  }
  Logger.log('설정 시트: ' + ss.getUrl());
  return ss.getUrl();
}

function readSheet_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('sheet');
  if (hit) return JSON.parse(hit);
  var id = PropertiesService.getScriptProperties().getProperty('SETTINGS_SHEET_ID');
  if (!id) return null;
  var ss = SpreadsheetApp.openById(id), out = { general: {}, screens: [], schools: null, dims: null, students: null, boards: null, words: null };
  var mwt = ss.getSheetByName('내 영어 단어');
  if (mwt && mwt.getLastRow() > 1) out.myWords = mwt.getRange(2, 1, mwt.getLastRow() - 1, 4).getValues()
    .filter(function (r) { return String(r[0]).trim() && String(r[1]).trim(); })
    .map(function (r) { return [String(r[0]).trim(), String(r[1]).trim(), String(r[2] || '').trim(), String(r[3] || '').trim(), '내 단어']; });
  var wdt = ss.getSheetByName('영어 단어');
  if (wdt && wdt.getLastRow() > 1) out.words = wdt.getRange(2, 1, wdt.getLastRow() - 1, 5).getValues()
    .filter(function (r) { return String(r[0]).trim() && String(r[1]).trim(); })
    .map(function (r) { return [String(r[0]).trim(), String(r[1]).trim(), String(r[2] || '').trim(), String(r[3] || '').trim(), String(r[4] || '').trim()]; });
  var ntt = ss.getSheetByName('학교 공지');
  if (ntt && ntt.getLastRow() > 1) out.boards = ntt.getRange(2, 1, ntt.getLastRow() - 1, 3).getValues()
    .filter(function (r) { return String(r[0]).trim() && String(r[1]).trim(); })
    .map(function (r) { return { school: String(r[0]).trim(), board: String(r[1]).trim(), url: String(r[2] || '').trim() }; });
  var stt = ss.getSheetByName('학생');
  if (stt && stt.getLastRow() > 1) out.students = stt.getRange(2, 1, stt.getLastRow() - 1, 5).getValues()
    .filter(function (r) { return String(r[1]).trim() && Number(r[2]) > 0; })
    .map(function (r) { return { name: String(r[0]).trim(), school: String(r[1]).trim(), grade: Number(r[2]), cls: Number(r[3]), region: String(r[4] || '').trim() }; });
  var tz = ss.getSpreadsheetTimeZone();
  var hm = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'HH:mm') : String(v).trim(); };
  var dm = ss.getSheetByName('화면 밝기');
  if (dm && dm.getLastRow() > 1) out.dims = dm.getRange(2, 1, dm.getLastRow() - 1, 4).getValues()
    .filter(function (r) { return r[1] !== '' && r[2] !== '' && r[3] !== '' && /\d/.test(hm(r[1])); })
    .map(function (r) { return { days: String(r[0] || '매일'), start: hm(r[1]), end: hm(r[2]), level: Number(r[3]) }; });
  var g = ss.getSheetByName('기본 설정');
  if (g && g.getLastRow() > 1) g.getRange(2, 1, g.getLastRow() - 1, 2).getValues().forEach(function (r) { if (r[0] !== '') out.general[String(r[0]).trim()] = r[1]; });
  var sh = ss.getSheetByName('화면 순서');
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function (r) {
    var id = SCREEN_IDS[String(r[0]).trim()];
    if (id && r[2] === true && Number(r[1]) > 0) out.screens.push({ id: id, sec: Number(r[1]) });
  });
  var sc = ss.getSheetByName('학교');
  if (sc && sc.getLastRow() > 1) out.schools = sc.getRange(2, 1, sc.getLastRow() - 1, 3).getValues()
    .filter(function (r) { return String(r[0]).trim(); })
    .map(function (r) { return { name: String(r[0]).trim(), label: String(r[1] || r[0]).trim(), region: String(r[2] || '').trim() }; });
  cache.put('sheet', JSON.stringify(out), 60);  // 시트를 고치면 1분 안에 반영
  return out;
}

var sheetApplied_ = null;
function applySheet_() {
  if (sheetApplied_) return sheetApplied_;
  var sh = null;
  try { sh = readSheet_(); } catch (e) { Logger.log('설정 시트 오류: ' + e.message); }
  sheetApplied_ = sh || { general: {}, screens: [] };
  var G = sheetApplied_.general, num = function (k, d) { var v = Number(G[k]); return G[k] === '' || G[k] == null || isNaN(v) ? d : v; };
  CONFIG.PHOTO_SECONDS = num('사진 넘김 간격(초)', CONFIG.PHOTO_SECONDS);
  CONFIG.PHOTO_RECENT = num('사진 개수 (최근 것부터)', CONFIG.PHOTO_RECENT == null ? 10 : CONFIG.PHOTO_RECENT);
  CONFIG.NIGHT_START = num('밤 시작(시)', CONFIG.NIGHT_START);
  CONFIG.NIGHT_END = num('밤 끝(시)', CONFIG.NIGHT_END);
  CONFIG.LATITUDE = num('위도', CONFIG.LATITUDE);
  CONFIG.LONGITUDE = num('경도', CONFIG.LONGITUDE);
  CONFIG.CALENDAR_DAYS = num('일정 보여줄 날 수', CONFIG.CALENDAR_DAYS);
  if (G['지역 이름']) CONFIG.PLACE_NAME = String(G['지역 이름']);
  CONFIG.SCHOOL_GALLERY_URL = String(G['학교 사진첩 주소'] || CONFIG.SCHOOL_GALLERY_URL || '').trim();
  CONFIG.SCHOOL_PHOTOS = num('학교 사진 개수', CONFIG.SCHOOL_PHOTOS == null ? 6 : CONFIG.SCHOOL_PHOTOS);
  if (String(G['구글 포토 공유 앨범 주소'] || '').trim()) CONFIG.PHOTO_SHARED_ALBUM_URL = String(G['구글 포토 공유 앨범 주소']).trim();
  if (sheetApplied_.schools && sheetApplied_.schools.length) CONFIG.SCHOOLS = sheetApplied_.schools;
  if (sheetApplied_.students && sheetApplied_.students.length) CONFIG.STUDENTS = sheetApplied_.students;
  if (sheetApplied_.boards && sheetApplied_.boards.length) CONFIG.BOARDS = sheetApplied_.boards;
  CONFIG.MEAL_CUTOFF = String(G['급식 다음 날로 넘기는 시각'] || CONFIG.MEAL_CUTOFF || '13:30');
  CONFIG.TT_CUTOFF = String(G['시간표 다음 날로 넘기는 시각'] || CONFIG.TT_CUTOFF || '15:00');
  CONFIG.SCHOOL_EVENTS = G['학사일정 보이기'] === undefined ? true : G['학사일정 보이기'] === true;
  return sheetApplied_;
}

// ---------- 화면 설정 ----------
// 화면(Index.html) 내용이 바뀌면 값이 바뀝니다. 탭은 이걸 보고 새 배포를 알아채요.
function pageVersion_() {
  var c = CacheService.getScriptCache(), v = c.get('page_ver');
  if (v) return v;
  v = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, HtmlService.createHtmlOutputFromFile('Index').getContent())).slice(0, 12);
  c.put('page_ver', v, 300);
  return v;
}

function apiConfig(key) {
  check_(key);
  var sh = applySheet_(), G = sh.general;
  var screens = sh.screens.length ? sh.screens : SCREEN_ROWS.filter(function (r) { return r[2]; }).map(function (r) { return { id: SCREEN_IDS[r[0]], sec: r[1] }; });
  return {
    ver: pageVersion_(),
    noticeCount: Math.max(1, Math.min(10, Number(G['학교 소식 개수']) || 2)),
    appUrl: ScriptApp.getService().getUrl(),
    placeName: CONFIG.PLACE_NAME,
    lat: CONFIG.LATITUDE, lon: CONFIG.LONGITUDE,
    photoSeconds: CONFIG.PHOTO_SECONDS,
    nightStart: CONFIG.NIGHT_START,
    nightEnd: CONFIG.NIGHT_END,
    smartthings: !!(CONFIG.ST_TOKEN || CONFIG.ST_CLIENT_ID),
    dims: sh.dims || null,
    autoCycle: G['자동 넘김'] === undefined ? true : G['자동 넘김'] === true,
    pauseSec: Number(G['손으로 누른 뒤 멈춤(초)']) || 60,
    fontScale: Number(G['글자 크기(%)']) || 100,
    wordAutoSpeak: G['영어 단어 자동 발음'] === true,
    briefOn: G['아침 안내 켜기'] === undefined ? true : G['아침 안내 켜기'] === true,
    briefTime: (function (v) { return v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'HH:mm') : String(v || '07:30').trim(); })(G['아침 안내 시각']),
    briefDays: String(G['아침 안내 요일'] || '평일'),
    screens: screens
  };
}

// ---------- 날씨 (Open-Meteo, 키 필요 없음) ----------
function apiWeather(key) {
  check_(key);
  var cache = CacheService.getScriptCache();
  var wkey = 'weather_' + CONFIG.LATITUDE + '_' + CONFIG.LONGITUDE;
  var hit = cache.get(wkey);
  if (hit) return JSON.parse(hit);

  var base = 'latitude=' + CONFIG.LATITUDE + '&longitude=' + CONFIG.LONGITUDE + '&timezone=Asia%2FSeoul&wind_speed_unit=ms';
  var urls = [
    'https://api.open-meteo.com/v1/forecast?' + base +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day' +
      '&hourly=temperature_2m,weather_code,precipitation_probability,precipitation,wind_speed_10m&forecast_hours=24' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,sunrise,sunset&forecast_days=6',
    'https://air-quality-api.open-meteo.com/v1/air-quality?' + base + '&current=pm10,pm2_5'
  ];
  var res = UrlFetchApp.fetchAll(urls.map(function (u) { return { url: u, muteHttpExceptions: true }; }));
  // 구글 서버는 여러 사람이 같은 주소를 써서 Open-Meteo 가 가끔 막아요(429). 그럴 땐 오류를 내고 캐시하지 않아요.
  // 화면은 그 오류를 보면 탭에서 직접 Open-Meteo 를 불러요.
  var fc = null;
  try { fc = JSON.parse(res[0].getContentText()); } catch (e) {}
  if (res[0].getResponseCode() !== 200 || !fc || fc.error || !fc.current) {
    throw new Error('날씨 서버 응답 ' + res[0].getResponseCode() + (fc && fc.reason ? ' (' + fc.reason + ')' : ''));
  }
  var aq = null;
  try { aq = res[1].getResponseCode() === 200 ? JSON.parse(res[1].getContentText()) : null; } catch (e) {}

  var out = {
    current: fc.current,
    hourly: fc.hourly,
    daily: fc.daily,
    air: aq && aq.current ? { pm10: aq.current.pm10, pm25: aq.current.pm2_5 } : null,
    updated: new Date().toISOString()
  };
  cache.put(wkey, JSON.stringify(out), 900);
  return out;
}

// ---------- 일정 (구글 캘린더) ----------
function apiEvents(key) {
  check_(key);
  var start = new Date();
  start.setHours(0, 0, 0, 0);
  var end = new Date(start.getTime() + CONFIG.CALENDAR_DAYS * 86400000);

  var cals = CONFIG.CALENDAR_IDS.length
    ? CONFIG.CALENDAR_IDS.map(function (id) { return CalendarApp.getCalendarById(id); }).filter(Boolean)
    : CalendarApp.getAllCalendars().filter(function (c) { return !c.isHidden(); });

  var events = [];
  cals.forEach(function (cal) {
    var color = cal.getColor();
    var calName = cal.getName();
    cal.getEvents(start, end).forEach(function (ev) {
      events.push({
        title: ev.getTitle() || '(제목 없음)',
        start: ev.getStartTime().toISOString(),
        end: ev.getEndTime().toISOString(),
        allDay: ev.isAllDayEvent(),
        location: ev.getLocation() || '',
        color: color,
        calendar: calName
      });
    });
  });
  events.sort(function (a, b) {
    if (a.start !== b.start) return a.start < b.start ? -1 : 1;
    return (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0);
  });
  return events.slice(0, 60);
}

// ---------- 사진 ----------
// 사진 목록: [{id} 또는 {url}]
function apiPhotoList(key) {
  check_(key);
  var cache = CacheService.getScriptCache();
  // 설정(폴더·앨범 주소)이 바뀌면 바로 새로 읽도록 캐시 이름에 설정을 넣어요.
  var pk = 'photos_' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,
    (CONFIG.PHOTO_DRIVE_FOLDER_ID || '') + '|' + (CONFIG.PHOTO_SHARED_ALBUM_URL || '') + '|' + CONFIG.PHOTO_RECENT + '|' + (CONFIG.SCHOOL_GALLERY_URL || '') + '|' + CONFIG.SCHOOL_PHOTOS)).slice(0, 16);
  var recent = Math.max(0, Math.floor(Number(CONFIG.PHOTO_RECENT) || 0));
  var hit = cache.get(pk);
  if (hit) return JSON.parse(hit);

  var list = [];
  if (CONFIG.PHOTO_DRIVE_FOLDER_ID) {
    var it = DriveApp.getFolderById(CONFIG.PHOTO_DRIVE_FOLDER_ID).getFiles();
    while (it.hasNext() && list.length < 400) {
      var f = it.next();
      if (/^image\//.test(f.getMimeType())) list.push({ id: f.getId(), t: f.getDateCreated().getTime() });
    }
    list.sort(function (a, b) { return b.t - a.t; });  // 최근에 넣은 사진부터
  }
  var albumErr = null;
  if (!list.length && CONFIG.PHOTO_SHARED_ALBUM_URL) try {
    // 짧은 링크(photos.app.goo.gl/...)와 긴 링크(photos.google.com/share/...?key=...) 둘 다 됩니다.
    var aurl = String(CONFIG.PHOTO_SHARED_ALBUM_URL).trim();
    if (!/^https?:/i.test(aurl)) aurl = 'https://' + aurl;
    var res = UrlFetchApp.fetch(aurl, { headers: { 'User-Agent': UA['User-Agent'], 'Accept-Language': 'ko-KR,ko;q=0.9' }, followRedirects: true, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('공유 앨범을 열지 못했어요 (응답 ' + res.getResponseCode() + '). 앨범 공유 → 링크 만들기로 나온 주소인지 확인해 주세요');
    var html = res.getContentText();
    // 사진마다 주소 뒤에 찍은 시각(13자리 숫자)이 붙어 있어서, 그걸로 최근 사진부터 정렬해요.
    var seen = {}, m, re = /\["(https:\/\/lh3\.googleusercontent\.com\/pw\/[a-zA-Z0-9\-_]{20,})"([^\]]{0,40}\]\s*,\s*(1\d{12}))?/g;
    while ((m = re.exec(html)) !== null) {
      if (!seen[m[1]]) { seen[m[1]] = 1; list.push({ url: m[1] + '=w1600-h1000', t: m[3] ? Number(m[3]) : 0, i: list.length }); }
    }
    if (list.some(function (p) { return p.t; })) list.sort(function (a, b) { return b.t - a.t || a.i - b.i; });
    else list.reverse();  // 시각이 없으면 페이지 뒤쪽(최근에 넣은 쪽)부터
    if (!list.length) {
      re = /https:\/\/lh3\.googleusercontent\.com\/pw\/[a-zA-Z0-9\-_]{20,}/g;
      while ((m = re.exec(html)) !== null) {
        if (!seen[m[0]]) { seen[m[0]] = 1; list.push({ url: m[0] + '=w1600-h1000' }); }
      }
      if (list.length > 1) list.shift();  // 첫 번째는 앨범 표지라 겹쳐요
      list.reverse();
    }
    if (!list.length) throw new Error(/accounts\.google\.com|ServiceLogin/.test(html) ?
      '공유 앨범이 로그인을 요구해요. 앨범에서 공유 → 링크 만들기를 켜 주세요' : '공유 앨범 페이지에서 사진을 찾지 못했어요');
  } catch (e) { albumErr = e; }
  if (!list.length && !CONFIG.PHOTO_DRIVE_FOLDER_ID && !CONFIG.PHOTO_SHARED_ALBUM_URL && !CONFIG.SCHOOL_GALLERY_URL) throw new Error('설정에 사진 폴더나 공유 앨범 주소가 없어요');
  if (recent) list = list.slice(0, recent);
  list = list.map(function (p) { return p.id ? { id: p.id } : { url: p.url }; });
  // 학교 사진첩 (예: 둔덕중) 최근 사진도 같이
  var galErr = null;
  if (CONFIG.SCHOOL_GALLERY_URL) {
    try { schoolGallery_(CONFIG.SCHOOL_GALLERY_URL, Math.max(1, CONFIG.SCHOOL_PHOTOS || 6)).forEach(function (u) { list.push({ sid: u }); }); }
    catch (e) { galErr = e; Logger.log('학교 사진첩: ' + e.message); }
  }
  if (!list.length && (albumErr || galErr)) throw (albumErr || galErr);
  // 일부만 실패하면 화면에 이유를 보여주도록 표시를 하나 넣어요
  if (galErr) list.push({ err: '학교 사진: ' + galErr.message });
  if (albumErr) list.push({ err: '구글 포토: ' + albumErr.message });
  cache.put(pk, JSON.stringify(list), list.length ? 3600 : 300);
  return list;
}

// 드라이브 사진 한 장을 화면 크기로 줄여서 data URL 로 돌려줍니다 (공유 설정 없이도 보임).
// 학교 사진첩 목록 화면에서 사진(썸네일) 주소를 골라냅니다. 아이콘·버튼 그림은 뺍니다.
function schoolGallery_(url, n) {
  if (!/^https?:/i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
  var got = fetchSite_(url);
  if (got.code !== 200) throw new Error('학교 사진첩 응답 ' + got.code);
  var html = got.html || '', out = [], seen = {}, m;
  var re = /<img\b[^>]*?(?:data-src|src)\s*=\s*["']([^"']+)["'][^>]*>/gi;
  while ((m = re.exec(html)) !== null && out.length < n) {
    var src = m[1].replace(/&amp;/g, '&');
    if (/^data:/i.test(src)) continue;
    if (/(icon|btn|button|logo|blank|bullet|arrow|ico_|bg_|spacer|loading|noimg|no_img|\/images?\/|\.gif(\?|$)|\.svg)/i.test(src)) continue;
    if (!/(\.jpe?g|\.png|\.webp|thumb|upload|atch|file|image|img|download)/i.test(src)) continue;
    var abs = absUrl_(got.url, src);
    if (!seen[abs]) { seen[abs] = 1; out.push(abs); }
  }
  if (!out.length) throw new Error('학교 사진첩에서 사진을 찾지 못했어요 (목록 화면 주소인지 확인해 주세요)');
  return out;
}

function apiPhoto(key, id, sid) {
  check_(key);
  if (sid) {
    if (!apiPhotoList(key).some(function (p) { return p.sid === sid; })) throw new Error('목록에 없는 사진입니다.');
    // 학교 사이트는 어디서 왔는지(Referer)를 보고 사진을 막기도 해서, 사진첩 주소를 같이 보내요
    var rs = UrlFetchApp.fetch(sid, { headers: { 'User-Agent': UA['User-Agent'], 'Referer': CONFIG.SCHOOL_GALLERY_URL || sid }, followRedirects: true, muteHttpExceptions: true });
    var b = rs.getBlob(), ct = b.getContentType() || '';
    if (rs.getResponseCode() !== 200 || !/^image\//.test(ct)) throw new Error('학교 사진을 못 가져왔어요 (' + rs.getResponseCode() + ')');
    return 'data:' + ct + ';base64,' + Utilities.base64Encode(b.getBytes());
  }
  var allowed = apiPhotoList(key).some(function (p) { return p.id === id; });
  if (!allowed) throw new Error('목록에 없는 사진입니다.');
  var auth = { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
  var isImg = function (r) { return r.getResponseCode() === 200 && /^image\//.test(r.getBlob().getContentType() || ''); };
  var blob = null;
  // 1) 드라이브 썸네일 서버에서 1600px 버전 (원본보다 훨씬 가벼움)
  var r1 = UrlFetchApp.fetch('https://drive.google.com/thumbnail?sz=w1600&id=' + encodeURIComponent(id), auth);
  if (isImg(r1)) blob = r1.getBlob();
  // 2) Drive API 의 thumbnailLink 크기를 키워서
  if (!blob) {
    try {
      var meta = JSON.parse(UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?fields=thumbnailLink', auth).getContentText());
      if (meta.thumbnailLink) {
        var r2 = UrlFetchApp.fetch(meta.thumbnailLink.replace(/=s\d+$/, '=s1600'), auth);
        if (isImg(r2)) blob = r2.getBlob();
      }
    } catch (e) { /* 다음 방법으로 */ }
  }
  // 3) 마지막 수단: 원본
  if (!blob) blob = DriveApp.getFileById(id).getBlob();
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}

// ---------- 급식 (나이스) ----------
var NEIS = 'https://open.neis.go.kr/hub/';

function neis_(service, params) {
  var q = ['Type=json', 'pIndex=1', 'pSize=' + (CONFIG.NEIS_KEY ? 100 : 5)];
  if (CONFIG.NEIS_KEY) q.push('KEY=' + encodeURIComponent(CONFIG.NEIS_KEY));
  Object.keys(params).forEach(function (k) { q.push(k + '=' + encodeURIComponent(params[k])); });
  var res = UrlFetchApp.fetch(NEIS + service + '?' + q.join('&'), { muteHttpExceptions: true });
  var j = JSON.parse(res.getContentText());
  if (!j[service]) {
    var code = j.RESULT && j.RESULT.CODE;
    if (code === 'INFO-200') return [];  // 데이터 없음 (방학·주말)
    throw new Error('나이스 ' + (j.RESULT ? j.RESULT.CODE + ' ' + j.RESULT.MESSAGE : res.getResponseCode()));
  }
  return (j[service][1] && j[service][1].row) || [];
}

// 학교 코드는 한 번 찾으면 저장해 둡니다.
function schoolCode_(sch) {
  var props = PropertiesService.getScriptProperties();
  var key = 'SCHOOL3_' + sch.region + '_' + sch.name;
  var saved = props.getProperty(key);
  if (saved) return JSON.parse(saved);
  var rows = neis_('schoolInfo', { SCHUL_NM: sch.name });
  var hit = rows.filter(function (r) {
    return r.SCHUL_NM === sch.name && (!sch.region || String(r.LCTN_SC_NM).indexOf(sch.region) >= 0 || String(r.ORG_RDNMA).indexOf(sch.region) >= 0);
  })[0];
  if (!hit) throw new Error(sch.name + ' 을(를) 나이스에서 찾지 못했습니다.');
  var code = { atpt: hit.ATPT_OFCDC_SC_CODE, school: hit.SD_SCHUL_CODE, kind: hit.SCHUL_KND_SC_NM || '', home: hit.HMPG_ADRES || '' };
  props.setProperty(key, JSON.stringify(code));
  return code;
}

function ymd_(d) { return Utilities.formatDate(d, 'Asia/Seoul', 'yyyyMMdd'); }

// 학교마다 "다음 급식" 하루치 중식을 돌려줍니다. 오후 1시 반이 지나면 다음 날 급식을 보여줍니다.
function apiMeals(key) {
  check_(key);
  if (!CONFIG.SCHOOLS || !CONFIG.SCHOOLS.length) return [];
  var cache = CacheService.getScriptCache();
  var now = new Date();
  var from = afterCutoff_(CONFIG.MEAL_CUTOFF || '13:30') ? new Date(now.getTime() + 86400000) : now;
  var cacheKey = 'meals_' + ymd_(from) + '_' + CONFIG.SCHOOLS.map(function (x) { return x.name; }).join(',');
  var hit = cache.get(cacheKey);
  if (hit) return JSON.parse(hit);

  var out = CONFIG.SCHOOLS.map(function (sch) {
    try {
      var c = schoolCode_(sch);
      var rows = neis_('mealServiceDietInfo', {
        ATPT_OFCDC_SC_CODE: c.atpt, SD_SCHUL_CODE: c.school, MMEAL_SC_CODE: '2',
        MLSV_FROM_YMD: ymd_(from), MLSV_TO_YMD: ymd_(new Date(from.getTime() + 9 * 86400000))
      }).filter(function (r) { return String(r.MMEAL_SC_CODE) === '2' || r.MMEAL_SC_NM === '중식'; });
      rows.sort(function (a, b) { return a.MLSV_YMD < b.MLSV_YMD ? -1 : 1; });
      var r = rows[0];
      if (!r) return { label: sch.label, date: null, menu: [] };
      var menu = String(r.DDISH_NM).split(/<br\s*\/?>/i).map(function (m) {
        return m.replace(/\([\d.\s]+\)/g, '').replace(/[\d.]+$/, '').replace(/\*/g, '').trim();
      }).filter(Boolean);
      var y = r.MLSV_YMD;
      return { label: sch.label, date: y.slice(0, 4) + '-' + y.slice(4, 6) + '-' + y.slice(6, 8), menu: menu, kcal: r.CAL_INFO || '' };
    } catch (e) {
      return { label: sch.label, error: e.message, menu: [] };
    }
  });
  if (!out.some(function (m) { return m.error; })) cache.put(cacheKey, JSON.stringify(out), 3 * 3600);
  return out;
}

function afterCutoff_(hhmm) {
  var m = String(hhmm).match(/(\d{1,2})\D?(\d{2})?/);
  var cut = m ? Number(m[1]) * 100 + Number(m[2] || 0) : 1330;
  return Number(Utilities.formatDate(new Date(), 'Asia/Seoul', 'HHmm')) >= cut;
}

// ---------- 시간표 (나이스) ----------
// 아이마다 "다음 등교일" 시간표. 오후(기본 3시)가 지나면 다음 날부터 찾습니다. 방학·주말은 다음 등교일로.
function apiTimetable(key) {
  check_(key);
  var list = CONFIG.STUDENTS || [];
  if (!list.length) return [];
  var now = new Date();
  var from = afterCutoff_(CONFIG.TT_CUTOFF || '15:00') ? new Date(now.getTime() + 86400000) : now;
  var cache = CacheService.getScriptCache();
  var ck = 'tt_' + ymd_(from) + '_' + list.map(function (x) { return x.school + x.grade + '-' + x.cls; }).join(',');
  var hit = cache.get(ck);
  if (hit) return JSON.parse(hit);
  var out = list.map(function (st) {
    var base = { name: st.name, grade: st.grade, cls: st.cls, school: st.school };
    try {
      var c = schoolCode_({ name: st.school, region: st.region });
      var svc = /고등/.test(c.kind || st.school) ? 'hisTimetable' : /중학/.test(c.kind || st.school) ? 'misTimetable' : 'elsTimetable';
      var rows = neis_(svc, {
        ATPT_OFCDC_SC_CODE: c.atpt, SD_SCHUL_CODE: c.school, GRADE: String(st.grade), CLASS_NM: String(st.cls),
        TI_FROM_YMD: ymd_(from), TI_TO_YMD: ymd_(new Date(from.getTime() + 10 * 86400000))
      });
      if (!rows.length) { base.periods = []; return base; }
      var day = rows.map(function (r) { return r.ALL_TI_YMD; }).sort()[0];
      base.date = day.slice(0, 4) + '-' + day.slice(4, 6) + '-' + day.slice(6, 8);
      base.periods = rows.filter(function (r) { return r.ALL_TI_YMD === day; })
        .sort(function (a, b) { return Number(a.PERIO) - Number(b.PERIO); })
        .map(function (r) { return { p: Number(r.PERIO), s: String(r.ITRT_CNTNT || '').replace(/^[-\s]+/, '').trim() }; })
        .filter(function (x, i, arr) { return x.s && (i === 0 || arr[i - 1].p !== x.p); });
      return base;
    } catch (e) {
      base.error = e.message; base.periods = [];
      return base;
    }
  });
  if (!out.some(function (x) { return x.error; })) cache.put(ck, JSON.stringify(out), 3 * 3600);
  return out;
}

// ---------- 학사일정 (나이스) ----------
function apiSchoolEvents(key) {
  check_(key);
  if (CONFIG.SCHOOL_EVENTS === false) return [];
  var schools = {};
  (CONFIG.SCHOOLS || []).forEach(function (s) { schools[s.name] = { label: s.label, region: s.region }; });
  (CONFIG.STUDENTS || []).forEach(function (s) { if (!schools[s.school]) schools[s.school] = { label: s.school.replace(/등학교|학교/, ''), region: s.region }; });
  var from = new Date(), to = new Date(from.getTime() + (CONFIG.CALENDAR_DAYS || 14) * 86400000);
  var cache = CacheService.getScriptCache();
  var ck = 'sched_' + ymd_(from) + '_' + Object.keys(schools).join(',');
  var hit = cache.get(ck);
  if (hit) return JSON.parse(hit);
  var out = [];
  Object.keys(schools).forEach(function (name) {
    try {
      var c = schoolCode_({ name: name, region: schools[name].region });
      neis_('SchoolSchedule', { ATPT_OFCDC_SC_CODE: c.atpt, SD_SCHUL_CODE: c.school, AA_FROM_YMD: ymd_(from), AA_TO_YMD: ymd_(to) })
        .forEach(function (r) {
          var t = String(r.EVENT_NM || '').trim();
          if (!t || /토요휴업일/.test(t)) return;
          var d = String(r.AA_YMD);
          out.push({ title: t, date: d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8), school: schools[name].label, off: /휴업/.test(r.SBTR_DD_SC_NM || '') });
        });
    } catch (e) { Logger.log('학사일정 오류 ' + name + ': ' + e.message); }
  });
  cache.put(ck, JSON.stringify(out), 6 * 3600);
  return out;
}

// ---------- 학교 공지사항 (학교 홈페이지 게시판 제목 읽기) ----------
// 나이스 API 에는 공지사항이 없어서, 학교 홈페이지 게시판 목록 화면에서 제목과 날짜만 읽어옵니다.
// 홈페이지 구조가 바뀌면 멈출 수 있어요. 그때는 시트 '학교 공지' 탭에 게시판 주소를 직접 넣어보세요.
var UA = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 8.1.0; SM-P580) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Safari/537.36' };

// 학교 홈페이지는 처음 들어올 때 세션 쿠키를 주고 같은 주소로 되돌려 보내는(302) 경우가 많아요.
// UrlFetchApp 은 쿠키를 기억하지 않아서 그대로는 302 에 멈추므로, 쿠키를 들고 직접 따라갑니다.
function fetchSite_(url) {
  var jar = {}, last = null;
  for (var hop = 0; hop < 8; hop++) {
    var cookie = Object.keys(jar).map(function (k) { return k + '=' + jar[k]; }).join('; ');
    var h = { 'User-Agent': UA['User-Agent'], 'Accept': 'text/html,application/xhtml+xml', 'Accept-Language': 'ko-KR,ko;q=0.9' };
    if (cookie) h.Cookie = cookie;
    var res = UrlFetchApp.fetch(url, { headers: h, followRedirects: false, muteHttpExceptions: true });
    var hd = res.getAllHeaders(), sc = hd['Set-Cookie'] || hd['set-cookie'];
    [].concat(sc || []).forEach(function (c) { var m = String(c).match(/^\s*([^=;\s]+)=([^;]*)/); if (m) jar[m[1]] = m[2]; });
    var code = res.getResponseCode();
    last = { code: code, url: url };
    if (code >= 300 && code < 400) {
      var loc = hd['Location'] || hd['location'];
      if (!loc) break;
      url = absUrl_(url, String([].concat(loc)[0]));
      last.loc = url;
      continue;
    }
    last.html = res.getContentText('UTF-8');
    return last;
  }
  var why = last && last.loc ? ' → ' + last.loc.slice(0, 90) : '';
  throw new Error('홈페이지가 계속 다른 곳으로 보내요 (응답 ' + (last ? last.code : '?') + why + ')');
}

function boardsList_() {
  if (CONFIG.BOARDS && CONFIG.BOARDS.length) return CONFIG.BOARDS;
  var out = [];
  (CONFIG.SCHOOLS || []).forEach(function (x) { out.push({ school: x.name, board: '공지사항', url: '' }, { school: x.name, board: '가정통신문', url: '' }); });
  return out;
}

function stripTags_(h) {
  return String(h).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ').trim();
}
function absUrl_(base, href) {
  if (/^https?:\/\//i.test(href)) return href;
  var m = base.match(/^(https?:\/\/[^\/]+)(\/[^?#]*)?/);
  if (!m) return href;
  if (href.charAt(0) === '/') return m[1] + href;
  return m[1] + (m[2] || '/').replace(/[^\/]*$/, '') + href;
}

// 홈페이지 메뉴에서 '공지사항' 같은 이름의 링크를 찾아 게시판 주소를 알아냅니다 (찾으면 저장).
function findBoardUrl_(schoolName, boardName) {
  var props = PropertiesService.getScriptProperties();
  var pk = 'BOARD_' + schoolName + '_' + boardName;
  var saved = props.getProperty(pk);
  if (saved) return saved;
  var sch = (CONFIG.SCHOOLS || []).filter(function (x) { return x.name === schoolName; })[0] ||
    (CONFIG.STUDENTS || []).filter(function (x) { return x.school === schoolName; }).map(function (x) { return { name: x.school, region: x.region }; })[0] ||
    { name: schoolName, region: '' };
  var home = schoolCode_({ name: sch.name, region: sch.region }).home;
  if (!home) throw new Error('나이스에 홈페이지 주소가 없어요');
  if (!/^https?:/i.test(home)) home = 'https://' + home.replace(/^\/+/, '');
  var got = fetchSite_(home), html = got.html || '';
  home = got.url;
  var re = /<a\b[^>]*href\s*=\s*["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, m, found = null;
  while ((m = re.exec(html)) !== null) {
    var text = stripTags_(m[2]);
    if (text.replace(/\s/g, '') === boardName.replace(/\s/g, '') || (text.indexOf(boardName) >= 0 && text.length <= boardName.length + 4)) {
      if (!/javascript:/i.test(m[1])) { found = absUrl_(home, m[1].replace(/&amp;/g, '&')); break; }
    }
  }
  if (!found) throw new Error('홈페이지에서 "' + boardName + '" 메뉴를 못 찾았어요. 시트 \'학교 공지\' C열에 게시판 주소를 넣어주세요');
  props.setProperty(pk, found);
  return found;
}

// 게시판 목록 화면에서 "제목 + 날짜" 가 있는 줄을 골라냅니다.
function parseBoard_(html) {
  var rows = html.match(/<tr\b[\s\S]*?<\/tr>/gi) || html.match(/<li\b[\s\S]*?<\/li>/gi) || [];
  var out = [], seen = {};
  rows.forEach(function (row) {
    var dm = stripTags_(row).match(/(20\d{2})[.\-\/](\d{1,2})[.\-\/](\d{1,2})/);
    if (!dm) return;
    var links = row.match(/<a\b[\s\S]*?<\/a>/gi) || [];
    var title = '', link = '';
    links.forEach(function (a) {
      var t = stripTags_(a).replace(/\s*(새\s*글|new|N)\s*$/i, '').trim();
      if (t.length > title.length) { title = t; link = a.match(/^<a\b[^>]*>/i)[0]; }
    });
    if (!title) {
      var cell = (row.match(/<td[^>]*(?:subject|title|ta_l|left)[^>]*>([\s\S]*?)<\/td>/i) || [])[1];
      if (cell) title = stripTags_(cell);
    }
    if (!title || title.length < 3 || seen[title]) return;
    seen[title] = 1;
    var date = dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2);
    // 글 주소: href 가 진짜 주소면 그대로, 자바스크립트면 그 안의 글 번호(nttSn)를 꺼내 둡니다.
    var href = (link.match(/href\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
    href = href.replace(/&amp;/g, '&');
    var nums = ((link.match(/\(([^)]*)\)/) || [])[1] || '').match(/\d{4,}/g) || [];  // fnView('게시판번호','글번호') → 마지막 숫자
    var sn = (link.match(/nttSn=(\d+)/i) || link.match(/data-(?:id|sn|ntt-?sn)\s*=\s*["']?(\d{3,})/i) || [])[1] || nums[nums.length - 1] || '';
    out.push({ title: title.slice(0, 80), date: date, href: /^(javascript:|#|$)/i.test(href) ? '' : href, sn: sn, pinned: /notice|공지|ico_notice/i.test(row.slice(0, 400)) && !/^\s*<tr[^>]*>\s*<td[^>]*>\s*\d+\s*<\/td>/i.test(row) });
  });
  out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  return out;
}

function apiNotices(key) {
  check_(key);
  var boards = boardsList_();
  if (!boards.length) return [];
  var cache = CacheService.getScriptCache();
  var ck = 'notice2_' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(boards))).slice(0, 16);
  var hit = cache.get(ck);
  if (hit) return JSON.parse(hit);
  var labelOf = function (name) {
    var s = (CONFIG.SCHOOLS || []).filter(function (x) { return x.name === name; })[0];
    return s ? s.label : name.replace(/등학교|학교/, '');
  };
  var out = boards.map(function (b) {
    var item = { school: labelOf(b.school), board: b.board, items: [] };
    try {
      var url = b.url || findBoardUrl_(b.school, b.board);
      if (b.url && !/^https?:/i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
      var got = fetchSite_(url), rc = got.code;
      if (rc === 403 || rc === 401) throw new Error('학교 홈페이지가 구글 서버 접속을 막았어요 (응답 ' + rc + ')');
      if (rc !== 200) throw new Error('홈페이지 응답 ' + rc);
      item.items = parseBoard_(got.html).slice(0, 8).map(function (x) {
        var link = x.href ? absUrl_(got.url, x.href)
          : x.sn && /selectNttList\.do/i.test(got.url) ? got.url.replace(/selectNttList\.do/i, 'selectNttInfo.do').replace(/([?&])nttSn=\d+&?/i, '$1') + '&nttSn=' + x.sn : '';
        return { title: x.title, date: x.date, pinned: x.pinned, link: link };
      });
      if (!item.items.length) item.error = '목록을 읽지 못했어요 (홈페이지 구조가 달라요)';
    } catch (e) {
      item.error = e.message;
    }
    return item;
  });
  // 하나라도 실패하면 10분만 기억해서, 시트에 주소를 고치면 금방 다시 시도해요.
  var anyErr = out.some(function (b) { return b.error; });
  cache.put(ck, JSON.stringify(out), anyErr ? 600 : 3600);
  return out;
}

// 본문 칸 이름을 모를 때: 링크(메뉴)가 적고 글자가 가장 많은 <div>/<td> 를 고릅니다.
function guessBody_(html) {
  var cands = [], re = /<(div|td|article|section)\b[^>]*>/gi, m, n = 0;
  html = html.replace(/<(header|nav|footer)\b[\s\S]*?<\/\1>/gi, '');
  while ((m = re.exec(html)) !== null && n++ < 800) {
    var tag = m[1].toLowerCase(), start = m.index + m[0].length, depth = 1, tr = new RegExp('<(\\/?)' + tag + '\\b[^>]*>', 'gi'), t;
    tr.lastIndex = start;
    while (depth && (t = tr.exec(html)) !== null) depth += t[1] ? -1 : 1;
    if (!t) continue;
    var inner = html.slice(start, t.index);
    var text = stripTags_(inner).length;
    var links = (inner.match(/<a\b[\s\S]*?<\/a>/gi) || []).reduce(function (a, x) { return a + stripTags_(x).length; }, 0);
    var forms = (inner.match(/<(input|select|button|li)\b/gi) || []).length;
    var score = text - 3 * links - 20 * forms;
    if (score > 40) cands.push({ s: score, len: text, html: inner });
  }
  if (!cands.length) return '';
  // 점수가 높은 칸 가운데, 점수를 거의 다 가진 가장 작은(안쪽) 칸 = 본문
  var top = Math.max.apply(null, cands.map(function (c) { return c.s; }));
  var pick = cands.filter(function (c) { return c.s >= top * 0.7; }).sort(function (a, b) { return a.len - b.len; })[0];
  return pick.html;
}

// 학교 소식 글 속 그림을 받아서 화면에 띄울 수 있게 돌려줘요 (설정한 학교 홈페이지 그림만)
function apiNoticeImage(key, url, from) {
  check_(key);
  var host = (String(url).match(/^https?:\/\/([^\/?#]+)/i) || [])[1];
  var ok = host && boardsList_().concat(CONFIG.SCHOOL_GALLERY_URL ? [{ url: CONFIG.SCHOOL_GALLERY_URL }] : []).some(function (b) {
    var u = b.url || PropertiesService.getScriptProperties().getProperty('BOARD_' + b.school + '_' + b.board) || '';
    return (u.match(/^https?:\/\/([^\/?#]+)/i) || [])[1] === host;
  });
  if (!ok) throw new Error('설정한 학교 홈페이지 그림만 열 수 있어요');
  var rs = UrlFetchApp.fetch(url, { headers: { 'User-Agent': UA['User-Agent'], 'Referer': from || url }, followRedirects: true, muteHttpExceptions: true });
  var b = rs.getBlob(), ct = b.getContentType() || '';
  if (rs.getResponseCode() !== 200 || !/^image\//.test(ct)) throw new Error('그림을 못 가져왔어요 (' + rs.getResponseCode() + ')');
  if (b.getBytes().length > 4 * 1024 * 1024) throw new Error('그림이 너무 커요');
  return 'data:' + ct + ';base64,' + Utilities.base64Encode(b.getBytes());
}

// 학교 소식 글 하나의 본문과 첨부 파일 이름을 읽어요. 설정한 학교 홈페이지 주소만 엽니다.
function apiNoticeBody(key, link) {
  check_(key);
  var host = (String(link).match(/^https?:\/\/([^\/?#]+)/i) || [])[1];
  if (!host) throw new Error('글 주소가 없어요');
  var ok = boardsList_().some(function (b) {
    var u = b.url || PropertiesService.getScriptProperties().getProperty('BOARD_' + b.school + '_' + b.board) || '';
    return (u.match(/^https?:\/\/([^\/?#]+)/i) || [])[1] === host;
  });
  if (!ok) throw new Error('설정한 학교 홈페이지의 글만 열 수 있어요');
  var c = CacheService.getScriptCache(), ck = 'ntb3_' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, link)).slice(0, 16);
  var hit = c.get(ck); if (hit) return JSON.parse(hit);
  var got = fetchSite_(link), html = got.html || '';
  if (got.code !== 200) throw new Error('학교 홈페이지 응답 ' + got.code);
  html = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, '');
  var files = [], seen = {}, m, fre = /<a\b([^>]*(?:download|atchFile|fileDown|FileDown|fileSn|\.pdf)[^>]*)>([\s\S]*?)<\/a>/gi;
  while ((m = fre.exec(html)) !== null) {
    var fn = stripTags_(m[2]).replace(/^(첨부\s*파일|다운로드|내려받기|미리보기|바로보기)\s*/, '').trim();
    var fh = ((m[1].match(/href\s*=\s*["']([^"']+)["']/i) || [])[1] || '').replace(/&amp;/g, '&');
    if (fn && fn.length > 2 && !seen[fn] && /\.[a-z0-9]{2,5}\b/i.test(fn)) {
      seen[fn] = 1;
      files.push({ name: fn.slice(0, 80), url: fh && !/^(javascript:|#)/i.test(fh) ? absUrl_(got.url, fh) : '', pdf: /\.pdf\b/i.test(fn) });
    }
  }
  var body = '';
  var cre = /<(div|td|section)\b[^>]*(?:class|id)\s*=\s*["'][^"']*(?:bbsV_cont|view_con|viewCon|bbs_con|nttCn|ntt_cn|board_view_con|view_content|viewContent|bbs-view-content|txt_area|substance|contents?_?view)[^"']*["'][^>]*>([\s\S]*?)<\/\1>/i;
  var cm = cre.exec(html);
  if (cm) {
    // 안쪽에 같은 태그가 겹쳐 있어도 끝까지 잘라내요.
    var tag = cm[1].toLowerCase(), start = cm.index + cm[0].indexOf('>') + 1, depth = 1, tr = new RegExp('<(\\/?)' + tag + '\\b[^>]*>', 'gi'), t2;
    tr.lastIndex = start;
    while (depth && (t2 = tr.exec(html)) !== null) depth += t2[1] ? -1 : 1;
    body = html.slice(start, t2 ? t2.index : html.length);
  }
  if (!stripTags_(body) && !/<img\b/i.test(body)) body = guessBody_(html);  // 이름표로 못 찾으면 글자가 가장 많은 칸을 본문으로
  // 본문 속 그림 (가정통신문을 그림으로 올리는 학교도 있어요)
  var imgs = [], im, ire = /<img\b[^>]*?src\s*=\s*["']([^"']+)["']/gi;
  while ((im = ire.exec(body)) !== null && imgs.length < 6) {
    var isrc = im[1].replace(/&amp;/g, '&');
    if (/^data:|icon|btn|blank|bullet|\.gif(\?|$)/i.test(isrc)) continue;
    var iabs = absUrl_(got.url, isrc); if (imgs.indexOf(iabs) < 0) imgs.push(iabs);
  }
  body = String(body).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h\d)>/gi, '\n');
  body = stripTags_(body.replace(/\n/g, ' @@NL@@ ')).replace(/(\s*@@NL@@\s*)+/g, '\n').trim();
  // 제목·날짜 같은 머리말이 같이 잡히면 그대로 두고, 너무 길면 자르기
  files.forEach(function (f) { if (f.url && /\.(jpe?g|png|webp|bmp)\b/i.test(f.name) && imgs.length < 6 && imgs.indexOf(f.url) < 0) imgs.push(f.url); });  // 그림 첨부도
  var out = { body: body.slice(0, 3000), files: files.slice(0, 10), images: imgs };
  if (!out.body && !out.files.length && !out.images.length) throw new Error('글 화면에서 본문을 찾지 못했어요');
  if (!out.body && out.files.some(function (f) { return f.pdf; })) out.pdfOnly = true;
  c.put(ck, JSON.stringify(out), 3600);
  return out;
}

// ---------- 오늘의 영어 단어 ----------
// 설정 시트 '영어 단어' 탭에서 단어를 더하거나 고칠 수 있어요. 날짜마다 정해진 순서로 돌아갑니다.
var DEFAULT_WORDS = [
  ["brave", "용감한", "She was brave enough to sing on the stage.", "그녀는 무대에서 노래할 만큼 용감했다.", "초"],
  ["curious", "호기심이 많은", "My little brother is curious about everything.", "내 남동생은 모든 것에 호기심이 많다.", "중"],
  ["borrow", "빌리다", "Can I borrow your eraser for a minute?", "잠깐 네 지우개 좀 빌려도 될까?", "초"],
  ["achieve", "이루다, 달성하다", "You can achieve your goal if you keep trying.", "계속 노력하면 목표를 이룰 수 있다.", "중"],
  ["habit", "습관", "Reading before bed is a good habit.", "자기 전에 책 읽는 것은 좋은 습관이다.", "초"],
  ["environment", "환경", "We should protect the environment for the future.", "우리는 미래를 위해 환경을 보호해야 한다.", "중"],
  ["weather", "날씨", "The weather is cold but sunny today.", "오늘 날씨는 춥지만 맑다.", "초"],
  ["imagine", "상상하다", "Imagine a world without smartphones.", "스마트폰이 없는 세상을 상상해 봐.", "중"],
  ["promise", "약속하다, 약속", "I promise to clean my room after dinner.", "저녁 먹고 방 청소하기로 약속할게.", "초"],
  ["difference", "차이", "Can you find the difference between the two pictures?", "두 그림의 차이를 찾을 수 있니?", "중"],
  ["library", "도서관", "We study together at the library on Saturdays.", "우리는 토요일마다 도서관에서 같이 공부한다.", "초"],
  ["experience", "경험", "Camping was a great experience for us.", "캠핑은 우리에게 멋진 경험이었다.", "중"],
  ["delicious", "아주 맛있는", "Mom's kimchi stew is really delicious.", "엄마의 김치찌개는 정말 맛있다.", "초"],
  ["patient", "참을성 있는", "Be patient. The bus will come soon.", "조금만 참아. 버스가 곧 올 거야.", "중"],
  ["practice", "연습하다", "I practice the piano for thirty minutes every day.", "나는 매일 30분씩 피아노를 연습한다.", "초"],
  ["explain", "설명하다", "Can you explain this word to me?", "이 단어를 나한테 설명해 줄 수 있어?", "중"],
  ["prepare", "준비하다", "Let's prepare our bags for tomorrow.", "내일 가방을 미리 챙기자.", "초"],
  ["journey", "여행, 여정", "The journey to Seoul took four hours.", "서울까지 가는 길은 네 시간이 걸렸다.", "중"],
  ["together", "함께", "Our family eats dinner together.", "우리 가족은 저녁을 함께 먹는다.", "초"],
  ["success", "성공", "Practice is the key to success.", "연습이 성공의 열쇠다.", "중"],
  ["favorite", "가장 좋아하는", "What is your favorite subject?", "가장 좋아하는 과목이 뭐야?", "초"],
  ["polite", "예의 바른", "It is polite to say thank you.", "고맙다고 말하는 것은 예의 바른 일이다.", "중"],
  ["solve", "풀다, 해결하다", "He solved the math problem by himself.", "그는 혼자서 수학 문제를 풀었다.", "초"],
  ["information", "정보", "The Internet has a lot of information.", "인터넷에는 정보가 아주 많다.", "중"],
  ["important", "중요한", "Sleep is important for growing kids.", "잠은 자라는 아이들에게 중요하다.", "초"],
  ["honest", "정직한", "An honest friend tells you the truth.", "정직한 친구는 너에게 사실을 말해 준다.", "중"],
  ["decide", "결정하다", "We decided to go to the beach this weekend.", "우리는 이번 주말에 바닷가에 가기로 했다.", "초"],
  ["climate", "기후", "The climate is getting warmer every year.", "기후가 해마다 따뜻해지고 있다.", "중"],
  ["healthy", "건강한", "Vegetables help you stay healthy.", "채소는 건강을 지키는 데 도움이 된다.", "초"],
  ["schedule", "일정, 시간표", "Check your schedule before you go to bed.", "자기 전에 일정을 확인해.", "중"],
  ["remember", "기억하다", "Do you remember your first day of school?", "학교 첫날을 기억하니?", "초"],
  ["volunteer", "자원봉사하다", "My sister volunteers at the library.", "우리 언니는 도서관에서 자원봉사를 한다.", "중"],
  ["island", "섬", "Geoje is a big and beautiful island.", "거제는 크고 아름다운 섬이다.", "초"],
  ["discover", "발견하다", "Scientists discovered a new kind of fish.", "과학자들이 새로운 종류의 물고기를 발견했다.", "중"],
  ["protect", "보호하다", "A helmet protects your head.", "헬멧은 머리를 보호해 준다.", "초"],
  ["opinion", "의견", "What is your opinion about this movie?", "이 영화에 대한 네 의견은 뭐야?", "중"],
  ["exercise", "운동하다, 운동", "Let's exercise for ten minutes after school.", "방과 후에 10분만 운동하자.", "초"],
  ["necessary", "필요한", "Water is necessary for all living things.", "물은 모든 생물에게 필요하다.", "중"],
  ["ocean", "바다, 대양", "Whales live in the ocean.", "고래는 바다에 산다.", "초"],
  ["improve", "나아지다, 향상시키다", "Reading every day will improve your English.", "매일 읽으면 영어 실력이 늘 거야.", "중"],
  ["careful", "조심하는", "Be careful when you cross the street.", "길을 건널 때 조심해.", "초"],
  ["result", "결과", "I was happy with my test result.", "나는 시험 결과에 만족했다.", "중"],
  ["neighbor", "이웃", "Our neighbor gave us some oranges.", "이웃이 우리에게 귤을 좀 주었다.", "초"],
  ["comfortable", "편안한", "This sofa is very comfortable.", "이 소파는 정말 편하다.", "중"],
  ["tired", "피곤한", "I was tired after the soccer game.", "축구 경기가 끝나고 나는 피곤했다.", "초"],
  ["energy", "에너지, 힘", "Turn off the lights to save energy.", "에너지를 아끼려면 불을 꺼.", "중"],
  ["invite", "초대하다", "I want to invite my friends to my birthday party.", "생일 파티에 친구들을 초대하고 싶다.", "초"],
  ["advice", "조언", "My teacher gave me good advice.", "선생님이 좋은 조언을 해 주셨다.", "중"],
  ["festival", "축제", "The town festival starts next Friday.", "마을 축제가 다음 주 금요일에 시작한다.", "초"],
  ["possible", "가능한", "Is it possible to finish this by tonight?", "오늘 밤까지 이걸 끝내는 게 가능할까?", "중"],
  ["share", "나누다, 함께 쓰다", "Let's share the pizza with everyone.", "피자를 모두와 나눠 먹자.", "초"],
  ["population", "인구", "The population of Korea is about fifty million.", "한국의 인구는 약 5천만 명이다.", "중"],
  ["believe", "믿다", "I believe you can do it!", "나는 네가 해낼 수 있다고 믿어!", "초"],
  ["confident", "자신감 있는", "She felt confident before the speech.", "그녀는 발표 전에 자신감을 느꼈다.", "중"],
  ["hungry", "배고픈", "I'm so hungry. What's for dinner?", "너무 배고파. 저녁 뭐야?", "초"],
  ["ability", "능력", "Everyone has a special ability.", "누구에게나 특별한 능력이 있다.", "중"],
  ["mistake", "실수", "Everyone makes mistakes.", "누구나 실수를 한다.", "초"],
  ["affect", "영향을 주다", "Sleep affects your mood.", "잠은 기분에 영향을 준다.", "중"],
  ["noisy", "시끄러운", "The classroom was noisy during lunch time.", "점심시간에 교실이 시끄러웠다.", "초"],
  ["attention", "주의, 관심", "Please pay attention in class.", "수업 시간에 집중해 주세요.", "중"],
  ["gather", "모이다, 모으다", "Let's gather in the living room at seven.", "7시에 거실에 모이자.", "초"],
  ["avoid", "피하다", "Try to avoid junk food.", "정크푸드는 피하도록 해.", "중"],
  ["thankful", "감사하는", "I'm thankful for my family.", "나는 우리 가족에게 감사한다.", "초"],
  ["compare", "비교하다", "Compare the two answers carefully.", "두 답을 꼼꼼히 비교해 봐.", "중"],
  ["apple", "사과", "I eat an apple every morning.", "나는 매일 아침 사과를 먹는다.", "초"],
  ["culture", "문화", "Learning about other cultures is fun.", "다른 나라의 문화를 배우는 것은 재미있다.", "중"],
  ["busy", "바쁜", "Dad is busy with work today.", "아빠는 오늘 일 때문에 바쁘다.", "초"],
  ["develop", "발달시키다, 개발하다", "Reading helps you develop your thinking.", "독서는 생각하는 힘을 기르는 데 도움이 된다.", "중"],
  ["cousin", "사촌", "My cousin lives in Busan.", "내 사촌은 부산에 산다.", "초"],
  ["effort", "노력", "Your effort will pay off.", "네 노력은 보답받을 거야.", "중"],
  ["dream", "꿈", "My dream is to be a scientist.", "내 꿈은 과학자가 되는 것이다.", "초"],
  ["express", "표현하다", "It's okay to express your feelings.", "감정을 표현해도 괜찮아.", "중"],
  ["early", "일찍, 이른", "I got up early this morning.", "나는 오늘 아침 일찍 일어났다.", "초"],
  ["goal", "목표", "My goal this year is to read 30 books.", "올해 내 목표는 책 30권 읽기다.", "중"],
  ["famous", "유명한", "This restaurant is famous for its noodles.", "이 식당은 국수로 유명하다.", "초"],
  ["include", "포함하다", "The price includes breakfast.", "가격에 아침 식사가 포함되어 있다.", "중"],
  ["garden", "정원", "Grandma grows tomatoes in her garden.", "할머니는 정원에서 토마토를 기르신다.", "초"],
  ["knowledge", "지식", "Books give us knowledge.", "책은 우리에게 지식을 준다.", "중"],
  ["homework", "숙제", "Did you finish your homework?", "숙제 다 했니?", "초"],
  ["local", "지역의", "We buy fish at the local market.", "우리는 동네 시장에서 생선을 산다.", "중"],
  ["interesting", "재미있는, 흥미로운", "This book is really interesting.", "이 책은 정말 재미있다.", "초"],
  ["major", "주요한, 큰", "Traffic is a major problem in big cities.", "교통은 대도시의 큰 문제다.", "중"],
  ["kind", "친절한", "Our teacher is very kind.", "우리 선생님은 아주 친절하시다.", "초"],
  ["prefer", "더 좋아하다", "I prefer summer to winter.", "나는 겨울보다 여름이 더 좋다.", "중"],
  ["late", "늦은, 늦게", "Don't be late for school.", "학교에 늦지 마.", "초"],
  ["reduce", "줄이다", "We should reduce plastic waste.", "플라스틱 쓰레기를 줄여야 한다.", "중"],
  ["museum", "박물관", "We visited a science museum.", "우리는 과학 박물관에 갔다.", "초"],
  ["respect", "존중하다", "Respect your friends' ideas.", "친구들의 생각을 존중해.", "중"],
  ["question", "질문", "May I ask a question?", "질문 하나 해도 될까요?", "초"],
  ["similar", "비슷한", "My sister and I have similar hobbies.", "언니와 나는 취미가 비슷하다.", "중"],
  ["rainy", "비가 오는", "It's rainy, so take an umbrella.", "비가 오니까 우산 챙겨.", "초"],
  ["support", "지지하다, 돕다", "My parents always support me.", "부모님은 항상 나를 응원해 주신다.", "중"],
  ["season", "계절", "Which season do you like best?", "어느 계절을 가장 좋아해?", "초"],
  ["various", "다양한", "The store sells various kinds of snacks.", "그 가게는 다양한 과자를 판다.", "중"],
  ["teach", "가르치다", "Can you teach me how to swim?", "수영하는 법 좀 가르쳐 줄래?", "초"],
  ["worry", "걱정하다", "Don't worry. You'll do fine.", "걱정하지 마. 잘할 거야.", "중"],
  ["vacation", "방학, 휴가", "Winter vacation starts next week.", "겨울방학이 다음 주에 시작한다.", "초"],
  ["allow", "허락하다", "Mom allowed me to play games for an hour.", "엄마가 한 시간 동안 게임을 허락하셨다.", "중"],
  ["wash", "씻다", "Wash your hands before eating.", "먹기 전에 손을 씻어.", "초"],
  ["chance", "기회", "This is a good chance to make new friends.", "이건 새 친구를 사귈 좋은 기회다.", "중"],
  ["young", "어린, 젊은", "My dog is still young.", "우리 개는 아직 어리다.", "초"],
  ["create", "만들다, 창조하다", "Let's create a poster for the festival.", "축제 포스터를 만들어 보자.", "중"],
  ["angry", "화난", "Why are you angry?", "왜 화가 났어?", "초"],
  ["during", "~동안", "Don't use your phone during class.", "수업 중에는 휴대폰을 쓰지 마.", "중"],
  ["bridge", "다리", "Geoje has a long bridge to Busan.", "거제에는 부산으로 가는 긴 다리가 있다.", "초"],
  ["clean", "깨끗한, 청소하다", "Let's clean the living room together.", "같이 거실을 청소하자.", "초"],
  ["draw", "그리다", "She likes to draw animals.", "그녀는 동물 그리기를 좋아한다.", "초"],
  ["finish", "끝내다", "I will finish my book tonight.", "오늘 밤에 책을 다 읽을 거야.", "초"]
];

// 매일 '내 영어 단어' 탭에 새로 넣은 단어를 먼저 보여주고, 남는 자리는 기본 단어(초·중 번갈아)로 채웁니다.
// 내 단어는 한 번씩 소개된 뒤에는 기본 단어와 섞여서 다시 돌아와요.
function apiWords(key) {
  check_(key);
  var sh = applySheet_();
  var n = Math.max(1, Math.min(3, Number(sh.general['하루 영어 단어 수']) || 2));
  var today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  var props = PropertiesService.getScriptProperties();
  var saved = JSON.parse(props.getProperty('WORDS_TODAY') || '{}');
  var mine = sh.myWords || [];
  if (saved.day === today && saved.n === n && saved.mineCount === mine.length) return saved.list;

  var base = (sh.words && sh.words.length) ? sh.words : DEFAULT_WORDS;
  var shown = JSON.parse(props.getProperty('MYWORDS_SHOWN') || '{}');
  var fresh = mine.filter(function (w) { return !shown[w[0].toLowerCase()] || shown[w[0].toLowerCase()] === today; });
  var toObj = function (w, mineFlag) { return { word: w[0], mean: w[1], ex: w[2], exKo: w[3], level: mineFlag ? '내 단어' : w[4] }; };
  var out = fresh.slice(0, n).map(function (w) { shown[w[0].toLowerCase()] = today; return toObj(w, true); });
  var pool = base.concat(mine.filter(function (w) { return shown[w[0].toLowerCase()] && shown[w[0].toLowerCase()] !== today; }));
  var day = Math.floor((new Date(today + 'T00:00:00Z').getTime() - Date.UTC(2026, 0, 1)) / 86400000);
  var used = {};
  out.forEach(function (o) { used[o.word.toLowerCase()] = 1; });
  for (var i = 0; out.length < n && i < pool.length; i++) {
    var w = pool[(((day * n + i) % pool.length) + pool.length) % pool.length];
    if (used[w[0].toLowerCase()]) continue;
    used[w[0].toLowerCase()] = 1;
    out.push(toObj(w, mine.indexOf(w) >= 0));
  }
  props.setProperty('MYWORDS_SHOWN', JSON.stringify(shown));
  props.setProperty('WORDS_TODAY', JSON.stringify({ day: today, n: n, mineCount: mine.length, list: out }));
  return out;
}

// ---------- 탭에 말하기 (방송) ----------
function anns_() { return JSON.parse(PropertiesService.getScriptProperties().getProperty('ANNS') || '[]'); }
function saveAnns_(list) {
  PropertiesService.getScriptProperties().setProperty('ANNS', JSON.stringify(list.slice(-20)));
  CacheService.getScriptCache().put('ann_ver', String(Date.now()), 21600);
}

// 폰에서 보내기
function apiSay(key, text, who, repeat) {
  check_(key);
  text = String(text || '').trim().slice(0, 200);
  if (!text) throw new Error('보낼 말을 적어주세요.');
  var lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    var list = anns_();
    list.push({ id: Utilities.getUuid(), text: text, who: String(who || '').slice(0, 10), repeat: Math.max(1, Math.min(3, Number(repeat) || 1)),
      at: new Date().toISOString(), played: null });
    saveAnns_(list);
    return list.slice(-8).reverse();
  } finally { lock.releaseLock(); }
}
function apiSayRecent(key) { check_(key); return anns_().slice(-8).reverse(); }

// 탭이 8초마다 확인: 바뀐 게 없으면 시트·속성을 읽지 않고 바로 돌아갑니다.
function apiAnnounce(key, ver) {
  check_(key);
  var cur = CacheService.getScriptCache().get('ann_ver');
  if (cur && ver && cur === ver) return { ver: cur, items: [] };
  var limit = Date.now() - 30 * 60 * 1000;  // 30분이 지난 말은 읽지 않아요
  var items = anns_().filter(function (a) { return !a.played && new Date(a.at).getTime() > limit; });
  return { ver: cur || String(Date.now()), items: items };
}
function apiAnnounceDone(key, id) {
  check_(key);
  var lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    var list = anns_();
    list.forEach(function (a) { if (a.id === id) a.played = new Date().toISOString(); });
    saveAnns_(list);
  } finally { lock.releaseLock(); }
}

// 자연스러운 목소리: 제미나이 → 구글 클라우드 TTS 순서로 시도하고, 둘 다 없거나 실패하면 null (탭 자체 음성 사용).
function apiTts(key, text, who, lang) {
  check_(key);
  text = String(text).slice(0, 300);
  var voice = CONFIG.TTS_VOICES[who] || CONFIG.TTS_VOICES['기본'] || 'Kore';
  // 한 번 만든 소리는 드라이브 '대시보드 음성' 폴더에 저장해 두고 다시 써요 (제미나이 무료 한도를 아끼려고).
  var hash = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, [voice, lang || '', text, CONFIG.GEMINI_TTS_MODEL].join('|'))).replace(/=+$/, '');
  var saved = ttsCacheGet_(hash);
  if (saved) return saved;
  var errors = [], cache = CacheService.getScriptCache();
  // 429(한도 초과)가 나면 15분 동안은 제미나이를 쉬고 다른 음성으로 읽어요.
  if (CONFIG.GEMINI_API_KEY && !cache.get('gemini_cool')) {
    try { return ttsCachePut_(hash, geminiTts_(text, voice, lang)); }
    catch (e) { errors.push(e.message); if (/ 429/.test(e.message)) cache.put('gemini_cool', '1', 900); }
  }
  if (CONFIG.GCP_TTS_KEY) {
    try { return ttsCachePut_(hash, cloudTts_(text, voice, lang)); } catch (e) { errors.push(e.message); }
  }
  if (errors.length) Logger.log('TTS 실패, 탭 음성으로 대신 읽음: ' + errors.join(' / '));
  return null;
}

function ttsFolder_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('TTS_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('대시보드 음성 (지워도 돼요)');
  props.setProperty('TTS_FOLDER', f.getId());
  return f;
}
function ttsCacheGet_(hash) {
  var c = CacheService.getScriptCache(), hit = c.get('tts_' + hash);
  if (hit) return hit;
  try {
    var it = ttsFolder_().getFilesByName(hash);
    if (it.hasNext()) { var b = it.next().getBlob(); return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()); }
  } catch (e) {}
  return null;
}
function ttsCachePut_(hash, dataUrl) {
  if (!dataUrl) return dataUrl;
  try {
    var m = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
    if (m) ttsFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], hash));
    if (dataUrl.length < 95000) CacheService.getScriptCache().put('tts_' + hash, dataUrl, 21600);
  } catch (e) { Logger.log('음성 저장 실패: ' + e.message); }
  return dataUrl;
}

function geminiTts_(text, voice, lang) {
  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + CONFIG.GEMINI_TTS_MODEL + ':generateContent';
  // 영어 단어는 한국어 말투 지시를 빼고, 영어 선생님처럼 또박또박 읽으라고 앞에 적어줘요.
  // (단어 하나만 보내면 모델이 엉뚱하게 읽는 일이 있어서 지시문을 붙입니다)
  var en = /^en/i.test(lang || '');
  var say = en ? 'Say clearly and a little slowly, in natural American English: ' + text : text;
  var body = function (withStyle, oldVoice) {
    var part = { text: say };
    if (withStyle && !en && CONFIG.GEMINI_STYLE) part.speech_metadata = { style: CONFIG.GEMINI_STYLE };
    var vc = oldVoice ? { prebuiltVoiceConfig: { voiceName: voice } } : { voice: voice };
    return JSON.stringify({
      contents: [{ role: 'user', parts: [part] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: vc } }
    });
  };
  var call = function (withStyle, oldVoice) {
    return UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-goog-api-key': CONFIG.GEMINI_API_KEY }, payload: body(withStyle, oldVoice) });
  };
  // 모델 버전마다 요청 모양이 조금 달라서, 400 이 나오면 더 단순한 모양으로 다시 시도합니다.
  var res = call(true, false);
  if (res.getResponseCode() === 400) res = call(false, false);
  if (res.getResponseCode() === 400) res = call(false, true);
  if (res.getResponseCode() !== 200) throw new Error('제미나이 TTS ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
  var parts = JSON.parse(res.getContentText()).candidates[0].content.parts;
  var audio = parts.filter(function (p) { return p.inlineData || p.inline_data; })[0];
  if (!audio) throw new Error('제미나이 응답에 음성이 없어요');
  var d = audio.inlineData || audio.inline_data, mime = String(d.mimeType || d.mime_type || '');
  if (/wav/i.test(mime)) return 'data:audio/wav;base64,' + d.data;
  // 헤더 없는 PCM(24kHz, 16비트, 모노)이면 WAV 헤더를 붙여줍니다.
  var rate = Number((mime.match(/rate=(\d+)/) || [])[1]) || 24000;
  var pcm = Utilities.base64Decode(d.data);
  return 'data:audio/wav;base64,' + Utilities.base64Encode(wavHeader_(pcm.length, rate).concat(pcm));
}

function wavHeader_(len, rate) {
  var h = [], str = function (t) { for (var i = 0; i < t.length; i++) h.push(t.charCodeAt(i)); };
  var u32 = function (n) { h.push(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255); };
  var u16 = function (n) { h.push(n & 255, (n >> 8) & 255); };
  str('RIFF'); u32(36 + len); str('WAVE'); str('fmt '); u32(16); u16(1); u16(1); u32(rate); u32(rate * 2); u16(2); u16(16); str('data'); u32(len);
  return h.map(function (b) { return b > 127 ? b - 256 : b; });
}

function cloudTts_(text, voice, lang) {
  lang = lang || 'ko-KR';
  var name = /^[a-z]{2}-[A-Z]{2}-/.test(voice) ? voice.replace(/^[a-z]{2}-[A-Z]{2}/, lang) : lang + '-Chirp3-HD-' + voice;
  var res = UrlFetchApp.fetch('https://texttospeech.googleapis.com/v1/text:synthesize?key=' + encodeURIComponent(CONFIG.GCP_TTS_KEY), {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({
      input: { text: text },
      voice: { languageCode: lang, name: name },
      audioConfig: { audioEncoding: 'MP3', speakingRate: CONFIG.TTS_RATE || 1.0 }
    })
  });
  if (res.getResponseCode() !== 200) throw new Error('클라우드 TTS ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
  return 'data:audio/mpeg;base64,' + JSON.parse(res.getContentText()).audioContent;
}

// ---------- 가족 메모 ----------
function memos_() {
  return JSON.parse(PropertiesService.getScriptProperties().getProperty('MEMOS') || '[]');
}
function saveMemos_(list) {
  PropertiesService.getScriptProperties().setProperty('MEMOS', JSON.stringify(list.slice(-40)));
}
function apiMemos(key) { check_(key); return memos_(); }
function apiMemoAdd(key, text, who) {
  check_(key);
  text = String(text || '').trim().slice(0, 120);
  if (!text) return memos_();
  var lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    var list = memos_();
    list.push({ id: Utilities.getUuid(), text: text, who: String(who || '').slice(0, 10), done: false, at: new Date().toISOString() });
    saveMemos_(list);
    return list;
  } finally { lock.releaseLock(); }
}
function apiMemoToggle(key, id) {
  check_(key);
  var lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    var list = memos_();
    list.forEach(function (m) { if (m.id === id) m.done = !m.done; });
    saveMemos_(list);
    return list;
  } finally { lock.releaseLock(); }
}
function apiMemoDelete(key, id) {
  check_(key);
  var lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    var list = memos_().filter(function (m) { return m.id !== id; });
    saveMemos_(list);
    return list;
  } finally { lock.releaseLock(); }
}

// ---------- 스마트싱스 ----------
function stToken_() {
  if (CONFIG.ST_TOKEN) return CONFIG.ST_TOKEN;
  if (!CONFIG.ST_CLIENT_ID) throw new Error('스마트싱스가 설정되지 않았습니다.');
  var props = PropertiesService.getScriptProperties();
  var access = props.getProperty('ST_ACCESS');
  var exp = Number(props.getProperty('ST_EXPIRES') || 0);
  if (access && Date.now() < exp - 10 * 60 * 1000) return access;
  return stRefresh_();
}

function stRefresh_() {
  var props = PropertiesService.getScriptProperties();
  var refresh = props.getProperty('ST_REFRESH');
  if (!refresh) throw new Error('스마트싱스 로그인이 필요합니다. 설치가이드의 OAuth 단계를 진행하세요.');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    // 다른 실행이 방금 갱신했으면 그 토큰을 씁니다 (리프레시 토큰은 1회용).
    var exp = Number(props.getProperty('ST_EXPIRES') || 0);
    if (props.getProperty('ST_ACCESS') && Date.now() < exp - 10 * 60 * 1000) return props.getProperty('ST_ACCESS');
    refresh = props.getProperty('ST_REFRESH');
    return stTokenRequest_('grant_type=refresh_token&refresh_token=' + encodeURIComponent(refresh) +
      '&client_id=' + encodeURIComponent(CONFIG.ST_CLIENT_ID));
  } finally { lock.releaseLock(); }
}

function stTokenRequest_(body) {
  var res = UrlFetchApp.fetch('https://api.smartthings.com/oauth/token', {
    method: 'post',
    contentType: 'application/x-www-form-urlencoded',
    headers: {
      Authorization: 'Basic ' + Utilities.base64Encode(CONFIG.ST_CLIENT_ID + ':' + CONFIG.ST_CLIENT_SECRET),
      Accept: 'application/json'
    },
    payload: body,
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) throw new Error('스마트싱스 토큰 오류: ' + res.getContentText().slice(0, 200));
  var t = JSON.parse(res.getContentText());
  var props = PropertiesService.getScriptProperties();
  props.setProperties({
    ST_ACCESS: t.access_token,
    ST_REFRESH: t.refresh_token,
    ST_EXPIRES: String(Date.now() + (t.expires_in || 86000) * 1000)
  });
  return t.access_token;
}

function stRedirectUri_() { return ScriptApp.getService().getUrl(); }

function stAuthPage_() {
  var state = Utilities.getUuid();
  CacheService.getScriptCache().put('st_state', state, 900);
  var url = 'https://api.smartthings.com/oauth/authorize?response_type=code' +
    '&client_id=' + encodeURIComponent(CONFIG.ST_CLIENT_ID) +
    '&scope=' + encodeURIComponent('r:devices:* x:devices:* r:locations:*') +
    '&redirect_uri=' + encodeURIComponent(stRedirectUri_()) +
    '&state=' + state;
  return HtmlService.createHtmlOutput(
    '<div style="font:20px sans-serif;padding:40px">' +
    '<p>리디렉션 URI로 아래 주소를 스마트싱스 앱 설정에 등록했는지 확인하세요:</p>' +
    '<code style="word-break:break-all">' + stRedirectUri_() + '</code>' +
    '<p><a target="_top" href="' + url + '">스마트싱스 계정으로 로그인 →</a></p></div>');
}

function stHandleCallback_(code, state) {
  var expected = CacheService.getScriptCache().get('st_state');
  if (!expected || expected !== state) return plain_('로그인 요청이 만료됐습니다. 다시 시도하세요.');
  stTokenRequest_('grant_type=authorization_code&code=' + encodeURIComponent(code) +
    '&client_id=' + encodeURIComponent(CONFIG.ST_CLIENT_ID) +
    '&redirect_uri=' + encodeURIComponent(stRedirectUri_()));
  return plain_('스마트싱스 연결 완료! 이 창을 닫고 대시보드를 새로고침하세요.');
}

// 리프레시 토큰이 오래 안 쓰여 만료되지 않도록 12시간마다 갱신 (설치 시 한 번 실행)
function setupTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'stKeepAlive') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('stKeepAlive').timeBased().everyHours(12).create();
}
function stKeepAlive() {
  if (CONFIG.ST_CLIENT_ID && PropertiesService.getScriptProperties().getProperty('ST_REFRESH')) stRefresh_();
}

function stFetch_(path, opt) {
  opt = opt || {};
  var doIt = function (token) {
    return UrlFetchApp.fetch(ST_API + path, {
      method: opt.method || 'get',
      contentType: 'application/json',
      payload: opt.payload ? JSON.stringify(opt.payload) : undefined,
      headers: { Authorization: 'Bearer ' + token },
      muteHttpExceptions: true
    });
  };
  var res = doIt(stToken_());
  if (res.getResponseCode() === 401 && CONFIG.ST_CLIENT_ID) res = doIt(stRefresh_());
  if (res.getResponseCode() >= 300) throw new Error('스마트싱스 ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
  return JSON.parse(res.getContentText() || '{}');
}

var ST_CAPS = ['switch', 'switchLevel', 'temperatureMeasurement', 'relativeHumidityMeasurement',
  'contactSensor', 'motionSensor', 'lock', 'battery', 'powerMeter'];

function stRooms_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('st_rooms');
  if (hit) return JSON.parse(hit);
  var rooms = {};
  try {
    (stFetch_('/locations').items || []).forEach(function (l) {
      (stFetch_('/locations/' + l.locationId + '/rooms').items || []).forEach(function (r) { rooms[r.roomId] = r.name; });
    });
  } catch (e) { /* 방 이름은 없어도 됩니다 */ }
  cache.put('st_rooms', JSON.stringify(rooms), 6 * 3600);
  return rooms;
}

// 기기 목록과 상태를 한 번의 호출로 가져옵니다 (UrlFetch 하루 한도를 아끼기 위해).
function apiDevices(key) {
  check_(key);
  var rooms = stRooms_();
  var raw = [], path = '/devices?includeStatus=true&includeHealth=true';
  while (path) {
    var page = stFetch_(path);
    raw = raw.concat(page.items || []);
    var next = page._links && page._links.next && page._links.next.href;
    path = next ? next.replace(/^https:\/\/api\.smartthings\.com\/v1/, '') : null;
  }
  var out = [];
  raw.forEach(function (d) {
    var main = (d.components || []).filter(function (c) { return c.id === 'main'; })[0] || { capabilities: [] };
    var st = {};
    var caps = [];
    (main.capabilities || []).forEach(function (cap) {
      if (ST_CAPS.indexOf(cap.id) >= 0) caps.push(cap.id);
      st[cap.id] = cap.status || {};
    });
    if (CONFIG.ST_DEVICE_IDS.length ? CONFIG.ST_DEVICE_IDS.indexOf(d.deviceId) < 0 : !caps.length) return;
    var v = function (cap, attr) { return st[cap] && st[cap][attr] ? st[cap][attr].value : null; };
    var health = d.healthState && d.healthState.state;
    out.push({
      id: d.deviceId, name: d.label || d.name, room: rooms[d.roomId] || '', caps: caps,
      state: health === 'OFFLINE' ? { offline: true } : {
        switch: v('switch', 'switch'),
        level: v('switchLevel', 'level'),
        temperature: v('temperatureMeasurement', 'temperature'),
        humidity: v('relativeHumidityMeasurement', 'humidity'),
        contact: v('contactSensor', 'contact'),
        motion: v('motionSensor', 'motion'),
        lock: v('lock', 'lock'),
        battery: v('battery', 'battery'),
        power: v('powerMeter', 'power')
      }
    });
  });
  if (CONFIG.ST_DEVICE_IDS.length) {
    out.sort(function (a, b) { return CONFIG.ST_DEVICE_IDS.indexOf(a.id) - CONFIG.ST_DEVICE_IDS.indexOf(b.id); });
  }
  return out;
}

// 기기 ID 확인용: Apps Script 편집기에서 실행하면 로그에 기기 이름과 ID가 나옵니다.
function listMyDevices() {
  apiDevices(CONFIG.ACCESS_KEY).forEach(function (d) { Logger.log(d.room + ' / ' + d.name + ' → ' + d.id); });
}

// 설치 확인용: 편집기에서 실행해 권한을 허용하고 각 기능이 되는지 봅니다.
function testAll() {
  var k = CONFIG.ACCESS_KEY;
  var run = function (name, fn) {
    try { Logger.log('✅ ' + name + ': ' + JSON.stringify(fn()).slice(0, 300)); }
    catch (e) { Logger.log('❌ ' + name + ': ' + e.message); }
  };
  run('날씨', function () { return apiWeather(k).current; });
  run('일정', function () { return apiEvents(k).slice(0, 3); });
  run('사진 목록', function () { return apiPhotoList(k).length + '장'; });
  run('메모', function () { return apiMemos(k); });
  run('급식', function () { return apiMeals(k); });
  run('시간표', function () { return apiTimetable(k); });
  run('학사일정', function () { return apiSchoolEvents(k); });
  run('영어 단어', function () { return apiWords(k); });
  run('학교 사진첩', function () { if (!CONFIG.SCHOOL_GALLERY_URL) return '주소 없음'; var u = schoolGallery_(CONFIG.SCHOOL_GALLERY_URL, 6); var one = apiPhoto(k, '', u[0]) ? '첫 사진 받기 성공' : ''; return u.length + '장 찾음 · ' + one; });
  run('학교 소식 본문', function () {
    return apiNotices(k).map(function (b) {
      var it = b.items && b.items[0];
      if (!it) return b.school + ' ' + b.board + ': 글 없음';
      if (!it.link) return b.school + ' ' + b.board + ': 글 주소를 못 찾음';
      try { var r = apiNoticeBody(k, it.link); return b.school + ' ' + b.board + ': 본문 ' + r.body.length + '자 "' + r.body.slice(0, 30) + '" · 첨부 ' + r.files.map(function (f) { return f.name; }).join(', '); }
      catch (e) { return b.school + ' ' + b.board + ': ' + e.message + ' (' + it.link + ')'; }
    });
  });
  run('학교 공지', function () { return apiNotices(k).map(function (b) { return b.school + ' ' + b.board + ': ' + (b.error || b.items.length + '건 · 최근 "' + b.items[0].title + '"'); }); });
  if (CONFIG.GEMINI_API_KEY) run('제미나이 목소리', function () { return geminiTts_('안녕하세요. 테스트입니다.', 'Aoede').length + ' 글자 크기의 음성 생성됨'; });
  if (CONFIG.GCP_TTS_KEY) run('클라우드 목소리', function () { return cloudTts_('안녕하세요. 테스트입니다.', 'Aoede').length + ' 글자 크기의 음성 생성됨'; });
  if (CONFIG.ST_TOKEN || CONFIG.ST_CLIENT_ID) run('스마트싱스', function () { return apiDevices(k).map(function (d) { return d.name; }); });
}

// 예: apiDeviceCommand(key, id, 'switch', 'on')
function apiDeviceCommand(key, id, capability, command, args) {
  check_(key);
  var allowed = { 'switch': ['on', 'off'], switchLevel: ['setLevel'] };
  if (!allowed[capability] || allowed[capability].indexOf(command) < 0) throw new Error('허용되지 않은 명령');
  stFetch_('/devices/' + id + '/commands', {
    method: 'post',
    payload: { commands: [{ component: 'main', capability: capability, command: command, arguments: args || [] }] }
  });
  return true;
}
