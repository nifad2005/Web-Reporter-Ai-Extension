document.addEventListener('DOMContentLoaded', () => {
    const activateButton = document.getElementById('activate-chat-button');
    activateButton.addEventListener('click', () => {
        chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
            const activeTab = tabs[0];
            chrome.scripting.executeScript({
                target: {tabId: activeTab.id},
                files: ['content.js']
            });
        });
    });
});
