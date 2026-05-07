const express = require('express'); // Importation du framework Express.js
const path = require('path'); // Module pour gérer les chemins de fichiers
const {Server} = require('socket.io'); // Importation de Socket.io pour la communication en temps réel
const http = require('http'); // Module pour créer un serveur HTTP

const app = express(); // Création d'une instance de l'application Express
const server = http.createServer(app); // Création d'un serveur HTTP en utilisant l'application Express
const io = new Server(server); // Création d'une instance de Socket.io en utilisant le serveur HTTP

io.on('connection', (socket) =>{
    console.log('Un utilisateur est connecté');

    socket.on('chat', (data)=>{
        io.emit('chat', data);
    })

    socket.on('typing', (data) => {
        socket.broadcast.emit('typing', data);
    });

});

app.set('view engine', 'ejs'); // Configuration du moteur de template EJS
app.use(express.static('public')); // Middleware pour servir les fichiers statiques depuis le dossier 'public'
app.use(express.urlencoded({ extended: true })); // Middleware pour parser les données des formulaires dans les requêtes
app.use(express.json()); // Middleware pour parser les données JSON dans les requêtes


app.get('/message', (req, res)=>{
    res.render('message', {title: 'Chat en temps réel'});
})


app.get('/', (req, res) => {
    //res.sendFile(path.join(__dirname,'index.html'));
    const pays = [
        {nom: 'RDC', capitale: 'Kinshasa'},
        {nom: 'France', capitale: 'Paris'},
        {nom: 'USA', capitale: 'Washington D.C.'},
        {nom: 'Japon', capitale: 'Tokyo'},
        {nom: 'Brésil', capitale: 'Brasilia'},
        {nom: 'Inde', capitale: 'New Delhi'},
    ];
    res.render('index', {
        title: 'Concevoir un chat avec Node.js', 
        pays: pays}
    );
}); 

utilisateur = [];

app.get('/contact', (req, res)=>{
    res.render('contact');
});

app.post('/contact', (req, res)=>{
    const {nom, age, genre} = req.body;
    const nouvelUtilisateur = {
        id: utilisateur.length + 1,
        nom: nom,
        age: age,
        genre: genre
    }
    utilisateur.push(nouvelUtilisateur);
    res.json({message: 'Merci pour votre message !', utilisateur: nouvelUtilisateur});
    
    //res.render('contact', { 
    //    message: 'Merci pour votre message !',
    //    utilisateurs: utilisateur 
    //});
});

app.get('/chat', (req, res)=>{
    res.render('chat');
})



app.get('/about', (req, res)=>{
    res.send('A propos de nous');
});

app.get('/api/pays', (req, res)=>{ 
    const pays = [
        {nom: 'RDC', capitale: 'Kinshasa'},
        {nom: 'France', capitale: 'Paris'},
        {nom: 'USA', capitale: 'Washington D.C.'},
        {nom: 'Japon', capitale: 'Tokyo'},
        {nom: 'Brésil', capitale: 'Brasilia'},
        {nom: 'Inde', capitale: 'New Delhi'},
    ];
    res.json(pays);
});

app.get('/api/pays/:id', (req, res)=>{ 
    const id = Number(req.params.id) - 1; // Récupération de l'id depuis les paramètres de l'URL
    const pays = [
        {nom: 'RDC', capitale: 'Kinshasa'},
        {nom: 'France', capitale: 'Paris'},
        {nom: 'USA', capitale: 'Washington D.C.'},
        {nom: 'Japon', capitale: 'Tokyo'},
        {nom: 'Brésil', capitale: 'Brasilia'},
        {nom: 'Inde', capitale: 'New Delhi'},
    ];
    res.json(pays[id]);
});

server.listen(3000)







 



























//const http = require('http'); // Module pour créer un serveur HTTP
//const server = http.createServer(); // Création d'un serveur HTTP
//const fs = require('fs'); // Module pour lire les fichiers du système de fichiers
//const url = require('url'); //Module pour parser les données d'une URL en paramètres

//server.on('request', (req, res) => {
//    fs.readFile('index.html', (err, data) => { // data contient le contenu du fichier index.html
//        if(err) throw err;

//        const query = url.parse(req.url, true).query;
//        const page = (data).toString().replace('{{nom}}', query.nom).replace('{{age}}', query.age);
        
//        res.writeHead(200, {'Content-Type':'html'});
//        res.write(page);
//        res.end();
//    });
//})

//server.listen(3000)

//localhost:3000/?nom=John&age=30

//Installer les packages : Express.js, nodemon, socket.io, ejs, tailwind css

// C'est quoi une information de la requete ?
// C'est les données que le client envoie au serveur lorsqu'il fait une requete. Ces données peuvent être envoyées de différentes manières : 
// - Dans l'URL (ex: localhost:3000/?nom=John&age=30)
// - Dans le corps de la requete (ex: en utilisant un formulaire HTML ou en envoyant des données JSON)
// - Dans les headers de la requete (ex: pour envoyer des informations d'authentification)

// C'est quoi une information de la reponse ?
// C'est les données que le serveur envoie au client en réponse à une requete. Ces données peuvent être envoyées de différentes manières : 
// - Dans le corps de la reponse (ex: en envoyant du HTML, du JSON, etc.)
// - Dans les headers de la reponse (ex: pour indiquer le type de contenu, les cookies, etc.)

//const initial = charAt(0).toUpperCase() + string.slice(1)