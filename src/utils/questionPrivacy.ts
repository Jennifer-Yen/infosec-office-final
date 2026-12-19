export function redactQuestion(value: string, nickname?: string) {
  let normalized = value.normalize('NFKC');
  if (nickname) normalized = normalized.replaceAll(nickname.normalize('NFKC'), '[已移除暱稱]');
  return normalized
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi, '[已移除金鑰]')
    // Preserve a clearly separate question, not arbitrary comma-separated secret fragments.
    // Quoted values are consumed whole even when they contain question-like text.
    .replace(/(?:密碼|帳號|帳密|身分證(?:字號)?|姓名|公司名稱|password|passwd|username|api[ _-]?key|access[ _-]?token|secret)\s*(?:[:=]|(?:是|為)(?=[A-Za-z0-9]))\s*(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|「[^」]*」|『[^』]*』|["'「『][^\r\n]*|(?:(?![,;。]\s*(?:為什麼|為何|怎麼|如何|請問|我該|是否|能否|可以|下一步|接下來))[^\r\n])+)/gi, '[已移除敏感欄位]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[已移除電子郵件]')
    .replace(/\b(?:https?:\/\/|www\.)[^\s<>"，。！？）]+/gi, '[已移除網址]')
    .replace(/\b(?:[A-Z][1289]\d{8}|(?:\d{1,3}\.){3}\d{1,3})\b/gi, '[已移除識別資訊]')
    .replace(/(?:\+?886[ -]?)?0?9\d{2}[ -]?\d{3}[ -]?\d{3}|\b(?:\d[ -]?){13,19}\b/g, '[已移除號碼]')
    .replace(/\b(?:AIza[\w-]{20,}|sk-[\w-]{16,}|gh[pousr]_[\w-]{20,})\b/g, '[已移除金鑰]')
    .trim();
}

export function hasSensitiveInput(value: string) {
  return redactQuestion(value) !== value.normalize('NFKC').trim();
}
