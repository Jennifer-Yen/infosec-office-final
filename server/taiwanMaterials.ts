// Official-source content checked 2026-11-24; see test-results/proposal-audit-20261124/臺灣官方來源查核.md.
import type { Material } from './materials.js';

export const TAIWAN_MATERIALS: Omit<Material, 'reviewStatus'>[] = [
  {
    id: 'CARD-TW-CIB-QR-THREE-NO', kind: 'card', locale: 'zh-TW', title: '不輸入不明頁帳密、不給認證碼、不掃不明 QR',
    publisher: '內政部警政署刑事警察局（行政院刊載）', date: '未標示', sourceVersion: '2026-11-24 查核，PDF 第 2 頁',
    url: 'https://www.ey.gov.tw/File/5328ABB18DD81781', tags: ['qr', 'credentials', 'identity'],
    summary: '刑事局提醒親友投票訊息可能導向仿冒頁面索取 LINE 帳密及認證碼，應向親友查證。三不原則是不在不明網頁輸入帳密、不提供認證碼給他人、不掃描來源不明 QR Code。',
    limitation: '這是 LINE 釣魚宣導，不是辦公室咖啡海報案件。PDF 沒有可確認的發布日，不能依統計期間推算；不把原文的 LINE 功能或帳號恢復步驟移成所有服務的固定規則。',
  },
  {
    id: 'CARD-TW-NCCU-PASSWORD', kind: 'card', locale: 'zh-TW', title: '密碼不得明文張貼：組織政策範例',
    publisher: '國立政治大學', date: '2024-07-30', sourceVersion: 'NCCU-C-002 v2.0，第 3.1、3.3 節',
    url: 'https://cc.nccu.edu.tw/var/file/1/1001/img/12/482616656.pdf', tags: ['credentials'],
    summary: '政大人員資通安全守則要求帳號持有人妥善保管帳密，第 3.3 節禁止將密碼明文書寫、張貼或交予他人使用。',
    limitation: '僅適用該校人員與其指定對象，作為組織政策範例，不是法律全面禁止紙本保管。本題是自己的密碼在螢幕旁被看見；移除及暴露後更換的具體處置是遊戲情境設計，不假稱本節規定所有暴露情境。未引用同份文件的長度與定期更換規則作為通用建議。',
  },
  {
    id: 'CARD-TW-TAICHUNG-ACCESS', kind: 'card', locale: 'zh-TW', title: '來賓憑證進出與廠商陪同',
    publisher: '臺中市政府財政局', date: '2023-02-18', sourceVersion: '中市財政字第1120002055號',
    url: 'https://www.finance.taichung.gov.tw/media/905113/臺中市政府財政局門禁管制注意事項-112年2月18日訂定.pdf',
    tags: ['access', 'badge', 'identity', 'authorization', 'reporting'],
    summary: '該局門禁注意事項要求識別證不得轉借、來賓洽公或開會憑證進出，廠商進出由聯繫單位同仁陪同；另列洽公詢問及異常回報措施。',
    limitation: '這是單一機關的組織規定，不是所有企業的法定義務。原文沒有以員工通訊錄核對維修工單及時段的步驟；這些是遊戲的查證情境設計，也不授權玩家強行控制他人。',
  },
  {
    "id": "CARD-TW-BADGE",
    "kind": "card",
    "locale": "zh-TW",
    "title": "識別證應妥善保管，不得轉借",
    "publisher": "臺東縣金峰鄉公所",
    "date": "2015-05-11",
    "url": "https://www.ttjfng.gov.tw/home/images/download/rules-self/ee59-10.pdf",
    "tags": [
      "badge",
      "access"
    ],
    "summary": "該所工作規則第十九條要求臨時人員工作時配戴識別證，妥善保管且不轉借；遺失時依程序報請補發，離職繳回。",
    "limitation": "這是該所特定人員的歷史公開工作規則示例；只引用第十九條的證件保管原則，不將整份舊版勞動條件或該機關規則當成現行通用法。它沒有宣稱識別證是唯一進出憑證，也沒有認定依政策正常展示證件違規。"
  },
  {
    "id": "CARD-TW-PRINT",
    "kind": "card",
    "locale": "zh-TW",
    "title": "紙本個資文件防護",
    "publisher": "臺中市政府水利局政風室",
    "date": "2025-08-11",
    "url": "https://www.wrs.taichung.gov.tw/2258862/post",
    "tags": [
      "documents",
      "retention"
    ],
    "summary": "文件留在印表機上可能被誤取或被未授權者看見。紙本個資從產製到使用、保管及銷毀均應有防護，也可利用身分驗證、安全列印及權限管理降低外洩風險。",
    "limitation": "這是防護教材，並非一宗具名新聞案件；不能據此鼓勵拿走、翻閱或拍攝他人文件。題目必須明確設定為玩家自己的列印文件。"
  },
  {
    "id": "CARD-TW-QR",
    "kind": "card",
    "locale": "zh-TW",
    "title": "優惠 QR Code 也可能是釣魚入口",
    "publisher": "國軍退除役官兵輔導委員會屏東縣榮民服務處",
    "date": "2026-08-08",
    "url": "https://www.vac.gov.tw/cp-1616-202349-115.html",
    "tags": [
      "qr",
      "identity",
      "reporting"
    ],
    "summary": "官方宣導提醒，高額優惠券或限時優惠可能誘使人掃碼後進入假網站，輸入個資或安裝不明應用程式。應先核對活動主辦來源及網址；有疑慮就停止操作並查證。",
    "limitation": "這是直接相關的防詐宣導，沒有具名受害人或調查結果，不應標成真實新聞個案。來源未證明遊戲中的海報確定惡意，也未規定公司海報通報窗口。"
  },
  {
    "id": "CARD-TW-USB",
    "kind": "card",
    "locale": "zh-TW",
    "title": "慎用 USB，守護資通安全！",
    "publisher": "高雄市政府新聞局政風室（該節註明資料來源：臺北市政府資訊局）",
    "date": "2026-02",
    "url": "https://kcginfo.kcg.gov.tw/Upload/RelFile/38/5336/c1136e36-25c6-4d78-9720-ad3acb3b116c.pdf",
    "tags": [
      "usb",
      "authorization",
      "reporting"
    ],
    "summary": "來源不明或未經確認的 USB 不應插入公務電腦；有資料傳輸需求可用機關核發的媒介，業務確需使用 USB 時，先依程序檢查或洽資訊單位協助。裝置可能夾帶惡意程式，不能憑外觀或出現位置判定安全。",
    "limitation": "這是機關教育宣導，並非證明每個不明 USB 已感染的個案；記錄拾獲位置、保存現場及通報何人應依組織程序。不可把一般掃毒視為能保證所有惡意硬體安全。"
  },
  {
    "id": "CARD-TW-SCREEN",
    "kind": "card",
    "locale": "zh-TW",
    "title": "離席鎖定與敏感資料收存",
    "publisher": "雲林縣稅務局",
    "date": "未標示",
    "url": "https://www.yltb.gov.tw/cp.aspx?n=7831",
    "tags": [
      "screen"
    ],
    "summary": "該局政策要求使用者離開座位時，將桌面敏感性資料收存抽屜，並鎖定電腦畫面，以降低未授權接觸。",
    "limitation": "這是該局組織政策，未提供各作業系統快捷鍵，也未授權玩家操作他人的電腦。"
  }
];

export const QUESTION_TAIWAN_SOURCES: Record<string, string[]> = {
  "tailgating": [
    "CARD-TW-TAICHUNG-ACCESS",
  ],
  "fake_maintenance": [
    "CARD-TW-TAICHUNG-ACCESS",
  ],
  "exposed_id_card": [
    "CARD-TW-TAICHUNG-ACCESS",
    "CARD-TW-BADGE"
  ],
  "printer_docs": [
    "CARD-TW-PRINT",
  ],
  "whiteboard_info": [
    "CARD-CREDENTIALS"
  ],
  "malicious_qr": [
    "CARD-TW-CIB-QR-THREE-NO",
    "CARD-TW-QR"
  ],
  "bait_usb": [
    "CARD-TW-USB"
  ],
  "password_sticky": [
    "CARD-TW-NCCU-PASSWORD",
    "CARD-CREDENTIALS"
  ],
  "unlocked_pc": [
    "CARD-TW-SCREEN",
  ],
  "unknown_usb": [
    "CARD-TW-USB"
  ]
};

