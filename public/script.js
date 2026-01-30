document.addEventListener('DOMContentLoaded', () => {
    const chatForm = document.getElementById('chat-form');
    const userInput = document.getElementById('user-input');
    const chatBox = document.getElementById('chat-box');

    let conversation = [];

    /**
     * Formats a raw text response from the bot into safe HTML.
     * Supports: **bold**, * list items, --- horizontal rules, > blockquotes.
     * @param {string} text - The raw text from the bot.
     * @returns {string} - An HTML string.
     */
    function formatBotResponse(text) {
        // 1. Escape HTML special characters to prevent XSS
        let safeText = text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        // 2. Convert markdown-like syntax to HTML tags
        // Bold: **text** -> <strong>text</strong>
        safeText = safeText.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

        // Horizontal Rule: ---
        safeText = safeText.replace(/^---$/gm, '<hr>');

        // Blockquote: > text
        safeText = safeText.replace(/^&gt; (.*$)/gm, '<blockquote>$1</blockquote>');
        
        // Unordered Lists: * item
        safeText = safeText.replace(/^(?:\* (?:.*)\n?)+/gm, (match) => {
            const items = match.trim().split('\n');
            const listItems = items.map(item => `<li>${item.substring(2)}</li>`).join('');
            return `<ul>${listItems}</ul>`;
        });

        // 3. Convert newlines to <br> tags for display
        return safeText.replace(/\n/g, '<br>');
    }

    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const userMessage = userInput.value.trim();
        if (!userMessage) return;

        addMessageToChatBox(userMessage, 'user');
        conversation.push({ role: 'user', text: userMessage });
        userInput.value = '';

        const thinkingMessage = addMessageToChatBox('Thinking...', 'bot', true);
        chatBox.scrollTop = chatBox.scrollHeight;

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ conversation }),
            });

            if (!response.ok) {
                updateBotMessage(thinkingMessage, 'Failed to get response from server.');
                conversation.pop();
                return;
            }

            const data = await response.json();

            if (data.result) {
                updateBotMessage(thinkingMessage, data.result);
                conversation.push({ role: 'model', text: data.result });
            } else {
                updateBotMessage(thinkingMessage, 'Sorry, no response received.');
                conversation.pop();
            }
        } catch (error) {
            console.error('Error:', error);
            updateBotMessage(thinkingMessage, 'Failed to get response from server.');
            conversation.pop();
        } finally {
            chatBox.scrollTop = chatBox.scrollHeight;
        }
    });

    /**
     * Adds a new message to the chat box.
     * @param {string} message - The message content.
     * @param {string} sender - 'user' or 'bot'.
     * @param {boolean} [isThinking=false] - If true, adds a 'thinking' class for styling.
     * @returns {HTMLElement} The created message element.
     */
    function addMessageToChatBox(message, sender, isThinking = false) {
        const messageElement = document.createElement('div');
        messageElement.classList.add('message', sender);
        if (isThinking) {
            messageElement.classList.add('thinking');
        }

        if (sender === 'bot') {
            messageElement.innerHTML = formatBotResponse(message);
        } else {
            messageElement.textContent = message;
        }
        
        chatBox.appendChild(messageElement);
        return messageElement;
    }

    /**
     * Updates the content of a bot's message element, typically the "Thinking..." one.
     * @param {HTMLElement} messageElement - The DOM element of the message to update.
     * @param {string} newMessage - The new text content for the message.
     */
    function updateBotMessage(messageElement, newMessage) {
        messageElement.innerHTML = formatBotResponse(newMessage);
        messageElement.classList.remove('thinking');
    }
});