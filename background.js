let isWindowOpen = false;
let windowId = null;

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'open-popup-window') {
    if (isWindowOpen && windowId) {
      try {
        await chrome.windows.update(windowId, { focused: true });
      } catch (e) {
        // Окно было закрыто, сбросим флаг
        isWindowOpen = false;
      }
    }

    if (!isWindowOpen) {
      // Получаем активную вкладку, чтобы определить экран
      const [currentTab] = await chrome.tabs.query({ active: true, currentWindow: true });

      // Получаем информацию об экране (для позиционирования)
      const currentWindow = await chrome.windows.get(currentTab.windowId);

      // Открываем новое окно с popup.html
      const popupWindow = await chrome.windows.create({
        url: chrome.runtime.getURL('popup.html'),
        type: 'popup',
        width: 600,
        height: 541,
        left: currentWindow.left + Math.floor((currentWindow.width - 600) / 2),
        top: currentWindow.top + Math.floor((currentWindow.height - 500) / 2),
        focused: true
      });

      windowId = popupWindow.id;
      isWindowOpen = true;

      // Отслеживаем закрытие окна
      chrome.windows.onRemoved.addListener((id) => {
        if (id === windowId) {
          isWindowOpen = false;
          windowId = null;
        }
      });
    }
  }
});