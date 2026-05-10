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
function currentImageDataUrl(event) {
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
fileInput.addEventListener('change', currentImageDataUrl);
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



// <script>
//         // ========================
//         // LISTE DE CONTACTS FRONT-END (DYNAMIQUE, TAILWIND + DESIGN MODERNE)
//         // ========================

//         // Données mockées des contacts
//         let contacts = [
//             { id: 1, name: "Emma Laurent", email: "emma.l@exemple.com", avatar: null, status: "online", lastSeen: "En ligne", unread: 2 },
//             { id: 2, name: "Thomas Dubois", email: "thomas.d@exemple.com", avatar: null, status: "online", lastSeen: "En ligne", unread: 0 },
//             { id: 3, name: "Sarah K.", email: "sarah.k@exemple.com", avatar: null, status: "away", lastSeen: "Absent(e)", unread: 0 },
//             { id: 4, name: "Julien Moreau", email: "julien.m@exemple.com", avatar: null, status: "offline", lastSeen: "Il y a 2h", unread: 5 },
//             { id: 5, name: "Léa Benali", email: "lea.b@exemple.com", avatar: null, status: "online", lastSeen: "En ligne", unread: 0 },
//             { id: 6, name: "Nicolas R.", email: "nico.r@exemple.com", avatar: null, status: "offline", lastSeen: "Hier", unread: 1 },
//             { id: 7, name: "Camille V.", email: "camille.v@exemple.com", avatar: null, status: "online", lastSeen: "En ligne", unread: 0 },
//             { id: 8, name: "Antoine G.", email: "antoine.g@exemple.com", avatar: null, status: "away", lastSeen: "Dernière activité 15 min", unread: 0 }
//         ];

//         let selectedContactId = null;

//         // Éléments DOM
//         const contactsListEl = document.getElementById('contactsList');
//         const searchInput = document.getElementById('searchInput');
//         const onlineCountSpan = document.getElementById('onlineCount');
//         const totalCountSpan = document.getElementById('totalCount');
//         const selectedNameEl = document.getElementById('selectedName');
//         const selectedStatusEl = document.getElementById('selectedStatus');
//         const selectedAvatarEl = document.getElementById('selectedAvatar');
//         const selectedStatusDot = document.getElementById('selectedStatusDot');
//         const chatMessagesPreview = document.getElementById('chatMessagesPreview');
//         const addContactBtn = document.getElementById('addContactBtn');
//         const addContactModal = document.getElementById('addContactModal');
//         const closeModalBtn = document.getElementById('closeModalBtn');
//         const confirmAddContact = document.getElementById('confirmAddContact');
//         const newContactName = document.getElementById('newContactName');
//         const newContactEmail = document.getElementById('newContactEmail');
//         const newContactStatus = document.getElementById('newContactStatus');

//         // Helper: déterminer la couleur/icône de statut
//         function getStatusBadge(status) {
//             switch (status) {
//                 case 'online': return { color: 'bg-emerald-500', text: 'En ligne', icon: 'fa-circle', pulse: true };
//                 case 'away': return { color: 'bg-amber-500', text: 'Absent', icon: 'fa-clock', pulse: false };
//                 default: return { color: 'bg-gray-400', text: 'Hors ligne', icon: 'fa-circle', pulse: false };
//             }
//         }

//         // Mettre à jour les compteurs
//         function updateCounters() {
//             const onlineCount = contacts.filter(c => c.status === 'online').length;
//             onlineCountSpan.textContent = onlineCount;
//             totalCountSpan.textContent = contacts.length;
//         }

//         // Rendu de la liste des contacts (avec recherche)
//         function renderContactsList() {
//             const searchTerm = searchInput.value.toLowerCase().trim();
//             let filteredContacts = contacts.filter(contact =>
//                 contact.name.toLowerCase().includes(searchTerm) ||
//                 contact.email.toLowerCase().includes(searchTerm)
//             );

//             if (filteredContacts.length === 0) {
//                 contactsListEl.innerHTML = `
//                     <div class="text-center py-12 text-slate-400 text-sm animate-fade-in">
//                         <i class="fas fa-user-slash text-3xl mb-2 opacity-50"></i>
//                         <p>Aucun contact trouvé</p>
//                     </div>
//                 `;
//                 return;
//             }

//             contactsListEl.innerHTML = filteredContacts.map(contact => {
//                 const statusInfo = getStatusBadge(contact.status);
//                 const isSelected = (selectedContactId === contact.id);
//                 const initialLetter = contact.name.charAt(0).toUpperCase();
//                 // avatar coloré par déterminisme
//                 const avatarColors = ['from-blue-500 to-cyan-500', 'from-purple-500 to-pink-500', 'from-emerald-500 to-teal-500', 'from-amber-500 to-orange-500', 'from-indigo-500 to-blue-600'];
//                 const colorIdx = contact.id % avatarColors.length;

//                 return `
//                     <div class="contact-card cursor-pointer rounded-xl p-3 flex items-center gap-3 transition-all ${isSelected ? 'contact-selected bg-white/50' : 'hover:bg-white/40'}" data-contact-id="${contact.id}">
//                         <div class="relative flex-shrink-0">
//                             <div class="w-12 h-12 rounded-2xl bg-gradient-to-br ${avatarColors[colorIdx]} flex items-center justify-center shadow-md text-white font-bold text-lg">
//                                 ${initialLetter}
//                             </div>
//                             <div class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 ${statusInfo.color} rounded-full border-2 border-white ${statusInfo.pulse ? 'online-dot' : ''}"></div>
//                         </div>
//                         <div class="flex-1 min-w-0">
//                             <div class="flex justify-between items-start">
//                                 <h3 class="font-semibold text-slate-800 text-sm truncate">${escapeHtml(contact.name)}</h3>
//                                 ${contact.unread > 0 ? `<span class="bg-blue-500 text-white text-[10px] font-bold rounded-full px-2 py-0.5">${contact.unread}</span>` : ''}
//                             </div>
//                             <p class="text-xs text-slate-400 truncate">${escapeHtml(contact.email)}</p>
//                             <div class="flex items-center gap-1 mt-0.5">
//                                 <i class="fas ${statusInfo.icon} text-[8px] ${contact.status === 'online' ? 'text-emerald-500' : (contact.status === 'away' ? 'text-amber-500' : 'text-gray-400')}"></i>
//                                 <span class="text-[10px] text-slate-400">${statusInfo.text}</span>
//                                 ${contact.status !== 'online' ? `<span class="text-[10px] text-slate-300 ml-1">· ${contact.lastSeen}</span>` : ''}
//                             </div>
//                         </div>
//                     </div>
//                 `;
//             }).join('');

//             // Réattacher les événements de clic sur les contacts
//             document.querySelectorAll('.contact-card').forEach(card => {
//                 card.addEventListener('click', (e) => {
//                     const id = parseInt(card.dataset.contactId);
//                     selectContact(id);
//                 });
//             });
//         }

//         // Fonction pour sélectionner un contact et mettre à jour le panneau de droite
//         function selectContact(contactId) {
//             const contact = contacts.find(c => c.id === contactId);
//             if (!contact) return;
//             selectedContactId = contactId;
//             renderContactsList(); // refresh la surbrillance

//             // Mise à jour du header de chat
//             const initialLetter = contact.name.charAt(0).toUpperCase();
//             const statusInfo = getStatusBadge(contact.status);
//             selectedNameEl.textContent = contact.name;
//             selectedStatusEl.innerHTML = `<i class="fas ${statusInfo.icon} text-[8px] mr-1"></i> ${statusInfo.text}${contact.status !== 'online' ? ` · ${contact.lastSeen}` : ''}`;
//             selectedAvatarEl.innerHTML = `<span class="text-white font-bold text-xl">${initialLetter}</span>`;
//             selectedAvatarEl.className = `w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-md`;
//             selectedStatusDot.className = `absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 ${statusInfo.color} rounded-full border-2 border-white ${statusInfo.pulse ? 'online-dot' : ''}`;

//             // Mise à jour de la zone de message (simulation)
//             chatMessagesPreview.innerHTML = `
//                 <div class="flex justify-center mb-3">
//                     <div class="bg-white/50 backdrop-blur-sm px-3 py-1 rounded-full text-xs text-slate-500">
//                         <i class="far fa-comment-dots mr-1"></i> Conversation avec ${escapeHtml(contact.name)}
//                     </div>
//                 </div>
//                 <div class="space-y-3 animate-fade-in">
//                     <div class="flex justify-start">
//                         <div class="max-w-[75%] bg-white/80 rounded-2xl rounded-bl-md px-4 py-2 shadow-sm">
//                             <p class="text-sm text-gray-700">👋 Salut ! Comment ça va ?</p>
//                             <span class="text-[9px] text-gray-400 mt-1 block">14:23</span>
//                         </div>
//                     </div>
//                     <div class="flex justify-end">
//                         <div class="max-w-[75%] bg-blue-600 text-white rounded-2xl rounded-br-md px-4 py-2 shadow-md">
//                             <p class="text-sm">Super content de discuter avec toi !</p>
//                             <span class="text-[9px] text-blue-200 mt-1 block text-right">14:24</span>
//                         </div>
//                     </div>
//                     <div class="flex justify-start">
//                         <div class="max-w-[75%] bg-white/80 rounded-2xl rounded-bl-md px-4 py-2 shadow-sm">
//                             <p class="text-sm text-gray-700">✨ L'interface des contacts est magnifique.</p>
//                             <span class="text-[9px] text-gray-400 mt-1 block">14:25</span>
//                         </div>
//                     </div>
//                 </div>
//             `;
//             // scroll en bas
//             chatMessagesPreview.scrollTop = chatMessagesPreview.scrollHeight;
//         }

//         // Ajouter un contact
//         function addContact(name, email, status) {
//             if (!name.trim()) {
//                 alert("Veuillez entrer un nom");
//                 return false;
//             }
//             const newId = Math.max(...contacts.map(c => c.id), 0) + 1;
//             const newContact = {
//                 id: newId,
//                 name: name.trim(),
//                 email: email.trim() || `${name.toLowerCase().replace(/\s/g, '')}@contact.com`,
//                 avatar: null,
//                 status: status,
//                 lastSeen: status === 'online' ? "En ligne" : (status === 'away' ? "Absent" : "Hors ligne"),
//                 unread: 0
//             };
//             contacts.push(newContact);
//             updateCounters();
//             renderContactsList();
//             return true;
//         }

//         // Helper escapeHtml
//         function escapeHtml(str) {
//             if (!str) return '';
//             return str.replace(/[&<>]/g, function (m) {
//                 if (m === '&') return '&amp;';
//                 if (m === '<') return '&lt;';
//                 if (m === '>') return '&gt;';
//                 return m;
//             });
//         }

//         // Filtre recherche en temps réel
//         searchInput.addEventListener('input', () => {
//             renderContactsList();
//         });

//         // Modal ajout contact
//         addContactBtn.addEventListener('click', () => {
//             addContactModal.classList.remove('hidden');
//             newContactName.value = '';
//             newContactEmail.value = '';
//             newContactStatus.value = 'online';
//         });

//         function closeModal() {
//             addContactModal.classList.add('hidden');
//         }

//         closeModalBtn.addEventListener('click', closeModal);
//         addContactModal.addEventListener('click', (e) => {
//             if (e.target === addContactModal) closeModal();
//         });

//         confirmAddContact.addEventListener('click', () => {
//             const name = newContactName.value;
//             const email = newContactEmail.value;
//             const status = newContactStatus.value;
//             if (addContact(name, email, status)) {
//                 closeModal();
//                 // message toast intuitif
//                 alert(`${name} a été ajouté à vos contacts`);
//             }
//         });

//         // Bouton logout juste pour l'animation
//         document.getElementById('logoutBtn')?.addEventListener('click', () => {
//             alert("Déconnexion simulée · Merci d'avoir utilisé l'interface contacts !");
//         });

//         // Initialisation
//         function init() {
//             updateCounters();
//             renderContactsList();
//             // Sélectionner un contact par défaut? (non pour laisser vide)
//             selectedContactId = null;
//             // Mettre un placeholder
//         }

//         init();

//         // Simuler un changement de statut toutes les X secondes? optionnel pour dynamisme
//         // Petit effet pour rendre le temps réel plus attrayant
//         setInterval(() => {
//             // bascule aléatoire d'un contact entre online/offline (juste pour montrer l'aspect vivant)
//             const randomIndex = Math.floor(Math.random() * contacts.length);
//             const randomContact = contacts[randomIndex];
//             if (randomContact && randomContact.id !== 1) { // évite de modifier l'utilisateur factice
//                 const newStatus = randomContact.status === 'online' ? 'away' : 'online';
//                 randomContact.status = newStatus;
//                 randomContact.lastSeen = newStatus === 'online' ? "En ligne" : (newStatus === 'away' ? "Absent" : "Il y a 5min");
//                 updateCounters();
//                 renderContactsList();
//                 // si le contact sélectionné change de statut, rafraîchir l'en-tête
//                 if (selectedContactId === randomContact.id) {
//                     selectContact(selectedContactId);
//                 }
//             }
//         }, 12000);
//     </script></script>
