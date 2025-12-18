// ============================================================
// State Management
// ============================================================
let conversations = [];
let currentConversationId = null;
let selectedModel = 'gpt-4o-mini';
let userInfo = null;
let openDropdown = null;  // Track which dropdown is open

// Video state management
let currentView = 'chat';  // 'chat', 'video-gallery', 'video-player'
let currentVideoUrl = null;
let currentVideoTitle = null;
let allVideos = [];  // Store all videos for dropdown

// Thinking events storage for flyout panel
let currentThinkingEvents = [];

// Feature flags from backend
let showFuncResult = true;

// ============================================================
// API Client Functions
// ============================================================
const API_BASE = '';  // Same origin

async function fetchUser() {
    const res = await fetch(`${API_BASE}/api/user`);
    return res.json();
}

async function fetchConversations() {
    const res = await fetch(`${API_BASE}/api/conversations`);
    conversations = await res.json();
    return conversations;
}

async function fetchConversation(id) {
    const res = await fetch(`${API_BASE}/api/conversations/${id}`);
    return res.json();
}

async function createConversation() {
    const res = await fetch(`${API_BASE}/api/conversations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: selectedModel })
    });
    return res.json();
}

async function renameConversation(id, title) {
    const res = await fetch(`${API_BASE}/api/conversations/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title })
    });
    return res.json();
}

async function deleteConversation(id) {
    await fetch(`${API_BASE}/api/conversations/${id}`, {
        method: 'DELETE'
    });
}

async function sendMessage(id, message) {
    const res = await fetch(`${API_BASE}/api/conversations/${id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
    });
    return res.json();
}

async function fetchModels() {
    const res = await fetch(`${API_BASE}/api/models`);
    return res.json();
}

async function fetchVideos() {
    try {
        const res = await fetch(`${API_BASE}/api/videos`);
        const data = await res.json();
        return data.videos || [];
    } catch (error) {
        console.error('Error fetching videos:', error);
        return [];
    }
}

async function fetchSettings() {
    try {
        const res = await fetch(`${API_BASE}/api/settings`);
        const settings = await res.json();
        showFuncResult = settings.show_func_result;
    } catch (error) {
        console.error('Failed to fetch settings:', error);
    }
}

// ============================================================
// Dropdown Management
// ============================================================
function closeAllDropdowns() {
    // Close all chat menu dropdowns
    document.querySelectorAll('.menu-wrapper.open').forEach(wrapper => {
        wrapper.classList.remove('open');
    });
    // Close model selector
    document.getElementById('model-selector-container').classList.remove('open');
    openDropdown = null;
}

// ============================================================
// Navigation Item Active State
// ============================================================
function setActiveNavItem(itemId) {
    // Remove active class from all nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });

    // Remove active class from all chat items
    document.querySelectorAll('.chat-item').forEach(item => {
        item.classList.remove('active');
    });

    // Add active class to specified item
    if (itemId) {
        const item = document.getElementById(itemId);
        if (item) {
            item.classList.add('active');
        }
    }
}

// Close dropdowns when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.menu-wrapper') && !e.target.closest('.model-selector-container')) {
        closeAllDropdowns();
    }
});

// ============================================================
// UI Rendering Functions
// ============================================================
function renderUserInfo() {
    const avatarDiv = document.getElementById('user-avatar');
    const userNameSpan = document.getElementById('user-name');
    const userTagSpan = document.getElementById('user-tag');

    if (userInfo.mode === 'local') {
        avatarDiv.textContent = 'L';
        userNameSpan.textContent = 'Local Mode';
        userTagSpan.textContent = '';
    } else if (userInfo.mode === 'local_psql') {
        avatarDiv.textContent = userInfo.user_name.charAt(0).toUpperCase();
        userNameSpan.textContent = userInfo.user_name;
        userTagSpan.textContent = 'Test (PostgreSQL)';
    } else if (userInfo.mode === 'local_redis') {
        avatarDiv.textContent = userInfo.user_name.charAt(0).toUpperCase();
        userNameSpan.textContent = userInfo.user_name;
        userTagSpan.textContent = 'Test (Redis)';
    } else {
        avatarDiv.textContent = userInfo.user_name.charAt(0).toUpperCase();
        userNameSpan.textContent = userInfo.user_name;
        // userTagSpan.textContent = 'Plus';
    }
}

function renderConversationsList() {
    const chatListDiv = document.getElementById('chat-list');
    chatListDiv.innerHTML = '';

    if (conversations.length === 0) {
        chatListDiv.innerHTML = '<div style="padding: 12px; color: #999; font-size: 0.85rem;">No chats yet</div>';
        return;
    }

    conversations.forEach(convo => {
        const chatItemDiv = document.createElement('div');
        // Add 'active' class if this is the current conversation
        chatItemDiv.className = convo.id === currentConversationId ? 'chat-item active' : 'chat-item';
        chatItemDiv.innerHTML = `
            <span class="chat-title" data-id="${convo.id}">${convo.title}</span>
            <div class="menu-wrapper" data-menu-id="${convo.id}">
                <button class="options-trigger">
                    <svg class="icon icon-sm" viewBox="0 0 24 24">
                        <circle cx="12" cy="12" r="1"></circle>
                        <circle cx="19" cy="12" r="1"></circle>
                        <circle cx="5" cy="12" r="1"></circle>
                    </svg>
                </button>
                <div class="dropdown-menu">
                    <div class="menu-item" data-action="rename" data-id="${convo.id}">
                        <svg class="icon icon-sm" viewBox="0 0 24 24">
                            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
                        </svg>
                        Rename
                    </div>
                    <div class="menu-item delete" data-action="delete" data-id="${convo.id}">
                        <svg class="icon icon-sm" viewBox="0 0 24 24">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                        Delete
                    </div>
                </div>
            </div>
        `;

        // Click handler for chat title
        chatItemDiv.querySelector('.chat-title').addEventListener('click', () => {
            selectConversation(convo.id);
        });

        // Click handler for options trigger (3-dots button)
        const menuWrapper = chatItemDiv.querySelector('.menu-wrapper');
        const trigger = chatItemDiv.querySelector('.options-trigger');
        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const wasOpen = menuWrapper.classList.contains('open');
            closeAllDropdowns();
            if (!wasOpen) {
                menuWrapper.classList.add('open');
                openDropdown = convo.id;
            }
        });

        chatListDiv.appendChild(chatItemDiv);
    });

    // Attach menu item handlers
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', handleMenuAction);
    });
}

function renderWelcomeScreen() {
    const chatCanvas = document.getElementById('chat-canvas');
    chatCanvas.className = 'chat-canvas welcome';

    // Clear nav item active state
    setActiveNavItem(null);

    const firstName = userInfo.first_name || userInfo.user_name.split(' ')[0];
    chatCanvas.innerHTML = `
        <div class="chat-content-wrapper" style="align-items: center; justify-content: center;">
            <h1 class="welcome-text welcome-title">DAPE OpsAgent Manager</h1>
            <h2 class="welcome-text welcome-subtitle">How can I help, ${firstName}?</h2>
        </div>
        <div class="input-wrapper">
            <div class="input-box">
                <button class="icon-btn">
                    <svg class="icon" viewBox="0 0 24 24">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                </button>
                <input type="text" class="input-text" placeholder="Ask anything" id="message-input">
                <button class="icon-btn" id="send-btn">
                    <svg class="icon" style="fill:#999; stroke:none;" viewBox="0 0 24 24">
                        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"></path>
                    </svg>
                </button>
            </div>
        </div>
    `;

    attachInputHandlers();
}

function renderConversation(convo) {
    const chatCanvas = document.getElementById('chat-canvas');
    chatCanvas.className = 'chat-canvas';

    // Clear nav item active state
    setActiveNavItem(null);

    const messagesHtml = convo.messages.map(msg => `
        <div class="message ${msg.role}">
            <div class="message-role">${msg.role === 'user' ? 'You' : 'Assistant'}</div>
            <div class="message-content">${msg.role === 'assistant' ? DOMPurify.sanitize(marked.parse(msg.content)) : escapeHtml(msg.content)}</div>
        </div>
    `).join('');

    chatCanvas.innerHTML = `
        <div class="messages-container">
            ${messagesHtml}
        </div>
        <div class="input-wrapper">
            <div class="input-box">
                <button class="icon-btn">
                    <svg class="icon" viewBox="0 0 24 24">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                </button>
                <input type="text" class="input-text" placeholder="Message…" id="message-input">
                <button class="icon-btn" id="send-btn">
                    <svg class="icon" style="fill:#999; stroke:none;" viewBox="0 0 24 24">
                        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"></path>
                    </svg>
                </button>
            </div>
        </div>
    `;

    attachInputHandlers();

    // Scroll to bottom - scroll the chat canvas itself
    setTimeout(() => {
        chatCanvas.scrollTop = chatCanvas.scrollHeight;
    }, 0);
}

function renderVideoLoading() {
    currentView = 'video-gallery';
    const canvas = document.getElementById('chat-canvas');
    canvas.className = 'chat-canvas video-gallery';
    setActiveNavItem('video-recording-btn');
    canvas.innerHTML = `
        <div class="video-loading-container">
            <div class="video-loading-spinner"></div>
            <div class="video-loading-text">Loading videos<span class="loading-dots"></span></div>
        </div>
    `;
}

function renderVideoGallery(videos) {
    currentView = 'video-gallery';
    allVideos = videos;  // Store for dropdown
    const canvas = document.getElementById('chat-canvas');
    canvas.className = 'chat-canvas video-player';

    // Highlight video recording button in sidebar
    setActiveNavItem('video-recording-btn');

    if (videos.length === 0) {
        canvas.innerHTML = `
            <div class="empty-state">
                <p>No videos found</p>
                <p class="subtitle">Upload videos to the standup-recordings container</p>
            </div>
        `;
        return;
    }

    // Use the first video (most recent by last_modified from backend)
    const latestVideo = videos[0];
    currentVideoUrl = latestVideo.blob_url;
    currentVideoTitle = latestVideo.title;

    // Build dropdown options (title without .mp4)
    const dropdownOptions = videos.map((video, index) => {
        const cleanTitle = video.title.replace('.mp4', '');
        const selected = index === 0 ? 'selected' : '';
        return `<option value="${index}" ${selected}>${escapeHtml(cleanTitle)}</option>`;
    }).join('');

    canvas.innerHTML = `
        <div class="video-player-view">
            <div class="video-header">
                <select class="video-dropdown" id="video-selector" onchange="switchVideo(this.value)">
                    ${dropdownOptions}
                </select>
            </div>
            <div class="video-container">
                <video id="main-video-player" src="${escapeHtml(latestVideo.blob_url)}" controls autoplay controlsList="nodownload">
                    Your browser does not support the video tag.
                </video>
            </div>
            <div class="input-wrapper">
                <div class="input-box">
                    <button class="icon-btn">
                        <svg class="icon" viewBox="0 0 24 24">
                            <line x1="12" y1="5" x2="12" y2="19"></line>
                            <line x1="5" y1="12" x2="19" y2="12"></line>
                        </svg>
                    </button>
                    <input type="text" class="input-text" placeholder="Ask about this video…" id="gallery-message-input">
                    <button class="icon-btn" id="gallery-send-btn">
                        <svg class="icon" style="fill:#999; stroke:none;" viewBox="0 0 24 24">
                            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"></path>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    `;

    attachGalleryInputHandlers();
}

// Switch video via dropdown
function switchVideo(index) {
    const video = allVideos[parseInt(index)];
    if (video) {
        currentVideoUrl = video.blob_url;
        currentVideoTitle = video.title;
        const player = document.getElementById('main-video-player');
        if (player) {
            player.src = video.blob_url;
            player.play();
        }
    }
}

function selectVideo(videoUrl, title) {
    currentView = 'video-player';
    currentVideoUrl = videoUrl;
    currentVideoTitle = title;
    renderVideoPlayer();
}

function renderVideoPlayer() {
    const canvas = document.getElementById('chat-canvas');
    canvas.className = 'chat-canvas video-player';

    // Highlight video recording button in sidebar
    setActiveNavItem('video-recording-btn');

    canvas.innerHTML = `
        <div class="video-player-view">
            <h2 class="video-title">${escapeHtml(currentVideoTitle)}</h2>
            <div class="video-container">
                <button class="close-video-btn" onclick="backToGallery()" title="Back to videos">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
                <video src="${escapeHtml(currentVideoUrl)}" controls autoplay controlsList="nodownload">
                    Your browser does not support the video tag.
                </video>
            </div>
            <div class="input-wrapper">
                <div class="input-box">
                    <button class="icon-btn">
                        <svg class="icon" viewBox="0 0 24 24">
                            <line x1="12" y1="5" x2="12" y2="19"></line>
                            <line x1="5" y1="12" x2="19" y2="12"></line>
                        </svg>
                    </button>
                    <input type="text" class="input-text" placeholder="Ask about this video…" id="video-message-input">
                    <button class="icon-btn" id="video-send-btn">
                        <svg class="icon" style="fill:#999; stroke:none;" viewBox="0 0 24 24">
                            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"></path>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    `;

    attachVideoInputHandlers();
}

async function backToGallery() {
    const videos = await fetchVideos();
    renderVideoGallery(videos);
}

async function handleVideoMessage() {
    const input = document.getElementById('video-message-input');
    const message = input.value.trim();

    if (!message) return;

    // Create message with video context
    const messageWithContext = `${message}\n\nadd ${currentVideoTitle} as context`;

    input.value = '';
    input.disabled = true;

    try {
        // Create new conversation
        const newConvo = await createConversation();
        currentConversationId = newConvo.id;

        // Switch to chat view immediately
        currentView = 'chat';
        renderConversationFromWelcome();

        // 1. Immediately show user message
        appendUserMessage(messageWithContext);

        // 2. Show thinking indicator
        showThinkingIndicator();

        // 3. Send message with video context
        const response = await sendMessage(currentConversationId, messageWithContext);

        // 4. Get the assistant's response from the API response
        const assistantContent = response.assistant_message.content;

        // 5. Replace thinking with actual response
        replaceThinkingWithResponse(assistantContent);

        // 6. Update sidebar
        await fetchConversations();
        renderConversationsList();
    } catch (error) {
        console.error('Error sending video message:', error);
        const thinkingMsg = document.querySelector('.thinking-message');
        if (thinkingMsg) thinkingMsg.remove();
        alert('Failed to send message. Please try again.');
    } finally {
        input.disabled = false;
        const newInput = document.getElementById('message-input');
        if (newInput) newInput.focus();
    }
}

function attachVideoInputHandlers() {
    const input = document.getElementById('video-message-input');
    const sendBtn = document.getElementById('video-send-btn');

    if (sendBtn) {
        sendBtn.addEventListener('click', handleVideoMessage);
    }

    if (input) {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleVideoMessage();
            }
        });
    }
}

async function handleGalleryMessage() {
    const input = document.getElementById('gallery-message-input');
    const message = input.value.trim();

    if (!message) return;

    // Add video context if a video is selected
    const messageWithContext = currentVideoTitle
        ? `${message}\n\nadd ${currentVideoTitle} as context`
        : message;

    input.value = '';
    input.disabled = true;

    try {
        // Create new conversation (just like normal chat)
        const newConvo = await createConversation();
        currentConversationId = newConvo.id;

        // Switch to chat view immediately
        currentView = 'chat';
        renderConversationFromWelcome();

        // 1. Immediately show user message
        appendUserMessage(messageWithContext);

        // 2. Show thinking indicator
        showThinkingIndicator();

        // 3. Send message with video context
        const response = await sendMessage(currentConversationId, messageWithContext);

        // 4. Get the assistant's response from the API response
        const assistantContent = response.assistant_message.content;

        // 5. Replace thinking with actual response
        replaceThinkingWithResponse(assistantContent);

        // 6. Update sidebar
        await fetchConversations();
        renderConversationsList();
    } catch (error) {
        console.error('Error sending gallery message:', error);
        const thinkingMsg = document.querySelector('.thinking-message');
        if (thinkingMsg) thinkingMsg.remove();
        alert('Failed to send message. Please try again.');
    } finally {
        input.disabled = false;
        const newInput = document.getElementById('message-input');
        if (newInput) newInput.focus();
    }
}

function attachGalleryInputHandlers() {
    const input = document.getElementById('gallery-message-input');
    const sendBtn = document.getElementById('gallery-send-btn');

    if (sendBtn) {
        sendBtn.addEventListener('click', handleGalleryMessage);
    }

    if (input) {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleGalleryMessage();
            }
        });
    }
}

function renderModelSelector() {
    const modelMenu = document.getElementById('model-menu');
    const modelDisplay = document.getElementById('current-model-display');
    const modelVersion = document.getElementById('current-model-version');

    // Update display
    modelDisplay.textContent = 'ChatGPT';
    if (selectedModel === 'gpt-4o-mini') {
        modelVersion.textContent = '4o-mini';
    } else if (selectedModel === 'gpt-4o') {
        modelVersion.textContent = '4o';
    } else if (selectedModel === 'gpt-4.1') {
        modelVersion.textContent = '4.1';
    } else if (selectedModel === 'gpt-3.5-turbo') {
        modelVersion.textContent = '3.5';
    } else {
        modelVersion.textContent = selectedModel;
    }

    // Render model options
    fetchModels().then(models => {
        modelMenu.innerHTML = models.map(model => {
            const displayName = model.replace('gpt-', 'GPT-');
            return `<div class="model-option" data-model="${model}">${displayName}</div>`;
        }).join('');

        // Attach click handlers to model options
        document.querySelectorAll('.model-option').forEach(option => {
            option.addEventListener('click', async (e) => {
                e.stopPropagation();
                selectedModel = option.dataset.model;
                renderModelSelector();
                closeAllDropdowns();

                // Sync selected model to current conversation
                await syncModelToCurrentConversation();
            });
        });
    });
}

function initModelSelector() {
    // Toggle model selector dropdown (attach once during initialization)
    const triggerBtn = document.getElementById('model-trigger-btn');
    const container = document.getElementById('model-selector-container');

    triggerBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasOpen = container.classList.contains('open');
        closeAllDropdowns();
        if (!wasOpen) {
            container.classList.add('open');
        }
    });
}

// ============================================================
// Model Sync Helper
// ============================================================
async function syncModelToCurrentConversation() {
    // If there's a current conversation, update its model
    if (currentConversationId) {
        const convo = conversations.find(c => c.id === currentConversationId);
        if (convo && convo.model !== selectedModel) {
            // Update via API (without updating last_modified)
            await fetch(`${API_BASE}/api/conversations/${currentConversationId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: selectedModel })
            });

            // Update local state
            convo.model = selectedModel;
        }
    }
}

// ============================================================
// Event Handlers
// ============================================================
async function handleNewChat() {
    const newConvo = await createConversation();
    currentConversationId = newConvo.id;
    await fetchConversations();
    // Clear nav item highlighting (chat items are handled in renderConversationsList)
    setActiveNavItem(null);
    renderConversationsList();
    renderWelcomeScreen();
}

async function selectConversation(id) {
    currentConversationId = id;

    // Load full conversation if messages not loaded
    let convo = conversations.find(c => c.id === id);
    if (!convo || !convo.messages || convo.messages.length === 0) {
        convo = await fetchConversation(id);
        // Update in local array
        const index = conversations.findIndex(c => c.id === id);
        if (index !== -1) {
            conversations[index] = convo;
        }
    }

    // Update selected model to match conversation's model
    if (convo.model && convo.model !== selectedModel) {
        selectedModel = convo.model;
        renderModelSelector();
    }

    // Clear nav item highlighting (chat items are handled in renderConversationsList)
    setActiveNavItem(null);

    if (convo.messages.length === 0) {
        renderWelcomeScreen();
    } else {
        renderConversation(convo);
    }

    // Re-render sidebar to update active chat highlighting
    renderConversationsList();
}

async function handleMenuAction(e) {
    e.stopPropagation();
    const action = e.currentTarget.dataset.action;
    const id = e.currentTarget.dataset.id;

    closeAllDropdowns();

    if (action === 'rename') {
        startInlineRename(id);
    } else if (action === 'delete') {
        // Delete immediately without confirmation
        await deleteConversation(id);

        if (currentConversationId === id) {
            // If deleted current chat, create new one
            await handleNewChat();
        } else {
            // Just refresh the list
            await fetchConversations();
            renderConversationsList();
        }
    }
}

function startInlineRename(id) {
    const convo = conversations.find(c => c.id === id);
    if (!convo) return;

    // Find the chat item and title element
    const chatItems = document.querySelectorAll('.chat-item');
    let targetChatItem = null;
    chatItems.forEach(item => {
        const titleSpan = item.querySelector('.chat-title');
        if (titleSpan && titleSpan.dataset.id === id) {
            targetChatItem = item;
        }
    });

    if (!targetChatItem) return;

    const titleSpan = targetChatItem.querySelector('.chat-title');
    const currentTitle = convo.title;

    // Create input element
    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentTitle;
    input.className = 'chat-title-input';
    input.style.cssText = `
        flex: 1;
        background: white;
        border: 1px solid #d1d5db;
        border-radius: 6px;
        padding: 4px 8px;
        font-size: 0.95rem;
        font-family: inherit;
        color: var(--text-primary);
        outline: none;
        margin-right: 8px;
    `;

    // Replace title span with input
    titleSpan.replaceWith(input);
    input.focus();
    input.select();

    // Handle save on Enter
    const saveRename = async () => {
        const newTitle = input.value.trim();
        if (newTitle && newTitle !== currentTitle) {
            await renameConversation(id, newTitle);
            await fetchConversations();
        }
        renderConversationsList();
    };

    // Handle cancel on Escape or blur
    const cancelRename = () => {
        renderConversationsList();
    };

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            saveRename();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            cancelRename();
        }
    });

    input.addEventListener('blur', saveRename);

    // Prevent clicks from propagating
    input.addEventListener('click', (e) => {
        e.stopPropagation();
    });
}

// ============================================================
// Optimistic UI Helper Functions
// ============================================================

// Append a single user message to the current chat
function appendUserMessage(message) {
    const container = document.querySelector('.messages-container');
    if (!container) return;

    const msgDiv = document.createElement('div');
    msgDiv.className = 'message user';
    msgDiv.innerHTML = `
        <div class="message-role">You</div>
        <div class="message-content">${escapeHtml(message)}</div>
    `;
    container.appendChild(msgDiv);

    // Scroll to bottom
    const chatCanvas = document.getElementById('chat-canvas');
    chatCanvas.scrollTop = chatCanvas.scrollHeight;
}

// Show thinking indicator with container for streaming events
function showThinkingIndicator() {
    const container = document.querySelector('.messages-container');
    if (!container) return;

    // Clear previous thinking events
    currentThinkingEvents = [];

    // Close any open flyout
    closeThinkingFlyout();

    const thinkingDiv = document.createElement('div');
    thinkingDiv.className = 'message assistant thinking-message';
    thinkingDiv.innerHTML = `
        <div class="message-role">Assistant</div>
        <div class="thinking-indicator">
            <div class="thinking-header">
                <span class="thinking-text">Thinking</span>
                <span class="thinking-dots"></span>
            </div>
        </div>
    `;
    container.appendChild(thinkingDiv);

    // Scroll to bottom
    const chatCanvas = document.getElementById('chat-canvas');
    chatCanvas.scrollTop = chatCanvas.scrollHeight;
}

// Append a thinking event to the indicator
function appendThinkingEvent(message) {
    const indicator = document.querySelector('.thinking-indicator');
    if (!indicator) return;

    const trimmedMessage = message.trim();

    // Try to parse as JSON for structured function events
    let eventData;
    try {
        eventData = JSON.parse(trimmedMessage);
    } catch {
        // Plain text event (agent events) - store as text type
        currentThinkingEvents.push({ type: 'text', content: trimmedMessage });

        const eventDiv = document.createElement('div');
        eventDiv.className = 'thinking-event';
        eventDiv.textContent = trimmedMessage;
        indicator.appendChild(eventDiv);

        const chatCanvas = document.getElementById('chat-canvas');
        chatCanvas.scrollTop = chatCanvas.scrollHeight;
        return;
    }

    // Handle structured function events
    if (eventData.type === 'function_start') {
        currentThinkingEvents.push({
            type: 'function_start',
            function: eventData.function,
            arguments: eventData.arguments
        });

        // Display simple text in live indicator
        const eventDiv = document.createElement('div');
        eventDiv.className = 'thinking-event';
        eventDiv.textContent = `Calling ${eventData.function}...`;
        indicator.appendChild(eventDiv);
    } else if (eventData.type === 'function_end') {
        currentThinkingEvents.push({
            type: 'function_end',
            function: eventData.function,
            result: eventData.result
        });

        // Display simple text in live indicator
        const eventDiv = document.createElement('div');
        eventDiv.className = 'thinking-event';
        eventDiv.textContent = `${eventData.function} finished`;
        indicator.appendChild(eventDiv);
    }

    // Scroll to bottom
    const chatCanvas = document.getElementById('chat-canvas');
    chatCanvas.scrollTop = chatCanvas.scrollHeight;
}

// Replace thinking indicator with actual response, keeping collapsed thinking
function replaceThinkingWithResponse(content) {
    const thinkingMsg = document.querySelector('.thinking-message');
    if (thinkingMsg) {
        thinkingMsg.classList.remove('thinking-message');

        // Keep the collapsed thinking indicator if there were events
        const thinkingCollapsed = currentThinkingEvents.length > 0 ? `
            <div class="thinking-collapsed-wrapper">
                <div class="thinking-collapsed" onclick="toggleThinkingFlyout(this)">
                    <svg class="thinking-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <path d="M12 6v6l4 2"></path>
                    </svg>
                    <span>Thinking finished</span>
                    <svg class="thinking-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="9 18 15 12 9 6"></polyline>
                    </svg>
                </div>
            </div>
        ` : '';

        thinkingMsg.innerHTML = `
            <div class="message-role">Assistant</div>
            ${thinkingCollapsed}
            <div class="message-content">${DOMPurify.sanitize(marked.parse(content))}</div>
        `;
    }

    // Scroll to bottom
    const chatCanvas = document.getElementById('chat-canvas');
    chatCanvas.scrollTop = chatCanvas.scrollHeight;
}

// Render function card with collapsible input/output sections
function renderFunctionCard(funcName, args, result) {
    const argsJson = JSON.stringify(args, null, 2);
    const resultJson = result !== null && result !== undefined ? JSON.stringify(result, null, 2) : null;

    return `
        <div class="function-card">
            <div class="function-header">
                <span class="function-name">Calling ${escapeHtml(funcName)}...</span>
            </div>
            <div class="function-details">
                <div class="function-section">
                    <div class="function-section-header" onclick="toggleFunctionSection(this)">
                        <svg class="section-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="9 18 15 12 9 6"></polyline>
                        </svg>
                        <span>Input Parameters</span>
                    </div>
                    <div class="function-section-content collapsed">
                        <pre class="json-display">${escapeHtml(argsJson)}</pre>
                    </div>
                </div>
                ${resultJson !== null ? `
                <div class="function-section">
                    <div class="function-section-header" onclick="toggleFunctionSection(this)">
                        <svg class="section-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="9 18 15 12 9 6"></polyline>
                        </svg>
                        <span>Output Result</span>
                    </div>
                    <div class="function-section-content collapsed">
                        <pre class="json-display">${escapeHtml(resultJson)}</pre>
                    </div>
                </div>
                ` : ''}
            </div>
        </div>
    `;
}

// Toggle collapsible section in function card
function toggleFunctionSection(header) {
    const content = header.nextElementSibling;
    const chevron = header.querySelector('.section-chevron');
    content.classList.toggle('collapsed');
    chevron.classList.toggle('expanded');
}

// Render all flyout events with function cards
function renderFlyoutEvents() {
    let html = '';
    let i = 0;

    while (i < currentThinkingEvents.length) {
        const event = currentThinkingEvents[i];

        if (event.type === 'text') {
            // Plain text event (agent)
            html += `<div class="flyout-event">${escapeHtml(event.content)}</div>`;
            i++;
        } else if (event.type === 'function_start') {
            if (showFuncResult) {
                // Show full function card with collapsible input/output
                const funcName = event.function;
                const args = event.arguments;
                let result = null;

                // Find matching end event
                for (let j = i + 1; j < currentThinkingEvents.length; j++) {
                    if (currentThinkingEvents[j].type === 'function_end'
                        && currentThinkingEvents[j].function === funcName) {
                        result = currentThinkingEvents[j].result;
                        break;
                    }
                }

                html += renderFunctionCard(funcName, args, result);
            } else {
                // Show simple text
                html += `<div class="flyout-event">Calling ${escapeHtml(event.function)}...</div>`;
            }
            i++;
        } else if (event.type === 'function_end') {
            if (!showFuncResult) {
                // Show simple text when cards are disabled
                html += `<div class="flyout-event">${escapeHtml(event.function)} finished</div>`;
            }
            // Skip when showFuncResult=true (handled by function_start)
            i++;
        } else {
            i++;
        }
    }

    return html;
}

// Toggle thinking flyout panel (full-height right sidebar)
function toggleThinkingFlyout(element) {
    // Close existing flyout if open
    const existing = document.querySelector('.thinking-flyout');
    const mainArea = document.querySelector('.main-area');

    if (existing) {
        existing.remove();
        mainArea.classList.remove('flyout-open');
        // Update chevron direction
        document.querySelectorAll('.thinking-collapsed').forEach(el => {
            el.classList.remove('expanded');
        });
        return;
    }

    // Mark main area as having flyout open
    mainArea.classList.add('flyout-open');

    // Mark this one as expanded
    if (element) {
        element.classList.add('expanded');
    }

    // Create flyout - append to main-area for sidebar layout
    const flyout = document.createElement('div');
    flyout.className = 'thinking-flyout';
    flyout.innerHTML = `
        <div class="flyout-header">
            <span>Thinking</span>
            <button class="flyout-close" onclick="closeThinkingFlyout()">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>
        </div>
        <div class="flyout-content">
            ${renderFlyoutEvents()}
        </div>
    `;
    mainArea.appendChild(flyout);
}

// Close thinking flyout panel
function closeThinkingFlyout() {
    const flyout = document.querySelector('.thinking-flyout');
    if (flyout) {
        flyout.remove();
    }
    // Remove flyout-open class from main area
    const mainArea = document.querySelector('.main-area');
    if (mainArea) {
        mainArea.classList.remove('flyout-open');
    }
    // Reset chevron direction
    document.querySelectorAll('.thinking-collapsed').forEach(el => {
        el.classList.remove('expanded');
    });
}

// Transition from welcome screen to conversation view
function renderConversationFromWelcome() {
    const chatCanvas = document.getElementById('chat-canvas');
    chatCanvas.className = 'chat-canvas';

    chatCanvas.innerHTML = `
        <div class="messages-container"></div>
        <div class="input-wrapper">
            <div class="input-box">
                <button class="icon-btn">
                    <svg class="icon" viewBox="0 0 24 24">
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                </button>
                <input type="text" class="input-text" placeholder="Message…" id="message-input">
                <button class="icon-btn" id="send-btn">
                    <svg class="icon" style="fill:#999; stroke:none;" viewBox="0 0 24 24">
                        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"></path>
                    </svg>
                </button>
            </div>
        </div>
    `;

    attachInputHandlers();
}

async function handleSendMessage() {
    const input = document.getElementById('message-input');
    const message = input.value.trim();

    if (!message) return;

    // Clear input immediately
    input.value = '';
    input.disabled = true;

    // Check if we're on the welcome screen (no messages container)
    const isOnWelcomeScreen = !document.querySelector('.messages-container');

    let eventSource = null;

    try {
        // Create new chat if needed
        if (!currentConversationId) {
            const newConvo = await createConversation();
            currentConversationId = newConvo.id;
        }

        // Transition from welcome screen to conversation view if needed
        if (isOnWelcomeScreen) {
            renderConversationFromWelcome();
        }

        // 1. Immediately show user message
        appendUserMessage(message);

        // 2. Show thinking indicator
        showThinkingIndicator();

        // 3. Start SSE connection and WAIT for it to be ready before sending message
        // This fixes a race condition where the first message's thinking events are lost
        // because the SSE connection isn't established before the workflow starts
        eventSource = new EventSource(
            `${API_BASE}/api/conversations/${currentConversationId}/thinking`
        );

        // Wait for SSE connection to be ready (receives ": connected" comment from server)
        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                resolve(); // Proceed anyway after timeout
            }, 3000); // 3 second timeout

            eventSource.onopen = () => {
                clearTimeout(timeout);
                // Small delay to ensure server-side stream is fully ready
                setTimeout(resolve, 100);
            };

            eventSource.onerror = (err) => {
                clearTimeout(timeout);
                // Don't reject - just resolve and continue without SSE
                resolve();
            };
        });

        eventSource.onmessage = (event) => {
            appendThinkingEvent(event.data);
        };

        eventSource.onerror = () => {
            // Connection closed or error - just close it
            if (eventSource) {
                eventSource.close();
                eventSource = null;
            }
        };

        // 4. Send message and wait for response (middleware emits events during this)
        const response = await sendMessage(currentConversationId, message);

        // 5. Close SSE connection
        if (eventSource) {
            eventSource.close();
            eventSource = null;
        }

        // 6. Get the assistant's response from the API response
        const assistantContent = response.assistant_message.content;

        // 7. Replace thinking with actual response
        replaceThinkingWithResponse(assistantContent);

        // 8. Update sidebar (conversation moved to top, title may have changed)
        await fetchConversations();
        renderConversationsList();
    } catch (error) {
        console.error('Error sending message:', error);
        // Close SSE if still open
        if (eventSource) {
            eventSource.close();
        }
        // Remove thinking indicator and show error
        const thinkingMsg = document.querySelector('.thinking-message');
        if (thinkingMsg) thinkingMsg.remove();
        alert('Failed to send message. Please try again.');
    } finally {
        // Get the current input element (may have changed after renderConversationFromWelcome)
        const currentInput = document.getElementById('message-input');
        if (currentInput) {
            currentInput.disabled = false;
            currentInput.focus();
        }
    }
}

function attachInputHandlers() {
    const input = document.getElementById('message-input');
    const sendBtn = document.getElementById('send-btn');

    if (sendBtn) {
        sendBtn.addEventListener('click', handleSendMessage);
    }

    if (input) {
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
            }
        });
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ============================================================
// Initialization
// ============================================================
async function init() {
    // Load settings/feature flags
    await fetchSettings();

    // Load user info
    userInfo = await fetchUser();
    renderUserInfo();

    // Initialize model selector (attach event listener once)
    initModelSelector();

    // Render model selector display
    renderModelSelector();

    // Load conversations
    await fetchConversations();
    renderConversationsList();

    // Select first conversation or show welcome
    if (conversations.length > 0 && conversations[0].messages && conversations[0].messages.length > 0) {
        selectConversation(conversations[0].id);
    } else {
        // Show welcome screen without setting currentConversationId
        // This ensures a new conversation is created when user sends first message
        renderWelcomeScreen();
    }

    // Attach new chat button handler
    document.getElementById('new-chat-btn').addEventListener('click', handleNewChat);

    // Placeholder handlers for future features
    document.getElementById('search-chats-btn').addEventListener('click', () => {
        alert('Search chats feature coming soon!');
    });

    document.getElementById('video-recording-btn').addEventListener('click', async () => {
        renderVideoLoading();  // Show loading immediately
        const videos = await fetchVideos();
        renderVideoGallery(videos);  // Replace loading with gallery
    });

    // // User profile click handler - show principal info for postgres/redis modes
    // document.querySelector('.user-profile').addEventListener('click', () => {
    //     if (userInfo.mode === 'postgres' || userInfo.mode === 'redis') {
    //         alert(`X-Ms-Client-Principal-Name: ${userInfo.principal_name || 'N/A'}`);
    //     }
    // });
}

// Start app
init();
