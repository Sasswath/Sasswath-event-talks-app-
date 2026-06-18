// Global State
let allUpdates = [];
let selectedUpdateId = null;
let currentFilter = 'all';
let searchQuery = '';

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const skeletonLoader = document.getElementById('skeleton-loader');
const updatesFeed = document.getElementById('updates-feed');
const emptyState = document.getElementById('empty-state');
const lastUpdatedTime = document.getElementById('last-updated-time');
const sourceBadge = document.getElementById('source-badge');
const typeFilters = document.getElementById('type-filters');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const errorBanner = document.getElementById('error-banner');
const errorMessage = document.getElementById('error-message');
const errorCloseBtn = document.getElementById('error-close');

// Floating Toolbar Elements
const floatingToolbar = document.getElementById('floating-toolbar');
const toolbarClearBtn = document.getElementById('toolbar-clear');
const toolbarTweetBtn = document.getElementById('toolbar-tweet');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const modalCloseBtn = document.getElementById('modal-close');
const tweetTextarea = document.getElementById('tweet-textarea');
const tweetPreviewText = document.getElementById('tweet-preview-text');
const charCountNumber = document.getElementById('char-count-number');
const progressRingBar = document.getElementById('progress-ring-bar');
const charWarning = document.getElementById('char-warning');
const tweetModalCancel = document.getElementById('tweet-modal-cancel');
const tweetModalCopy = document.getElementById('tweet-modal-copy');
const tweetModalSubmit = document.getElementById('tweet-modal-submit');

// Toast System
const toastContainer = document.getElementById('toast-container');

// Progress Ring Configuration
const progressRingRadius = 9;
const progressRingCircumference = 2 * Math.PI * progressRingRadius;
if (progressRingBar) {
    progressRingBar.style.strokeDasharray = `${progressRingCircumference} ${progressRingCircumference}`;
    progressRingBar.style.strokeDashoffset = progressRingCircumference;
}

/* --- Toast Notifications --- */
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let iconSvg = '';
    if (type === 'success') {
        iconSvg = `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    } else if (type === 'error') {
        iconSvg = `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
    } else {
        iconSvg = `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="12" x2="12" y2="16"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
    }

    toast.innerHTML = `
        ${iconSvg}
        <span>${message}</span>
    `;
    
    toastContainer.appendChild(toast);
    
    // Auto dismiss after 3.5s
    setTimeout(() => {
        toast.classList.add('fade-out');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 3500);
}

/* --- Network Requests --- */
async function fetchReleaseNotes(forceRefresh = false) {
    showLoadingState();
    hideErrorBanner();
    
    const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.status === 'error') {
            throw new Error(data.message);
        }
        
        if (data.status === 'warning') {
            showToast(data.message, 'warning');
        }
        
        allUpdates = data.updates;
        
        // Update Source badge & Timestamp
        sourceBadge.textContent = data.source === 'cache' ? 'Cached' : 'Live';
        sourceBadge.className = `badge ${data.source === 'cache' ? 'badge-secondary' : 'badge-primary'}`;
        lastUpdatedTime.textContent = `Updated: ${data.last_fetched}`;
        
        updateCategoryCounts();
        applyFiltersAndRender();
        
        if (forceRefresh) {
            showToast('Feed refreshed successfully', 'success');
        }
    } catch (err) {
        console.error('Fetch error:', err);
        showErrorBanner(err.message || 'Failed to fetch release notes feed.');
        showToast('Error syncing release notes feed', 'error');
        
        // Hide loader & show empty state if we have no updates to show
        if (allUpdates.length === 0) {
            skeletonLoader.style.display = 'none';
            emptyState.style.display = 'flex';
        }
    } finally {
        hideLoadingState();
    }
}

/* --- Render & Filter Logic --- */
function applyFiltersAndRender() {
    // 1. Filter by category
    let filtered = allUpdates;
    if (currentFilter !== 'all') {
        filtered = filtered.filter(item => item.type.toLowerCase() === currentFilter.toLowerCase());
    }
    
    // 2. Filter by search query
    if (searchQuery.trim() !== '') {
        const query = searchQuery.toLowerCase().trim();
        filtered = filtered.filter(item => {
            const cleanContent = stripHtml(item.content).toLowerCase();
            const dateStr = item.date.toLowerCase();
            const typeStr = item.type.toLowerCase();
            return cleanContent.includes(query) || dateStr.includes(query) || typeStr.includes(query);
        });
    }
    
    // 3. Render updates
    renderUpdatesList(filtered);
}

function renderUpdatesList(updates) {
    if (updates.length === 0) {
        updatesFeed.style.display = 'none';
        emptyState.style.display = 'flex';
        return;
    }
    
    emptyState.style.display = 'none';
    updatesFeed.style.display = 'flex';
    updatesFeed.innerHTML = '';
    
    updates.forEach(item => {
        const isSelected = selectedUpdateId === item.id;
        const card = document.createElement('div');
        card.className = `update-card ${isSelected ? 'selected' : ''}`;
        card.setAttribute('data-id', item.id);
        
        // Format type class
        const typeClass = item.type.toLowerCase();
        
        card.innerHTML = `
            <div class="card-header-wrapper">
                <div class="card-meta-left">
                    <div class="card-select-pill"></div>
                    <span class="card-date">${item.date}</span>
                </div>
                <span class="type-badge ${typeClass}">${item.type}</span>
            </div>
            <div class="card-body-content">
                ${item.content}
            </div>
            <button class="card-tweet-trigger" title="Compose post directly from this update">
                <svg viewBox="0 0 24 24" fill="currentColor" class="x-icon">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                </svg>
                <span>Compose Post</span>
            </button>
        `;
        
        // Add card selection event listener
        card.addEventListener('click', (e) => {
            // Prevent selection trigger if they clicked a link in the card body
            if (e.target.tagName === 'A') return;
            
            // Prevent duplicate trigger if clicking the direct "Compose Post" button
            if (e.target.closest('.card-tweet-trigger')) {
                e.stopPropagation();
                selectCard(item.id);
                openTweetComposer();
                return;
            }
            
            toggleCardSelection(item.id);
        });
        
        updatesFeed.appendChild(card);
    });
}

function toggleCardSelection(id) {
    if (selectedUpdateId === id) {
        // Deselect
        deselectAll();
    } else {
        // Select new card
        selectCard(id);
    }
}

function selectCard(id) {
    selectedUpdateId = id;
    
    // Update active classes on cards
    document.querySelectorAll('.update-card').forEach(card => {
        if (card.getAttribute('data-id') === id) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    });
    
    // Show floating toolbar
    floatingToolbar.classList.add('active');
    floatingToolbar.style.display = 'flex';
}

function deselectAll() {
    selectedUpdateId = null;
    document.querySelectorAll('.update-card').forEach(card => {
        card.classList.remove('selected');
    });
    floatingToolbar.classList.remove('active');
    setTimeout(() => {
        if (!selectedUpdateId) {
            floatingToolbar.style.display = 'none';
        }
    }, 300);
}

function updateCategoryCounts() {
    const counts = {
        all: allUpdates.length,
        feature: 0,
        deprecation: 0,
        changed: 0,
        fixed: 0,
        general: 0
    };
    
    allUpdates.forEach(item => {
        const type = item.type.toLowerCase();
        if (counts.hasOwnProperty(type)) {
            counts[type]++;
        } else {
            counts.general++;
        }
    });
    
    document.getElementById('count-all').textContent = counts.all;
    document.getElementById('count-feature').textContent = counts.feature;
    document.getElementById('count-deprecation').textContent = counts.deprecation;
    document.getElementById('count-changed').textContent = counts.changed;
    document.getElementById('count-fixed').textContent = counts.fixed;
    document.getElementById('count-general').textContent = counts.general;
}

/* --- Tweet Composer & Modal Logic --- */
function openTweetComposer() {
    const activeUpdate = allUpdates.find(item => item.id === selectedUpdateId);
    if (!activeUpdate) return;
    
    tweetTextarea.value = activeUpdate.tweet_text;
    updateTweetProgress();
    
    tweetModal.classList.add('active');
    tweetModal.style.display = 'flex';
    tweetTextarea.focus();
}

function closeTweetComposer() {
    tweetModal.classList.remove('active');
    setTimeout(() => {
        tweetModal.style.display = 'none';
    }, 300);
}

function updateTweetProgress() {
    const content = tweetTextarea.value;
    const len = content.length;
    const limit = 280;
    const remaining = limit - len;
    
    // Update preview card
    tweetPreviewText.textContent = content || "Compose your tweet details...";
    
    // Update character count display
    charCountNumber.textContent = remaining;
    
    // Progress Ring visual updates
    const offset = progressRingCircumference - (Math.min(len, limit) / limit) * progressRingCircumference;
    progressRingBar.style.strokeDashoffset = offset;
    
    // Color coding & Warnings
    if (len > limit) {
        progressRingBar.style.stroke = 'var(--color-danger)';
        charCountNumber.style.color = 'var(--color-danger)';
        charWarning.textContent = `Character limit exceeded by ${len - limit}!`;
        charWarning.className = 'warning-text error';
        tweetModalSubmit.disabled = true;
    } else if (remaining <= 20) {
        progressRingBar.style.stroke = 'var(--color-deprecation)';
        charCountNumber.style.color = 'var(--color-deprecation)';
        charWarning.textContent = `${remaining} characters remaining`;
        charWarning.className = 'warning-text warning';
        tweetModalSubmit.disabled = len === 0;
    } else {
        progressRingBar.style.stroke = '#1d9bf0';
        charCountNumber.style.color = 'var(--text-muted)';
        charWarning.textContent = '';
        charWarning.className = 'warning-text';
        tweetModalSubmit.disabled = len === 0;
    }
}

async function copyTweetToClipboard() {
    const content = tweetTextarea.value;
    if (!content) return;
    
    try {
        await navigator.clipboard.writeText(content);
        showToast('Tweet content copied to clipboard!', 'success');
        
        // Visual feedback on button
        const btnSpan = tweetModalCopy.querySelector('span');
        const origText = btnSpan.textContent;
        btnSpan.textContent = 'Copied!';
        tweetModalCopy.classList.add('btn-success');
        
        setTimeout(() => {
            btnSpan.textContent = origText;
            tweetModalCopy.classList.remove('btn-success');
        }, 2000);
    } catch (err) {
        console.error('Failed to copy: ', err);
        showToast('Clipboard access denied. Please copy manually.', 'error');
    }
}

function submitTweet() {
    const content = tweetTextarea.value;
    if (!content || content.length > 280) return;
    
    // Format Twitter web intent URL
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(content)}`;
    
    // Open X Intent
    window.open(intentUrl, '_blank', 'noopener,noreferrer');
    
    closeTweetComposer();
    deselectAll();
    showToast('Redirected to X Composer!', 'success');
}

/* --- Loader & Banner States --- */
function showLoadingState() {
    refreshBtn.classList.add('loading');
    refreshBtn.disabled = true;
    skeletonLoader.style.display = 'flex';
    updatesFeed.style.display = 'none';
    emptyState.style.display = 'none';
}

function hideLoadingState() {
    refreshBtn.classList.remove('loading');
    refreshBtn.disabled = false;
    skeletonLoader.style.display = 'none';
}

function showErrorBanner(message) {
    errorMessage.textContent = message;
    errorBanner.style.display = 'flex';
}

function hideErrorBanner() {
    errorBanner.style.display = 'none';
}

/* --- Utility Functions --- */
function stripHtml(html) {
    const tmp = document.createElement('DIV');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
}

/* --- Event Listeners --- */
function setupEventListeners() {
    // Refresh Button click
    refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });
    
    // Search Input listeners
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        if (searchQuery.trim().length > 0) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        applyFiltersAndRender();
    });
    
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        applyFiltersAndRender();
        searchInput.focus();
    });
    
    // Filter Navigation lists
    typeFilters.addEventListener('click', (e) => {
        const clickedLi = e.target.closest('li');
        if (!clickedLi) return;
        
        // Toggle Active
        typeFilters.querySelectorAll('li').forEach(li => li.classList.remove('active'));
        clickedLi.classList.add('active');
        
        currentFilter = clickedLi.getAttribute('data-type');
        applyFiltersAndRender();
    });
    
    // Error close
    errorCloseBtn.addEventListener('click', hideErrorBanner);
    
    // Toolbar triggers
    toolbarClearBtn.addEventListener('click', deselectAll);
    toolbarTweetBtn.addEventListener('click', openTweetComposer);
    
    // Modal actions
    modalCloseBtn.addEventListener('click', closeTweetComposer);
    tweetModalCancel.addEventListener('click', closeTweetComposer);
    tweetModalCopy.addEventListener('click', copyTweetToClipboard);
    tweetModalSubmit.addEventListener('click', submitTweet);
    
    tweetTextarea.addEventListener('input', updateTweetProgress);
    
    // Close modal on click outside modal card
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetComposer();
        }
    });
    
    // Global keyboard shortcuts (ESC, Arrows, and Compose keys)
    document.addEventListener('keydown', (e) => {
        // 1. ESC to close modal or clear selection (always active if modal is open)
        if (e.key === 'Escape') {
            if (tweetModal.classList.contains('active')) {
                closeTweetComposer();
            } else if (selectedUpdateId) {
                deselectAll();
            }
            return;
        }

        // Prevent other shortcuts if typing in input fields or textareas
        const activeEl = document.activeElement;
        if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable)) {
            return;
        }

        const visibleCards = Array.from(document.querySelectorAll('.update-card'));
        if (visibleCards.length === 0) return;

        // Find currently selected card index
        const currentIndex = visibleCards.findIndex(card => card.getAttribute('data-id') === selectedUpdateId);
        let targetIndex = -1;

        if (e.key === 'ArrowDown' || e.key === 'j') {
            e.preventDefault();
            if (currentIndex === -1) {
                targetIndex = 0;
            } else if (currentIndex < visibleCards.length - 1) {
                targetIndex = currentIndex + 1;
            } else {
                targetIndex = visibleCards.length - 1; // Clamp
            }
        } else if (e.key === 'ArrowUp' || e.key === 'k') {
            e.preventDefault();
            if (currentIndex === -1) {
                targetIndex = visibleCards.length - 1;
            } else if (currentIndex > 0) {
                targetIndex = currentIndex - 1;
            } else {
                targetIndex = 0; // Clamp
            }
        } else if ((e.key === 't' || e.key === 'T' || e.key === 'c' || e.key === 'C' || e.key === 'Enter' || e.key === ' ') && !tweetModal.classList.contains('active')) {
            if (selectedUpdateId) {
                e.preventDefault();
                openTweetComposer();
                showToast('Draft Composer opened via shortcut!', 'info');
            }
        }

        if (targetIndex !== -1) {
            const targetCard = visibleCards[targetIndex];
            const targetId = targetCard.getAttribute('data-id');
            selectCard(targetId);
            
            // Smooth scroll to card
            targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    });
}

// App Initialization
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    fetchReleaseNotes(false);
});
