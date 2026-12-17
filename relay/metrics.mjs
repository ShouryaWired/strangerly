export const hour = 3600000;
export const bucket = now => Math.floor((now + 5.5 * hour) / hour);
const valid = /^(idle|searching|room|partner-left|error|(?:text|private|video)(?:-host)?)$/;
export function transition(tab, value, now) {
  if (typeof value !== "string" || value.length > 20) return null;
  if (value === "block") {
    if (!tab.chat || tab.blocked) return null;
    tab.blocked = true;
    return { blocks: 1 };
  }
  if (!valid.test(value)) return null;
  const status = value.replace("-host", "");
  const chat = ["text","private","video"].includes(status);
  const delta = {};
  if (chat && !tab.chat) {
    tab.started = now;
    tab.blocked = false;
    tab.host = value.endsWith("-host");
    if (tab.host) delta.chats = 1;
    if (tab.status === "searching") {
      delta.matches = 1;
      delta.wait = now - tab.since;
    }
  }
  if (!chat && tab.chat && tab.host) {
    delta.finished = 1;
    delta.duration = now - tab.started;
  }
  if (status !== tab.status) {
    if (status === "error") delta.errors = 1;
    if (status === "searching") delta.searches = 1;
    tab.since = now;
  }
  tab.status = status;
  tab.chat = chat;
  tab.last = now;
  return delta;
}
