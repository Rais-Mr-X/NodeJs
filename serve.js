const express = require('express')
const path = require('path')
const { Server } = require('socket.io')
const http = require('http')

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
})
const session = require('express-session')
require('dotenv').config();

//hashage password
const bcrypt = require('bcrypt')

//-----------upload file-----------
const multer = require('multer')
const fs = require('fs');

// Créer le dossier uploads s'il n'existe pas
if (!fs.existsSync('./uploads')) {
    fs.mkdirSync('./uploads');
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // Limite à 5MB
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Seules les images sont autorisées'));
        }
    }
})
app.use('/uploads', express.static('uploads'));

const sqlite3 = require('sqlite3').verbose()
const db = new sqlite3.Database('./chat.db', (err) => {
    if (err) {
        console.log(err.message)
        return
    }
    console.log('Database créée avec succès')
})

// Middleware pour partager io avec les routes
app.use((req, res, next) => {
    req.io = io;
    next();
});

// Création des tables
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nom TEXT,
        email TEXT UNIQUE,
        username TEXT UNIQUE,
        password TEXT
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        idUserExp INTEGER,
        idUserRecep INTEGER,
        content TEXT,
        files TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(idUserExp) REFERENCES users(id),
        FOREIGN KEY(idUserRecep) REFERENCES users(id)
    )`);
});

app.use(session({
    secret: process.env.SESSION_SECRET || 'mon_secret_tres_securise',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        maxAge: 24 * 60 * 60 * 1000
    }
}));

//middleware
const authMiddleware = (req, res, next) => {
    if (!req.session.users) {
        return res.status(401).json({ message: 'Non autorisé' });
    }
    next();
};

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Routes
app.get('/', (req, res) => {
    if (req.session.users) {
        return res.redirect('/list-contact');
    }
    res.render('login')
})

app.get('/login', (req, res) => {
    if (req.session.users) {
        return res.redirect('/list-contact');
    }
    res.render('login')
})

app.get('/signup', (req, res) => {
    if (req.session.users) {
        return res.redirect('/list-contact');
    }
    res.render('signup')
})

app.get('/message/:id', (req, res) => {
    const id = Number(req.params.id)
    if (!req.session.users) {
        return res.render('login', {
            title: "Pas d'accès",
            message: "Connectez-vous ou créez un compte",
        })
    }
    // Vérifier si l'utilisateur existe
    db.get('SELECT * FROM users WHERE id = ?', [id], (err, user) => {
        if (err || !user) {
            return res.redirect('/list-contact');
        }
        res.render('message', {
            id: id,
            currentUser: req.session.users,
            username: req.session.users.username,
            userRecep: id,
            userRecepName: user.username
        });
    });
})

app.get('/list-contact', (req, res) => {
    if (!req.session.users) {
        return res.render('login')
    }
    const query = `SELECT id, nom, username, email FROM users WHERE id != ?`;
    const currentUserId = req.session.users.id;
    db.all(query, [currentUserId], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.render('listcontact', {
            users: rows,
            id: req.session.users.id,
            username: req.session.users.username,
        })
    })
})

app.post('/user-signup', async (req, res) => {
    const { username, nom, password, email } = req.body
    const lavelHash = 10;
    try {
        const hashedPassword = await bcrypt.hash(password, lavelHash)
        const query = `INSERT INTO users (username, nom, password, email) VALUES (?, ?, ?, ?)`;
        db.run(query, [username, nom, hashedPassword, email], function(err) {
            if (err) {
                if (err.message.includes('UNIQUE')) {
                    return res.status(400).json({ message: "Ce nom d'utilisateur ou email existe déjà" });
                }
                return res.status(500).json({ message: "Erreur lors de l'inscription" });
            }
            res.render('login')
        })
    } catch (error) {
        res.status(500).json({ message: "Erreur serveur" });
    }
})

app.post('/user-login', (req, res) => {
    const { username, password } = req.body
    db.get(`SELECT * FROM users WHERE username = ?`, [username], async (err, users) => {
        if (err || !users) {
            return res.status(401).json({
                message: "User non trouvé"
            })
        }
        const cryptedPassword = await bcrypt.compare(password, users.password)
        if (cryptedPassword) {
            req.session.users = { id: users.id, username: users.username, nom: users.nom }
            return res.redirect('/list-contact');
        } else {
            res.status(401).json({
                message: "Mot de passe incorrect"
            })
        }
    })
})

// ROUTE POUR ENVOYER UN MESSAGE
app.post('/send-message', authMiddleware, upload.single('file'), (req, res) => {
    const { idUserRecep, content } = req.body
    const idUserExp = req.session.users.id
    const filePath = req.file ? req.file.path : null
    
    // Nettoyer le contenu si vide
    const cleanContent = content && content.trim() ? content.trim() : null;
    
    // Vérifier qu'au moins un contenu ou fichier est présent
    if (!cleanContent && !filePath) {
        return res.status(400).json({ error: "Le message ne peut pas être vide" });
    }
    
    const querySend = db.prepare("INSERT INTO messages (idUserExp, idUserRecep, content, files) VALUES (?, ?, ?, ?)")
    
    querySend.run(idUserExp, idUserRecep, cleanContent, filePath, function(err) {
        if (err) {
            console.error('Erreur insertion message:', err);
            return res.status(500).json({ error: err.message });
        }
        
        // Récupérer le nom d'utilisateur
        db.get('SELECT username FROM users WHERE id = ?', [idUserExp], (err, user) => {
            const messageData = {
                id: this.lastID,
                idUserExp: idUserExp,
                idUserRecep: parseInt(idUserRecep),
                content: cleanContent || '',
                files: filePath,
                timestamp: new Date().toISOString(),
                username: user ? user.username : 'Utilisateur'
            };
            
            console.log(`Message envoyé: de ${idUserExp} à ${idUserRecep}`);
            
            // Émettre le message aux deux utilisateurs
            io.to(`user_${idUserExp}`).emit('new-message', messageData);
            io.to(`user_${idUserRecep}`).emit('new-message', messageData);
            
            res.json({ success: true, message: messageData });
        });
    });
    querySend.finalize()
})

// Route pour charger l'historique des messages (version sans timestamp)
app.get('/messages/history/:userId', authMiddleware, (req, res) => {
    const currentUserId = req.session.users.id;
    const otherUserId = req.params.userId;
    
    // Utiliser la colonne id pour l'ordre puisque c'est auto-incrémenté
    const query = `
        SELECT 
            m.id,
            m.idUserExp,
            m.idUserRecep,
            m.content,
            m.files,
            m.id as timestamp,  -- Temporaire: utiliser id comme timestamp
            u.username 
        FROM messages m
        JOIN users u ON u.id = m.idUserExp
        WHERE (m.idUserExp = ? AND m.idUserRecep = ?) 
           OR (m.idUserExp = ? AND m.idUserRecep = ?)
        ORDER BY m.id ASC
    `;
    
    db.all(query, [currentUserId, otherUserId, otherUserId, currentUserId], (err, rows) => {
        if (err) {
            console.error('Erreur historique:', err);
            return res.status(500).json({ error: err.message });
        }
        
        // Ajouter un faux timestamp pour l'affichage
        const formattedRows = rows.map(row => ({
            ...row,
            timestamp: new Date().toISOString() // timestamp factice
        }));
        
        res.json(formattedRows);
    });
});

// Route pour marquer les messages comme lus
app.post('/messages/mark-read', authMiddleware, (req, res) => {
    const { otherUserId } = req.body;
    const currentUserId = req.session.users.id;
    
    // Ici vous pouvez ajouter un champ "read" dans la table messages si nécessaire
    res.json({ success: true });
});

app.post('/deconnexion', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ message: 'Logout failed' });
        }
        res.clearCookie('connect.sid');
        res.redirect('/login');
    })
})

// ========== SOCKET.IO CONFIGURATION ==========
const onlineUsers = new Map(); // Stocke les utilisateurs en ligne

io.on('connection', (socket) => {
    console.log('Nouvelle connexion Socket.IO, ID:', socket.id);
    
    socket.on('register-user', (userId) => {
        socket.userId = userId;
        socket.join(`user_${userId}`);
        onlineUsers.set(userId, socket.id);
        console.log(`✅ Utilisateur ${userId} enregistré et connecté`);
        
        // Notifier les autres que l'utilisateur est connecté
        socket.broadcast.emit('user-online', userId);
        
        // Envoyer la liste des utilisateurs en ligne au nouveau connecté
        const onlineList = Array.from(onlineUsers.keys());
        socket.emit('online-users', onlineList);
    });
    
    socket.on('typing', (data) => {
        console.log(`Typing: ${data.from} -> ${data.to}`);
        socket.to(`user_${data.to}`).emit('user-typing', {
            from: data.from,
            username: data.username
        });
    });
    
    socket.on('stop-typing', (data) => {
        socket.to(`user_${data.to}`).emit('user-stop-typing', {
            from: data.from
        });
    });
    
    socket.on('disconnect', () => {
        console.log('Utilisateur déconnecté:', socket.userId);
        if (socket.userId) {
            onlineUsers.delete(socket.userId);
            io.emit('user-offline', socket.userId);
        }
    });
});

const PORT = 4000;
server.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});