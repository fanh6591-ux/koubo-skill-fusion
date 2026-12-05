// Search Wikimedia Commons for public images, with licence and author, ready to cite on screen.
//   node commons_search.mjs "assembly line factory" "ball bearing" [--limit 8]
// Prints: title | size | licence | author | 1280px URL. Use only CC0 / CC BY / CC BY-SA / public domain,
// and credit author + licence on screen. Uses a generic client name (no personal details).
const args = process.argv.slice(2);
let limit = 8; const li = args.indexOf("--limit"); if (li >= 0) { limit = Number(args[li + 1]); args.splice(li, 2); }
const UA = "koubo-skill-fusion/1.0 (educational video research)";
for (const q of args) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=${limit}` +
    `&gsrsearch=${encodeURIComponent(q)}&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1280`;
  const r = await (await fetch(u, { headers: { "User-Agent": UA } })).json();
  console.log(`\n== ${q}`);
  for (const p of Object.values(r.query?.pages ?? {})) {
    const i = p.imageinfo[0], m = i.extmetadata ?? {};
    const lic = m.LicenseShortName?.value ?? "?", who = (m.Artist?.value ?? "").replace(/<[^>]+>/g, "").trim().slice(0, 50);
    console.log([p.title, `${i.width}x${i.height}`, lic, who, i.thumburl].join(" | "));
  }
}
