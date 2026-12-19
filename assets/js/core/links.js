import { isUnavailable } from './embeds.js';

const N_BASE = 'https://shippuden.co.il/%D7%A4%D7%A8%D7%A7%D7%99%D7%9D/%d7%a0%d7%90%d7%a8%d7%95%d7%98%d7%95-%d7%a4%d7%a8%d7%a7-';
// Shippuden slug prefix up to the series name; the final noun differs for single vs. range pages.
const S_PREFIX = 'https://shippuden.co.il/%D7%A4%D7%A8%D7%A7%D7%99%D7%9D/%d7%a0%d7%90%d7%a8%d7%95%d7%98%d7%95-%d7%a9%d7%99%d7%a4%d7%95%d7%93%d7%9f-';
const S_SINGLE = S_PREFIX + '%d7%a4%d7%a8%d7%a7-';            // …נארוטו-שיפודן-פרק-<N>/
const S_RANGE  = S_PREFIX + '%d7%a4%d7%a8%d7%a7%d7%99%d7%9d-'; // …נארוטו-שיפודן-פרקים-<a>-<b>/ (plural "פרקים")

// Episodes the site merged into a single combined page (verified from the episode dropdown, 2026-12-13).
export const SHIPPUDEN_RANGES = [
  [6,7],[8,9],[22,23],[29,30],[36,37],[40,41],[51,52],[57,59],[61,62],[64,65],
  [68,69],[73,74],[76,77],[78,79],[86,87],[96,97],[114,115],[116,118],[119,120],
  [127,128],[129,130],[131,132],[135,137],[141,142],[152,153],[154,156],[157,159],
  [165,166],[172,173],[174,175],
];

const MOVIE_URLS = {
  'Film 1':  'https://shippuden.co.il/נארוטו-סרט-1-נסיכת-השלג/',
  'Film 2':  'https://shippuden.co.il/נארוטו-סרט-2-אשליית-הרס-כדור-הארץ/',
  'Film 3':  'https://shippuden.co.il/נארוטו-סרט-3-מהומת-חיות-אי-הירח/',
  'Film 4':  'https://shippuden.co.il/שיפודן-סרט-1-הסרט/',
  'Film 5':  'https://shippuden.co.il/שיפודן-סרט-2-קשרים/',
  'Film 6':  'https://shippuden.co.il/שיפודן-סרט-3-יורשי-רצון-האש/',
  'Film 7':  'https://shippuden.co.il/שיפודן-סרט-4-המגדל-האבוד/',
  'Film 8':  'https://shippuden.co.il/שיפודן-סרט-5-כלא-הדם/',
  'Film 9':  'https://shippuden.co.il/שיפודן-סרט-6-הדרך-אל-הנינגה/',
  'Film 10': 'https://shippuden.co.il/ש-סרט-7-נארוטו-האחרון/',
  'Film 11': 'https://shippuden.co.il/בורוטו-נארוטו-הסרט/',
};

// IMDb series pages (checked 2026-12-19): tt0409591 = Naruto (2002), tt0988824 = Naruto: Shippuden.
const IMDB_SERIES = {
  naruto:    'https://www.imdb.com/title/tt0409591/',
  shippuden: 'https://www.imdb.com/title/tt0988824/',
};

export function watchUrl(ep, series) {
  if (series === 'naruto')    return N_BASE + ep.num + '/';
  if (series === 'shippuden') {
    const range = SHIPPUDEN_RANGES.find(([a, b]) => ep.num >= a && ep.num <= b);
    return range ? `${S_RANGE}${range[0]}-${range[1]}/` : `${S_SINGLE}${ep.num}/`;
  }
  if (series === 'movies')    return MOVIE_URLS[ep.num] || null;
  return null;
}

// The link the UI shows: the source page, unless embeds.js marks the episode unavailable there.
// (watchUrl stays the raw page URL; the embed importer relies on it for every episode.)
export function siteUrl(ep, series, map) {
  return isUnavailable(ep.id, map) ? null : watchUrl(ep, series);
}

export function imdbUrl(ep, series) {
  if (series === 'movies') return 'https://www.imdb.com/find/?q=' + encodeURIComponent(ep.title);
  return IMDB_SERIES[series] || 'https://www.imdb.com/';
}
