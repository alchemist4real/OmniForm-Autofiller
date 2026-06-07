// CW4ZY GFORM — background.js
// Opens side panel when toolbar icon is clicked

chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});
