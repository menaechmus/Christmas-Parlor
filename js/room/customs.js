// How Christmas is kept in the big globe's 24 countries (atlas.js): only words
// and places here, no drawing.
//
// Each country: { id, place, lat, lon (where its pin stands), z (how far to
//   zoom in to see it), tint: red | green | gold (never a neighbor's), hello
//   (“Merry Christmas” there), lang, say (how it sounds; none for English),
//   when (the main day), gifts (who brings them), customs, history, food
//   (paragraphs, 80 words at most in each: they must fit without scrolling),
//   dish (its dish on the Christmas table, dishes.js, if there is one) }
// Dates and claims were checked against published sources; where those
// disagree, or a tale can't be proven, the words say so. What a dish's card
// says in dishes.js and what is said here must agree.

export const COUNTRIES = [
  {
    id: 'usa', place: 'United States', lat: 39.5, lon: -98, z: 1.35, tint: 'green',
    hello: 'Merry Christmas', lang: 'English', when: 'Christmas Day, December 25', gifts: 'Santa Claus, overnight on Christmas Eve',
    customs: [
      'Stockings hang by the chimney, colored lights cover whole houses, and children leave out milk and cookies for Santa.',
      'Families from all over the world have brought their own ways of keeping it. In New Mexico, paths and rooftops glow with luminarias: candles set in sand, in plain paper bags.',
    ],
    history: [
      'The Puritans of Boston disapproved. From 1659 to 1681, keeping Christmas there could cost you a five-shilling fine.',
      'In the 1800s it became a family holiday. An 1823 poem, “A Visit from St. Nicholas”, gave Santa eight reindeer, and from 1863 Thomas Nast’s drawings gave him his round belly and white beard. It has been a federal holiday since 1870.',
    ],
    food: [
      'Turkey or ham with all the trimmings, then pie: pumpkin, apple or pecan. Before the day come sugar cookies to ice, gingerbread houses, candy canes and eggnog.',
      'Other tables have tamales, above all in the Southwest. Many Italian American families sit down to the Feast of the Seven Fishes on Christmas Eve.',
    ],
  },
  {
    id: 'canada', place: 'Canada', lat: 56, lon: -106, z: 1.25, tint: 'red',
    hello: 'Joyeux Noël', lang: 'French, and Merry Christmas in English', say: 'zhwah-YUH no-EL', when: 'Christmas Day, December 25', gifts: 'Santa Claus, or Père Noël in Quebec',
    customs: [
      'In Quebec, families may go to midnight Mass on Christmas Eve and come home to réveillon, a feast that lasts into the small hours.',
      'In Newfoundland, mummers go visiting in disguise during the twelve days of Christmas, and their hosts have to guess who they are.',
      'Santa has his own postal code here, H0H 0H0. Every child who writes gets an answer.',
    ],
    history: [
      'Mummers have been noted in Newfoundland since 1819. The custom came over with settlers from England and Ireland.',
      'On December 6, 1917, a ship full of explosives blew up in Halifax harbor and wrecked much of the city. Boston sent help at once. Nova Scotia sent a Christmas tree to say thank you, and since 1971 it has sent a great one every year.',
    ],
    food: [
      'Quebec’s great dish is tourtière, a spiced meat pie. There’s ragoût too, a rich pork stew, and a bûche de Noël, the cake that looks like a log.',
      'In the rest of the country it’s mostly roast turkey with stuffing and cranberry sauce, then plum pudding, shortbread and butter tarts.',
    ],
  },
  {
    id: 'mexico', place: 'Mexico', lat: 23.6, lon: -102.4, z: 1.7, tint: 'gold',
    hello: 'Feliz Navidad', lang: 'Spanish', say: 'feh-LEES nah-vee-DAHD', when: 'Nochebuena, December 24', gifts: 'Baby Jesus or Santa at Christmas; the Three Kings on January 6',
    customs: [
      'From December 16 to 24, neighbors hold posadas. Half of them play Mary and Joseph and sing at a door for a room. The other half sing back no, and at last let them in to a party.',
      'Then there’s a piñata to break. The old star shape has seven points, for the seven deadly sins.',
      'On December 23, people in Oaxaca carve whole scenes out of giant radishes.',
    ],
    history: [
      'The posadas are traced to Friar Diego de Soria, who was given leave in 1587 to hold nine Masses before Christmas at Acolman, near Mexico City.',
      'The poinsettia is Mexican too. The Aztecs called it cuetlaxochitl. In Mexico now it’s the flor de Nochebuena, the Christmas Eve flower.',
      'Oaxaca’s radish contest has been held since 1897.',
    ],
    food: [
      'The great meal is late on Christmas Eve: tamales, turkey, salt cod with tomatoes and olives, and romeritos, a wild green in mole sauce. To drink there’s ponche, a hot punch of guavas and other fruit.',
      'On January 6 comes a ring of sweet bread with a tiny baby Jesus hidden in it. Whoever finds him brings the tamales on February 2.',
    ],
    dish: 'mexico',
  },
  {
    id: 'brazil', place: 'Brazil', lat: -10.5, lon: -52.5, z: 1.35, tint: 'green',
    hello: 'Feliz Natal', lang: 'Portuguese', say: 'feh-LEEZ nah-TOW', when: 'Christmas Eve, December 24', gifts: 'Papai Noel',
    customs: [
      'It’s midsummer. Families sit down late on Christmas Eve to a big supper, and many open presents at midnight.',
      'Friends draw names for amigo secreto, “secret friend”, and buy a present for whoever they drew.',
      'From December 24 to January 6, Folia de Reis bands go from house to house, singing and playing as the Three Kings on their way to Bethlehem.',
    ],
    history: [
      'Portuguese settlers brought their Christmas with them: cribs, songs of the Kings, and the Mass on Christmas Eve.',
      'That Mass is the Missa do Galo, the Rooster’s Mass. One story says a rooster was the first to announce that Jesus was born. Others say it’s only that the rooster crows for the new day.',
      'In 1996 Rio de Janeiro first floated a giant tree of lights on its lagoon.',
    ],
    food: [
      'Supper is turkey, or a big plump chicken called a chester, or roast pork, with rice and farofa, which is toasted cassava flour with butter and bacon.',
      'For dessert there’s rabanada: bread soaked in milk and egg, fried, and rolled in cinnamon sugar. There’s panettone as well, which came with Italian immigrants.',
    ],
  },
  {
    id: 'uk', place: 'United Kingdom', lat: 53, lon: -1.6, z: 2.5, tint: 'red',
    hello: 'Happy Christmas', lang: 'English, and Nadolig Llawen in Welsh', when: 'Christmas Day, December 25', gifts: 'Father Christmas',
    customs: [
      'Stockings are hung up for Father Christmas, and he’s left a mince pie.',
      'At dinner everyone pulls crackers: paper tubes that go snap and spill out a joke, a tiny present and a paper crown. You have to wear the crown.',
      'The King speaks to the country at three o’clock. Many families go to a pantomime, a silly fairy-tale show where the audience shouts back.',
    ],
    history: [
      'Parliament banned Christmas in 1647. There were riots, and it came back with the king in 1660.',
      'The Victorians made it what it is. Henry Cole had the first Christmas cards printed in 1843. A sweet maker, Tom Smith, is given credit for the cracker in the 1840s. In 1848 a picture of Queen Victoria’s family around their tree set everyone wanting one.',
    ],
    food: [
      'Roast turkey with stuffing, roast potatoes, Brussels sprouts, and pigs in blankets, which are small sausages wrapped in bacon.',
      'Then the lights go down for Christmas pudding, set alight with brandy. Mince pies are little pies of dried fruit and spice. Long ago they really did have meat in them.',
    ],
    dish: 'england',
  },
  {
    id: 'ireland', place: 'Ireland', lat: 53.2, lon: -7.9, z: 2.6, tint: 'green',
    hello: 'Nollaig shona', lang: 'Irish', say: 'NULL-ig HUH-nuh', when: 'Christmas Day, December 25', gifts: 'Santa, or Santy',
    customs: [
      'On Christmas Eve a candle shines in the window. It lights the way for Mary and Joseph, and for any stranger.',
      'December 26 is Wren Day. In places like Dingle, people in straw suits and masks parade through the streets with fifes and drums.',
      'January 6 is Nollaig na mBan, Women’s Christmas. By custom the men do the housework, and the women go out to meet their friends.',
    ],
    history: [
      'On Wren Day, boys once hunted a real wren and carried it from door to door for pennies. Nobody is sure why. One tale says a chattering wren gave away St. Stephen’s hiding place. Today’s wren is a toy, or there’s none at all.',
      'Some say the candle also told priests that a house was safe, when Catholic worship was against the law. That part is less certain.',
    ],
    food: [
      'Turkey and ham together, with roast potatoes and Brussels sprouts, then plum pudding or a rich fruitcake under white icing.',
      'Cork has spiced beef, cured with salt, sugar, allspice and juniper. It goes back to the days when Cork’s harbor shipped barrels of salted beef across the Atlantic, and the ships brought home spices.',
    ],
  },
  {
    id: 'germany', place: 'Germany', lat: 51, lon: 10.2, z: 2.5, tint: 'green',
    hello: 'Frohe Weihnachten', lang: 'German', say: 'FROH-uh VY-nahkh-ten', when: 'Heiligabend, December 24', gifts: 'The Christ Child in the south and west; the Weihnachtsmann in the north and east',
    customs: [
      'On each of the four Sundays before Christmas, one more candle is lit on the Advent wreath. Children open a door a day in their Advent calendars.',
      'On the night of December 5 they put out their shoes, well polished, for St. Nicholas to fill.',
      'Town squares fill with Christmas markets. The presents come on Christmas Eve, under the tree.',
    ],
    history: [
      'Christmas trees come from the German-speaking lands. In 1605 a visitor to Strasbourg, now in France, wrote of firs hung with paper roses, apples and sweets.',
      'Dresden’s Christmas market goes back to 1434. The Advent wreath is usually credited to Johann Wichern of Hamburg, in 1839. The gift-bringing Christ Child is often put down to Martin Luther, though nobody has proved it.',
    ],
    food: [
      'Christmas Eve supper is often as plain as can be: sausages with potato salad. The feast is on Christmas Day, with roast goose or duck, red cabbage and dumplings.',
      'All through Advent there are homemade cookies, spicy Lebkuchen, and Stollen, a fruit bread white with sugar. At the market there’s hot spiced wine.',
    ],
    dish: 'germany',
  },
  {
    id: 'france', place: 'France', lat: 46.8, lon: 2.4, z: 2.4, tint: 'gold',
    hello: 'Joyeux Noël', lang: 'French', say: 'zhwah-YUH no-EL', when: 'The night of December 24', gifts: 'Père Noël',
    customs: [
      'The great meal, réveillon, goes on late into Christmas Eve night. Children leave out their shoes for Père Noël.',
      'If they write to him, he writes back: the post office keeps a whole office for him at Libourne, near Bordeaux.',
      'In Provence, families build a crib with santons, little clay figures. The baker, the miller and the rest of the village are all there with the shepherds.',
    ],
    history: [
      'Santon means “little saint”. They caught on after the Revolution shut the churches in the 1790s, and with them the public cribs, so people made cribs at home.',
      'Père Noël’s office opened in 1962. The minister in charge asked his sister to write the first reply. She was Françoise Dolto, a famous doctor to children.',
    ],
    food: [
      'Réveillon may be oysters, smoked salmon and foie gras, then turkey or capon with chestnuts, and a bûche de Noël to finish: a cake made to look like a log.',
      'In Provence, Christmas Eve supper ends with thirteen desserts, for Jesus and the twelve apostles at the Last Supper. They’re mostly nuts, dried fruit, nougat and a sweet olive-oil bread.',
    ],
    dish: 'france',
  },
  {
    id: 'spain', place: 'Spain', lat: 40.2, lon: -3.7, z: 2.4, tint: 'red',
    hello: 'Feliz Navidad', lang: 'Spanish', say: 'feh-LEETH nah-vee-DAHD', when: 'Nochebuena, December 24, and Kings’ Day, January 6', gifts: 'The Three Kings, on January 6',
    customs: [
      'Christmas starts on December 22, when schoolchildren sing out the winning numbers of a giant lottery, El Gordo.',
      'On January 5 the Three Kings parade through the streets, throwing sweets, and leave presents that night.',
      'In Catalonia, children feed a smiling log, the caga tió. On Christmas Eve they beat it with sticks until it “poops” presents. In the Basque Country it’s Olentzero, a charcoal burner, who brings them.',
    ],
    history: [
      'The first Christmas lottery was drawn at Cádiz in 1812. Napoleon’s armies held much of the country, and Cádiz was the capital while the war lasted.',
      'The town of Alcoy has the oldest Kings’ parade that anyone has found a record of. A newspaper mentions it in 1866.',
    ],
    food: [
      'On Christmas Eve there’s seafood, then roast lamb or another roast, and turrón, a nougat of almonds and honey.',
      'On January 6 comes the roscón de Reyes, a ring of sweet bread topped with candied fruit. Inside are a little king and a dry bean. Find the king and you wear the crown. Find the bean and you buy the next cake.',
    ],
  },
  {
    id: 'italy', place: 'Italy', lat: 42.9, lon: 12.4, z: 2.4, tint: 'red',
    hello: 'Buon Natale', lang: 'Italian', say: 'bwon nah-TAH-leh', when: 'Christmas Day, December 25', gifts: 'Babbo Natale at Christmas; the Befana on January 6',
    customs: [
      'The heart of it is the presepe, the Christmas crib. In Naples a whole street, Via San Gregorio Armeno, sells figures for it, footballers and film stars among them.',
      'Bagpipers called zampognari come down from the hills to play carols in the streets.',
      'On the night of January 5 the Befana, a kindly old witch on a broom, fills stockings: sweets for the good, coal for the rest.',
    ],
    history: [
      'In 1223, St. Francis of Assisi filled a manger with hay in a cave at Greccio, and brought in a real ox and donkey, so that people could see how Jesus was born. It’s often called the first nativity scene.',
      'The story goes that the Three Kings asked the Befana to come with them. She was too busy sweeping. She was sorry afterwards, and she’s been looking for the child ever since.',
    ],
    food: [
      'Many families eat no meat on Christmas Eve. In the south there’s a feast of fish instead, with fried salt cod and eel.',
      'On Christmas Day come filled pasta and a roast. Then it’s panettone from Milan, or pandoro, Verona’s tall golden cake, and torrone, a nougat with nuts.',
    ],
    dish: 'italy',
  },
  {
    id: 'poland', place: 'Poland', lat: 52, lon: 19.3, z: 2.5, tint: 'red',
    hello: 'Wesołych Świąt', lang: 'Polish', say: 'veh-SOH-wih SHVYONT', when: 'Wigilia, December 24', gifts: 'St. Nicholas, an angel, or a Star Man: it depends where you live',
    customs: [
      'On Christmas Eve, children watch for the first star. Only then can supper begin.',
      'First everyone shares opłatek, a thin white wafer. You break a piece off each other’s, and wish each other well.',
      'There’s hay under the tablecloth, for the manger, and an empty place laid for a guest nobody was expecting. At midnight comes Pasterka, the Shepherds’ Mass.',
    ],
    history: [
      'In Kraków people build szopki, glittering cribs that look like the city’s own churches and towers. Bricklayers began making them in the 1800s, to earn a little in winter when there was no building work. There’s been a contest since 1937, and UNESCO honored the craft in 2018.',
      'Christmas Eve itself became a public holiday only in 2025.',
    ],
    food: [
      'Christmas Eve supper has no meat. Many families count twelve dishes, for the twelve apostles or the months of the year.',
      'There’s red beet soup or mushroom soup, carp, herring, and pierogi stuffed with cabbage and mushrooms. Poppy-seed cake comes at the end, with a drink of stewed dried fruit.',
    ],
    dish: 'poland',
  },
  {
    id: 'sweden', place: 'Sweden', lat: 62, lon: 15.3, z: 2, tint: 'gold',
    hello: 'God jul', lang: 'Swedish', say: 'goo YOOL', when: 'Julafton, December 24', gifts: 'Jultomten, the Christmas gnome',
    customs: [
      'On December 13, before the sun is up, a girl with a crown of candles leads a line of singers in white. She is Lucia.',
      'At three o’clock on Christmas Eve, much of the country sits down to the same old Donald Duck program. Then Jultomten comes with his sack.',
      'Every Advent the town of Gävle builds a giant straw goat. Most years, somebody burns it down.',
    ],
    history: [
      'The tomte was a small gray spirit who looked after the farm, and expected a bowl of porridge on Christmas Eve. In the late 1800s the artist Jenny Nyström drew him for poems and cards, and he turned into the one who brings the presents. Before him, it was often a goat.',
      'Gävle’s goat first stood in 1966. Donald Duck has been on since about 1960.',
    ],
    food: [
      'The julbord is a Christmas buffet: pickled herring and salmon, then ham, meatballs, little sausages, and Jansson’s temptation, which is potatoes baked in cream with small salty fish.',
      'There are saffron buns for Lucia, gingersnaps all month, and hot spiced glögg to drink with them.',
    ],
    dish: 'sweden',
  },
  {
    id: 'finland', place: 'Finland', lat: 63.4, lon: 26.4, z: 2, tint: 'green',
    hello: 'Hyvää joulua', lang: 'Finnish', say: 'HEW-vaa YOH-loo-ah', when: 'Jouluaatto, December 24', gifts: 'Joulupukki, who lives in Lapland',
    customs: [
      'At noon on Christmas Eve, the Christmas Peace is read out from a balcony in the city of Turku, and the whole country watches.',
      'Then it’s time for the sauna, to be clean and calm before the evening.',
      'As it gets dark, families light candles on the graves of people they love, until the snowy cemeteries glow.',
    ],
    history: [
      'The Christmas Peace goes back to the 1300s. It asks everyone to keep the holiday quietly, and warns that troublemakers will be punished.',
      'Joulupukki means “Yule goat”. Long ago, young people dressed up as goats with horns and masks, and went from door to door asking for food and drink. Over the years the goat turned into a kind old man who gives instead.',
    ],
    food: [
      'It starts with rice porridge. One almond is hidden in the pot, and brings luck to whoever finds it.',
      'In the evening there’s a big baked ham with mustard, and casseroles of rutabaga, carrot and potato. Joulutorttu are pastries shaped like stars, with plum jam in the middle.',
    ],
  },
  {
    id: 'iceland', place: 'Iceland', lat: 64.9, lon: -18.6, z: 2.4, tint: 'red',
    hello: 'Gleðileg jól', lang: 'Icelandic', say: 'GLEH-thi-leg YOHL', when: 'Christmas Eve, from six o’clock', gifts: 'Thirteen Yule Lads, one each night',
    customs: [
      'From December 12 the Yule Lads come down from the mountains, one a night. Children leave a shoe on the windowsill, and find a small present in it, or a potato if they’ve been naughty.',
      'Each has a bad habit. There’s Spoon Licker, Door Slammer, Sausage Swiper and ten more.',
      'Make sure you get something new to wear, or the Yule Cat may eat you!',
    ],
    history: [
      'The Yule Lads were once a frightening lot, the sons of an ogress. A poem by Jóhannes úr Kötlum, printed in 1932, settled their names and that there are thirteen.',
      'Books are the great present. So many come out before Christmas that it’s called the Book Flood. It’s usually traced to World War II, when paper was easier to get than most things.',
    ],
    food: [
      'Hangikjöt is the great dish: smoked lamb, with potatoes in white sauce and red cabbage. Some families have ptarmigan, a wild bird, or a glazed ham.',
      'With it goes laufabrauð, “leaf bread”. The whole family sits down to cut lacy patterns in the paper-thin rounds before they’re fried. On December 23 many people eat fermented skate. You can smell it down the street.',
    ],
  },
  {
    id: 'greece', place: 'Greece', lat: 39.4, lon: 22.2, z: 2.6, tint: 'gold',
    hello: 'Καλά Χριστούγεννα', lang: 'Greek', say: 'kah-LAH khrees-TOO-yeh-nah', when: 'Christmas Day, December 25', gifts: 'St. Basil, on January 1',
    customs: [
      'On the morning of Christmas Eve, children go from door to door singing kalanta, carols, and ringing little metal triangles. They sing again on New Year’s Eve.',
      'As well as a tree, many homes and harbors light up a boat.',
      'Watch out for the kallikantzaroi! These goblins come up from underground for the twelve days of Christmas. A fire in the hearth keeps them out.',
    ],
    history: [
      'The boat is the older custom, in a land of islands and sailors. The first Christmas tree is said to have stood in the palace of King Otto, who came from Bavaria, in 1833. For a hundred years few homes had one.',
      'St. Basil was a bishop in the 300s, known for helping the poor. January 1 is his day, so that’s when presents come.',
    ],
    food: [
      'Christopsomo, “Christ’s bread”, is a round loaf marked with a cross. Roast pork is the old Christmas dish. Sweet plates hold melomakarona, soaked in honey, and kourabiedes, buried in sugar.',
      'At New Year there’s vasilopita, St. Basil’s cake, with a coin baked inside. Whoever finds it has luck all year.',
    ],
  },
  {
    id: 'ukraine', place: 'Ukraine', lat: 49, lon: 31.4, z: 2.3, tint: 'green',
    hello: 'Веселого Різдва', lang: 'Ukrainian', say: 'veh-SEH-loh-ho reezd-VAH', when: 'Holy Evening, December 24', gifts: 'St. Nicholas, on December 6',
    customs: [
      'Christmas Eve is Sviatyi Vechir, Holy Evening. Nobody eats until the first star is out.',
      'The best place in the room goes to the didukh, a sheaf of wheat. It stands for the harvest, and for all the family who came before.',
      'Then the carolers come round, with a bright star on a pole.',
    ],
    history: [
      'For centuries Ukraine kept Christmas on January 7, by the old Julian calendar. In 2023 a new law moved the holiday to December 25, though some people still keep the January day.',
      '“Carol of the Bells” is Ukrainian. Mykola Leontovych made it in 1916 from an old New Year’s song, in which a swallow flies in to promise a family a good year.',
    ],
    food: [
      'Holy Evening supper has twelve dishes, for the twelve apostles, and none of them has any meat.',
      'Kutia comes first: boiled wheat with honey, poppy seeds and nuts. After it there’s borshch, fish, stuffed cabbage, and varenyky, which are filled dumplings. The drink is uzvar, made from dried apples, pears and plums.',
    ],
  },
  {
    id: 'ethiopia', place: 'Ethiopia', lat: 8.6, lon: 39.6, z: 1.8, tint: 'gold',
    hello: 'መልካም ገና', lang: 'Amharic', say: 'mel-KAHM guh-NAH', when: 'Genna, January 7', gifts: 'Not a big part of it: church and family come first',
    customs: [
      'Christmas is called Genna, and it comes on January 7. People put on white cotton shawls and go to church long before dawn. Thousands of pilgrims walk to the rock churches of Lalibela.',
      'In the afternoon there’s a game a bit like hockey, called genna too. The story goes that shepherds played it when they heard that Jesus was born.',
    ],
    history: [
      'King Ezana of Aksum became a Christian in the 300s, so this is one of the oldest Christian countries in the world. Its church keeps its own calendar, which is why Christmas falls in January.',
      'Lalibela’s eleven churches were cut down into solid rock about 800 years ago. King Lalibela, it’s said, wanted a new Jerusalem. Legend adds that angels helped.',
    ],
    food: [
      'Before Genna there’s a long fast with no meat, eggs or butter. Some count it as 40 days, others as 43.',
      'So the feast is doro wat, a deep red chicken stew with whole eggs in it, eaten from one big tray with injera, a soft flat bread. There’s tej to drink, a honey wine, and home-brewed beer.',
    ],
    dish: 'ethiopia',
  },
  {
    id: 'nigeria', place: 'Nigeria', lat: 9.4, lon: 8.2, z: 1.9, tint: 'green',
    hello: 'Ẹ kú ọdún Kérésìmesì', lang: 'Yoruba, one of over 500 languages', say: 'eh koo oh-DOON keh-REH-see-meh-see', when: 'Christmas Day, December 25', gifts: 'Family and friends, and Father Christmas',
    customs: [
      'Everyone who can goes home. In December the cities empty as families travel back to their villages, and there are new clothes for church on Christmas Day.',
      'In many places masquerades, dancers in masks and costumes, go from house to house.',
      'Calabar holds a huge street carnival. In Lagos there’s so much music and dancing that the month is called Detty December.',
    ],
    history: [
      'Nigeria’s first Christmas service is usually put at Badagry, on the coast, in 1842. Two missionaries, Thomas Freeman and Henry Townsend, held it with people who had been freed from slavery and had come home.',
      'Today it’s kept mostly in the south, where most Nigerian Christians live. Calabar’s carnival is new: it began in the early 2000s.',
    ],
    food: [
      'It wouldn’t be Christmas without jollof rice, cooked red with tomatoes, peppers and onions, and plenty of fried chicken. A big family may share a goat or a cow.',
      'There’s pounded yam with rich soup too, and chin chin, crunchy little squares of fried dough, for everyone who drops in.',
    ],
  },
  {
    id: 'southafrica', place: 'South Africa', lat: -30.4, lon: 23.4, z: 1.8, tint: 'red',
    hello: 'UKhisimusi omuhle', lang: 'Zulu, one of 12 official languages', say: 'oo-kee-see-MOO-see oh-MOO-hleh', when: 'Christmas Day, December 25', gifts: 'Father Christmas',
    customs: [
      'It’s the summer holidays, so Christmas is spent out of doors: at the beach, by the pool, or round a braai, a wood-fire barbecue.',
      'In the weeks before, people take candles and picnics to Carols by Candlelight.',
      'December 26 is the Day of Goodwill, for seeing friends and giving to people who have less.',
    ],
    history: [
      'On Christmas Day 1497, Vasco da Gama’s ships were passing the east coast. He named it Natal, Portuguese for Christmas, and it’s still part of the name KwaZulu-Natal.',
      'December 26 was Boxing Day, as in Britain, until 1994. That year Nelson Mandela became president, and the new government renamed it as a day for everyone.',
    ],
    food: [
      'Some families cook a roast or a glazed ham, called gammon, as the British settlers did. Others light the braai for sausages, chops and corn.',
      'Dessert is malva pudding: a warm, sticky sponge made with apricot jam, soaked in a hot cream sauce.',
    ],
  },
  {
    id: 'lebanon', place: 'Lebanon', lat: 33.95, lon: 35.9, z: 3, tint: 'red',
    hello: 'عيد ميلاد مجيد', lang: 'Arabic', say: 'eed mee-LAHD mah-JEED', when: 'Christmas Day, December 25', gifts: 'Papa Noël, on Christmas Eve',
    customs: [
      'In early December, children lay chickpeas, lentils and wheat on damp cotton wool. By Christmas they’ve sprouted, and the green goes around the crib, which is usually made like a cave.',
      'Families go to midnight Mass, and gather for a long lunch the next day.',
      'It’s a holiday for the whole country, and plenty of families who aren’t Christian join in.',
    ],
    history: [
      'Christians have lived here since the first centuries, and there are many churches: Maronite, Greek Orthodox, Armenian and more. December 25 is a public holiday, and so is January 6, when Armenians keep Christmas.',
      'The sprouting seeds belong to St. Barbara’s Day, December 4. The story says she hid from her pursuers in a field of wheat that sprang up around her.',
    ],
    food: [
      'Meghli is a pudding of ground rice, brown with caraway, cinnamon and anise, and heaped with nuts and coconut. Families make it when a baby is born. At Christmas, the baby is Jesus.',
      'Dinner is often turkey on spiced rice with nuts. Many tables have a French-style log cake as well.',
    ],
  },
  {
    id: 'india', place: 'India', lat: 22.6, lon: 79, z: 1.6, tint: 'gold',
    hello: 'शुभ क्रिसमस', lang: 'Hindi', say: 'shoob KRIS-mus', when: 'Christmas Day, December 25', gifts: 'Santa, called Christmas Baba in Hindi',
    customs: [
      'In Goa and Kerala, big paper stars light up outside the houses, and churches are full for midnight Mass.',
      'Firs are hard to come by in the south, so some families decorate a banana or mango tree. In some places little clay lamps burn along the rooftops.',
      'In Kolkata, people of every faith come out to see the lights on Park Street.',
    ],
    history: [
      'Only about one person in 40 is Christian, but that’s many millions of people. Kerala’s Christians hold that the apostle Thomas came there in the year 52.',
      'The Portuguese brought their Christmas to Goa, and the British brought plum cake. In 1883, the story goes, a baker in Thalassery named Mambally Bapu was given a slice and asked to match it. He did.',
    ],
    food: [
      'Plum cake, dark with fruit, is everywhere. In Kolkata people line up for it at old bakeries like Flurys, which opened in 1927.',
      'Goan families make kuswar, a whole tray of sweets, and carry plates of it round to the neighbors. In Kerala, Christmas breakfast may be appam, lacy rice pancakes, with a creamy stew.',
    ],
  },
  {
    id: 'philippines', place: 'Philippines', lat: 15.6, lon: 121, z: 2, tint: 'red',
    hello: 'Maligayang Pasko', lang: 'Filipino', say: 'mah-lee-GAH-yahng pahs-KOH', when: 'Noche Buena, the night of December 24', gifts: 'Godparents, family and Santa',
    customs: [
      'It starts early: carols are playing in the shops from September.',
      'Windows glow with parols, star-shaped lanterns that stand for the star of Bethlehem.',
      'For nine mornings from December 16, people get up in the dark for Simbang Gabi, Mass before dawn. At Christmas, children visit their godparents, who have a present or a little money for them.',
    ],
    history: [
      'Parol comes from farol, the Spanish for lantern. The five-pointed star is credited to a craftsman from Pampanga, Francisco Estanislao, in 1908.',
      'The city of San Fernando, in the same province, has held a contest for giant lanterns since about 1930. They’re about 20 feet across, with thousands of lights that dance to music.',
    ],
    food: [
      'Outside the church at dawn, stalls sell bibingka, a rice cake baked in banana leaf, and puto bumbong, purple rice steamed in bamboo tubes.',
      'Noche Buena is the midnight feast on Christmas Eve: ham, noodles, sticky rice cakes, and queso de bola, a ball of cheese in red wax.',
    ],
    dish: 'philippines',
  },
  {
    id: 'japan', place: 'Japan', lat: 36.2, lon: 138.2, z: 2, tint: 'green',
    hello: 'メリークリスマス', lang: 'Japanese', say: 'meh-REE koo-ree-soo-mahss', when: 'Christmas Eve, December 24', gifts: 'Santa-san, for children',
    customs: [
      'Very few people here are Christian, and Christmas Day is an ordinary working day. It’s a season of lights, with whole streets and parks strung with them.',
      'Christmas Eve is for sweethearts. Couples dress up, go out to dinner and walk under the lights.',
      'Families order fried chicken and a cake, often weeks ahead.',
    ],
    history: [
      'The first Christmas here that we have a record of was in 1552, when missionaries held it in the city of Yamaguchi. Christianity was later banned for more than 200 years, until 1873.',
      'Christmas came back by way of the shops. A grocer in Tokyo’s Ginza, Meidi-ya, drew crowds with its windows in the early 1900s.',
    ],
    food: [
      'Dinner is fried chicken. “Kentucky for Christmas” was an advertising campaign in 1974, and it stuck.',
      'Then comes Christmas cake: sponge and whipped cream with bright strawberries, red and white like the flag. A week later is New Year, a much bigger holiday, with a feast of its own.',
    ],
    dish: 'japan',
  },
  {
    id: 'australia', place: 'Australia', lat: -25.4, lon: 134, z: 1.4, tint: 'gold',
    hello: 'Merry Christmas', lang: 'English', when: 'Christmas Day, December 25', gifts: 'Santa, sometimes in shorts',
    customs: [
      'It’s the middle of summer. Families have lunch outdoors, swim, and play cricket in the yard or on the beach.',
      'At Carols by Candlelight, crowds sit on the grass and sing as the sky gets dark.',
      'Many homes have a bunch of Christmas bush, a native plant that turns red in December. The day after is for cricket in Melbourne, and for the yacht race from Sydney to Hobart.',
    ],
    history: [
      'On Christmas Eve 1937 a radio announcer in Melbourne, Norman Banks, noticed an old woman alone, singing along to carols by the light of one candle.',
      'The next year he asked everyone to come and sing together, and 10,000 people did. Now there are Carols by Candlelight all over the country. The Sydney to Hobart race began in 1945.',
    ],
    food: [
      'It’s often too hot for a roast, so there are cold prawns, oysters and ham, with salads, or a barbecue. Other families still have the full roast turkey and plum pudding that the British brought.',
      'For dessert there’s pavlova, a crisp meringue heaped with cream and summer fruit.',
    ],
    dish: 'australia',
  },
];

export const countryById = Object.fromEntries(COUNTRIES.map(c => [c.id, c]));
