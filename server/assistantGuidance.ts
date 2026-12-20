// Discussion notes for the reviewed question bank. Keep quiz answers and grading
// explanations out of the conversational fallback, including after a wrong answer.
import { QUESTION_TAIWAN_SOURCES } from './taiwanMaterials.js';
type Guide = { sourceId: string; reason: string; next: string; reflect: string; phrase?: string };
const publicUsb: Guide = {
  sourceId: 'CARD-USB',
  reason: '公共區域拾獲的 USB，無法僅憑「薪資資料」標籤確認來源或使用授權。為了找失主而插入電腦，可能反而讓自己的設備接觸不明內容。先保留發現位置與時間等線索，讓指定窗口依程序接手。',
  next: '先讓裝置維持未連接的狀態，記下發現位置，再依公司的外接裝置與通報程序確認後續處理人員。若已經插入，請停止自行檢查並告知資訊窗口你做過哪些操作。',
  reflect: '如果裝置標籤寫著「薪資」或「重要資料」，這能證明它安全嗎？你會用什麼方式確認來源，而不讓自己的電腦先承擔風險？',
};
const examples: Record<string, string> = {
  tailgating: '例如，抱著箱子的人說「只是送一下東西」。搬東西是你看到的事實，但預約與接待授權仍未確認，兩者要分開判斷。',
  fake_maintenance: '例如，對方穿制服又給你一支主管電話。如果身分與電話都由同一個陌生來源提供，打過去也不等於獨立查證。',
  bait_usb: '例如，兩支外觀相同的 USB，一支來自公司核准清單，一支撿自桌面。標籤相同，來源與授權卻不同。',
  unknown_usb: '例如，一支 USB 出現在你的桌上，但你不記得領用過；位置熟悉並不能證明裝置已經過公司核准。',
  password_sticky: '例如，便條紙讓自己容易登入，也讓路過的人容易取得同樣資訊。可以把記憶負擔交給組織核准的管理工具，同時保護解鎖方式。',
  unlocked_pc: '例如，螢幕變黑後碰一下滑鼠又回到工作畫面，代表顯示器休眠，登入權限仍在。',
  printer_docs: '例如，紙張翻面後別人仍能拿起來，視線遮蔽與保管責任是兩件不同的事。',
  whiteboard_info: '例如，會議參與者都有權閱讀白板，散會後進來的訪客卻未必有同樣授權。',
  malicious_qr: '例如，同樣貼在公司牆上的兩張海報，一張由內部公告確認，一張只自稱官方；擺放位置不能代替來源查證。',
  exposed_id_card: '例如，離開座位時把自己的證件留在桌面，即使暫時用文件蓋住，路過的人仍可能取得它。保管責任不會因暫時看不見而消失。',
};
export const QUESTION_GUIDES: Record<string, Guide> = {
  bait_usb: publicUsb,
  unknown_usb: {
    sourceId: 'CARD-USB-PERIPHERALS',
    reason: '桌面是熟悉的位置，但不代表放在上面的裝置有可信來源。沒有領用或交接紀錄時，先確認裝置是否經核准，不以插入或格式化來測試安全。',
    next: '先保持裝置未連接，透過公司原有的資訊窗口核對來源、領用與使用授權；檢查與交接依組織程序進行，不自行嘗試讀取內容。',
    reflect: '你能從哪個既有窗口確認這支裝置的來源與領用紀錄？放在自己的桌上，與獲得使用授權有什麼不同？',
  },
  tailgating: {
    sourceId: 'CARD-VISITORS',
    reason: '這裡要分開看「願意幫忙」與「有沒有進入授權」。對方抱著物品、穿著像員工或跟在員工後面，都不能單獨證明已完成門禁與訪客程序。',
    next: '先在門禁外友善詢問來意，透過既有接待窗口確認預約、身分與陪同安排，確認前保留門禁管制。',
    reflect: '如果想兼顧禮貌與安全，你會怎麼說，才能協助對方又不代替公司做未經確認的放行決定？',
    phrase: '可以這樣說：「不好意思，每位訪客都需要完成確認。我可以協助聯繫接待窗口，確認後再安排進入。」即使對方說認識主管，也透過公司原有管道查證，讓程序適用於每個人，避免變成人情判斷。',
  },
  fake_maintenance: {
    sourceId: 'CARD-VERIFY',
    reason: '制服、工具和熟悉的術語是外觀線索，還不是維修授權。查證的重點是用獨立的內部管道核對身分、工單及工作範圍，而不是只相信對方提供的聯絡方式。',
    next: '先暫緩讓對方接觸設備，從員工通訊錄或既有總務、資訊窗口確認工單、時段與人員，再依規定安排陪同。',
    reflect: '若對方說事情很急，或直接給你一支「主管電話」，你會如何避免查證又回到同一個未確認的來源？',
    phrase: '可以說：「謝謝您來協助維修，我先向公司既有窗口核對工單與授權，確認後再安排接待。」把重點放在一致的程序，而不是質疑對方；即使對方催促，也先完成獨立查證。',
  },
  exposed_id_card: {
    sourceId: 'CARD-BADGE',
    reason: '識別證同時涉及身分線索與存取管理。放在無人看管的位置，可能讓他人取得姓名、照片或證件本身；看見證件也不代表可以把它借給別人。',
    next: '先確認自己的識別證是否仍在妥善保管的位置，避免訪客或其他人可以取用。依政策配戴或展示證件本身不是違規；重點是保護證件及其代表的權限。',
    reflect: '你離開座位前，會把自己的證件放在哪裡，才能兼顧公司規定與避免他人取得？',
  },
  malicious_qr: {
    sourceId: 'CARD-QR-VERIFY',
    reason: 'QR Code 是連結的入口，海報、贈品或公司牆面都不能保證連結真實。風險常出現在掃碼後被要求登入、交出個資或提供驗證碼。',
    next: '先從公司原有公告或活動窗口確認活動，不依海報提供的陌生管道自我驗證；可疑海報可通知總務或資安窗口。已輸入帳密時，從原本可信的服務入口處理帳號並通報。',
    reflect: '如果海報寫「限時免費」，你會先查證哪一項資訊？若頁面要求帳密或驗證碼，又應在哪一步停下來？',
  },
  printer_docs: {
    sourceId: 'CARD-DESK',
    reason: '文件翻面只減少部分可見內容，沒有解決無人保管或被他人取走的問題。列印風險要一起考慮誰能看到、誰能拿到，以及由誰負責保管。',
    next: '這裡是你自己送出的列印文件，先讓它回到你有責任保管的範圍，避免留在公共設備旁。之後可安排即時領取或使用安全列印功能，降低無人看管的空檔。',
    reflect: '如果只是把紙翻面後離開，誰仍然可以拿走它？你會如何讓文件回到有明確保管責任的狀態？',
  },
  whiteboard_info: {
    sourceId: 'CARD-DESK',
    reason: '白板上的內容可能被訪客、路過同事或攝影設備看見。要判斷的不只是內容是否重要，也包括在場者是否有權看到，以及資訊是否仍需保留。',
    next: '先與資訊負責人確認保留需求與授權，再依流程整理、遮蔽或清除內容。經授權的紀錄保存可以依程序進行；擅自拍照則會產生另一份不受控副本。登入憑證若已暴露，通知負責人評估是否更換。',
    reflect: '會議結束後，哪些人還可能看到這塊白板？如何同時照顧必要的紀錄保存與資訊可見範圍？',
  },
  password_sticky: {
    sourceId: 'CARD-TW-NCCU-PASSWORD',
    reason: '密碼需要記住是很實際的困難，但把它放在旁人能讀到的位置，會讓看見的人取得使用帳號的線索。重點是降低記憶負擔，同時避免憑證變成公開資訊。',
    next: '這張便條紙是你自己的，已被看見的密碼需要透過可信的正式入口更換；再確認組織核准的密碼管理方式，避免跨服務共用密碼，並依政策啟用多因素驗證。',
    reflect: '如果改用組織核准的密碼管理工具，還有哪些解鎖與保管責任需要注意？請討論方法即可，不要輸入真實密碼。',
  },
  unlocked_pc: {
    sourceId: 'CARD-SCREEN',
    reason: '登入中的工作站保留了使用者權限；即使只離開一下，旁人仍可能看到資料或以該帳號操作。螢幕是否關閉，也不等於登入狀態已受到保護。',
    next: '離開自己的座位前，先確認工作站已鎖定；發現他人的工作站未鎖定時，依公司程序提醒或通報，避免代替對方操作或查看資料。',
    reflect: '如果只是關掉螢幕，下一個碰到滑鼠的人能否繼續操作？你會如何確認離席後帳號仍受到保護？',
  },
};

export function guidedPoints(questionId: string, prompt: string, turnCount: number) {
  const guide = QUESTION_GUIDES[questionId];
  if (!guide) return [];
  const sourceIds = [...new Set([guide.sourceId, ...(QUESTION_TAIWAN_SOURCES[questionId] ?? [])])];
  if (questionId === 'unlocked_pc' && /快速鍵|快捷鍵|按鍵|Windows|macOS|\bMac\b|Win.*L/i.test(prompt)) {
    return [{ text: '在自己的 Windows 電腦可用 Win + L 鎖定；macOS 可用 Control + Command + Q。確認看到鎖定畫面再離席，單純關閉螢幕或降低亮度不代表登入已被鎖定。', sourceIds: [...sourceIds, 'CARD-WINDOWS-LOCK', 'CARD-MAC-LOCK'] },
      { text: '你目前使用哪種作業系統？離開前可以怎麼確認已進入需要重新驗證的鎖定畫面？', sourceIds }];
  }
  if (questionId === 'exposed_id_card' && /他人|別人|同事.*證/.test(prompt)) {
    return [{ text: '發現的是他人證件時，不借用、不拍照或公開其資訊；依公司遺失物與識別證程序聯繫指定窗口，確認保管、歸還與是否需要停用。', sourceIds },
      { text: '知道證件上的姓名，是否就足以確認領取的人有權領走？你會由哪個既有窗口協助核對？', sourceIds }];
  }
  if (questionId === 'printer_docs' && /他人|別人|同事.*文件/.test(prompt)) {
    return [{ text: '若是他人的文件，避免翻閱、拍照、轉傳或擅自帶走；依文件保管程序通知文件負責人或指定窗口，讓保管責任清楚交接。', sourceIds },
      { text: '你能用什麼方式通知負責人，而不需要查看或散布文件內容？', sourceIds }];
  }
  if (['bait_usb', 'unknown_usb'].includes(questionId) && /已經|插了|插入|不小心/.test(prompt)) {
    return [{ text: '既然已經連接，先不要再自行開啟檔案、執行程式或測試內容。向公司指定的資訊或資安窗口說明發生經過、時間、使用的設備，以及已做過的操作。是否斷網、拔除或隔離裝置，請由指定人員依組織程序決定；這份 USB 預防教材不能代替事故應變程序。', sourceIds },
      { text: '目前哪些操作是你確定做過的，哪些只是懷疑？可以先整理這兩部分，幫助資訊窗口接手，不需要在這裡提供公司機密或檔案內容。', sourceIds }];
  }
  if (questionId === 'tailgating' && /已經|放進|放他|放行了|進來了/.test(prompt)) {
    return [{ text: '既然對方已經進入，現在重點是讓組織指定的安全或接待窗口知道發生了什麼，而不是自行追逐、質問或替對方補做授權。整理當時的時間、入口及你看到的經過，依公司程序交由負責人處理。', sourceIds },
      { text: '你目前確定的是哪些事實？哪些身分或授權資訊仍需要由既有接待窗口確認？', sourceIds }];
  }
  if (/通報|回報|記下|記錄/.test(prompt) && questionId !== 'password_sticky') {
    return [
      { text: '先依公司指定的安全或資訊窗口通報。整理你親眼觀察到的時間、位置、發生經過，以及自己已採取的動作；不確定的部分標成待確認，避免猜測或自行追查。不要在公開對話貼上證件、帳密或機密資料。', sourceIds },
      { text: '把「看到的事實」與「自己的推測」分開，會如何幫助接手的人判斷？後續隔離、保全與交接請由組織指定人員依程序決定。', sourceIds },
    ];
  }
  if (/再解釋|聽不懂|不明白|舉例/.test(prompt)) {
    return [{ text: `${examples[questionId] ?? guide.reason}\n${guide.next}`, sourceIds },
      { text: guide.reflect, sourceIds }];
  }
  if (guide.phrase && /禮貌|怎麼(?:回|說)|如何(?:回|說)|話術|認識主管/.test(prompt)) {
    return [
      { text: guide.phrase, sourceIds },
      { text: '你覺得這段話中，哪一部分同時保留了協助對方的態度與必要的查證程序？', sourceIds },
    ];
  }
  const next = /下一步|接下來|怎麼做|怎麼處理|怎麼辦|如何|已經|不小心/.test(prompt);
  return [
    { text: next ? guide.next : guide.reason, sourceIds },
    { text: turnCount > 0 && !next ? `${guide.next}\n${guide.reflect}` : guide.reflect, sourceIds },
  ];
}
