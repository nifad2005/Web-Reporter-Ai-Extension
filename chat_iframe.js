document.addEventListener('DOMContentLoaded', () => {
    console.log('chat_iframe.js loaded and DOMContentLoaded fired.');

    const chatWindow = document.getElementById('chat-window-iframe');
    const userInput = document.getElementById('user-input-iframe');
    const sendButton = document.getElementById('send-button-iframe');
    const closeButton = document.getElementById('close-chat-iframe');
    const chatHeader = document.getElementById('chat-header-iframe');
    const generateReportButton = document.getElementById('generate-report-iframe');
    const contentFullRadio = document.getElementById('content-full');
    const contentLessRadio = document.getElementById('content-less');
    const modelSelect = document.getElementById('model-select-iframe'); // New: Get model select element

    // Function to get the prompt modifier based on selected model
    function getModelPromptModifier() {
        const selectedModel = modelSelect.value;
        switch (selectedModel) {
            case 'smart':
                return 'Provide a very concise, short response: ';
            case 'intelli':
                return 'Provide a medium-sized, intelligent response: ';
            case 'research':
                return 'Provide a detailed, large response with research-level insights: ';
            default:
                return '';
        }
    }

    // Make chat window draggable (within the iframe, but positioning the parent iframe)
    let isDragging = false;
    let offsetX, offsetY;

    chatHeader.addEventListener('mousedown', (e) => {
        isDragging = true;
        offsetX = e.clientX;
        offsetY = e.clientY;
        chatHeader.style.cursor = 'grabbing';
        window.parent.postMessage({ type: 'startDrag', offsetX: offsetX, offsetY: offsetY }, '*');
        console.log('chat_iframe: Sent startDrag message.');
    });

    document.addEventListener('mouseup', () => {
        if (isDragging) {
            isDragging = false;
            chatHeader.style.cursor = 'grab';
            window.parent.postMessage({ type: 'stopDrag' }, '*');
            console.log('chat_iframe: Sent stopDrag message.');
        }
    });

    // Close button
    closeButton.addEventListener('click', () => {
        window.parent.postMessage({ type: 'closeChat' }, '*');
        console.log('chat_iframe: Sent closeChat message.');
    });

    // Handle messages from the parent frame (for page data)
    window.addEventListener('message', (event) => {
        console.log('chat_iframe: Received message from parent:', event.data);
        if (event.source === window.parent && event.data.type === 'pageDataResponse') {
            processPageDataForReport(event.data.pageData);
        }
    });

    async function sendMessage() {
        const message = userInput.value.trim();
        if (!message) return;

        appendMessage(message, 'user-message');
        userInput.value = '';

        try {
            const promptModifier = getModelPromptModifier(); // New: Get prompt modifier
            const finalPrompt = promptModifier + message; // New: Prepend modifier
            const encodedMessage = encodeURIComponent(finalPrompt);
            const response = await fetch(`https://text.pollinations.ai/${encodedMessage}`);
            const aiResponse = await response.text();
            appendMessage(aiResponse, 'ai-message');
        } catch (error) {
            console.error('Error fetching from Pollinations AI:', error);
            appendMessage('Error: Could not connect to AI.', 'ai-message');
        }
        chatWindow.scrollTop = chatWindow.scrollHeight;
    }

    function appendMessage(message, className) {
        const messageElement = document.createElement('div');
        messageElement.classList.add('message', className);
        messageElement.textContent = message;
        chatWindow.appendChild(messageElement);
    }

    sendButton.addEventListener('click', sendMessage);

    userInput.addEventListener('keypress', (event) => {
        if (event.key === 'Enter') {
            sendMessage();
        }
    });

    // Page Report
    generateReportButton.addEventListener('click', () => {
        console.log('chat_iframe: Generate Report button clicked.');
        const contentOption = contentFullRadio.checked ? 'full' : 'less';
        appendMessage(`Requesting page data for report (${contentOption})...`, 'ai-message');
        window.parent.postMessage({ type: 'requestPageData', contentOption: contentOption }, '*');
        console.log('chat_iframe: Sent requestPageData message.');
    });

    async function processPageDataForReport(pageData) {
        console.log('chat_iframe: processPageDataForReport called with:', pageData);
        const { title, url, chunks, contentOption } = pageData;
        const promptModifier = getModelPromptModifier(); // New: Get prompt modifier here

        if (!chunks || chunks.length === 0 || (chunks.length === 1 && chunks[0].length === 0)) {
            appendMessage(`Page Report:
URL: ${url}
Title: ${title}
No significant content found to send to AI.`, 'ai-message');
            return;
        }

        const individualSummaries = [];
        const totalChunks = chunks.length;

        appendMessage(`Processing ${totalChunks} content chunks for AI analysis...`, 'ai-message');

        for (let i = 0; i < totalChunks; i++) {
            const chunk = chunks[i];
            const partInfo = totalChunks > 1 ? ` (Part ${i + 1}/${totalChunks})` : '';

            // Display content being sent for each chunk
            appendMessage(`--- Content being sent to AI${partInfo} (option: ${contentOption}) ---
${chunk}
--- End of Content${partInfo} ---`, 'ai-message');

            const chunkPrompt = `${promptModifier}Please provide a concise summary and key insights for the following text. This is part ${i + 1} of ${totalChunks} of a larger document from URL: ${url} with title: ${title}.
---
Text:
${chunk}`;

            appendMessage(`Sending chunk ${i + 1} to AI...`, 'ai-message');
            try {
                const aiResponse = await sendToPollinationsAI(chunkPrompt);
                individualSummaries.push(aiResponse);
                appendMessage(`AI Insights for Part ${i + 1}:
${aiResponse}`, 'ai-message');
            } catch (error) {
                console.error(`Error processing chunk ${i + 1}:`, error);
                appendMessage(`Error processing part ${i + 1}: Could not get insights from AI.`, 'ai-message');
                individualSummaries.push(`Error processing part ${i + 1}`); // Store error for consolidation
            }
        }

        if (individualSummaries.length > 1) {
            appendMessage('Consolidating individual AI insights...', 'ai-message');
            const combinedSummaries = individualSummaries.join('\n\n---\n\n');
            const consolidationPrompt = `${promptModifier}Consolidate and provide a final overall summary and key insights from the following individual summaries/insights of a webpage (URL: ${url}, Title: ${title}).
---
Individual Summaries/Insights:
${combinedSummaries}`;

            try {
                const finalAiResponse = await sendToPollinationsAI(consolidationPrompt);
                appendMessage(`Final Overall AI Insights:
${finalAiResponse}`, 'ai-message');
            } catch (error) {
                console.error('Error consolidating insights:', error);
                appendMessage('Error: Could not get final consolidated insights from AI.', 'ai-message');
            }
        } else if (individualSummaries.length === 1) {
            appendMessage('Single chunk processed. Displaying direct insights.', 'ai-message');
        }

        chatWindow.scrollTop = chatWindow.scrollHeight;
    }

    async function sendToPollinationsAI(prompt) {
        try {
            const encodedPrompt = encodeURIComponent(prompt);
            const response = await fetch(`https://text.pollinations.ai/${encodedPrompt}`);
            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Pollinations AI API error: ${response.status} - ${errorText}`);
            }
            const aiResponse = await response.text();
            return aiResponse;
        } catch (error) {
            console.error('Error fetching from Pollinations AI:', error);
            throw error; // Re-throw to be caught by the caller
        }
    }
});