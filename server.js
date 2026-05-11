// ============================================
// CHAT EN TEMPS REEL - SERVEUR PRINCIPAL
// Auteur: Application Chat Express
// Version: Corrigee et stable
// ============================================

// Importation des modules
const express = require('express');
const path = require('path');
const { Server } = require('socket.io');
const http = require('http');
const multer = require('multer');
const fs = require('fs');

// Initialisation
const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Configuration d'Express
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Configuration du dossier pour les fichiers uploades
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Configuration de multer pour l'upload de fichiers
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const extension = path.extname(file.originalname);
        cb(null, 'fichier-' + uniqueSuffix + extension);
    }
});

// Filtrer les types de fichiers autorises
const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'application/pdf', 'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain', 'application/zip', 'application/x-rar-compressed'
    ];
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Format de fichier non supporte'), false);
    }
};

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB max
    fileFilter: fileFilter
});

// ============================================
// DONNEES EN MEMOIRE
// ============================================

// Liste des utilisateurs connectes
let utilisateursConnectes = {};

// Historique complet de tous les messages
let historiqueMessages = [];

// Liste des groupes
let groupes = [
    {
        id: "general",
        nom: "General",
        membres: [],
        messages: [],
        dateCreation: new Date().toLocaleString(),
        estPrive: false
    }
];

// Compteur pour les IDs des messages
let compteurMessages = 0;

// ============================================
// FONCTIONS UTILITAIRES
// ============================================

// Generer un ID unique pour chaque message
function genererIdMessage() {
    compteurMessages++;
    return compteurMessages;
}

// Obtenir la date et l'heure actuelles formatees
function getDateActuelle() {
    const maintenant = new Date();
    const heures = maintenant.getHours().toString().padStart(2, '0');
    const minutes = maintenant.getMinutes().toString().padStart(2, '0');
    const jour = maintenant.getDate().toString().padStart(2, '0');
    const mois = (maintenant.getMonth() + 1).toString().padStart(2, '0');
    const annee = maintenant.getFullYear();
    return `${jour}/${mois}/${annee} ${heures}:${minutes}`;
}

// Envoyer la liste des utilisateurs a tout le monde
function broadcastUtilisateurs() {
    const listeUtilisateurs = Object.values(utilisateursConnectes).map(u => ({
        nom: u.nom,
        statut: u.statut,
        id: u.id
    }));
    io.emit('miseAJourUtilisateurs', listeUtilisateurs);
    io.emit('compteurEnLigne', Object.keys(utilisateursConnectes).length);
}

// ============================================
// ROUTES POUR L'UPLOAD DE FICHIERS
// ============================================

// Route pour uploader un fichier
app.post('/upload-fichier', upload.single('fichier'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'Aucun fichier recu' });
    }
    
    res.json({
        succes: true,
        fichier_url: '/uploads/' + req.file.filename,
        nom_fichier: req.file.originalname,
        taille_fichier: req.file.size,
        type_fichier: req.file.mimetype
    });
});

// ============================================
// ROUTES EXPRESS (PAGES WEB)
// ============================================

// Page d'accueil - demande du pseudo
app.get('/', (req, res) => {
    res.render('accueil');
});

// Page du chat principal
app.get('/chat', (req, res) => {
    const { nom } = req.query;
    if (!nom) {
        return res.redirect('/');
    }
    res.render('chat', { nomUtilisateur: nom });
});

// ============================================
// EVENEMENTS SOCKET.IO
// ============================================

io.on('connection', (socket) => {
    console.log('Nouvelle connexion:', socket.id);

    // -------------------------------------------------
    // 1. CONNEXION D'UN UTILISATEUR
    // -------------------------------------------------
    socket.on('utilisateurConnecte', (data) => {
        const { nomUtilisateur } = data;
        
        // Verifier si le pseudo est deja pris
        const utilisateurExistant = Object.values(utilisateursConnectes).find(u => u.nom === nomUtilisateur);
        if (utilisateurExistant) {
            socket.emit('erreurConnexion', { message: 'Ce pseudo est deja utilise. Veuillez en choisir un autre.' });
            return;
        }
        
        // Stocker l'utilisateur dans la memoire
        utilisateursConnectes[socket.id] = {
            nom: nomUtilisateur,
            id: socket.id,
            statut: 'en ligne',
            socketId: socket.id,
            conversationActuelle: 'general',
            derniereActivite: getDateActuelle()
        };
        
        // Ajouter au groupe general
        const groupeGeneral = groupes.find(g => g.id === 'general');
        if (!groupeGeneral.membres.includes(nomUtilisateur)) {
            groupeGeneral.membres.push(nomUtilisateur);
        }
        
        // Rejoindre la room du groupe general
        socket.join('groupe_general');
        
        console.log(`${nomUtilisateur} a rejoint le chat`);
        
        // Envoyer l'historique des messages et les groupes au nouveau client
        socket.emit('historiqueComplet', {
            historique: historiqueMessages,
            groupes: groupes
        });
        
        // Informer les autres qu'un nouvel utilisateur est arrive
        socket.broadcast.emit('nouvelUtilisateur', {
            nom: nomUtilisateur,
            statut: 'en ligne'
        });
        
        // Mettre a jour la liste des utilisateurs pour tout le monde
        broadcastUtilisateurs();
    });

    // -------------------------------------------------
    // 2. CHANGER DE CONVERSATION
    // -------------------------------------------------
    socket.on('changerConversation', (data) => {
        const utilisateur = utilisateursConnectes[socket.id];
        if (!utilisateur) return;
        
        if (data.type === 'prive') {
            utilisateur.conversationActuelle = `prive_${data.destinataire}`;
            utilisateur.destinataireActuel = data.destinataire;
        } else if (data.type === 'groupe') {
            const groupe = groupes.find(g => g.id === data.nomGroupe);
            if (groupe && groupe.membres.includes(utilisateur.nom)) {
                utilisateur.conversationActuelle = `groupe_${data.nomGroupe}`;
                utilisateur.groupeActuel = data.nomGroupe;
            } else {
                socket.emit('erreurPermission', { message: 'Vous n\'etes pas membre de ce groupe.' });
            }
        }
    });

    // -------------------------------------------------
    // 3. MESSAGE PRIVE (CORRECTION TOTALE)
    // -------------------------------------------------
    socket.on('messagePrive', (data) => {
        const { destinataire, message, expediteur, fichier_url, nom_fichier, type_fichier } = data;
        
        // Trouver le socket du destinataire et de l'expediteur
        const destinataireInfo = Object.values(utilisateursConnectes).find(u => u.nom === destinataire);
        const expediteurInfo = utilisateursConnectes[socket.id];
        
        if (!expediteurInfo) {
            console.error('Expediteur non trouve');
            return;
        }
        
        // Construire le message
        const nouveauMessage = {
            id: genererIdMessage(),
            expediteur: expediteur,
            destinataire: destinataire,
            date: getDateActuelle(),
            timestamp: Date.now(),
            type: 'prive',
            lu: false
        };
        
        // Verifier si c'est un message texte ou un fichier
        if (fichier_url) {
            nouveauMessage.type_message = 'fichier';
            nouveauMessage.fichier_url = fichier_url;
            nouveauMessage.nom_fichier = nom_fichier;
            nouveauMessage.type_fichier = type_fichier;
        } else {
            nouveauMessage.type_message = 'texte';
            nouveauMessage.message = message;
        }
        
        // Ajouter a l'historique global
        historiqueMessages.push(nouveauMessage);
        
        // Envoyer AU DESTINATAIRE
        if (destinataireInfo) {
            io.to(destinataireInfo.socketId).emit('nouveauMessagePrive', {
                ...nouveauMessage,
                estMonMessage: false
            });
        }
        
        // Envoyer CONFIRMATION A L'EXPEDITEUR avec son message
        socket.emit('confirmationEnvoiPrive', {
            ...nouveauMessage,
            estMonMessage: true
        });
        
        console.log(`Message prive: ${expediteur} → ${destinataire}`);
    });

    // -------------------------------------------------
    // 4. MESSAGE DE GROUPE (CORRECTION TOTALE)
    // -------------------------------------------------
    socket.on('messageGroupe', (data) => {
        const { nomGroupe, message, expediteur, fichier_url, nom_fichier, type_fichier } = data;
        
        // Trouver le groupe
        const groupe = groupes.find(g => g.id === nomGroupe || g.nom === nomGroupe);
        
        // Verification: L'utilisateur doit etre membre du groupe
        if (!groupe || !groupe.membres.includes(expediteur)) {
            socket.emit('erreurPermission', { 
                message: 'Vous n\'etes pas membre de ce groupe. Vous ne pouvez pas envoyer de message.' 
            });
            return;
        }
        
        // Construire le message
        const nouveauMessage = {
            id: genererIdMessage(),
            expediteur: expediteur,
            date: getDateActuelle(),
            timestamp: Date.now(),
            type: 'groupe',
            groupe: groupe.nom,
            lu: false
        };
        
        // Verifier si c'est un message texte ou un fichier
        if (fichier_url) {
            nouveauMessage.type_message = 'fichier';
            nouveauMessage.fichier_url = fichier_url;
            nouveauMessage.nom_fichier = nom_fichier;
            nouveauMessage.type_fichier = type_fichier;
        } else {
            nouveauMessage.type_message = 'texte';
            nouveauMessage.message = message;
        }
        
        // Ajouter a l'historique
        historiqueMessages.push(nouveauMessage);
        
        // Ajouter aux messages du groupe
        groupe.messages.push(nouveauMessage);
        
        const roomName = `groupe_${groupe.id}`;
        
        // Envoyer a TOUS les membres SAUF l'expediteur
        socket.broadcast.to(roomName).emit('nouveauMessageGroupe', {
            ...nouveauMessage,
            estMonMessage: false
        });
        
        // Envoyer une confirmation a l'expediteur avec son message
        socket.emit('confirmationEnvoiGroupe', {
            ...nouveauMessage,
            estMonMessage: true
        });
        
        console.log(`Message groupe ${groupe.nom}: ${expediteur}`);
    });

    // -------------------------------------------------
    // 5. INDICATEUR "EN TRAIN D'ECRIRE"
    // -------------------------------------------------
    socket.on('estEnTrainDEcrire', (data) => {
        const { nom, conversation, destinataire } = data;
        
        if (destinataire) {
            const destinataireInfo = Object.values(utilisateursConnectes).find(u => u.nom === destinataire);
            if (destinataireInfo) {
                io.to(destinataireInfo.socketId).emit('indicatifEcriture', {
                    nom: nom,
                    estEnTrainDEcrire: true
                });
                
                setTimeout(() => {
                    io.to(destinataireInfo.socketId).emit('indicatifEcriture', {
                        nom: nom,
                        estEnTrainDEcrire: false
                    });
                }, 2000);
            }
        } else {
            socket.broadcast.emit('indicatifEcriture', {
                nom: nom,
                estEnTrainDEcrire: true
            });
            
            setTimeout(() => {
                socket.broadcast.emit('indicatifEcriture', {
                    nom: nom,
                    estEnTrainDEcrire: false
                });
            }, 2000);
        }
    });

    // -------------------------------------------------
    // 6. MARQUER LES MESSAGES COMME LUS
    // -------------------------------------------------
    socket.on('marquerCommeLu', (data) => {
        const { expediteur, destinataire } = data;
        
        historiqueMessages.forEach(msg => {
            if (msg.type === 'prive' && msg.expediteur === expediteur && msg.destinataire === destinataire) {
                msg.lu = true;
            }
        });
        
        const expediteurInfo = Object.values(utilisateursConnectes).find(u => u.nom === expediteur);
        if (expediteurInfo) {
            io.to(expediteurInfo.socketId).emit('messagesLus', {
                par: destinataire,
                conversation: expediteur
            });
        }
    });

    // -------------------------------------------------
    // 7. CREER UN GROUPE
    // -------------------------------------------------
    socket.on('creerGroupe', (data) => {
        const { nomGroupe, createur, estPrive } = data;
        
        const groupeExistant = groupes.find(g => g.nom === nomGroupe);
        if (groupeExistant) {
            socket.emit('erreurGroupe', { message: 'Ce groupe existe deja.' });
            return;
        }
        
        const nouveauGroupe = {
            id: nomGroupe.toLowerCase().replace(/\s/g, '_'),
            nom: nomGroupe,
            membres: [createur],
            messages: [],
            dateCreation: getDateActuelle(),
            estPrive: estPrive || false
        };
        
        groupes.push(nouveauGroupe);
        
        const roomName = `groupe_${nouveauGroupe.id}`;
        socket.join(roomName);
        
        io.emit('miseAJourGroupes', groupes);
        
        socket.emit('groupeCree', {
            succes: true,
            groupe: nouveauGroupe
        });
        
        // Message systeme dans le groupe
        const messageSysteme = {
            id: genererIdMessage(),
            expediteur: 'Systeme',
            message: `${createur} a cree le groupe "${nomGroupe}". ${estPrive ? 'Groupe prive - Invitation seulement' : 'Groupe public'}`,
            date: getDateActuelle(),
            type: 'systeme',
            groupe: nouveauGroupe.nom,
            timestamp: Date.now()
        };
        
        historiqueMessages.push(messageSysteme);
        nouveauGroupe.messages.push(messageSysteme);
        io.to(roomName).emit('nouveauMessageGroupe', {
            ...messageSysteme,
            estMonMessage: false
        });
        
        io.emit('notificationGenerale', {
            message: `${createur} a cree le groupe "${nomGroupe}".`,
            type: 'success'
        });
        
        console.log(`Nouveau groupe cree: ${nomGroupe} par ${createur}`);
    });

    // -------------------------------------------------
    // 8. REJOINDRE UN GROUPE PUBLIC
    // -------------------------------------------------
    socket.on('rejoindreGroupe', (data) => {
        const { groupeId, utilisateur } = data;
        const groupe = groupes.find(g => g.id === groupeId);
        
        if (groupe && groupe.estPrive) {
            socket.emit('erreurGroupe', { message: 'Ce groupe est prive. Vous devez etre invite.' });
            return;
        }
        
        if (groupe && !groupe.membres.includes(utilisateur)) {
            groupe.membres.push(utilisateur);
            
            const roomName = `groupe_${groupe.id}`;
            socket.join(roomName);
            
            io.emit('miseAJourGroupes', groupes);
            
            socket.emit('groupeRejoint', {
                succes: true,
                groupe: groupe
            });
            
            const messageSysteme = {
                id: genererIdMessage(),
                expediteur: 'Systeme',
                message: `${utilisateur} a rejoint le groupe.`,
                date: getDateActuelle(),
                type: 'systeme',
                groupe: groupe.nom,
                timestamp: Date.now()
            };
            
            historiqueMessages.push(messageSysteme);
            groupe.messages.push(messageSysteme);
            io.to(roomName).emit('nouveauMessageGroupe', {
                ...messageSysteme,
                estMonMessage: false
            });
        }
    });

    // -------------------------------------------------
    // 9. INVITER DANS UN GROUPE PRIVE
    // -------------------------------------------------
    socket.on('inviterUtilisateur', (data) => {
        const { groupeId, utilisateur, inviteur } = data;
        const groupe = groupes.find(g => g.id === groupeId);
        const utilisateurInfo = Object.values(utilisateursConnectes).find(u => u.nom === utilisateur);
        
        if (groupe && utilisateurInfo && !groupe.membres.includes(utilisateur)) {
            io.to(utilisateurInfo.socketId).emit('invitationGroupe', {
                groupe: groupe,
                inviteur: inviteur
            });
            
            socket.emit('invitationEnvoyee', {
                succes: true,
                utilisateur: utilisateur,
                groupe: groupe
            });
        }
    });

    // -------------------------------------------------
    // 10. DECONNEXION
    // -------------------------------------------------
    socket.on('disconnect', () => {
        const utilisateur = utilisateursConnectes[socket.id];
        
        if (utilisateur) {
            console.log(`${utilisateur.nom} s'est deconnecte`);
            
            groupes.forEach(groupe => {
                const index = groupe.membres.indexOf(utilisateur.nom);
                if (index !== -1) {
                    groupe.membres.splice(index, 1);
                }
            });
            
            delete utilisateursConnectes[socket.id];
            
            io.emit('utilisateurDeconnecte', { nom: utilisateur.nom });
            broadcastUtilisateurs();
            io.emit('miseAJourGroupes', groupes);
        }
    });
});

// ============================================
// DEMARRAGE DU SERVEUR
// ============================================
const PORT = 3001;
server.listen(PORT, () => {
    console.log(`
        Serveur demarre avec succes 
        Adresse: http://localhost:${PORT}
    `);
});