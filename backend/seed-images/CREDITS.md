# Demo seed images

Stock photos for the demo data only (`npm run db:seed` outside production, see `src/scripts/seed-demo-photos.ts`): a profile photo for every demo user and two to three photos per demo Service. The first photo of a Service is its cover.

- `avatars/<key>.jpg` (512 × 512) for user `<key>@demo.local`; Ana and Marko are `turista@` and `domacin@`.
- `services/<name>-<n>.jpg` (1200 × 800). The seed lists them per Service.

Every file was downloaded on 2026-12-05, cropped and resized (that is the only change), and checked by eye. The seed re-encodes each one like an upload (WebP, ≤ 1600 px, 400 px thumbnail) into `STORAGE_LOCAL_DIR`.

## Licenses

- **Unsplash License** (https://unsplash.com/license): free for commercial use, no attribution required. Recognisable people are not covered by a model release.
- **Pexels License** (https://www.pexels.com/license/) and **Pixabay Content License** (https://pixabay.com/service/license-summary/): free, no attribution required.
- **Wikimedia Commons, CC BY / CC BY-SA**: attribution **required**. The cropped copies here stay under the same license (ShareAlike). If these photos are ever shown in a public build, credit them in the app (for example on an "About" or "Photo credits" screen).

The portraits show real people, not the made-up users. Keep them to demo data: no public marketing, nothing negative attached to a face (bad reviews, bans, disputes), and switch to illustrated avatars or initials in any public build. See `docs/research/demo-images.md`.

## Avatars

All from Unsplash, Unsplash License.

| File | Photo | Photographer |
|---|---|---|
| ana.jpg | https://unsplash.com/photos/mEZ3PoFGs_k | Michael Dam |
| marko.jpg | https://unsplash.com/photos/H982yXJ7vOk | sergey mikheev |
| jelena.jpg | https://unsplash.com/photos/IF9TK5Uy-KI | Jake Nackos |
| stefan.jpg | https://unsplash.com/photos/J9LnoYxQpQI | Andrés Mendoza |
| milica.jpg | https://unsplash.com/photos/0NDVW4wO1Ms | Davide Aracri |
| nikola.jpg | https://unsplash.com/photos/DItYlc26zVI | Christian Buehner |
| ivana.jpg | https://unsplash.com/photos/gRNtX99tOrY | Vitaly Gariev |
| aleksa.jpg | https://unsplash.com/photos/2EGNqazbAMk | Elizeu Dias |
| lucia.jpg | https://unsplash.com/photos/dzbSQkqZzUw | Luca Nicoletti |
| emma.jpg | https://unsplash.com/photos/u68jZr7ky0I | Connor Wilkins |
| luca.jpg | https://unsplash.com/photos/26rK1-bH9Ls | Nathan Dumlao |
| sofia.jpg | https://unsplash.com/photos/-FOUPtqP-mY | Irene Strong |

## Service photos

"Exact" means the photo shows the place itself; "stand-in" means a similar subject from elsewhere.

| File | What it shows | Match | Source | Author | License |
|---|---|---|---|---|---|
| tapas-gracia-1.jpg | Busy tapas bar with hanging hams | stand-in (San Sebastián) | https://unsplash.com/photos/vuzv_X53Fag | Jason Zeis | Unsplash |
| tapas-gracia-2.jpg | Patatas bravas and a drink | stand-in (Sitges) | https://unsplash.com/photos/vzIgmhbEN9w | Nacho Carretero Molero | Unsplash |
| tapas-gracia-3.jpg | Narrow street with balconies | Barcelona | https://unsplash.com/photos/lmNv5ihRCFo | Nataliia Kvitovska | Unsplash |
| skadarlija-1.jpg | "Velika Skadarlija" kafana in autumn | exact | https://www.pexels.com/photo/charming-outdoor-restaurant-in-autumn-34936424/ | Nikola Kojević | Pexels |
| skadarlija-2.jpg | Cobbled street with restaurant terraces | Belgrade (likely Skadarlija) | https://unsplash.com/photos/pv4PTgQcSpc | Tobias Reich | Unsplash |
| skadarlija-3.jpg | Brandy poured into a glass (for rakija) | stand-in | https://unsplash.com/photos/6bT4tfEJ5d4 | Charles "Duck" Unitas | Unsplash |
| kalemegdan-1.jpg | The Victor monument above the rivers | exact | https://unsplash.com/photos/YqkQBgxll5w | Dimitrije Milenkovic | Unsplash |
| kalemegdan-2.jpg | Aerial view of the fortress | exact | https://unsplash.com/photos/XP1ozWBIPb8 | Dimitrije Milenkovic | Unsplash |
| petrovaradin-1.jpg | Petrovaradin clock tower | exact (Novi Sad) | https://unsplash.com/photos/hpx-Wo6CYhg | Tamara Gak | Unsplash |
| petrovaradin-2.jpg | Danube and Novi Sad from the fortress at dusk | exact | https://unsplash.com/photos/k7vQnFkVz4o | Nikola Rakic | Unsplash |
| petrovaradin-3.jpg | Liberty Square and the City Hall | exact | https://unsplash.com/photos/qc2l2Z5uQbI | Lazar Gugleta | Unsplash |
| fruska-gora-1.jpg | Grgeteg monastery vineyard | exact (Fruška Gora) | https://commons.wikimedia.org/wiki/File:Grgeteg_monastery_vineyard_on_Fru%C5%A1ka_Gora.jpg | Lukder | CC BY-SA 4.0 |
| fruska-gora-2.jpg | Patriarchate Court | exact (Sremski Karlovci) | https://commons.wikimedia.org/wiki/File:Patriarchate_Court_in_Sremski_Karlovci_04.jpg | Filip Popovic | CC BY-SA 4.0 |
| fruska-gora-3.jpg | Vineyard rows at sunset | stand-in | https://unsplash.com/photos/P_V5Zq3qpkQ | Ben White | Unsplash |
| nis-fortress-1.jpg | Stambol Gate of the Niš fortress | exact | https://commons.wikimedia.org/wiki/File:Ni%C5%A1_Fortress,_Ni%C5%A1,_Serbia.jpg | MrPanyGoff | CC BY-SA 3.0 |
| nis-fortress-2.jpg | Meat burek | Serbian burek (Belgrade) | https://commons.wikimedia.org/wiki/File:Meat_burek_(GAK_bakery,_Belgrade,_Serbia).jpg | Petar Milošević | CC BY-SA 4.0 |
| nis-fortress-3.jpg | Ottoman stone building in the fortress park | likely (Niš) | https://unsplash.com/photos/thiQPnwaGj0 | Milica | Unsplash |
| subotica-1.jpg | Raichle Palace | exact | https://unsplash.com/photos/F60rs7FtIOY | Daniela Legotta | Unsplash |
| subotica-2.jpg | City Hall facade with the coat of arms | exact | https://unsplash.com/photos/JpNYaOGqaog | Kalman Nemet | Unsplash |
| subotica-3.jpg | National Theatre | exact | https://unsplash.com/photos/0RIinp7jeZo | Kalman Nemet | Unsplash |
| sumadija-lunch-1.jpg | Shared table of home-style Balkan food | stand-in (Bulgaria) | https://unsplash.com/photos/Q_Moi2xjieU | Stefan Vladimirov | Unsplash |
| sumadija-lunch-2.jpg | Stuffed cabbage rolls (sarma) | stand-in | https://unsplash.com/photos/pgOIplh_jcg | Karolina Kołodziejczak | Unsplash |
| savamala-1.jpg | Colourful mural | Belgrade | https://unsplash.com/photos/M_5axP-JV5g | Marija Zaric | Unsplash |
| savamala-2.jpg | Craft beer flight | stand-in | https://unsplash.com/photos/vt0O0Av96R4 | Bohdan Stocek | Unsplash |
| savamala-3.jpg | Stencil art on a wall | Belgrade | https://unsplash.com/photos/DyVI7lV9N2s | Ivana Milakovic | Unsplash |
| zemun-1.jpg | Church tower above Zemun roofs and the Danube | exact | https://unsplash.com/photos/nAFp9Zefy54 | Džoni Čupavi | Unsplash |
| zemun-2.jpg | Zemun and the Gardoš area over the Danube | exact | https://pixabay.com/photos/architecture-belgrade-gardos-kula-4569749/ | Djordjeuuu | Pixabay |
| skull-tower-1.jpg | Skulls in the wall of Ćele kula | exact | https://commons.wikimedia.org/wiki/File:Skull_Tower_%E2%80%94_%C4%86ele-kula_12.jpg | Nikolina Šepić | CC BY-SA 4.0 |
| skull-tower-2.jpg | Baklava and Turkish coffee | stand-in | https://unsplash.com/photos/FwNZCX_aIBs | Julia Char | Unsplash |
| skull-tower-3.jpg | Mosaic house number | Niš | https://unsplash.com/photos/wjS0oCvhRcw | Angel Balashev | Unsplash |
| oplenac-1.jpg | Church of St George, front | exact | https://commons.wikimedia.org/wiki/File:St-George-Oplenac-front.jpg | JustUser (Serbian Wikipedia) | Public domain |
| oplenac-2.jpg | Mosaics inside the church | exact | https://commons.wikimedia.org/wiki/File:Church_of_St._George_in_Topola_(by_Pudelek)_4.JPG | Pudelek | CC BY-SA 3.0 |
| oplenac-3.jpg | Brick wine cellar with oak barrels | stand-in | https://unsplash.com/photos/hxe1hwMwMoo | Wojciech Wyszkowski | Unsplash |
| palic-1.jpg | Boat on Lake Palić | exact | https://unsplash.com/photos/gelrVev7f6E | Stefan Kostić | Unsplash |
| palic-2.jpg | Gazebo among the trees | exact (Palić) | https://unsplash.com/photos/HicVM4PYT_0 | Kalman Nemet | Unsplash |
| palic-3.jpg | Kettle stew over an open fire | stand-in (goulash) | https://unsplash.com/photos/V2lENObJZj4 | János Venczák | Unsplash |
| flamenco-1.jpg | Flamenco couple on stage | stand-in (Spain) | https://unsplash.com/photos/UDkyfuAQd-o | Hoyoun Lee | Unsplash |
| flamenco-2.jpg | Flamenco dancer and guitarist among the audience | stand-in (Granada) | https://unsplash.com/photos/ZsIs0rwY5AM | Abishanth Ahilan | Unsplash |
| flamenco-3.jpg | Side street off Calle de Atocha | Madrid (by Lavapiés) | https://unsplash.com/photos/SkIilW50tMM | Jhosef Anderson Cardich Palma | Unsplash |
| paella-1.jpg | Seafood paella on the fire | stand-in (Belgium) | https://unsplash.com/photos/3hVU03NA4q0 | Rook of Arts | Unsplash |
| paella-2.jpg | Central Market | exact (Valencia) | https://unsplash.com/photos/oKk6gBBgZ4c | Juan Gomez | Unsplash |
| paella-3.jpg | City beach | exact (Valencia) | https://unsplash.com/photos/68jKiHScW3I | Charlie Gallant | Unsplash |
