const express = require('express')
const path = require('path')
const { Server } = require('socket.io')
const http = require('http')

const app = express()
const server = http.createServer(app)
const io = new Server(server)
const session = require('express-session')
require('dotenv').config();

//hashage password
const bcrypt = require('bcrypt')

//-----------uploade fil-----------
const multer = require('multer')
const { title } = require('process')
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
  });
const upload = multer({ storage: storage })
app.use('/uploads', express.static('uploads'));


const sqlite3 = require('sqlite3').verbose()
const db = new sqlite3.Database('./chat.db', (err) => {
    if (err) {
        console.log(err.message)
        return
    }
    console.log('Database créée avec succèss')
})

// Création des tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nom TEXT,
    email TEXT UNIQUE,
    username TEXT UNIQUE,
    password TEXT
  )`
  , (err) => {
    if (err) {
        console.log(err.message)
        return
    }
    console.log('Tables créées avec succèss users')
}
  );

  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    idUserExp INTEGER,
    idUserRecep INTEGER,
    content TEXT,
    files TEXT,
    FOREIGN KEY(idUserExp) REFERENCES users(id),
    FOREIGN KEY(idUserRecep) REFERENCES users(id)
)` , (err) => {
    if (err) {
        console.log(err.message)
        return
    }
    console.log('Tables créées avec succèss messages')
});
});


app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: false,
        maxAge: 24 * 60 * 60 * 1000
    } // 24 hours
  }));

//middlware
const authMiddleware = (req, res, next) => {
    if (!req.session.users) {
    return res.status(401).json({ message: 'Non autorisé' });
    }
    next();
};
// const authMiddleware = (req, res, next) => {
//     if (!req.session.users) {
//         if (req.xhr || req.headers.accept?.includes('application/json')) {
//             return res.status(401).json({ message: 'Non autorisé' });
//         }
//         return res.redirect('/login');
//     }
//     next();
// };

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());




app.get('/', (req, res) => {
    res.render('login')
})

app.get('/login', (req, res) => {
    res.render('login')
})

app.get('/signup', (req, res) => {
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
    res.render('message', { 
        id: id, 
        currentUser: req.session.users,
        id: req.session.users.id,
        username: req.session.users.username
    });
})

app.get('/voir-users', (req, res) => {
    db.all(`SELECT * FROM users`, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
    res.json(rows)
    })
})

// app.get('/list-contact', authMiddleware, (req, res) => {
//     const currentUserId = req.session.users.id; // L'ID de celui qui est connecté

//     // On sélectionne tout SAUF l'utilisateur actuel
//     const query = `SELECT id, nom, username, email FROM users WHERE id != ?`;

//     db.all(query, [currentUserId], (err, rows) => {
//         if (err) {
//             return res.status(500).json({ error: err.message });
//         }
        
//         res.render('listcontact', {
//             users: rows,
//             currentUser: req.session.users // Pour afficher son nom sur la page
//         });
//     });
// });


app.get('/list-contact', (req, res) => {
    if (!req.session.users) {
        //console.log(`dfghjkl`)
        return res.render('login')
    } 
        // On sélectionne tout SAUF l'utilisateur actuel
        const query = `SELECT id, nom, username, email FROM users WHERE id != ?`;
        const currentUserId = req.session.users.id;
        db.all(query, [currentUserId], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
            console.log(req.session.users)
            res.render('listcontact', {
                users: rows,
                id: req.session.users.id,
                username: req.session.users.username,
            })
        })
})

app.post('/user-signup', async (req, res) => {
    const { username, nom, password, email } = req.body
    const lavelHash = 10; // Niveau de complexité du hash
    try {
        const hashedPassword = await bcrypt.hash(password, lavelHash)

        const query = `INSERT INTO users (username, nom, password, email) VALUES (?, ?, ?, ?)`;
        db.run(query, [username, nom, hashedPassword, email], function(err) {
            if (err) {
                if (err.message.includes('UNIQUE')) {
                    return res.status(400).json({ message: "Ce nom d'utilisateur existe déjà" });
                }
                return res.status(500).json({ message: "Erreur lors de l'inscription" });
            }
            res.render('login')
           // res.json({ message: "Utilisateur créé !", userId: this.lastID });
        })
    } catch (error) {
        res.status(500).json({ message: "Erreur serveur" });
    }
})

app.post('/user-login', (req, res) => {
    const { username, password } = req.body
    // Chercher l'utilisateur par son username
    db.get(`SELECT * FROM users WHERE username = ?`, [username], async (err, users) => {
        if (err || !users) {
            return res.status(401).json({
                message: "User non trouvé"
            })
        }
        // Comparer le mot de passe saisi avec le hash ou crypté en base
        const cryptedPassword = await bcrypt.compare(password, users.password)
        if (cryptedPassword) {
            //creation de la session
            req.session.users = { id: users.id, username: users.username }
            
            return res.redirect('/list-contact');
            // return res.render('listcontact', {
            //     id: users.id,
            //     username: users.username 
            // })
            //return res.json({ message: "Connexion réussie", id: users.id, username: users.username }); // Ajoute ceci
        }
        else {
            res.status(401).json({
                message: "User non trouvé"
            })
        }
    })
})

// app.post('/user-login', (req, res) => {
//     const { username, password } = req.body;

//     db.get(`SELECT * FROM users WHERE username = ?`, [username], async (err, userFound) => {
//         if (err || !userFound) {
//             return res.render('login', { message: "Utilisateur non trouvé" });
//         }

//         const match = await bcrypt.compare(password, userFound.password);
        
//         if (match) {
//             req.session.users = { id: userFound.id, username: userFound.username };
            
//             // Sauvegarde explicite de la session avant redirection
//             req.session.save((err) => {
//                 if (err) {
//                     return res.render('login', { message: "Erreur de connexion" });
//                 }
//                 return res.redirect('/list-contact');
//             });
//         } else {
//             return res.render('login', { message: "Mot de passe incorrect" });
//         }
//     });
// });

io.on('connection', (socket) => {
    console.log('Un utilisateur est connecté');
    
    socket.on('chat message', (msg) => {
      // Ici, vous pouvez diffuser le message aux autres utilisateurs
      io.emit('chat message', msg);
    });
  });


app.post('/send-message', authMiddleware, upload.single('file'), (req, res) => {
    const { idUserRecep, content } = req.body
    const idUserExp = req.session.users.id
    const filePath = req.file ? req.file.path : null
    const querySend = db.prepare("INSERT INTO messages (idUserExp, idUserRecep, content, files) VALUES (?, ?, ?, ?)")

    querySend.run(idUserExp, idUserRecep ,content, filePath, function(err)  {
        if (err) return res.status(500).json({ error: err.message });
        const messageData = {
            id: this.lastID,
            idUserExp,
            idUserRecep,
            content,
            files: filePath,
            timestamp: new Date()
        };
        io.emit('receive-message', messageData); 
        res.json({ success: true, file: filePath });
    })
    querySend.finalize()

})

app.post('/deconnexion', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ message: 'Logout failed' });
        }
        res.clearCookie('connect.sid'); // Nom par défaut du cookie de session
        res.render('login')
    })
})
const PORT = 4000;
server.listen(PORT, () => {
    console.log(`
        Serveur démarré avec succès !
        Adresse: http://localhost:${PORT}
    `);
});