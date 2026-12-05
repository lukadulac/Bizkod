# Demo images: stock photos for seed data

Free stock photos for the demo data: Service cover photos and user avatars. Collected and checked on 2026-12-05.

> **Update:** the final set was downloaded and is used by the seed. See `backend/seed-images/CREDITS.md`. It differs from the lists below in a few places: Lucía uses the spare portrait (Luca Nicoletti), every Service has two to three photos, and Wikimedia Commons photos (CC BY / CC BY-SA, attribution required) replace the stand-ins for Skull Tower, Oplenac, Fruška Gora, the Niš fortress and burek.

The research below predates the download. Each URL was checked with a HEAD request (HTTP 200 plus an image content type). For Unsplash, the size came from the CDN's `?fm=json` metadata.

## Licenses

| Source | License | Commercial use | Attribution | Restrictions that matter to us |
|---|---|---|---|---|
| Unsplash | [Unsplash License](https://unsplash.com/license), plus section 5 and 8 of the [Terms](https://unsplash.com/terms) | Yes, no permission needed | Not required (appreciated) | 1. You may not sell images without significant modification. 2. You may not compile Unsplash images to replicate a similar or competing service. 3. Terms section 5: the license does **not** cover recognisable people's likeness or trademarks, logos and brands in images; depending on the use you may need permission from the person or brand owner. 4. Terms section 8: no use for face-identification technology or ML/AI training datasets, and no impersonating another person. |
| Pexels | [Pexels License](https://www.pexels.com/license/) | Yes | Not required (appreciated) | Identifiable people may not appear in a bad light or in an offensive way. Do not imply that people or brands in the image endorse your product. Do not sell unaltered copies (posters, prints, products). Do not redistribute on other stock or wallpaper sites. Do not use as part of a trademark, business name or service mark. |
| Pixabay | [Pixabay Content License](https://pixabay.com/service/license-summary/) | Yes | Not required (appreciated) | You may not sell or distribute content on a standalone basis (no creative effort applied). If content shows recognisable trademarks, logos or brands, it may not be used commercially for goods and services. No immoral or illegal use, especially of content with recognisable people. No misleading or deceptive use. Not part of a trademark or business name. You must check whether third-party consent is needed. |

Unsplash+ (paid) images are served from `plus.unsplash.com/premium_photo-...`. Every Unsplash image below is on `images.unsplash.com/photo-...` and its page says "Free to use under the Unsplash License". None of the images is marked editorial-only or watermarked.

**URL params.** Unsplash (imgix): `?w=1200&q=80&auto=format&fit=crop`. Add `&h=800` to force a 3:2 crop. For avatars use `?w=400&h=400&fit=crop&crop=faces`, which centres the square crop on the face. Pexels: `?auto=compress&cs=tinysrgb&w=1200`. Pixabay CDN files have fixed sizes (`_640`, `_1280`), cannot be resized by query, and a HEAD request returns `binary/octet-stream`. Download and self-host the Pixabay images instead of hotlinking them.

## A. Service covers (landscape)

"Place match": **exact** = the page's location or tags name the place. **likely** = the page's location is the right city, and the subject matches the landmark but is not named. **generic** = a stand-in.

| # | Experience | What it shows | Place match | Photo page | Image URL (resizable) | Size | Photographer | Source / license | Check |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Tapas night, Gràcia, Barcelona | Busy Spanish tapas/pintxos bar with hanging hams, warm light | generic (taken in San Sebastián, Spain) | https://unsplash.com/photos/vuzv_X53Fag | https://images.unsplash.com/photo-1780639026821-f680fae0d99d?w=1200&q=80&auto=format&fit=crop | 7000x4683 | Jason Zeis | Unsplash / Unsplash License | 200 image/jpeg |
| 2 | Rakija and kafana, Skadarlija, Belgrade | Traditional restaurant (kafana-style) exterior in autumn, Belgrade | likely (Belgrade, Skadarlija not named) | https://www.pexels.com/photo/charming-outdoor-restaurant-in-autumn-34936424/ | https://images.pexels.com/photos/34936424/pexels-photo-34936424.jpeg?auto=compress&cs=tinysrgb&w=1200 | 6000x4000 | Nikola Kojević | Pexels / Pexels License | 200 image/jpeg |
| 3 | Sunset walk, Kalemegdan, Belgrade | The Victor (Pobednik) monument above the rivers at Kalemegdan (daytime, not sunset) | exact (location "Kalemegdan, Belgrade") | https://unsplash.com/photos/YqkQBgxll5w | https://images.unsplash.com/photo-1632343295629-cdf8521215ad?w=1200&q=80&auto=format&fit=crop | 4000x2250 | Dimitrije Milenkovic | Unsplash / Unsplash License | 200 image/jpeg |
| 4 | Petrovaradin by bike, Novi Sad | White clock tower with a black dial under a blue sky | likely (location "Novi Sad"; matches the Petrovaradin clock tower) | https://unsplash.com/photos/hpx-Wo6CYhg | https://images.unsplash.com/photo-1603471858487-c0efc4fef2bc?w=1200&q=80&auto=format&fit=crop | 6000x4000 | Tamara Gak | Unsplash / Unsplash License | 200 image/jpeg |
| 5 | Fruška Gora wine afternoon | Vineyard rows over rolling hills at sunset | generic (tags suggest Italy) | https://unsplash.com/photos/P_V5Zq3qpkQ | https://images.unsplash.com/photo-1775136879038-ee04b7ac6ab6?w=1200&q=80&auto=format&fit=crop | 6000x4000 | Ben White | Unsplash / Unsplash License | 200 image/jpeg |
| 6 | Burek and Niš fortress, Niš | Ottoman stone building with arched windows among trees and flowers | likely (location "Niš"; found by searching "nis fortress"; probably the Bali-Beg mosque inside the fortress) | https://unsplash.com/photos/thiQPnwaGj0 | https://images.unsplash.com/photo-1652126253259-81f91dacb48a?w=1200&q=80&auto=format&fit=crop | 6000x3376 | Milica | Unsplash / Unsplash License | 200 image/jpeg |
| 7 | Art Nouveau walk, Subotica | Subotica City Hall facade with coat of arms (red/yellow) | exact (location "Subotica", tag "city hall") | https://unsplash.com/photos/JpNYaOGqaog | https://images.unsplash.com/photo-1639687096104-3c1bdf3b2b7c?w=1200&q=80&auto=format&fit=crop | 5635x3170 | Kalman Nemet | Unsplash / Unsplash License | 200 image/jpeg |
| 8 | Home-cooked Šumadija lunch, Kragujevac | Top view of a shared wooden table with plates of home-style Balkan food and friends' hands | generic (Rhodope mountain hut, Bulgaria) | https://unsplash.com/photos/Q_Moi2xjieU | https://images.unsplash.com/photo-1547573854-74d2a71d0826?w=1200&q=80&auto=format&fit=crop | 5518x3679 | Stefan Vladimirov | Unsplash / Unsplash License | 200 image/jpeg |
| 9 | Flamenco night, Lavapiés, Madrid | Flamenco couple on stage in red and black | generic (tag "spain"; venue not named) | https://unsplash.com/photos/UDkyfuAQd-o | https://images.unsplash.com/photo-1722461079337-1775b8f61137?w=1200&q=80&auto=format&fit=crop | 7952x5304 | Hoyoun Lee | Unsplash / Unsplash License | 200 image/jpeg |
| 10 | Paella at a family home by the sea, Valencia | Large seafood paella cooking on a grill | generic (taken in As, Belgium) | https://unsplash.com/photos/3hVU03NA4q0 | https://images.unsplash.com/photo-1694685367640-05d6624e57f1?w=1200&q=80&auto=format&fit=crop | 6000x4000 | Rook of Arts | Unsplash / Unsplash License | 200 image/jpeg |
| 11 | Street art and craft beer, Savamala, Belgrade | Graffiti and street art on a weathered building wall | likely (location "Belgrade"; Savamala not named) | https://unsplash.com/photos/nCTT8v1St4Q | https://images.unsplash.com/photo-1759686133010-14bb7c0f1044?w=1200&q=80&auto=format&fit=crop | 4928x3264 | Lothar Boris Piltz | Unsplash / Unsplash License | 200 image/jpeg |
| 12 | Zemun riverside and Gardoš tower, Belgrade | Church tower above red-tiled Zemun roofs with the river beyond | exact for Zemun (location "Zemun, Belgrade"); the Gardoš tower itself is not named | https://unsplash.com/photos/nAFp9Zefy54 | https://images.unsplash.com/photo-1794949081531-146b6de2630f?w=1200&q=80&auto=format&fit=crop | 5575x3717 | Džoni Čupavi | Unsplash / Unsplash License | 200 image/jpeg |
| 13 | Skull Tower and old bazaar, Niš | Baklava with Turkish coffee | generic fallback (no free Ćele kula photo found) | https://unsplash.com/photos/FwNZCX_aIBs | https://images.unsplash.com/photo-1749549112069-fcf7b2c69fd0?w=1200&q=80&auto=format&fit=crop | 6240x4160 | Julia Char | Unsplash / Unsplash License | 200 image/jpeg |
| 14 | Oplenac church and Topola wine cellars | Arched brick wine cellar with rows of oak barrels | generic fallback (no free Oplenac photo found) | https://unsplash.com/photos/hxe1hwMwMoo | https://images.unsplash.com/photo-1783443799503-e1587f423bd0?w=1200&q=80&auto=format&fit=crop | 5730x3820 | Wojciech Wyszkowski | Unsplash / Unsplash License | 200 image/jpeg |
| 15 | Palić lake sunset and fish paprikash | White-and-blue boat on Lake Palić (daytime, not sunset) | exact (location "Palićko jezero, Palić") | https://unsplash.com/photos/gelrVev7f6E | https://images.unsplash.com/photo-1602774376401-82f80faa1a61?w=1200&q=80&auto=format&fit=crop | 5459x3639 | Stefan Kostić | Unsplash / Unsplash License | 200 image/jpeg |

### Alternates (all checked: HTTP 200, image)

| For # | What it shows | Photo page | Image URL | Size | Photographer | Source | Note |
|---|---|---|---|---|---|---|---|
| 2 | Cobblestone street with trees and food stalls, Belgrade (likely Skadarlija) | https://unsplash.com/photos/QwU95e9F7ps | https://images.unsplash.com/photo-1751813323340-723e9c849a1c?w=1200&h=800&q=80&auto=format&fit=crop | 4128x6192 (portrait) | Tobias Reich | Unsplash | Location "Belgrade". A web search for "Skadarlija" returns this photo, but its page doesn't name the street. It's portrait, so it needs `&h=800&fit=crop`. A sibling shot from the same set: https://unsplash.com/photos/pv4PTgQcSpc (`photo-1751813323332-e6eb6224e2f4`). |
| 3 | Aerial view of Belgrade with the fortress | https://unsplash.com/photos/XP1ozWBIPb8 | https://images.unsplash.com/photo-1632343084054-5b108ffb8be3?w=1200&q=80&auto=format&fit=crop | 4000x2250 | Dimitrije Milenkovic | Unsplash | Found by searching "Kalemegdan" |
| 6 | Historic Ottoman mosque in Niš in winter snow | https://pixabay.com/photos/mosque-serbia-old-historic-europe-3971335/ | https://cdn.pixabay.com/photo/2019/02/02/20/15/mosque-3971335_1280.jpg | 4777x3184 | jdblack | Pixabay / Content License | HEAD returns `binary/octet-stream`. Self-host it. |
| 7 | Art Nouveau building with a blue and white design, Subotica | https://unsplash.com/photos/F60rs7FtIOY | https://images.unsplash.com/photo-1686687997975-0c996ef9e643?w=1200&q=80&auto=format&fit=crop | 4887x3258 | Daniela Legotta | Unsplash | Tags "art nouveau, subotica" |
| 7 | National Theatre, Subotica city centre | https://unsplash.com/photos/0RIinp7jeZo | https://images.unsplash.com/photo-1621767554788-d21101ae71c6?w=1200&q=80&auto=format&fit=crop | 6000x4000 | Kalman Nemet | Unsplash | |
| 10 | Seafood paella with shrimp, mussels and clams | https://unsplash.com/photos/6YWozbNU4XI | https://images.unsplash.com/photo-1763647738062-d83e44328a6f?w=1200&q=80&auto=format&fit=crop | 5271x3613 | Christopher Chung | Unsplash | Location not checked |
| 11 | Row of beer glasses on a wooden tray (craft beer flight) | https://unsplash.com/photos/vt0O0Av96R4 | https://images.unsplash.com/photo-1687771454203-97d0b08bbeb2?w=1200&q=80&auto=format&fit=crop | 7340x4896 | Bohdan Stocek | Unsplash | Generic, use for the "craft beer" angle |
| 12 | Panorama of Zemun rooftops and the Danube | https://pixabay.com/photos/architecture-belgrade-gardos-kula-4569749/ | https://cdn.pixabay.com/photo/2019/10/22/20/14/architecture-4569749_1280.jpg | 6016x4000 | Djordjeuuu | Pixabay / Content License | Tagged "Gardos Kula". Self-host it. |
| 15 | Cast-iron cauldron (bogrács) over an open fire | https://unsplash.com/photos/V2lENObJZj4 | https://images.unsplash.com/photo-1748309280994-bb23a2f600cc?w=1200&q=80&auto=format&fit=crop | 3072x2048 | János Venczák | Unsplash | Goulash, not fish, but the same kettle-over-fire look as fish paprikash |
| 15 | Gazebo among trees at Palić | https://unsplash.com/photos/HicVM4PYT_0 | https://images.unsplash.com/photo-1620478236058-56722e9a6ce8?w=1200&q=80&auto=format&fit=crop | 4917x2766 | Kalman Nemet | Unsplash | Found by searching "palic". Photo page not opened. |

## B. Portraits (avatars)

All are on Unsplash under the Unsplash License, and every URL returned 200 image/jpeg. For a square avatar, use `?w=400&h=400&fit=crop&crop=faces`. Example: `https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&h=400&fit=crop&crop=faces`.
Ages are the persona's target ages. I did not view the images (no downloads), so how old each person looks comes only from alt text and tags. Check each one by eye before seeding.

| Persona | Role | What the page says | Photo page | Image URL (base; add params above) | Size | Photographer |
|---|---|---|---|---|---|---|
| Marko (m, ~35, Barcelona) | Host | Man in white crew-neck shirt, smiling | https://unsplash.com/photos/H982yXJ7vOk | https://images.unsplash.com/photo-1592234789031-94bf65f630ed | 6000x4000 | sergey mikheev |
| Jelena (f, ~32) | Host | Woman in white crew-neck shirt, smiling | https://unsplash.com/photos/IF9TK5Uy-KI | https://images.unsplash.com/photo-1580489944761-15a19d654956 | 3974x5000 | Jake Nackos |
| Stefan (m, ~30, cyclist) | Host | Man in a bike helmet, laughing at the camera (tags: bike rider, adult) | https://unsplash.com/photos/J9LnoYxQpQI | https://images.unsplash.com/photo-1714015262711-f60a8759729c | 2935x2677 | Andrés Mendoza |
| Milica (f, ~40, teacher) | Host | Woman with dark hair (found by searching "middle-aged woman portrait") | https://unsplash.com/photos/0NDVW4wO1Ms | https://images.unsplash.com/photo-1652226825940-46ad2a55d132 | 3072x4608 | Davide Aracri |
| Nikola (m, ~38, photographer) | Host | Smiling man with glasses and a beard | https://unsplash.com/photos/DItYlc26zVI | https://images.unsplash.com/photo-1568602471122-7832951cc4c5 | 7952x5304 | Christian Buehner |
| Ivana (f, ~45, home cook) | Host | Smiling woman in a rust-coloured shirt waving (tags: headshot, middle aged woman, mature) | https://unsplash.com/photos/gRNtX99tOrY | https://images.unsplash.com/photo-1790574318978-819370621f53 | 2160x3840 | Vitaly Gariev |
| Aleksa (m, ~28, designer) | Host | Man smiling outdoors, shallow depth of field | https://unsplash.com/photos/2EGNqazbAMk | https://images.unsplash.com/photo-1522529599102-193c0d76b5b6 | 5472x3648 | Elizeu Dias |
| Lucía (f, ~30, dancer) | Host | Woman with long black hair smiling, close-up | https://unsplash.com/photos/1AhGNGKuhR0 | https://images.unsplash.com/photo-1489278353717-f64c6ee8a4d2 | 2976x1984 | Lesly Juarez |
| Ana (f, ~27) | Tourist | Close-up of a woman smiling | https://unsplash.com/photos/mEZ3PoFGs_k | https://images.unsplash.com/photo-1494790108377-be9c29b29330 | 3744x5616 | Michael Dam |
| Emma (f, ~30) | Tourist | Woman in a white top, smiling | https://unsplash.com/photos/u68jZr7ky0I | https://images.unsplash.com/photo-1548382131-e0ebb1f0cdea | 3456x4320 | Connor Wilkins |
| Luca (m, ~33) | Tourist | Man in a grey crew-neck shirt, smiling | https://unsplash.com/photos/26rK1-bH9Ls | https://images.unsplash.com/photo-1583264277168-58ceba4b84e7 | 4480x6720 | Nathan Dumlao |
| Sofia (f, ~23, student) | Tourist | Woman smiling, close-up | https://unsplash.com/photos/-FOUPtqP-mY | https://images.unsplash.com/photo-1564564295391-7f24f26f568b | 4928x3264 | Irene Strong |

Spare portraits (checked, 200 image/jpeg): Kate Kozyrka, "smiling woman" https://unsplash.com/photos/B41fY4dhX18 (`photo-1562337404-3044c84ac061`). Vicky Hladynets, man in a white crew-neck shirt https://unsplash.com/photos/_gDoyVv5F4c (`photo-1600603406200-5b2a104684ac`). Luca Nicoletti, smiling woman in a black tank top https://unsplash.com/photos/dzbSQkqZzUw (`photo-1630939687530-241d630735df`). Brooke Balentine, man in cycling gear smiling at sunset https://unsplash.com/photos/cpBMz0nkTZk (`photo-1758244241019-4092edcdba35`; a tall portrait, an option for Stefan).

Rejected: Maria Lupan, `RBtFAZXlJDA`. Its description says the subject is "55+", too old for Milica.

## Gaps and caveats

**Places with no free photo.** These did not turn up on Unsplash, Pexels or Pixabay (searches done 2026-12-05):
- **Skadarlija** (#2). Unsplash returned 0 results for "skadarlija". The cover is a Belgrade kafana-style restaurant, and the Tobias Reich Belgrade cobblestone street is a likely Skadarlija alternate.
- **Ćele kula / Skull Tower** (#13). None anywhere, so the cover falls back to baklava and Turkish coffee. No free old-bazaar photo of Niš either.
- **Oplenac / Topola** (#14). None, so the cover falls back to a generic wine cellar. Pexels has Serbian Orthodox churches in Belgrade by Nikola Kojević (for example https://www.pexels.com/photo/stunning-architecture-of-orthodox-church-in-serbia-34915473/) if a church fits better, but none is Oplenac.
- **Savamala** (#11). Unsplash returned 0 results. The cover is Belgrade graffiti with no specific neighbourhood.
- **Fruška Gora vineyards** (#5). The Fruška Gora photos found show forest, monasteries and fields but no vineyards, so the cover is a generic vineyard.
- **Fish paprikash** (#15). No fish stew in a kettle. The closest is a goulash in a bogrács.

**Close but not exact:**
- The tapas cover is a San Sebastián pintxos bar, not Gràcia.
- The flamenco cover has no venue and is not Lavapiés.
- The paella cover was taken in Belgium.
- The Šumadija lunch cover is a Bulgarian mountain-hut table.
- Kalemegdan and Palić are daytime shots, not sunsets.
- The Petrovaradin clock tower and the Niš "fortress" building are inferred from city plus subject. Their pages name only the city.

**Not looked at by eye.** These are text-only checks: alt text, tags, location, size. Look at each image before seeding, especially the portraits (age and gender) and the "likely" covers.

**Hotlinking.** The Unsplash and Pexels CDN URLs are public and resizable. For a stable demo, copy the final images into our own storage or bundle them: CDN ids can change, and photographers can delete their photos. Download and self-host the Pixabay files. Unsplash's API guidelines (hotlinking, download tracking) apply only if we use the Unsplash API, not for these hand-picked URLs.

**Logos and brands.** Some photos may show bar or shop signage, such as the San Sebastián bar's menu boards or the Belgrade graffiti. Unsplash and Pixabay grant no rights in trademarks or logos. That is fine as background in a demo, but don't crop a photo so a brand becomes the subject.

### Using real people's photos as avatars for fictional demo users

The copyright license is not the issue: all three licenses allow commercial use with no attribution. The risk is the rights of the person in the photo:

- **Unsplash.** Terms section 5 says the license does not cover the use of recognisable people's images. Depending on the use, you may need the person's permission. Section 8 forbids impersonating another person. Unsplash does not say it holds model releases.
- **Pexels.** Identifiable people may not appear in a bad light or offensively, and you may not imply that people in the image endorse your product.
- **Pixabay.** No immoral or illegal use, especially of content with recognisable people. No misleading or deceptive use. Third-party consent may be needed.

What this means for us. Putting a real stranger's face on a made-up host with a name, bio, ratings, reviews and a phone number presents them as that person. It can also suggest they endorse or work for the app. That is fine in an internal demo or a pitch where everyone knows the data is fake. It is risky in anything public: an App Store screenshot, the marketing site, or an open demo environment.

To keep it safe:
1. Keep these avatars to seed and demo data only, and label the data as sample data in public builds.
2. Don't attach anything negative or sensitive to a face, such as bad reviews, disputes, bans or admin "suspended" states (Pexels: no bad light).
3. Don't use the faces in marketing or ads that suggest testimonials.
4. Avoid anyone who looks like a public figure. None of the picks are tagged as known people. Lance Reis' self-portrait was left out because it's the photographer's own branding shot.
5. For anything public, switch to AI-generated or illustrated avatars (or initials), or get model-released photos.
