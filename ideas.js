// Recommendations and phrases. No personal details belong in this file: the plan itself lives in saved data.
const map = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const CITY = { // name: [kanji, colour]
  'Travel': ['旅', '#5b3245'], 'Tokyo': ['東京', '#c8291c'], 'Mt Fuji': ['富士', '#3a4a8c'],
  'Kyoto': ['京都', '#8a2f68'], 'Osaka': ['大阪', '#a34a00'], 'Nara': ['奈良', '#33693f']
};
// [city, name, why, link, 1 = Ben and Ceri went]
const IDEAS = [
  ['Tokyo', 'Senso-ji and Nakamise street', 'Tokyo\'s big red temple with a street of snack stalls. Go up the tourist centre opposite the gate for a view over it all.', map('Senso-ji Asakusa Tokyo'), 1],
  ['Tokyo', 'Meiji Shrine and Takeshita Street', 'A forest shrine, then Harajuku\'s loudest shopping street right beside it.', map('Meiji Jingu Tokyo'), 1],
  ['Tokyo', 'Golden Gai', 'Tiny bars packed into a few lanes in Shinjuku. Some have a cover charge, so check the door.', map('Golden Gai Shinjuku'), 1],
  ['Tokyo', 'Omoide Yokocho', 'Lantern-lit alley of little grill bars. Skewers were about ¥180 each in 2024.', map('Omoide Yokocho Shinjuku'), 1],
  ['Tokyo', 'Kabukicho Tower food hall', 'Bright, noisy and fun. A good first-night dinner in Shinjuku.', map('Kabukicho Tower Shinjuku Kabuki Hall'), 1],
  ['Tokyo', 'teamLab Borderless', 'The sister museum to teamLab Planets, near Tokyo Tower. You only need one of the two.', 'https://www.teamlab.art/e/tokyo/', 1],
  ['Tokyo', 'Ueno Toshogu and Shinobazu Pond', 'A golden shrine and a big pond, both inside Ueno Park.', map('Ueno Toshogu Shrine'), 1],
  ['Tokyo', 'Hama-rikyu Gardens', 'A quiet lake garden surrounded by skyscrapers.', map('Hama-rikyu Gardens Tokyo'), 1],
  ['Tokyo', 'Shinjuku Gyoen late cherries', 'About 70 kinds of cherry tree. The double-petalled ones peak around mid-April.', 'https://policies.env.go.jp/national-garden/shinjukugyoen/english/highlights/sakura/', 0],
  ['Mt Fuji', 'Oishi Park', 'The classic view of Fuji across Lake Kawaguchi. Mornings are usually clearest.', map('Oishi Park Kawaguchiko'), 0],
  ['Mt Fuji', 'Chureito Pagoda', 'The red pagoda with Fuji behind it. It\'s a climb of about 400 steps.', map('Chureito Pagoda Fujiyoshida'), 0],
  ['Mt Fuji', 'Mt Fuji Panoramic Ropeway', 'A short cable car to a viewpoint above the lake.', map('Mt Fuji Panoramic Ropeway Kawaguchiko'), 0],
  ['Mt Fuji', 'Hoto noodles', 'The local dish: thick flat noodles in a hot miso and pumpkin stew.', map('Hoto noodles Kawaguchiko'), 0],
  ['Kyoto', 'Miyako Odori geisha dances', 'Gion\'s spring dance show, 1 to 30 April 2027, about an hour long. Tickets ¥5,000 to ¥8,000, on sale from 6 January.', 'https://miyako-odori.jp/english/', 0],
  ['Kyoto', 'Ninna-ji late cherries', 'Short, late-flowering trees that usually peak around mid-April. Close to Kinkaku-ji.', map('Ninna-ji Kyoto'), 0],
  ['Kyoto', 'Sannenzaka and Ninenzaka', 'Old lanes leading down from Kiyomizu-dera to Yasaka Pagoda.', map('Sannenzaka Kyoto'), 1],
  ['Kyoto', 'Yasaka Koshin-do', 'A tiny temple covered in colourful fabric balls, on the same walk.', map('Yasaka Koshindo Kyoto'), 1],
  ['Kyoto', 'Nishiki Market', 'Graze your way along the stalls. The tempura and skewers were a hit.', map('Nishiki Market Kyoto'), 1],
  ['Kyoto', 'Pontocho', 'A narrow lane of restaurants and bars, best after dark.', map('Pontocho Alley Kyoto'), 1],
  ['Kyoto', 'Kyoto Engine Ramen', 'Rich ramen in the centre, near Nishiki Market.', map('Kyoto Engine Ramen'), 1],
  ['Kyoto', 'Beer Bar Miyama 162', 'Tiny, friendly craft beer bar. Ben and Ceri were there until late.', map('Beer Bar Miyama 162 Kyoto'), 1],
  ['Kyoto', 'Ginkaku-ji', 'The Silver Pavilion, with a sand garden. It sits at the north end of the Philosopher\'s Path.', map('Ginkaku-ji Kyoto'), 1],
  ['Osaka', 'Namba Yasaka Shrine', 'The one with the giant lion\'s head. Easy to reach from Namba.', map('Namba Yasaka Shrine Osaka'), 1],
  ['Osaka', 'Tenma and Tenjinbashisuji', 'A more local night out: lantern-lit arcades, okonomiyaki and grilled beef.', map('Tenjinbashisuji Shopping Street Osaka'), 1],
  ['Osaka', 'Conveyor-belt sushi in Dotonbori', 'Ben and Ceri think theirs was Daiki Suisan. Several others are on the same street.', map('Daiki Suisan Kaitenzushi Dotonbori'), 1],
  ['Osaka', 'Shinsaibashi arcade', 'Long covered shopping street, handy if it rains.', map('Shinsaibashisuji Shopping Street Osaka'), 1],
  ['Osaka', 'Osaka Castle tower', 'Go up to the top for the view over the park.', map('Osaka Castle'), 1],
  ['Osaka', 'Japan Mint cherry walk', 'Free late-blossom walk, open for one week around mid-April. It ran 9 to 15 April in 2026 and needed booking. 2027 dates aren\'t out yet.', map('Japan Mint Osaka cherry blossom'), 0],
  ['Nara', 'Todai-ji', 'A vast wooden temple with a giant bronze Buddha inside.', map('Todai-ji Nara'), 1],
  ['Nara', 'Nigatsu-do', 'Up the hill behind Todai-ji, with a lovely view over the city.', map('Nigatsu-do Nara'), 1],
  ['Nara', 'Kasuga Taisha', 'A red shrine in the woods, lined with stone lanterns.', map('Kasuga Taisha Nara'), 0]
];
const PHRASES = [['すみません', 'Sumimasen', 'Excuse me, or sorry'], ['ありがとうございます', 'Arigatou gozaimasu', 'Thank you'], ['お願いします', 'Onegai shimasu', 'Please'], ['これをください', 'Kore o kudasai', 'I\'ll have this one'], ['おすすめは?', 'Osusume wa?', 'What do you recommend?'], ['お会計お願いします', 'Okaikei onegai shimasu', 'The bill, please'], ['トイレはどこですか', 'Toire wa doko desu ka', 'Where\'s the toilet?'], ['乾杯', 'Kanpai', 'Cheers!']];
const BEFORE = [
  ['Visit Japan Web', 'https://www.vjw.digital.go.jp/', 'Fill in immigration and customs details, then show the QR code on arrival.'],
  ['GOV.UK: Japan', 'https://www.gov.uk/foreign-travel-advice/japan', 'Entry rules and medicines. Some common UK medicines are restricted in Japan, so check anything you\'re bringing.'],
  ['GOV.UK: Qatar', 'https://www.gov.uk/foreign-travel-advice/qatar', 'Check this if you change planes in Doha. As of late December 2026 there was no warning against travel, but a high risk of sudden escalation. Check your insurance covers the stopover.'],
  ['Welcome Suica Mobile', 'https://www.jreast.co.jp/multi/en/wsmlp/', 'iPhone app for tapping on to trains and buses and paying in shops. On Android, buy a card in Japan.'],
  ['Cherry blossom forecast', 'https://tokyocheapo.com/editorial/first-cherry-blossom-forecast-released-for-2027/', 'The first 2027 forecast has full bloom around 27 March in Tokyo, 31 March in Osaka and 1 April in Kyoto. It will be updated.']
];
const THERE = [
  ['smartEX', 'https://smart-ex.jp/en/', 'Book bullet trains between Tokyo, Mishima, Kyoto and Osaka.'],
  ['Big suitcases on the bullet train', 'https://global.jr-central.co.jp/en/info/oversized-baggage', 'If length, width and height add up to more than 160cm, reserve a seat with luggage space.'],
  ['Sending bags ahead', 'https://www.japan-guide.com/e/e2274.html', 'Hotels can courier a case to your next stop, often by the next day. Ideal for the Fuji night: send big bags from Tokyo straight to Kyoto.'],
  ['Cash', '', 'Small bars, temples and market stalls are often cash only. 7-Eleven cash machines take foreign cards.'],
  ['Rubbish', '', 'Street bins are rare, so carry a small bag for litter.']
];
