// Small pictures of the parts the readings are about: drawn here, in their own colors (a green board, gold contacts),
// whatever the theme. The same pictures the NAS plugin and Mirmire's Settings › Tools draw.
"use strict";
const PARTS = (() => {
  const G = "#3f7d5c", GD = "#2f6148", GOLD = "#e4b84a", INK = "#23262e", SLATE = "#4b5066", DEEP = "#2c3040", STEEL = "#b9bdc9", LIGHT = "#e6e9f0", MID = "#8a90a6";
  function fan(cx, cy, r) {
    let blades = "";
    for (let i = 0; i < 6; i++) blades += '<path d="M0 0C' + (r * 0.5).toFixed(1) + " " + (-r * 0.15).toFixed(1) + " " + (r * 0.85).toFixed(1) + " " + (r * 0.1).toFixed(1) + " " + (r * 0.8).toFixed(1) + " " + (r * 0.5).toFixed(1) +
      "C" + (r * 0.5).toFixed(1) + " " + (r * 0.35).toFixed(1) + " " + (r * 0.2).toFixed(1) + " " + (r * 0.25).toFixed(1) + ' 0 0Z" fill="' + MID + '" transform="rotate(' + i * 60 + ')"/>';
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + DEEP + '"/><g transform="translate(' + cx + " " + cy + ')">' + blades + '</g><circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.26).toFixed(1) + '" fill="' + LIGHT + '"/>';
  }
  function pins(x, y, across, n) {   // a row of gold contacts
    let out = "";
    for (let i = 0; i < n; i++) out += '<rect x="' + (across ? x + i * 3.2 : x) + '" y="' + (across ? y : y + i * 3.2) + '" width="' + (across ? 1.9 : 2.4) + '" height="' + (across ? 2.4 : 1.9) + '" fill="' + GOLD + '"/>';
    return out;
  }
  const ART = {
    cpu: () => '<rect x="5" y="5" width="38" height="38" rx="3" fill="' + G + '"/>' + pins(9.5, 7, true, 10) + pins(9.5, 38.6, true, 10) + pins(7, 9.5, false, 10) + pins(38.6, 9.5, false, 10) +
      '<rect x="12" y="12" width="24" height="24" rx="2.5" fill="' + STEEL + '"/><rect x="15.5" y="15.5" width="17" height="17" rx="1.5" fill="' + LIGHT + '"/><path d="M5 38l5 5H8a3 3 0 0 1-3-3z" fill="' + GOLD + '"/>',
    ram: () => '<path d="M2 14h44v6.5a2 2 0 0 0 0 4V31H2v-6.5a2 2 0 0 0 0-4z" fill="' + G + '"/>' + [6, 13, 20, 29, 36].map((x) => '<rect x="' + x + '" y="17" width="5.5" height="9" rx=".8" fill="' + INK + '"/>').join("") +
      '<rect x="4" y="31" width="19" height="4" fill="' + GOLD + '"/><rect x="25.5" y="31" width="18.5" height="4" fill="' + GOLD + '"/>' +
      [7, 10, 13, 16, 19, 28.5, 31.5, 34.5, 37.5, 40.5].map((x) => '<rect x="' + x + '" y="31" width=".9" height="4" fill="' + GD + '"/>').join(""),
    gpu: () => '<rect x="2" y="8" width="3" height="32" rx="1" fill="' + STEEL + '"/><rect x="5" y="12" width="41" height="22" rx="3" fill="' + SLATE + '"/>' + fan(16.5, 23, 8.5) + fan(35, 23, 8.5) +
      '<rect x="12" y="34" width="18" height="4" fill="' + GOLD + '"/>' + [15, 18, 21, 24, 27].map((x) => '<rect x="' + x + '" y="34" width=".9" height="4" fill="' + SLATE + '"/>').join(""),
    fan: () => '<rect x="5" y="5" width="38" height="38" rx="5" fill="' + SLATE + '"/>' + fan(24, 24, 15.5) + [[9.5, 9.5], [38.5, 9.5], [9.5, 38.5], [38.5, 38.5]].map((c) => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.7" fill="' + DEEP + '"/>').join(""),
    hdd: () => '<rect x="8" y="3" width="32" height="42" rx="3.5" fill="' + STEEL + '"/><circle cx="24" cy="19" r="12.5" fill="' + LIGHT + '"/><circle cx="24" cy="19" r="4.2" fill="' + STEEL + '"/><circle cx="24" cy="19" r="1.6" fill="' + LIGHT + '"/>' +
      '<path d="M33.5 30.5 25.5 21" stroke="' + MID + '" stroke-width="3" stroke-linecap="round"/><circle cx="33.5" cy="30.5" r="2.6" fill="' + MID + '"/><rect x="12" y="35.5" width="24" height="6" rx="1.5" fill="' + LIGHT + '"/>' +
      [[11.5, 6.5], [36.5, 6.5]].map((c) => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.2" fill="' + MID + '"/>').join(""),
    ssd: () => '<rect x="15" y="2.5" width="18" height="4" fill="' + GOLD + '"/>' + [18, 21, 24, 27, 30].map((x) => '<rect x="' + x + '" y="2.5" width=".9" height="3" fill="' + INK + '"/>').join("") +
      '<rect x="7" y="5" width="34" height="40" rx="3.5" fill="#3a3d4a"/><rect x="12.5" y="12" width="23" height="26" rx="2.5" fill="' + STEEL + '"/><path d="M12.5 30h23v5.5a2.5 2.5 0 0 1-2.5 2.5h-18a2.5 2.5 0 0 1-2.5-2.5z" fill="' + MID + '"/>' +
      [[10.5, 8.5], [37.5, 8.5], [10.5, 41.5], [37.5, 41.5]].map((c) => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.1" fill="' + MID + '"/>').join(""),
    nvme: () => '<path d="M2 15h41v18H2v-6.5a2.5 2.5 0 0 0 0-5z" fill="' + G + '"/><rect x="43" y="16" width="3.5" height="16" fill="' + GOLD + '"/>' + [18.5, 21.5, 24.5, 27.5].map((y) => '<rect x="43" y="' + y + '" width="3.5" height=".9" fill="' + GD + '"/>').join("") +
      '<rect x="7" y="18.5" width="19" height="11" rx="2" fill="' + LIGHT + '"/><rect x="9.5" y="21.5" width="9" height="1.6" rx=".8" fill="' + MID + '"/><rect x="9.5" y="24.8" width="13" height="1.6" rx=".8" fill="' + MID + '"/>' +
      '<rect x="28.5" y="18.5" width="6" height="11" rx=".8" fill="' + INK + '"/><rect x="36" y="20" width="5" height="8" rx=".8" fill="' + INK + '"/>',
  };
  /** A picture of a part: "cpu", "ram", "gpu", "fan", "hdd", "ssd" or "nvme". */
  function art(name) { return '<svg class="art" viewBox="0 0 48 48" aria-hidden="true">' + (ART[name] || ART.hdd)() + "</svg>"; }
  return { art };
})();
