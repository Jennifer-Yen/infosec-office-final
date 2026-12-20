import type { Source } from '../src/types/game.js';
import type { Database } from './db.js';
import { TAIWAN_MATERIALS } from './taiwanMaterials.js';
import { RETIRED_MATERIAL_IDS } from '../src/data/materialPolicy.js';
export { RETIRED_MATERIAL_IDS } from '../src/data/materialPolicy.js';

export interface Material extends Source {
  kind: 'card' | 'case';
  tags: string[];
  reviewStatus: 'approved' | 'draft' | 'retired';
  locale?: 'zh-TW' | 'en';
}

export const CASE_QUESTIONS: Record<string, string[]> = {
  'CASE-TW-PTS-FAKE-ENGINEER-2026': ['fake_maintenance'],
  'CASE-TW-QR': [],
  'CASE-TW-USB': [],
  'CASE-TSMC-2018': [],
  'CASE-BA-2020': [],
  'CASE-LASTPASS-2025': ['password_sticky'],
  'CASE-TW-QR-2021': ['malicious_qr'],
  'CASE-ROS-2026': ['tailgating', 'fake_maintenance', 'exposed_id_card'],
  'CASE-MA-2025': ['fake_maintenance'],
  'CASE-FBI-2025': ['malicious_qr'],
  'CASE-FBI-2026': ['malicious_qr'],
  'CASE-CSA-2024': ['bait_usb', 'unknown_usb'],
  'CASE-PS-2018': ['printer_docs', 'whiteboard_info', 'unlocked_pc'],
  'CASE-CH-2024': ['password_sticky'],
  'CASE-ICO-2025': [],
};

// Retain historical rows while excluding weak analogies from current retrieval and display.


const ros = {
  publisher: 'Registers of Scotland', date: '2026-07-10',
  sourceVersion: '1.6',
  url: 'https://www.ros.gov.uk/about/publications/policy-and-guidelines/2026/physical-security-policy',
  limitation: '這是 RoS 組織政策，不是臺灣通用規範。原文沒有尾隨、代刷門禁或經櫃台核對預約的具體步驟；這些是遊戲將訪客管理原則套用到情境的設計。',
};
const ma = {
  publisher: 'Massachusetts Office of the Comptroller', date: '2025-06-03',
  url: 'https://www.macomptroller.org/announcement/fraudsters-posing-as-it-staff/',
  limitation: '原事件是 Teams 遠端存取詐騙。制服、名牌、工單、總務或櫃台不是原文內容，而是遊戲實體維修情境的推演；不把它們當成此案例的事實。',
};
const police = {
  publisher: 'Police Scotland', date: '2018-09-28',
  sourceVersion: '4.00',
  url: 'https://www.scotland.police.uk/spa-media/3hxolb3p/information-security-sop.pdf',
  limitation: '2018 年歷史公開刪節版，封面提醒不能當作員工現行操作指引。白板原文是不用時遮蓋，沒有規定清除、授權保留或提醒他人鎖屏的步驟；這些屬遊戲依組織程序設計的情境引導。第 10.5 節容許在安全保管前提下抄寫密碼，不能延伸成一律禁止書寫。',
};
const csa = {
  publisher: 'Cyber Security Agency of Singapore', date: '2024-04-24',
  sourceVersion: 'AD-2024-009',
  url: 'https://www.csa.gov.sg/alerts-and-advisories/advisories/ad-2024-009/',
  limitation: '這是新加坡防護公告。原文未規定拾獲後記錄位置、時間及移交；這些是遊戲的通報情境設計，實際交接與應變依所在組織程序。',
};
const fbiPackage = {
  publisher: 'Federal Bureau of Investigation', date: '2025-07-31',
  sourceVersion: 'I-073125-PSA',
  url: 'https://www.ic3.gov/PSA/2025/PSA250731',
  limitation: '原通報是陌生包裹，列有向 FBI IC3 通報與帳號資料防護建議；沒有臺灣公司內部通報或總務窗口的流程。免費咖啡券海報是遊戲情境。',
};
const senate = {
  publisher: 'U.S. Senate Committee on Finance', date: '2024-05-01',
  url: 'https://www.finance.senate.gov/wp-content/uploads/meetings/78B31273-BC4A-06EF-54B4-84F7B588A49E/0501_witty_testimony.pdf',
  limitation: '證詞描述一次特定事件，並未指出發生過將帳密寫在便條紙上的情形。',
};
const fbiTargeted = {
  publisher: 'Federal Bureau of Investigation', date: '2026-01-08', sourceVersion: 'AC-000001-MW',
  url: 'https://www.fbi.gov/file-repository/cyber-alerts/north-korean-kimsuky-actors-leverage-malicious-qr.pdf',
  limitation: '原公告描述 Kimsuky 定向郵件活動，也把傳單及包裝列入教育宣導。它支持來源查證與建立通報程序，不證明遊戲海報已受攻擊；總務窗口等具體安排由組織決定。',
};

const reviewed: Omit<Material, 'reviewStatus'>[] = [
  { id: 'CASE-TW-PTS-FAKE-ENGINEER-2026', kind: 'case', locale: 'zh-TW',
    title: '假冒電信工程師進入機房：公視採訪報導', publisher: '公共電視新聞網', date: '2026-03-24',
    url: 'https://news.pts.org.tw/article/800385', tags: ['identity', 'authorization', 'access'],
    summary: '公視報導警方查獲男子涉嫌假冒電信工程師進入大樓機房，取得市話號碼供詐騙帳號使用；受訪保全說明證件查驗、登記、查修陪同及向住戶確認等實務。',
    limitation: '這是公視採訪，不是本次取得的警方原稿；查獲及移送不等於法院判決有罪。大樓電信機房與公司設備維修不同，只比較身分與進場授權，不推論 USB 感染或遊戲人物確定犯罪。',
  },
  { ...fbiTargeted, id: 'CARD-QR-VERIFY', kind: 'card', title: 'QR Code 來源查證與通報原則',
    tags: ['qr', 'identity', 'reporting'],
    summary: 'FBI 建議教育員工留意郵件、信件、傳單與包裝上的陌生 QR Code；輸入帳密或下載檔案前，透過第二管道（如直接聯絡寄件人）核實來源，並建立可疑 QR Code 與釣魚企圖的通報程序。' },
  { id: 'CARD-USB-PERIPHERALS', kind: 'card', title: '不明周邊裝置與 USB 的風險',
    publisher: 'National Cyber Security Centre (UK)', date: '未標示', sourceVersion: '2026-11-24 查核',
    url: 'https://www.ncsc.gov.uk/collection/device-security-guidance/policies-and-settings/using-peripherals-securely',
    tags: ['usb', 'authorization', 'reporting'],
    summary: '英國 NCSC 說明，外接媒體可能成為惡意程式進入裝置的途徑；某些 USB 裝置也可能冒充鍵盤執行非預期指令。組織應評估用途與風險，制定周邊裝置使用及管控政策。',
    limitation: '這是一般技術風險與管理指引，不能據此認定本題裝置已感染，也不代表每支 USB 都會冒充鍵盤。檢查、授權及事故處置依所在組織程序。' },
  { id: 'CARD-WINDOWS-LOCK', kind: 'card', title: 'Windows 鎖定電腦快速鍵',
    publisher: 'Microsoft Support', date: '未標示', sourceVersion: '2026-11-24 查核',
    url: 'https://support.microsoft.com/en-us/accessibility/windows/keyboard-shortcuts-in-windows',
    tags: ['screen'], summary: 'Microsoft 的 Windows 快速鍵說明列出 Windows 標誌鍵加 L，用來鎖定電腦或切換帳戶。',
    limitation: '適用 Windows；是否可用及裝置操作須依組織設定。這不是操作他人電腦的授權。' },
  { id: 'CARD-MAC-LOCK', kind: 'card', title: 'Mac 鎖定螢幕快速鍵',
    publisher: 'Apple 支援', date: '未標示', sourceVersion: '2026-11-24 查核',
    url: 'https://support.apple.com/zh-tw/102650', tags: ['screen'],
    summary: 'Apple 的 Mac 鍵盤快速鍵說明列出 Control-Command-Q，用來鎖定螢幕。',
    limitation: '適用 macOS；與強制重新啟動的按鍵組合不同。這不是操作他人電腦的授權。' },
  { id: 'CASE-TSMC-2018', kind: 'case', locale: 'zh-TW', title: '台積電新機台安裝流程失誤引發病毒擴散',
    publisher: '台灣積體電路製造股份有限公司', date: '2018-08-05',
    url: 'https://pr.tsmc.com/chinese/news/1969', tags: ['authorization', 'usb', 'reporting'],
    summary: '台積公司說明，新機台軟體安裝過程的操作失誤，使病毒在設備接入內網後擴散，影響部分機台與出貨。可延伸討論設備導入、核准流程及異常通報。',
    limitation: '公司公告未指明不明 USB 是感染途徑。與遊戲 USB 題的連結是設備接入前的核准與檢查。' },
  { id: 'CASE-BA-2020', kind: 'case', locale: 'en', title: '英國航空第三方帳號遭入侵與多因素驗證缺口',
    publisher: 'Information Commissioner’s Office', date: '2020-10-16',
    url: 'https://ico.org.uk/media2/migrated/2618421/ba-penalty-20201016.pdf', tags: ['credentials', 'mfa', 'authorization'],
    summary: 'ICO 的英國航空裁罰文件指出，受侵害的第三方帳號可使用帳密連入系統，該入口未啟用多因素驗證。可討論委外存取權限與額外驗證。',
    limitation: '文件描述遠端網路存取，遊戲的實體維修訪客以授權確認原則作類比。' },
  { id: 'CASE-LASTPASS-2025', kind: 'case', locale: 'en', title: 'LastPass 員工設備與主密碼遭竊事件',
    publisher: 'Information Commissioner’s Office', date: '2025-12-11',
    url: 'https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2025/12/password-manager-provider-fined/',
    tags: ['credentials', 'mfa', 'screen'],
    summary: 'ICO 說明，2022 年員工設備遭入侵及主密碼被竊，促成備份資料庫的個資外洩，2025 年公布裁罰。可討論裝置與主密碼的保護。',
    limitation: '原案涉及員工個人設備受侵害、主密碼被竊及信任裝置機制遭利用，不能寫成未啟用多因素驗證，也不能歸因於便條紙或離席未鎖屏。密碼管理工具仍需搭配裝置與帳號防護。' },
  { id: 'CASE-TW-QR-2021', kind: 'case', locale: 'zh-TW', title: '網拍賣家掃描驗證 QR Code，誤入假客服',
    publisher: '內政部警政署刑事警察局', date: '2021-06-25',
    url: 'https://www.cib.npa.gov.tw/ch/app/data/view?id=1893&module=wg117&serno=5bc63bd2-8816-4492-8539-09e6d1c8c33d',
    tags: ['qr', 'identity', 'authorization'],
    summary: '刑事局記錄一名網拍賣家掃描對方傳送的 QR Code 後，進入假客服頁面並依指示提供信用卡與驗證資料，遭到盜刷。',
    limitation: '原案以交易驗證為誘因，咖啡券情境則以免費贈品吸引掃碼，兩者皆需獨立查證來源。' },
  { id: 'CASE-TW-QR', kind: 'case', locale: 'zh-TW', title: '假客服誘導翻拍付款碼，女子損失逾三百萬元',
    publisher: '內政部警政署刑事警察局', date: '2026-04-06',
    url: 'https://www.cib.npa.gov.tw/ch/app/news/view?id=1887&module=news&serno=d84819b1-a785-47cf-a84c-82274f6db300',
    tags: ['qr', 'identity', 'authorization'],
    summary: '刑事局公布一起假網拍案件，歹徒以帳戶驗證為由，誘使被害人翻拍付款及提款 QR Code，造成逾三百萬元損失。遇到驗證要求，應從既有官方窗口確認來源與授權。',
    limitation: '原案是付款與提款碼外流，遊戲則是陌生咖啡券海報，兩者可比較來源查證與授權的責任。' },
  { id: 'CASE-TW-USB', kind: 'case', locale: 'zh-TW', title: '員工涉將產品機密複製到私人隨身碟，桃檢起訴',
    publisher: '臺灣桃園地方檢察署', date: '2024-07-15',
    url: 'https://www.tyc.moj.gov.tw/media/365644/1130715桃檢即時攔阻員工擅自重製產品檔案-近20億營業秘密外洩新聞稿.pdf?mediaDL=true',
    tags: ['usb', 'documents', 'displays', 'authorization', 'retention'],
    summary: '桃檢新聞稿指出，一名前員工涉嫌在離職前將公司配方、製程與研發檔案複製到個人隨身碟及行動硬碟，檢方偵結提起公訴。可用來討論資料接觸權限、核准裝置及機密資訊保管。',
    limitation: '新聞稿為檢方起訴說明。原案涉及擅自複製電子資料，列印與白板題以類比方式延伸討論資訊保護。' },
  { ...ros, id: 'CARD-VISITORS', kind: 'card', title: '訪客預約、查驗與陪同',
    tags: ['access', 'identity', 'authorization'],
    summary: 'RoS 要求接待人透過訪客管理入口安排訪客預約；訪客到場須出示附照片的身分證明，必要時接受說明，並在場內全程由人陪同。' },
  { ...ros, id: 'CARD-BADGE', kind: 'card', title: '識別證展示與保管',
    tags: ['badge', 'access', 'reporting'],
    summary: 'RoS 要求員工在其場所清楚展示識別證，不得共用或借用，離開場所後立即移除或遮蓋。證件不應被拍照，影像不得分享到社群；遺失、遭竊或損壞須立即通知該組織的 Estates 或 Security。' },
  { ...ma, id: 'CARD-VERIFY', kind: 'card', title: '假冒 IT 的遠端存取與行動前查證',
    tags: ['identity', 'authorization', 'reporting'],
    summary: '麻州審計長公告描述詐騙者在 Teams 冒充 IT，聲稱電腦受害並要求遠端存取；一名員工甚至忽略真正 IT 的來電。公告建議公布 IT 官方聯絡帳號，教導通報程序，並在採取行動前核實對方是否真正 IT。' },
  { ...fbiPackage, id: 'CARD-QR', kind: 'card', title: '掃碼前查證活動來源',
    tags: ['qr', 'identity', 'reporting'],
    summary: 'FBI 提醒不要掃描來源不明的 QR Code，對未訂購且缺少寄件人資訊的包裹保持警覺，授權手機權限及存取網站或應用程式前須謹慎。公告另列向 FBI IC3 通報及遭刷單詐騙鎖定時的帳號資料防護建議。' },
  { ...csa, id: 'CARD-USB', kind: 'card', title: '不明外接裝置與核准清單',
    tags: ['usb', 'reporting', 'authorization'],
    summary: 'CSA 建議不要使用來源不明或不可信的 USB，使用前以更新的防毒工具掃描，建立核准裝置白名單並區分工作與個人用途。公告也說明 Rubber Ducky 可偽裝成一般 USB，連接後執行預先設定的命令。' },
  { ...police, id: 'CARD-DESK', kind: 'card', title: '列印與白板上的敏感資訊',
    tags: ['documents', 'displays'],
    summary: '第 12.2–12.3 節要求敏感列印立即取走，並以 PIN 功能讓授權使用者在印表機前釋放列印。第 13.4 節要求白板或公告板上的敏感資訊在不用時遮蓋，避免無須知悉者接觸。' },
  { ...police, id: 'CARD-SCREEN', kind: 'card', title: '離席時保護螢幕與登入狀態',
    tags: ['screen', 'reporting'],
    summary: '第 13.5 節要求使用者不要讓無人看管的裝置或電腦終端維持未鎖定狀態，並在使用完畢後登出系統或應用程式。' },
  { id: 'CARD-CREDENTIALS', kind: 'card', locale: 'zh-TW', title: '妥善保護憑證與啟用多因素驗證',
    publisher: '數位發展部資通安全署', date: '2026-01-12',
    url: 'https://web.moda.gov.tw/ACS/press/news/press/18660',
    limitation: '原文討論密碼重複使用、管理工具、兩步驟驗證與異常登入，沒有描述便條紙或白板事件。題目的憑證暴露處理與通報責任依組織政策及作者審核流程；工作帳號工具須經組織核准。',
    tags: ['credentials', 'mfa'],
    summary: '資安署建議避免不同服務重複使用密碼，使用高強度密碼或密碼管理工具，啟用兩步驟驗證並檢查登入活動；發現不明登入時，立即登出所有裝置並更換密碼。' },
  { ...ros, id: 'CASE-ROS-2026', kind: 'case', title: 'Registers of Scotland 實體安全政策',
    tags: ['access', 'identity', 'authorization', 'badge'],
    summary: 'RoS 政策要求訪客預約、到場出示附照片證件及全程陪同，並要求員工證件不得共用、借用或拍照分享。' },
  { ...ma, id: 'CASE-MA-2025', kind: 'case', title: '假冒 IT 人員的 Teams 存取要求',
    tags: ['identity', 'authorization'],
    summary: '詐騙者透過 Teams 假冒 IT，要求遠端存取；一名員工忽略真正 IT 的來電。公告建議公布官方 IT 聯絡帳號、教導通報程序並在行動前核實身分。' },
  { ...fbiPackage, id: 'CASE-FBI-2025', kind: 'case', title: '附有 QR Code 的陌生包裹',
    tags: ['qr', 'identity'],
    summary: 'FBI 接獲陌生包裹附 QR Code 的通報。收到意外物品時，應先確認來源並避免直接透過其 QR Code 提交個資。' },
  { ...fbiTargeted, id: 'CASE-FBI-2026', kind: 'case', title: '針對性郵件中的 QR Code',
    tags: ['qr', 'identity'],
    summary: 'FBI 公告指出，有針對性的郵件可誘使收件者改用手機掃碼。員工即使換用私人手機，仍應從已知管道確認訊息來源。',
  },
  { ...csa, id: 'CASE-CSA-2024', kind: 'case', title: '新加坡 CSA 外接儲存裝置安全公告',
    tags: ['usb', 'reporting', 'authorization'],
    summary: '公告建議避免使用來源不明的 USB、維護可用裝置清單並分開處理工作與個人用途。' },
  { ...police, id: 'CASE-PS-2018', kind: 'case', title: 'Police Scotland 資訊安全作業程序',
    tags: ['documents', 'displays', 'screen'],
    summary: '公開版程序涵蓋列印文件、白板資訊與工作站鎖定，可作為比較日常資料保護流程的例子。' },
  { ...senate, id: 'CASE-CH-2024', kind: 'case', title: 'Change Healthcare 事件國會證詞',
    tags: ['credentials', 'mfa'],
    summary: '證詞指出事件涉及受侵害的登入憑證，以及一處未啟用多因素驗證的遠端入口。事件干擾到醫療相關作業。' },
  { id: 'CASE-ICO-2025', kind: 'case', title: 'Birthlink 個人紀錄遭銷毀',
    publisher: 'Information Commissioner’s Office', date: '2025-07-28',
    url: 'https://ico-newsroom.prgloo.com/news/ico-fines-charity-following-destruction-of-irreplaceable-personal-records',
    tags: ['documents', 'retention'],
    summary: 'ICO 在 2025 年公告，Birthlink 於 2021 年銷毀部分個人紀錄，凸顯保存政策、員工訓練和紀錄管理的責任。',
    limitation: '原事件涉及保存與銷毀。遊戲中的印表機情境則讓玩家練習日常文件保管。' },
];

export async function importMaterials(db: Database) {
  await db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(384963107)');
    for (const data of [...reviewed, ...TAIWAN_MATERIALS].filter((item) => !RETIRED_MATERIAL_IDS.includes(item.id))) {
      const material = { ...data, reviewStatus: 'approved' };
      await tx.query(`INSERT INTO learning_materials (id, kind, review_status, content)
        VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (id) DO UPDATE SET
        kind = EXCLUDED.kind, review_status = EXCLUDED.review_status, content = EXCLUDED.content
        WHERE learning_materials.content IS DISTINCT FROM EXCLUDED.content`,
      [data.id, data.kind, material.reviewStatus, JSON.stringify(material)]);
    }
    await tx.query(`UPDATE learning_materials SET review_status = 'retired',
      content = jsonb_set(content, '{reviewStatus}', '"retired"'::jsonb)
      WHERE id = ANY($1::text[])`, [RETIRED_MATERIAL_IDS]);
  });
}

export async function loadMaterials(db: Database) {
  const { rows } = await db.query<{ content: Material }>(`SELECT content FROM learning_materials
    WHERE review_status = 'approved' ORDER BY id`);
  return rows.map((row) => row.content);
}

export function sourceView(material: Material): Source {
  const { id, title, publisher, date, sourceVersion, url, summary, limitation } = material;
  return { id, title, publisher, date, sourceVersion, url, summary, limitation };
}
