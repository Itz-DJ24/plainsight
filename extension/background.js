// Plainsight browser extension: right-click selected text → open it in Plainsight.
// The text goes in the URL hash (#text=…), which browsers never send to a server.
// Nothing runs automatically: the text is placed in the box and you press "Review request".
const APP = "https://plainsight-bay.vercel.app/app";
const MAX = 6000;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "plainsight-check", title: "Check with Plainsight", contexts: ["selection"] });
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== "plainsight-check" || !info.selectionText) return;
  const text = info.selectionText.slice(0, MAX);
  chrome.tabs.create({ url: `${APP}#text=${encodeURIComponent(text)}` });
});

chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: APP }));
