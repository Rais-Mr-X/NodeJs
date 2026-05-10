{/* <script> */}
// ========================
// CHAT FRONT-END COMPLET (simulation temps réel + UI dynamique TAILWIND)
// ========================

// Éléments DOM
const messagesContainer = document.getElementById('chatMessages');
const chatForm = document.getElementById('chatForm');
const messageInput = document.getElementById('messageInput');
const fileInput = document.getElementById('fileInput');
const imagePreviewContainer = document.getElementById('imagePreviewContainer');
const previewImage = document.getElementById('previewImage');
const removeImageBtn = document.getElementById('removeImageBtn');
const clearChatBtn = document.getElementById('clearChatBtn');

// État local (stockage des messages pour persistance UI)
let messagesData = [];
let currentImageDataUrl = null;
let typingTimeout = null;
let isSimulatingReply = false;

// Identités simulées
const currentUserId = 'me';
const otherUserId = 'friend';

// Helper: Date & heure formatée
function getCurrentTime() {
    const now = new Date();
    return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
}

// Formatage complet avec date lisible (pour séparateur)
function getDateLabel(date) {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return "Aujourd'hui";
    if (date.toDateString() === yesterday.toDateString()) return "Hier";
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}

// Créer un objet message
function createMessageObject(text, imageUrl = null, isFromMe = true) {
    return {
        id: Date.now() + Math.random() * 10000,
        text: text || (imageUrl ? "📷 Image partagée" : ""),
        imageUrl: imageUrl,
        timestamp: new Date(),
        isFromMe: isFromMe,
    };
}

// Échapper le HTML (sécurité basique)
function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function (m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    }).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, function (c) {
        return c;
    });
}

// Rendre tous les messages (rafraîchir l'UI)
function renderAllMessages() {
    if (!messagesContainer) return;
    messagesContainer.innerHTML = '';
    let lastDate = null;

    messagesData.forEach(msg => {
        const msgDate = new Date(msg.timestamp);
        const dateKey = msgDate.toDateString();
        if (lastDate !== dateKey) {
            const separatorDiv = document.createElement('div');
            separatorDiv.className = 'flex justify-center my-2';
            separatorDiv.innerHTML = `<div class="bg-white/60 backdrop-blur-sm px-4 py-1 rounded-full text-xs text-slate-600 shadow-sm"><i class="far fa-calendar-alt mr-1"></i> ${getDateLabel(msgDate)}</div>`;
            messagesContainer.appendChild(separatorDiv);
            lastDate = dateKey;
        }

        // Création du message avec classes Tailwind
        const messageDiv = document.createElement('div');
        messageDiv.className = `flex ${msg.isFromMe ? 'justify-end' : 'justify-start'} animate-fade-slide-up`;

        const bubbleClass = msg.isFromMe
            ? 'bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-2xl rounded-br-md shadow-lg shadow-blue-500/20'
            : 'bg-white/90 backdrop-blur-sm text-gray-800 rounded-2xl rounded-bl-md shadow-md border border-white/60';

        let imageHtml = '';
        if (msg.imageUrl) {
            imageHtml = `<div class="mt-2 -mb-1 cursor-pointer" onclick="window.open('${msg.imageUrl}', '_blank')">
                            <img src="${msg.imageUrl}" class="max-w-50 max-h-40 rounded-xl object-cover border border-white/30 shadow-sm" alt="shared">
                         </div>`;
        }

        const timeIcon = msg.isFromMe ? '<i class="fas fa-check-double text-[9px] text-blue-200"></i>' : '<i class="far fa-clock text-[9px] text-gray-400"></i>';

        messageDiv.innerHTML = `
            <div class="max-w-[80%] md:max-w-[70%]">
                <div class="${bubbleClass} px-4 py-2.5 message-bubble">
                    <p class="text-sm leading-relaxed break-words">${escapeHtml(msg.text)}</p>
                    ${imageHtml}
                    <div class="flex items-center justify-end gap-1 mt-1.5">
                        ${timeIcon}
                        <span class="text-[10px] ${msg.isFromMe ? 'text-blue-200' : 'text-gray-400'}">${formatTime(msg.timestamp)}</span>
                    </div>
                </div>
            </div>
        `;
        messagesContainer.appendChild(messageDiv);
    });

    // Scroll en bas automatique
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function formatTime(date) {
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
}

// Ajouter un message et mettre à jour l'UI
function addMessage(messageObj) {
    messagesData.push(messageObj);
    renderAllMessages();
}

// Envoyer un nouveau message (texte + image éventuelle)
function sendNewMessage(textContent, imageDataUrl) {
    if (!textContent.trim() && !imageDataUrl) return false;
    const finalText = textContent.trim() === '' && imageDataUrl ? "📷 Image" : textContent.trim();
    const newMsg = createMessageObject(finalText, imageDataUrl, true);
    addMessage(newMsg);

    // Simuler une réponse en temps réel après un délai (effet "typing")
    simulateReply(finalText, imageDataUrl);
    return true;
}

// Simulation de réponse automatique (temps réel immersif)
function simulateReply(originalText, hasImage) {
    if (isSimulatingReply) return;
    // Afficher un indicateur "l'utilisateur est en train d'écrire"
    const typingIndicatorId = 'typing-indicator';
    const existingTyping = document.getElementById(typingIndicatorId);
    if (existingTyping) existingTyping.remove();

    const typingDiv = document.createElement('div');
    typingDiv.id = typingIndicatorId;
    typingDiv.className = 'flex justify-start animate-fade-slide-up';
    typingDiv.innerHTML = `
        <div class="bg-white/80 backdrop-blur-sm rounded-2xl rounded-bl-md px-4 py-2 shadow-sm border border-white/60">
            <div class="flex gap-1.5 items-center">
                <span class="w-2 h-2 bg-gray-400 rounded-full animate-typing" style="animation-delay:0s"></span>
                <span class="w-2 h-2 bg-gray-400 rounded-full animate-typing" style="animation-delay:0.2s"></span>
                <span class="w-2 h-2 bg-gray-400 rounded-full animate-typing" style="animation-delay:0.4s"></span>
                <span class="text-xs text-gray-500 ml-1">en ligne...</span>
            </div>
        </div>
    `;
    messagesContainer.appendChild(typingDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    isSimulatingReply = true;

    // Délai variable (0.8s à 2.2s)
    const delay = 1000 + Math.random() * 1200;
    if (typingTimeout) clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        // Supprimer l'indicateur
        const indicator = document.getElementById(typingIndicatorId);
        if (indicator) indicator.remove();

        // Construire une réponse cool selon le contexte
        let replyText = '';
        const randomCool = [
            "🤩 Carrément ! J'adore cette vibe.", "🔥 Totalement d'accord, continue comme ça !",
            "✨ C'est génial, tu gères !", "😎 Haha exactement ce que je pensais.",
            "💡 Excellente réflexion !", "🚀 Le futur du chat est là !",
            "🎨 J'adore le design de cette interface.", "💬 Ça me parle grave bien."
        ];
        if (hasImage) {
            replyText = "📸 Superbe image ! Merci du partage. 🙌";
        } else if (originalText.toLowerCase().includes('?')) {
            replyText = "Bonne question ! Selon moi, tout est possible avec ce chat 😉";
        } else if (originalText.toLowerCase().includes('design') || originalText.toLowerCase().includes('interface')) {
            replyText = "Le glassmorphism et les animations sont incroyables ! 🧊";
        } else if (originalText.toLowerCase().includes('salut') || originalText.toLowerCase().includes('bonjour')) {
            replyText = "Salut ! Bienvenue sur NexusChat, ravi de papoter ! 👋";
        } else {
            replyText = randomCool[Math.floor(Math.random() * randomCool.length)];
        }

        const replyMsg = createMessageObject(replyText, null, false);
        addMessage(replyMsg);
        isSimulatingReply = false;
    }, delay);
}

// Gestion de la prévisualisation d'image
function handleImagePreview(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        alert("Veuillez sélectionner un fichier image (jpg, png, gif, webp)");
        fileInput.value = '';
        return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
        currentImageDataUrl = e.target.result;
        previewImage.src = currentImageDataUrl;
        imagePreviewContainer.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
}

function removeImageSelection() {
    currentImageDataUrl = null;
    imagePreviewContainer.classList.add('hidden');
    previewImage.src = '#';
    fileInput.value = '';
}

// Réinitialisation complète du chat (vider les messages)
function clearChat() {
    if (confirm("Effacer toute la conversation ?")) {
        messagesData = [];
        // message de bienvenue neutre pour garder une ambiance
        const welcomeMsg = createMessageObject("✨ Nouvelle conversation démarrée ! Envoyez un message ✨", null, false);
        messagesData.push(welcomeMsg);
        renderAllMessages();
        removeImageSelection();
    }
}

// Soumission formulaire
function onSubmit(e) {
    e.preventDefault();
    const text = messageInput.value;
    if (!text.trim() && !currentImageDataUrl) {
        // petite animation d'alerte subtile
        messageInput.classList.add('ring-2', 'ring-amber-400');
        setTimeout(() => messageInput.classList.remove('ring-2', 'ring-amber-400'), 500);
        return;
    }
    sendNewMessage(text, currentImageDataUrl);
    // Réinitialiser input et image
    messageInput.value = '';
    removeImageSelection();
    // Reset textarea height
    messageInput.style.height = 'auto';
    messageInput.focus();
}

// Auto-resize du textarea
function autoResizeTextarea() {
    this.style.height = 'auto';
    this.style.height = Math.min(120, this.scrollHeight) + 'px';
}

// Gestion de la touche Entrée (Shift+Enter pour nouvelle ligne)
function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        chatForm.dispatchEvent(new Event('submit'));
    }
}

// Initialiser quelques messages de démo pour un aspect vivant
function initDemoMessages() {
    const demoMsg1 = createMessageObject("Hey ! Ce chat est ultra réactif et stylé.", null, false);
    const demoMsg2 = createMessageObject("Oui, j'adore les bulles et le glassmorphism, trop moderne ✨", null, true);
    const demoMsg3 = createMessageObject("Tu peux aussi partager des images, regarde :", null, false);
    const demoMsg4 = createMessageObject("", "https://picsum.photos/id/20/300/200", false);
    messagesData = [demoMsg1, demoMsg2, demoMsg3, demoMsg4];
    renderAllMessages();
}

// Événements
fileInput.addEventListener('change', handleImagePreview);
removeImageBtn.addEventListener('click', removeImageSelection);
chatForm.addEventListener('submit', onSubmit);
messageInput.addEventListener('input', autoResizeTextarea);
messageInput.addEventListener('keydown', handleKeyDown);
clearChatBtn.addEventListener('click', clearChat);

// Démarrer avec des exemples sympa pour l'expérience
initDemoMessages();

// Petit bonus : focus automatique sur la zone de texte
messageInput.focus();

// Simuler une arrivée aléatoire (temps réel actif) après 6 secondes si inactif
let idleReplyTimeout;
function scheduleFriendlyReminder() {
    if (idleReplyTimeout) clearTimeout(idleReplyTimeout);
    idleReplyTimeout = setTimeout(() => {
        // Seulement si le dernier message n'est pas de l'utilisateur actuel depuis un moment? (option cool)
        if (messagesData.length > 0 && !isSimulatingReply) {
            const lastMsg = messagesData[messagesData.length - 1];
            const now = new Date();
            const diffSeconds = (now - lastMsg.timestamp) / 1000;
            if (diffSeconds > 12 && lastMsg.isFromMe === true && !isSimulatingReply) {
                const reminderMsg = createMessageObject("👀 Toujours là ? Ce chat est réactif, envoie un message !", null, false);
                addMessage(reminderMsg);
            }
        }
        scheduleFriendlyReminder();
    }, 15000);
}
scheduleFriendlyReminder();
// </script>