// content.js - This script will be injected into the webpage
(function() {
    const iframeId = 'pollinations-chat-iframe';
    let chatIframe = document.getElementById(iframeId);

    // Function to get visible text from an element, excluding scripts, styles, and other noise
    function getVisibleText(element) {
        let text = '';
        for (const node of element.childNodes) {
            if (node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0) {
                text += node.textContent.trim() + ' ';
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                const tagName = node.tagName.toLowerCase();
                // Exclude common non-content elements
                if (!['script', 'style', 'noscript', 'svg', 'button', 'input', 'form', 'select', 'option', 'textarea', 'footer', 'header', 'nav', 'aside', 'img', 'video', 'audio'].includes(tagName)) {
                    text += getVisibleText(node) + ' ';
                }
            }
        }
        return text.replace(/\s\s+/g, ' ').trim(); // Replace multiple spaces with single space
    }

        // Function to generate page data for the iframe

        function generatePageData(contentOption) {

            const title = document.title;

            const url = window.location.href;

            let fullRawContent = '';

    

            const contentContainers = document.querySelectorAll('article, main, .post-content, .entry-content, #content, #main-content');

            if (contentContainers.length > 0) {

                contentContainers.forEach(container => {

                    fullRawContent += getVisibleText(container) + '\n\n';

                });

            } else {

                fullRawContent = getVisibleText(document.body);

            }

    

            let contentToSend = fullRawContent;

            if (contentOption === 'less') {

                const lessLength = 1000;

                if (contentToSend.length > lessLength) {

                    contentToSend = contentToSend.substring(0, lessLength) + '... [truncated for less option]';

                }

            }

    

            const aiChunkLimit = 4500; // Max characters per chunk for AI, allowing space for prompt

            let chunks = [];

    

            if (contentToSend.length > aiChunkLimit) {

                // Implement smarter chunking trying to split by paragraphs or sentences

                let currentText = contentToSend;

                while (currentText.length > 0) {

                    let chunk;

                    if (currentText.length <= aiChunkLimit) {

                        chunk = currentText;

                        currentText = '';

                    } else {

                        let splitPoint = currentText.lastIndexOf('.', aiChunkLimit);

                        if (splitPoint === -1) splitPoint = currentText.lastIndexOf('!', aiChunkLimit);

                        if (splitPoint === -1) splitPoint = currentText.lastIndexOf('?', aiChunkLimit);

                        if (splitPoint === -1) splitPoint = currentText.lastIndexOf('\n\n', aiChunkLimit); // paragraph

                        if (splitPoint === -1 || splitPoint < aiChunkLimit * 0.8) { // Ensure chunk isn't too small if no natural split

                            splitPoint = aiChunkLimit; // Force split at max length

                        } else {

                            splitPoint += 1; // Include the separator in the chunk

                        }

                        chunk = currentText.substring(0, splitPoint);

                        currentText = currentText.substring(splitPoint).trim();

                    }

                    chunks.push(chunk);

                }

            } else {

                chunks.push(contentToSend);

            }

    

            return { title, url, chunks, contentOption };

        }

    

        // If iframe exists, toggle its visibility

        if (chatIframe) {

            if (chatIframe.style.display === 'none') {

                chatIframe.style.display = 'block';

            } else {

                chatIframe.style.display = 'none';

            }

            return;

        }

    

        // Create and append the iframe

        chatIframe = document.createElement('iframe');

        chatIframe.id = iframeId;

        chatIframe.src = chrome.runtime.getURL('chat_iframe.html');

        chatIframe.style.position = 'fixed';

        chatIframe.style.bottom = '20px';

        chatIframe.style.right = '20px';

                chatIframe.style.width = '550px';

                chatIframe.style.height = '700px';

        chatIframe.style.border = 'none'; // Important for seamless integration

        chatIframe.style.boxShadow = '0 4px 8px rgba(0,0,0,0.2)';

        chatIframe.style.borderRadius = '10px';

        chatIframe.style.zIndex = '999999';

        chatIframe.style.display = 'block'; // Initially show

    

        document.body.appendChild(chatIframe);

    

        // Handle messages from the iframe (e.g., close button click, request page data, drag)

        let isDraggingIframe = false;

        let dragOffsetX, dragOffsetY;

    

        window.addEventListener('message', (event) => {

            console.log('Content script received message:', event.data); // Log all incoming messages

            if (event.source === chatIframe.contentWindow) {

                switch (event.data.type) {

                    case 'closeChat':

                        chatIframe.remove();

                        break;

                    case 'requestPageData':

                        console.log('Content script received requestPageData:', event.data.contentOption); // Log request

                        const pageData = generatePageData(event.data.contentOption); // Pass contentOption

                        chatIframe.contentWindow.postMessage({ type: 'pageDataResponse', pageData }, '*');

                        console.log('Content script sent pageDataResponse:', pageData); // Log response

                        break;

                    case 'startDrag':

                        isDraggingIframe = true;

                        // Get initial mouse position relative to the iframe's top-left in the parent window

                        const iframeRect = chatIframe.getBoundingClientRect();

                        dragOffsetX = event.clientX - iframeRect.left;

                        dragOffsetY = event.clientY - iframeRect.top;

                        console.log('Content script started drag:', dragOffsetX, dragOffsetY);

                        break;

                    case 'stopDrag':

                        isDraggingIframe = false;

                        console.log('Content script stopped drag.');

                        break;

                }

            }

        });

    

        // Handle mouse move for dragging the iframe

        document.addEventListener('mousemove', (e) => {

            if (!isDraggingIframe) return;

            // Calculate new position based on mouse movement and initial drag offset

            const newX = e.clientX - dragOffsetX;

            const newY = e.clientY - dragOffsetY;

            

            chatIframe.style.left = newX + 'px';

            chatIframe.style.top = newY + 'px';

        });

    

        document.addEventListener('mouseup', () => {

            isDraggingIframe = false;

        });

})();