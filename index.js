

//Callback function example

const addition = (a, b) => a + b;
const multiplication = (a, b) => a * b;

function operation(calcul){
    let a = 5;
    let b = 4;

    return calcul(a, b);
}

const calcul = operation((a, b) => {
    const texte = `The result of the operation is: ${a + b}`;
    return texte;
});
//console.log(calcul);


const agents = [
    { nom: "Pascal", genre: "homme", age: 23},
    { nom: "Sophie", genre: "femme", age: 30},
    { nom: "Jean", genre: "homme", age: 45},
    { nom: "Marie", genre: "femme", age: 28},
    { nom: "Luc", genre: "homme", age: 19},
    { nom: "Claire", genre: "femme", age: 35},
    { nom: "Martin", genre: "homme", age: 40},
]

//Filtre des toutes les femmes
//Filtre des agents de moins de 20 ans
//Filtre des femmes de plus de 30 ans

const femmes = agents.filter(agent => agent.genre === "femme");
console.log(femmes);

const jeunes = agents.filter(agent => agent.age < 20);
console.log(jeunes);

const femmes30 = agents.filter(agent => agent.genre === "femme" && agent.age > 30);
console.log(femmes30);

const recherche = agents.find(agent => agent.nom === "Martin");
console.log(recherche);


agents.map(agent => {
    console.log(`Nom: ${agent.nom}, Genre: ${agent.genre}, Âge: ${agent.age}`);
})

agents.forEach(agent => {
    console.log(`Nom: ${agent.nom}, Genre: ${agent.genre}, Âge: ${agent.age}`);
})

//forEach et map sont similaires mais forEach ne retourne rien alors que map retourne un nouveau tableau avec les éléments modifiés.
//forEach est utilisé pour effectuer une action sur chaque élément d'un tableau, tandis que map est utilisé pour créer un nouveau tableau en appliquant une fonction à chaque élément du tableau d'origine.
//forEach est plus rapide que map car il ne crée pas de nouveau tableau, mais map est plus pratique pour transformer les données d'un tableau.
//En résumé, forEach est utilisé pour les effets de bord (side effects) tandis que map est utilisé pour la transformation de données.

