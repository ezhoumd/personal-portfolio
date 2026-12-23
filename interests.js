/* ================================================================
   INTERESTS — the "What else I'm into" drawer on the homepage.

   Add one entry per interest, then run:   node build.js
   The tab stays hidden while this list is empty.

     { emoji: '🎯', title: 'Name of the thing', caption: 'A line or two about it.' }

   The homepage tab flips through the emojis.

   Optional: a `photos` list turns the entry into a section of photo cards:

     photos: [{ src: 'images/web/else/x.jpg', alt: 'What it shows', at: [lat, lon] }]

   Each needs a small copy beside it named x-s.jpg. `at` prints the coordinates
   as the caption, linked to a map; `title` and `caption` print text instead.
   `alt` isn't shown: it describes the photo for screen readers. `pos` moves
   the crop on the card, e.g. '50% 70%'. Never add coordinates for home.
================================================================ */
const e = n => `images/web/else/${n}.jpg`;

module.exports = [
  {
    emoji: '🐠', title: 'Planted fish tank', caption: 'Same tank, just under two years apart.',
    photos: [
      { src: e('tank-2025'), title: 'January 2025', caption: 'Just planted' },
      { src: e('tank-2026'), title: 'November 2026', caption: 'Fully grown in' },
    ],
  },
  {
    emoji: '📷', title: 'Photography', caption: 'Shot on a Panasonic TX3.',
    photos: [
      { src: e('junk-boat'), alt: 'Victoria Harbour, Hong Kong', at: [22.2934, 114.1751] },
      { src: e('peak-view'), alt: 'Lugard Road Lookout, Hong Kong', at: [22.2782, 114.1468] },
      { src: e('flags'), alt: 'Tsim Sha Tsui, Hong Kong', at: [22.2981, 114.1782] },
      { src: e('peak-path'), alt: 'Lugard Road, Hong Kong', at: [22.2771, 114.1481] },
      { src: e('times-square'), alt: 'Times Square, New York', at: [40.7570, -73.9860] },
      { src: e('steam'), alt: 'Broadway & 49th, New York', at: [40.7611, -73.9840] },
      { src: e('beluga'), alt: 'Chimelong Ocean Kingdom, Zhuhai', at: [22.0997, 113.5300] },
      { src: e('polar-bear'), alt: 'Chimelong Ocean Kingdom, Zhuhai', at: [22.0997, 113.5300], pos: '50% 68%' },
      { src: e('jellyfish'), alt: 'Chimelong Ocean Kingdom, Zhuhai', at: [22.0997, 113.5300] },
      { src: e('butterflies'), alt: 'Lugard Road, Hong Kong', at: [22.2771, 114.1481] },
      { src: e('sunset'), alt: 'Sunset from Cyberport, Hong Kong', at: [22.2580, 114.1300] },
      { src: e('ships'), alt: 'Two ships passing Lamma Island, from Waterfall Bay, Hong Kong', at: [22.2515, 114.1330] },
    ],
  },
];
