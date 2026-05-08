// ============================================
// CHAT EN TEMPS RÉEL - SERVEUR PRINCIPAL
// Auteur: Application Chat Express
// ============================================

// Importation des modules
const express = require('express');
const path = require('path');
const { Server } = require('socket.io');
const http = require('http');

// Initialisation
const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Configuration d'Express
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ============================================
// DONNÉES EN MÉMOIRE (simule une base de données)
// ============================================

// Liste des utilisateurs connectés
// Format: { socketId: { nom, id, statut, socketId, conversationActuelle, derniereActivite } }
let utilisateursConnectes = {};

// Historique complet de tous les messages
let historiqueMessages = [];

// Liste des groupes
// Format: { id, nom, membres[], messages[], dateCreation, estPrive }
let groupes = [
    {
        id: "general",
        nom: "Général",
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

// Générer un ID unique pour chaque message
function genererIdMessage() {
    compteurMessages++;
    return compteurMessages;
}

// Obtenir la date et l'heure actuelles formatées
function getDateActuelle() {
    const maintenant = new Date();
    const heures = maintenant.getHours().toString().padStart(2, '0');
    const minutes = maintenant.getMinutes().toString().padStart(2, '0');
    const jour = maintenant.getDate().toString().padStart(2, '0');
    const mois = (maintenant.getMonth() + 1).toString().padStart(2, '0');
    const annee = maintenant.getFullYear();
    return `${jour}/${mois}/${annee} ${heures}:${minutes}`;
}

// Envoyer la liste des utilisateurs à tout le monde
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
// ÉVÉNEMENTS SOCKET.IO (COMMUNICATION TEMPS RÉEL)
// ============================================

io.on('connection', (socket) => {
    console.log('Nouvelle connexion:', socket.id);

    // -------------------------------------------------
    // 1. CONNEXION D'UN UTILISATEUR
    // -------------------------------------------------
    socket.on('utilisateurConnecte', (data) => {
        const { nomUtilisateur } = data;
        
        // Vérifier si le pseudo est déjà pris
        const utilisateurExistant = Object.values(utilisateursConnectes).find(u => u.nom === nomUtilisateur);
        if (utilisateurExistant) {
            socket.emit('erreurConnexion', { message: 'Ce pseudo est déjà utilisé ! Veuillez en choisir un autre.' });
            return;
        }
        
        // Stocker l'utilisateur dans la mémoire
        utilisateursConnectes[socket.id] = {
            nom: nomUtilisateur,
            id: socket.id,
            statut: 'en ligne',
            socketId: socket.id,
            conversationActuelle: 'general',
            derniereActivite: getDateActuelle()
        };
        
        // Ajouter au groupe général
        const groupeGeneral = groupes.find(g => g.id === 'general');
        if (!groupeGeneral.membres.includes(nomUtilisateur)) {
            groupeGeneral.membres.push(nomUtilisateur);
        }
        
        // Rejoindre la room du groupe général
        socket.join('groupe_general');
        
        console.log(`${nomUtilisateur} a rejoint le chat`);
        
        // Envoyer l'historique des messages et les groupes au nouveau client
        socket.emit('historiqueComplet', {
            historique: historiqueMessages,
            groupes: groupes
        });
        
        // Informer les autres qu'un nouvel utilisateur est arrivé
        socket.broadcast.emit('nouvelUtilisateur', {
            nom: nomUtilisateur,
            statut: 'en ligne'
        });
        
        // Mettre à jour la liste des utilisateurs pour tout le monde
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
            // Vérifier si l'utilisateur est membre du groupe
            const groupe = groupes.find(g => g.id === data.nomGroupe);
            if (groupe && groupe.membres.includes(utilisateur.nom)) {
                utilisateur.conversationActuelle = `groupe_${data.nomGroupe}`;
                utilisateur.groupeActuel = data.nomGroupe;
            } else {
                socket.emit('erreurPermission', { message: 'Vous n\'êtes pas membre de ce groupe !' });
            }
        }
    });

    // -------------------------------------------------
    // 3. MESSAGE PRIVÉ (CORRIGÉ - PAS DE DOUBLE ENVOI)
    // -------------------------------------------------
    socket.on('messagePrive', (data) => {
        const { destinataire, message, expediteur } = data;
        
        // Trouver le socket du destinataire
        const destinataireInfo = Object.values(utilisateursConnectes).find(u => u.nom === destinataire);
        
        const nouveauMessage = {
            id: genererIdMessage(),
            expediteur: expediteur,
            destinataire: destinataire,
            message: message,
            date: getDateActuelle(),
            lu: false,
            type: 'prive',
            timestamp: Date.now()
        };
        
        // Ajouter à l'historique global
        historiqueMessages.push(nouveauMessage);
        
        // Envoyer UNIQUEMENT au destinataire (pas à l'expéditeur)
        if (destinataireInfo) {
            io.to(destinataireInfo.socketId).emit('nouveauMessagePrive', {
                ...nouveauMessage,
                estMonMessage: false
            });
            
            // Notification pour le destinataire
            io.to(destinataireInfo.socketId).emit('notificationMessage', {
                de: expediteur,
                message: message,
                date: nouveauMessage.date
            });
        }
        
        // Confirmation à l'expéditeur (sans le message complet, juste une confirmation)
        socket.emit('confirmationEnvoiPrive', {
            id: nouveauMessage.id,
            destinataire: destinataire,
            message: message,
            date: nouveauMessage.date
        });
        
        console.log(`Message privé: ${expediteur} → ${destinataire}`);
    });

    // -------------------------------------------------
    // 4. MESSAGE DE GROUPE (CORRIGÉ - VÉRIFICATION DES MEMBRES)
    // -------------------------------------------------
    socket.on('messageGroupe', (data) => {
        const { nomGroupe, message, expediteur } = data;
        
        // Trouver le groupe
        const groupe = groupes.find(g => g.id === nomGroupe || g.nom === nomGroupe);
        
        // VÉRIFICATION IMPORTANTE: L'utilisateur doit être membre du groupe
        if (!groupe || !groupe.membres.includes(expediteur)) {
            socket.emit('erreurPermission', { 
                message: 'Vous n\'êtes pas membre de ce groupe ! Vous ne pouvez pas envoyer de message.' 
            });
            return;
        }
        
        const nouveauMessage = {
            id: genererIdMessage(),
            expediteur: expediteur,
            message: message,
            date: getDateActuelle(),
            lu: false,
            type: 'groupe',
            groupe: groupe.nom,
            timestamp: Date.now()
        };
        
        // Ajouter à l'historique
        historiqueMessages.push(nouveauMessage);
        
        // Ajouter aux messages du groupe
        groupe.messages.push(nouveauMessage);
        
        const roomName = `groupe_${groupe.id}`;
        
        // Envoyer à TOUS les membres SAUF l'expéditeur
        socket.broadcast.to(roomName).emit('nouveauMessageGroupe', {
            ...nouveauMessage,
            estMonMessage: false
        });
        
        // Envoyer une confirmation à l'expéditeur avec son message
        socket.emit('confirmationEnvoiGroupe', {
            ...nouveauMessage,
            estMonMessage: true
        });
        
        console.log(`Message groupe ${groupe.nom}: ${expediteur} (membres: ${groupe.membres.length})`);
    });

    // -------------------------------------------------
    // 5. INDICATEUR "EN TRAIN D'ÉCRIRE"
    // -------------------------------------------------
    socket.on('estEnTrainDEcrire', (data) => {
        const { nom, conversation, destinataire } = data;
        
        if (destinataire) {
            // Message privé - informer uniquement le destinataire
            const destinataireInfo = Object.values(utilisateursConnectes).find(u => u.nom === destinataire);
            if (destinataireInfo) {
                io.to(destinataireInfo.socketId).emit('indicatifEcriture', {
                    nom: nom,
                    conversation: conversation,
                    estEnTrainDEcrire: true
                });
                
                // Arrêter l'indicateur après 2 secondes
                setTimeout(() => {
                    io.to(destinataireInfo.socketId).emit('indicatifEcriture', {
                        nom: nom,
                        conversation: conversation,
                        estEnTrainDEcrire: false
                    });
                }, 2000);
            }
        } else {
            // Message de groupe - informer tous les membres sauf l'expéditeur
            socket.broadcast.emit('indicatifEcriture', {
                nom: nom,
                conversation: conversation,
                estEnTrainDEcrire: true
            });
            
            setTimeout(() => {
                socket.broadcast.emit('indicatifEcriture', {
                    nom: nom,
                    conversation: conversation,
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
        
        // Marquer les messages de cette conversation comme lus
        historiqueMessages.forEach(msg => {
            if (msg.type === 'prive' && msg.expediteur === expediteur && msg.destinataire === destinataire) {
                msg.lu = true;
            }
        });
        
        // Informer l'expéditeur que ses messages sont lus
        const expediteurInfo = Object.values(utilisateursConnectes).find(u => u.nom === expediteur);
        if (expediteurInfo) {
            io.to(expediteurInfo.socketId).emit('messagesLus', {
                par: destinataire,
                conversation: expediteur
            });
        }
    });

    // -------------------------------------------------
    // 7. CRÉER UN GROUPE
    // -------------------------------------------------
    socket.on('creerGroupe', (data) => {
        const { nomGroupe, createur, estPrive } = data;
        
        // Vérifier si le groupe existe déjà
        const groupeExistant = groupes.find(g => g.nom === nomGroupe);
        if (groupeExistant) {
            socket.emit('erreurGroupe', { message: 'Ce groupe existe déjà !' });
            return;
        }
        
        // Créer le nouveau groupe
        const nouveauGroupe = {
            id: nomGroupe.toLowerCase().replace(/\s/g, '_'),
            nom: nomGroupe,
            membres: [createur],
            messages: [],
            dateCreation: getDateActuelle(),
            estPrive: estPrive || false
        };
        
        groupes.push(nouveauGroupe);
        
        // Créer une room Socket.io pour ce groupe
        const roomName = `groupe_${nouveauGroupe.id}`;
        
        // Ajouter le créateur à la room
        socket.join(roomName);
        
        // Informer tout le monde de la nouvelle liste des groupes
        io.emit('miseAJourGroupes', groupes);
        
        // Informer le créateur
        socket.emit('groupeCree', {
            succes: true,
            groupe: nouveauGroupe
        });
        
        // Message système dans le groupe
        const messageSysteme = {
            id: genererIdMessage(),
            expediteur: '📢 Système',
            message: `${createur} a créé le groupe "${nomGroupe}" ! ${estPrive ? '🔒 Groupe privé - Invitation seulement' : '🌍 Groupe public'}`,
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
        
        // Notification à tous
        io.emit('notificationGenerale', {
            message: `${createur} a créé le groupe "${nomGroupe}" !`,
            type: 'success'
        });
        
        console.log(`Nouveau groupe créé: ${nomGroupe} par ${createur}`);
    });

    // -------------------------------------------------
    // 8. REJOINDRE UN GROUPE PUBLIC
    // -------------------------------------------------
    socket.on('rejoindreGroupe', (data) => {
        const { groupeId, utilisateur } = data;
        const groupe = groupes.find(g => g.id === groupeId);
        
        // Vérifier si le groupe est privé
        if (groupe && groupe.estPrive) {
            socket.emit('erreurGroupe', { message: 'Ce groupe est privé. Vous devez être invité !' });
            return;
        }
        
        if (groupe && !groupe.membres.includes(utilisateur)) {
            groupe.membres.push(utilisateur);
            
            // Ajouter à la room
            const roomName = `groupe_${groupe.id}`;
            socket.join(roomName);
            
            // Informer tout le monde
            io.emit('miseAJourGroupes', groupes);
            
            socket.emit('groupeRejoint', {
                succes: true,
                groupe: groupe
            });
            
            // Message système
            const messageSysteme = {
                id: genererIdMessage(),
                expediteur: 'Système',
                message: `${utilisateur} a rejoint le groupe !`,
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
    // 9. DÉCONNEXION
    // -------------------------------------------------
    socket.on('disconnect', () => {
        const utilisateur = utilisateursConnectes[socket.id];
        
        if (utilisateur) {
            console.log(`${utilisateur.nom} s'est déconnecté`);
            
            // Supprimer des groupes
            groupes.forEach(groupe => {
                const index = groupe.membres.indexOf(utilisateur.nom);
                if (index !== -1) {
                    groupe.membres.splice(index, 1);
                }
            });
            
            // Supprimer de la liste des connectés
            delete utilisateursConnectes[socket.id];
            
            // Informer tout le monde
            io.emit('utilisateurDeconnecte', { nom: utilisateur.nom });
            broadcastUtilisateurs();
            io.emit('miseAJourGroupes', groupes);
        }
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
// DÉMARRAGE DU SERVEUR
// ============================================
const PORT = 3001;
server.listen(PORT, () => {
    console.log(`
        Serveur démarré avec succès !
        Adresse: http://localhost:${PORT}
    `);
});